import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { ScenePalette } from '../core/palette'
import type { Glitter, LightingState } from '../core/scene'
import type { WeatherState } from '../core/weather'
import { LAKE_Y } from '../layers/geometry'
import { useWindClock } from './useWindClock'
import { QUALITY_PROFILES, type QualityProfile } from '../performance/quality'
import { reflectionBand, reflectionTargetSize } from './reflectionBudget'

const vertex = `
varying vec2 vUv;
varying vec4 vClip;
void main() {
  vUv = uv;
  vClip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = vClip;
}`

const fragment = `
uniform sampler2D uScene;
uniform float uTime, uWind, uRain, uFog, uHorizon, uLightX, uStrength;
uniform vec3 uDeep, uSky, uGlow;
uniform vec2 uReflectionBand;
varying vec2 vUv;
varying vec4 vClip;
void main() {
  vec2 screen = vClip.xy / vClip.w * 0.5 + 0.5;
  float depth = 1.0 - vUv.y;
  vec2 p = vec2(vUv.x * 90.0, log(1.0 + depth * 12.0) * 12.0);
  vec2 slope = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    vec2 d = vec2(cos(f * 2.399), sin(f * 2.399));
    float k = 0.6 + f * 0.73;
    float phase = dot(p, d) * k - uTime * sqrt(9.81 * k) * 0.28;
    slope += d * cos(phase) * (0.045 + uWind * 0.12) / (1.0 + f);
  }
  slope += vec2(sin(p.x * 3.1 + uTime * 3.0), cos(p.y * 4.7 - uTime * 2.7)) * uRain * 0.035;
  vec2 distortion = slope * vec2(0.016, 0.025) * smoothstep(0.0, 0.16, depth);
  vec2 mirrorUv = vec2(screen.x, 2.0 * uHorizon - screen.y) + distortion;
  vec2 captureUv = vec2(mirrorUv.x, (mirrorUv.y-uReflectionBand.x)/(uReflectionBand.y-uReflectionBand.x));
  vec4 reflected = texture2D(uScene, clamp(captureUv, vec2(0.002), vec2(0.998)));
  float inFrame = step(0.0, captureUv.y) * step(captureUv.y, 1.0);
  vec3 reflection = mix(uSky, reflected.rgb, reflected.a * inFrame);
  // IOR 1.333: Fresnel splits reflected and transmitted energy.
  vec3 n = normalize(vec3(slope.x, 1.0, slope.y));
  vec3 view = normalize(vec3(0.0, 0.08 + depth * 0.8, 1.0));
  float cosine = clamp(dot(n, view), 0.0, 1.0);
  float f0 = pow((1.333 - 1.0) / (1.333 + 1.0), 2.0);
  float fresnel = f0 + (1.0 - f0) * pow(1.0 - cosine, 5.0);
  vec3 refracted = refract(-view, n, 1.0 / 1.333);
  float pathLength = (1.0 + depth * 5.0) / max(abs(refracted.y), 0.2);
  vec3 transmission = exp(-vec3(0.42, 0.16, 0.085) * pathLength);
  vec3 body = uDeep * (1.0 - transmission) + uSky * transmission * 0.14;
  float clarity = exp(-uRain * 0.7 - uFog * 0.6);
  vec3 color = mix(body, reflection, fresnel * clarity);
  float width = 0.014 + depth * (0.04 + uWind * 0.12);
  float path = exp(-pow((vUv.x - uLightX + slope.x * 0.035) / width, 2.0));
  float glint = pow(max(0.0, 0.5 + slope.y * 2.5), 8.0);
  color += uGlow * path * glint * uStrength * 3.0 * clarity;
  color = mix(color, uSky, uFog * exp(-depth * 5.0) * 0.6);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/** Screen-space reflection about the authored shoreline. The 2.5D world
 * does not support a physically correct planar reflection camera yet. */
export function WaterMesh({ palette, weather, lighting, glitter, fogAmount, quality = QUALITY_PROFILES.high }: {
  palette: ScenePalette; weather: WeatherState; lighting: LightingState;
  glitter: Glitter | null; fogAmount: number; quality?: QualityProfile
}) {
  const { gl, scene, camera, size } = useThree()
  const clock = useWindClock()
  const mesh = useRef<THREE.Mesh>(null)
  const captureElapsedMs = useRef(0)
  const captureFrames = useRef(0)
  const captureDue = useRef(true)
  const target = useMemo(() => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true }), [])
  const captureCamera = useMemo(() => new THREE.OrthographicCamera(), [])
  const uniforms = useMemo(() => ({
    uScene: { value: target.texture }, uTime: { value: 0 }, uWind: { value: 0 },
    uRain: { value: 0 }, uFog: { value: 0 }, uHorizon: { value: 0.22 },
    uLightX: { value: 0.5 }, uStrength: { value: 0 },
    uDeep: { value: new THREE.Color() }, uSky: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    uReflectionBand: { value: new THREE.Vector2(0,1) },
  }), [target])
  const material = useMemo(() => new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment }), [uniforms])
  const shoreline = useMemo(() => new THREE.Vector3(), [])
  const previousColor = useMemo(() => new THREE.Color(), [])
  const reflectionHidden = useMemo<THREE.Object3D[]>(() => [], [])
  useEffect(() => {
    captureDue.current = true
  }, [size, target, quality.reflectionSize])
  useEffect(() => { captureDue.current = true }, [palette, weather, quality])
  useEffect(() => () => { target.dispose(); material.dispose() }, [target, material])
  useFrame((_state, delta) => {
    if (!mesh.current) return
    uniforms.uTime.value = clock.elapsed
    uniforms.uWind.value = weather.windSpeed
    uniforms.uRain.value = weather.rainIntensity
    uniforms.uFog.value = fogAmount
    uniforms.uLightX.value = glitter?.x ?? 0.5
    uniforms.uStrength.value = glitter?.strength ?? 0
    uniforms.uDeep.value.set(lighting.night > 0.5 ? '#071423' : '#174554')
    uniforms.uSky.value.set(palette.sky[4])
    uniforms.uGlow.value.set(glitter?.warm ? palette.glowCore : '#b9d3ff')
    shoreline.set(800, 900 - LAKE_Y, 85).project(camera)
    uniforms.uHorizon.value = shoreline.y * 0.5 + 0.5
    if(uniforms.uHorizon.value<=0)return // No visible lake at this framing.
    // Decouple reflection capture from wave animation. Always recapture after
    // resize/scene changes, including the static reduced-motion path.
    captureElapsedMs.current += delta * 1000
    captureFrames.current++
    if (!captureDue.current && (captureElapsedMs.current < quality.reflectionIntervalMs || captureFrames.current < quality.reflectionFrameStride)) return
    captureDue.current = false
    captureElapsedMs.current = 0
    captureFrames.current = 0
    const band=reflectionBand(uniforms.uHorizon.value)
    uniforms.uReflectionBand.value.set(...band)
    const [width,height]=reflectionTargetSize(size.width,size.height,quality.reflectionSize,band)
    if(target.width!==width || target.height!==height)target.setSize(width,height)
    const original=camera as THREE.OrthographicCamera
    captureCamera.copy(original)
    captureCamera.bottom=original.bottom+(original.top-original.bottom)*band[0]
    captureCamera.top=original.bottom+(original.top-original.bottom)*band[1]
    captureCamera.updateProjectionMatrix()
    const previousTarget = gl.getRenderTarget()
    const previousAlpha = gl.getClearAlpha()
    gl.getClearColor(previousColor)
    const shadowUpdate = gl.shadowMap.autoUpdate
    mesh.current.visible = false
    reflectionHidden.length = 0
    scene.traverse(object => {
      if (object.visible && object.userData.excludeFromWaterReflection) {
        reflectionHidden.push(object)
        object.visible = false
      }
    })
    try {
      gl.shadowMap.autoUpdate = false
      // Keep an explicit needsUpdate: on the first capture (or after changing
      // shadow resolution) Three must allocate depth maps before sampling them.
      gl.setRenderTarget(target)
      gl.setClearColor(0x000000, 0)
      gl.clear()
      gl.render(scene, captureCamera)
    } finally {
      mesh.current.visible = true
      reflectionHidden.forEach(object => { object.visible = true })
      gl.setRenderTarget(previousTarget)
      gl.setClearColor(previousColor, previousAlpha)
      gl.shadowMap.autoUpdate = shadowUpdate
      // A capture may have fulfilled the scheduled shadow refresh. Do not
      // restore its old needsUpdate flag and render the same maps twice.
    }
  }, -1)
  return <mesh ref={mesh} position={[800, 100, 85]} material={material} frustumCulled={false}>
    <planeGeometry args={[1600, 200]} />
  </mesh>
}
