import { useMemo, useEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { albedoHex, clamp, lerpHex } from '../core/palette'
import { hexToRgb } from '../webgl/terrainProfile'
import { horizonTransmission } from '../core/lightTransport'

const DEG2RAD = Math.PI / 180
// Scene content spans roughly this box in world space (see coords.ts /
// TerrainMesh's baseZ values) — the shadow camera frustum just needs to be
// generous enough to cover it from any light angle.
const SCENE_CENTER: [number, number, number] = [800, 450, -30]
const LIGHT_DISTANCE = 900

/**
 * Builds a world-space direction *toward* the light source from its screen
 * position and elevation — reusing the exact sun/moon numbers every SVG
 * layer already reads (scene.sun.x, scene.sun.elevationDeg, ...), so the 3D
 * lighting always agrees with where the SVG draws the sun/moon disc.
 */
function directionFromScreen(elevationDeg: number, screenX: number): THREE.Vector3 {
  const elevRad = elevationDeg * DEG2RAD
  const azimuth = (screenX - 0.5) * 2 // -1 (left) .. 1 (right)
  const horizontal = Math.cos(elevRad)
  return new THREE.Vector3(azimuth * horizontal, Math.sin(elevRad), 0.5 * horizontal + 0.4).normalize()
}

export interface SceneLightingProps {
  sunElevationDeg: number
  sunX: number
  sunVisible: boolean
  moonElevationDeg: number
  moonX: number
  moonVisible: boolean
  moonIllumination: number
  lightIntensity: number
  ambientHex: string
  /** Ground/grass tone for the hemisphere light's "bounce from below" half —
   *  pass the same green the terrain/vegetation actually use (e.g.
   *  palette.ramp[4]) so under-canopy and shaded-wall bounce light matches
   *  what's really on the ground instead of a generic grey. */
  groundHex?: string
  night: number
  transmission?: number
  shadowSize?: number
}

/**
 * Real directional lights standing in for the sun and moon, replacing the
 * SVG layers' hand-picked `keyX`/`warmth`/`shadowStrength` constants — every
 * terrain facet, tree crown, and cabin wall now shades itself from an actual
 * light direction instead of an art-directed lookup table.
 */
export function SceneLighting({
  sunElevationDeg,
  sunX,
  sunVisible,
  moonElevationDeg,
  moonX,
  moonVisible,
  moonIllumination,
  lightIntensity,
  ambientHex,
  groundHex = '#3f5a2e',
  night,
  transmission = 1,
  shadowSize = 1024,
}: SceneLightingProps) {
  const { gl } = useThree()
  const sunLight = useRef<THREE.DirectionalLight>(null)
  const moonLight = useRef<THREE.DirectionalLight>(null)
  useEffect(() => {
    // mapSize alone doesn't resize an already-allocated shadow target.
    for (const light of [sunLight.current, moonLight.current]) {
      if (!light) continue
      light.shadow.map?.dispose()
      light.shadow.map = null
      light.shadow.needsUpdate = true
    }
    gl.shadowMap.needsUpdate = true
  }, [gl, shadowSize])
  useEffect(() => { gl.toneMappingExposure = 1.05 + night * 0.75 }, [gl, night])
  const sunDir = useMemo(() => directionFromScreen(sunElevationDeg, sunX), [sunElevationDeg, sunX])
  const moonDir = useMemo(() => directionFromScreen(moonElevationDeg, moonX), [moonElevationDeg, moonX])

  const sunPos: [number, number, number] = [
    SCENE_CENTER[0] + sunDir.x * LIGHT_DISTANCE,
    SCENE_CENTER[1] + sunDir.y * LIGHT_DISTANCE,
    SCENE_CENTER[2] + sunDir.z * LIGHT_DISTANCE,
  ]
  const moonPos: [number, number, number] = [
    SCENE_CENTER[0] + moonDir.x * LIGHT_DISTANCE,
    SCENE_CENTER[1] + moonDir.y * LIGHT_DISTANCE,
    SCENE_CENTER[2] + moonDir.z * LIGHT_DISTANCE,
  ]

  const sunIntensity = sunVisible ? (0.4 + lightIntensity * 2.6) * transmission * horizonTransmission(sunElevationDeg) : 0
  const moonIntensity = moonVisible ? moonIllumination * 0.5 * transmission * horizonTransmission(moonElevationDeg) : 0
  // albedoHex both palette inputs before anything else touches them: fixing
  // only the MATERIAL side of this bug (see CabinMesh.tsx) wasn't enough —
  // this hemisphere light's own COLOR was still the raw, near-black-at-night
  // palette hex, which starves every surface of light energy regardless of
  // how correct its albedo is. `finalPixel = albedo * lightColor *
  // intensity`; if lightColor itself is near-black, a perfectly-fixed white
  // albedo still renders black. `ambientIntensity` below is the ONE place
  // day/night brightness should live now — the light's hue-only color and
  // the deliberate ground-vs-sky night differential (still real: bounce
  // light off grass genuinely dies faster than the sky's residual glow) are
  // both computed against a neutralized base.
  const ambient = hexToRgb(albedoHex(ambientHex))
  const groundBase = albedoHex(groundHex)
  // The ground-bounce half still darkens further at night than the sky half
  // does — real bounce light off grass/dirt all but disappears once direct
  // light is gone, while the sky above still carries a little residual glow.
  // Capped well short of fully black, though (was 0.7, uncapped): a
  // hemisphere light splits illumination by surface orientation — a sloped,
  // mostly-upward-facing terrain face sits close to the bright sky side, but
  // a vertical wall (its normal roughly perpendicular to "up") gets close to
  // a 50/50 blend of the sky and ground colors. Driving the ground color all
  // the way to black at full night meant every vertical surface — the
  // cabin's walls above all — lost HALF its light source to nothing, while
  // sloped terrain barely noticed. That asymmetry, not the wall's albedo,
  // was the rest of why the cabin still vanished after the material fix:
  // averaging a normal sky color with literal black is still much darker
  // than either "real light is dim at night" or "ground bounce fades"
  // alone justifies.
  const groundBounce = hexToRgb(lerpHex(groundBase, '#000000', night * 0.55))
  // Raised from a 0.25 night floor: that value was tuned back when this
  // hemisphere's color was still the raw, near-black palette hex — i.e. it
  // was compensating for a color that was ALSO independently dimming toward
  // zero at night. Once the color was fixed to a neutral, always-legible
  // reflectance (see the albedoHex calls above), the old intensity floor
  // was no longer enough on its own: intensity x color x albedo is three
  // dimming factors multiplied together, and even three "reasonable"
  // numbers compound to something much darker than any one of them alone.
  const ambientIntensity = 0.55 + lightIntensity * 0.5 + night * 0.08

  return (
    <>
      {/* Hemisphere, not flat ambient: real sky-bounce light comes from
          above (sky colour) and ground-bounce from below (grass/dirt
          colour) — a single flat ambient term lit the undersides of tree
          canopies and shaded cabin walls with the exact same tone as their
          sunlit tops, which is what made both read as flat cutouts instead
          of solid volumes. */}
      <hemisphereLight
        color={new THREE.Color(ambient.r, ambient.g, ambient.b)}
        groundColor={new THREE.Color(groundBounce.r, groundBounce.g, groundBounce.b)}
        intensity={ambientIntensity}
      />
      <directionalLight
        ref={sunLight}
        position={sunPos}
        target-position={SCENE_CENTER}
        color={lerpHex('#ffc08a', '#fff8ed', clamp(sunElevationDeg / 28, 0, 1))}
        intensity={sunIntensity}
        castShadow={sunIntensity > 0.03}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-left={-900}
        shadow-camera-right={900}
        shadow-camera-top={700}
        shadow-camera-bottom={-700}
        shadow-camera-near={10}
        shadow-camera-far={2000}
        // Neither bias was set before. A 1024x1024 map over an 1800x1400-unit
        // frustum is ~1.7 world units per texel — coarse enough, with zero
        // bias, to self-shadow box geometry at a grazing light angle (shadow
        // acne): the cabin was reading as fully shadowed by ITSELF regardless
        // of how bright or correctly-colored the actual light was, which is
        // why fixing the light/material colors alone never fixed it.
        // normalBias (a world-space offset along the surface normal) is more
        // robust than depth bias alone at this scale.
        shadow-bias={-0.0006}
        shadow-normalBias={3}
      />
      {/* Previously the only source of night-time shading was flat ambient —
          moonlit trees/cabin/rocks cast no shadows at all. Real moonlight is
          dim but directional, and stylistically a moon-shadow is a big part
          of what makes a "moonlit forest" read as moonlit rather than just
          dark-and-flat. */}
      <directionalLight
        ref={moonLight}
        position={moonPos}
        target-position={SCENE_CENTER}
        color="#aebfe0"
        intensity={moonIntensity}
        castShadow={moonIntensity > 0.03 && night > 0.35}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-left={-900}
        shadow-camera-right={900}
        shadow-camera-top={700}
        shadow-camera-bottom={-700}
        shadow-camera-near={10}
        shadow-camera-far={2000}
        shadow-bias={-0.0006}
        shadow-normalBias={3}
      />
    </>
  )
}
