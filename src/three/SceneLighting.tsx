import { useMemo } from 'react'
import * as THREE from 'three'
import { lerpHex } from '../core/palette'
import { hexToRgb } from '../webgl/terrainProfile'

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
}: SceneLightingProps) {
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

  const sunIntensity = sunVisible ? 0.4 + lightIntensity * 2.6 : 0
  const moonIntensity = moonVisible ? moonIllumination * 0.5 : 0
  const ambient = hexToRgb(ambientHex)
  // The ground-bounce half darkens further at night than the sky half does —
  // real bounce light off grass/dirt all but disappears once direct light is
  // gone, while the sky above still carries a little residual glow.
  const groundBounce = hexToRgb(lerpHex(groundHex, '#000000', Math.min(1, night * 0.7)))
  const ambientIntensity = 0.25 + lightIntensity * 0.5 + night * 0.08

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
        position={sunPos}
        target-position={SCENE_CENTER}
        color="#fff4e0"
        intensity={sunIntensity}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-900}
        shadow-camera-right={900}
        shadow-camera-top={700}
        shadow-camera-bottom={-700}
        shadow-camera-near={10}
        shadow-camera-far={2000}
      />
      {/* Previously the only source of night-time shading was flat ambient —
          moonlit trees/cabin/rocks cast no shadows at all. Real moonlight is
          dim but directional, and stylistically a moon-shadow is a big part
          of what makes a "moonlit forest" read as moonlit rather than just
          dark-and-flat. */}
      <directionalLight
        position={moonPos}
        target-position={SCENE_CENTER}
        color="#aebfe0"
        intensity={moonIntensity}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-900}
        shadow-camera-right={900}
        shadow-camera-top={700}
        shadow-camera-bottom={-700}
        shadow-camera-near={10}
        shadow-camera-far={2000}
      />
    </>
  )
}
