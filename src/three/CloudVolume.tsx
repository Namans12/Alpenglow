import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { clamp, lerpHex, type ScenePalette } from '../core/palette'
import type { CloudMix, LightingState } from '../core/scene'
import type { WeatherState } from '../core/weather'
import { cloudLightLevels } from './cloudLighting'
import { cloudDriftX } from './cloudDrift'
import { buildCirrusField, buildCumulusField, buildStratusField, type CloudPuff } from './cloudPlacement'
import { CANVAS_H, CANVAS_W, toWorld } from './coords'
import { CLOUD_WIDTH as TEX_W, CLOUD_HEIGHT as TEX_H, type CloudTextureData } from './cloudDensity'
import { useWindClock } from './useWindClock'

type Deck = CloudPuff['layer']
function useDensityTextures(pixels: CloudTextureData[]): Record<Deck, THREE.Texture[]> {
  const textures = useMemo(() => {
    const result = { cirrus: [] as THREE.Texture[], cumulus: [] as THREE.Texture[], stratus: [] as THREE.Texture[] }
    for (const { deck, variant, data } of pixels) {
      const texture = new THREE.DataTexture(data, TEX_W, TEX_H, THREE.RGBAFormat)
      texture.magFilter = THREE.LinearFilter
      texture.minFilter = THREE.LinearMipmapLinearFilter
      texture.generateMipmaps = true
      texture.needsUpdate = true
      result[deck][variant] = texture
    }
    return result
  }, [pixels])
  useEffect(() => {
    const all = Object.values(textures).flat()
    all.forEach(texture => { texture.needsUpdate = true })
    return () => all.forEach(texture => texture.dispose())
  }, [textures])
  return textures
}

const vertexShader = `
varying vec2 vUv;
varying vec2 vWorld;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xy;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const fragmentShader = `
uniform sampler2D uDensity;
uniform vec2 uTexel, uUvPerWorld, uSun, uMoon;
uniform vec3 uSky, uDay, uNight, uSunColor, uMoonColor;
uniform float uDaylight, uSunBeam, uMoonBeam, uOpacity, uStorm, uWarm, uThin;
varying vec2 vUv;
varying vec2 vWorld;
void main() {
  vec4 volume = texture2D(uDensity, vUv);
  float density = volume.a;
  if (density < 0.012) discard;
  vec2 sunDir = normalize((uSun - vWorld) * uUvPerWorld + vec2(0.001));
  vec2 moonDir = normalize((uMoon - vWorld) * uUvPerWorld + vec2(0.001));
  vec3 normal = normalize(volume.rgb * 2.0 - 1.0);
  vec3 sunDirection = normalize(vec3(uSun - vWorld, 220.0));
  vec3 moonDirection = normalize(vec3(uMoon - vWorld, 220.0));
  float sunFacing = max(0.0, dot(normal, sunDirection));
  float moonFacing = max(0.0, dot(normal, moonDirection));
  float sunEdge = max(0.0, density - texture2D(uDensity, vUv + sunDir * uTexel * 4.0).a);
  float moonEdge = max(0.0, density - texture2D(uDensity, vUv + moonDir * uTexel * 4.0).a);
  // Integrate optical thickness toward the source in this density slice.
  // This is a layered-cloud approximation, not a full 3D volume march.
  float sunDepth = 0.0, moonDepth = 0.0;
  for (int i = 1; i <= 8; i++) {
    vec2 stepUv = uTexel * float(i) * 3.0;
    sunDepth += texture2D(uDensity, clamp(vUv + sunDir * stepUv, 0.0, 1.0)).a;
    moonDepth += texture2D(uDensity, clamp(vUv + moonDir * stepUv, 0.0, 1.0)).a;
  }
  float extinction = mix(0.30, 0.48, uStorm);
  float sunTransmission = exp(-sunDepth * extinction);
  float moonTransmission = exp(-moonDepth * extinction);
  float top = smoothstep(0.18, 0.85, vUv.y);
  vec3 base = mix(uNight, uDay, uDaylight);
  base *= mix(mix(0.55, 0.72, uDaylight), 1.02, top) * (1.0 - 0.42 * uStorm);
  base = mix(uSky, base, mix(0.80, 0.58, uThin));
  float skyWarmth = uWarm * (0.18 + 0.46 * exp(-distance(vWorld, uSun) / 700.0));
  base = mix(base, uSunColor * 0.90, skyWarmth);
  base = mix(base, uSunColor * 0.75, uWarm * uSunBeam * (0.18 + sunFacing * 0.48));
  // Surface gradients give broad billows relief; the density integral gives
  // transmitted rim light. Thin ice filaments have lower optical depth.
  vec3 light = uSunColor * uSunBeam * (sunFacing * (0.14 + sunTransmission * 0.45) + sunEdge * 0.55)
             + uMoonColor * uMoonBeam * (moonFacing * (0.06 + moonTransmission * 0.20) + moonEdge * 0.7);
  float opacity = (1.0 - exp(-density * mix(4.8, 1.8, uThin))) * uOpacity;
  gl_FragColor = vec4(base + light, clamp(opacity, 0.0, 0.96));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

interface CloudLight {
  palette: ScenePalette
  lighting: LightingState
  weather: WeatherState
  sunX: number
  sunY: number
  sunElevationDeg: number
  moonX: number
  moonY: number
  moonElevationDeg: number
  moonIllumination: number
}

function Puff({ puff, texture, light }: { puff: CloudPuff; texture: THREE.Texture; light: CloudLight }) {
  const ref = useRef<THREE.Mesh>(null)
  const clock = useWindClock()
  const [wx, wy, wz] = toWorld(puff.x, puff.y, puff.z)
  const width = puff.scale * (puff.layer === 'cirrus' ? 2.3 : puff.layer === 'stratus' ? 2.3 : 1.9)
  const height = puff.scale * (puff.layer === 'cirrus' ? 0.32 : puff.layer === 'stratus' ? 0.72 : 1.02)
  const levels = cloudLightLevels(light.weather, light.sunElevationDeg, light.moonElevationDeg, light.moonIllumination, light.lighting.night)
  const sunColor = lerpHex('#ffaf79', '#fff8ed', clamp(light.sunElevationDeg / 28, 0, 1))
  const uniforms = useMemo(() => ({
    uDensity: { value: texture },
    uTexel: { value: new THREE.Vector2(1 / TEX_W, 1 / TEX_H) },
    uUvPerWorld: { value: new THREE.Vector2(1 / width, 1 / height) },
    uSun: { value: new THREE.Vector2(light.sunX * CANVAS_W, CANVAS_H - light.sunY * CANVAS_H) },
    uMoon: { value: new THREE.Vector2(light.moonX * CANVAS_W, CANVAS_H - light.moonY * CANVAS_H) },
    uSky: { value: new THREE.Color(light.palette.sky[2]) },
    uDay: { value: new THREE.Color('#f3f5f6') },
    uNight: { value: new THREE.Color('#252e3e') },
    uSunColor: { value: new THREE.Color(sunColor) },
    uMoonColor: { value: new THREE.Color('#c6d8f6') },
    uDaylight: { value: 1 - light.lighting.night },
    uWarm: { value: light.lighting.warmth },
    uSunBeam: { value: levels.sun },
    uMoonBeam: { value: levels.moon },
    uOpacity: { value: puff.opacity },
    uStorm: { value: light.weather.storm ? 1 : light.weather.rainIntensity },
    uThin: { value: puff.layer === 'cirrus' ? 1 : 0 },
  }), [])
  uniforms.uDensity.value = texture
  uniforms.uUvPerWorld.value.set(1 / width, 1 / height)
  uniforms.uSun.value.set(light.sunX * CANVAS_W, CANVAS_H - light.sunY * CANVAS_H)
  uniforms.uMoon.value.set(light.moonX * CANVAS_W, CANVAS_H - light.moonY * CANVAS_H)
  uniforms.uSky.value.set(light.palette.sky[2])
  uniforms.uSunColor.value.set(sunColor)
  uniforms.uDaylight.value = levels.daylight
  uniforms.uWarm.value = Math.max(levels.warmth, light.lighting.warmth)
  uniforms.uSunBeam.value = levels.sun
  uniforms.uMoonBeam.value = levels.moon
  uniforms.uStorm.value = levels.storm
  uniforms.uThin.value = puff.layer === 'cirrus' ? 1 : 0
  // Night changes illumination, not how transparent water droplets are.
  uniforms.uOpacity.value = Math.min(1, puff.opacity * (puff.layer === 'cirrus' ? 1 : 1.18))
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true,
    depthWrite: false, side: THREE.DoubleSide,
  }), [uniforms])
  useEffect(() => () => material.dispose(), [material])
  useFrame(() => {
    if (!ref.current) return
    const drift = cloudDriftX(puff, clock.elapsed, clock.windSpeed, clock.windDirX)
    ref.current.position.x = puff.x + drift
  })
  return <mesh ref={ref} position={[wx, wy, wz]} material={material}>
    <planeGeometry args={[width, height]} />
  </mesh>
}

export interface CloudVolumeProps extends CloudLight { clouds: CloudMix; pixels: CloudTextureData[] }

/** Separate cloud decks with density based silhouettes and positional lighting. */
export function CloudVolume({ clouds, pixels, ...light }: CloudVolumeProps) {
  const textures = useDensityTextures(pixels)
  const puffs = useMemo(() => [
    ...buildStratusField(clouds.stratus, 701),
    ...buildCumulusField(clouds.cumulus, 802),
    ...buildCirrusField(clouds.cirrus, 903),
  ], [clouds.stratus, clouds.cumulus, clouds.cirrus])
  return <group>{puffs.map((puff, i) =>
    <Puff key={i} puff={puff} texture={textures[puff.layer][i % 3]} light={light} />,
  )}</group>
}
