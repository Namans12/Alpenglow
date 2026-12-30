// Pure mapping from the app's real SceneState onto the WebGL renderer's
// uniform values. Kept separate from the renderer itself so the mapping
// logic (units, ranges, clamping) is testable without a GL context.

import {
  buildTerrainProfile,
  hexToRgb,
  packTerrainProfile,
  ridgeVertices,
  type CabinPatch,
  type ForestPatch,
} from './terrainProfile'
import { FAR_RANGE_PATH, FOOTHILLS_PATH, LAKE_Y, MID_RANGE_PATH } from '../layers/geometry'
import { BACK_ROW, MID_ROW, NEAR_ROW } from '../layers/Forest'
import { lerpHex, type ScenePalette } from '../core/palette'
import { unit } from '../core/lightTransport'

export const CANVAS_W = 1600
export const CANVAS_H = 900
export const PROFILE_SAMPLES = 256

// The cabin's screen footprint, matching House.tsx's `translate(268 763)`
// group and the x-extent of its wall/roof polygons.
const CABIN_X0 = 244
const CABIN_X1 = 520

export interface SceneUniforms {
  sunElevationRad: number
  /**
   * 0..1, in the SHADER's y-up UV convention (1 = top of frame), NOT the
   * app's own y-down screen-fraction convention that scene.sun.x/y use
   * everywhere else (SVG draws at `sun.y * 900`, y-down). The vertex
   * shader's fullscreen-triangle trick produces v_uv.y = 1 at the top of the
   * frame and 0 at the bottom (standard NDC), so anything computed in the
   * app's own convention has to be flipped (`1 - value`) before it means the
   * same screen position inside the shader.
   */
  sunX: number
  sunY: number
  wind: number
  haze: number
  rain: number
  fog: number
  moonX: number
  moonY: number
  moonStrength: number
  directLight: number
  cloudCover: number
  /** Also y-up-converted — see sunY. */
  horizonV: number
  terrainProfile: Float32Array
  profileSamples: number
}

/**
 * `sunElevationDeg`: real solar elevation in degrees.
 * `sunX`/`sunY`: the app's own y-down screen-fraction position (scene.sun.x /
 * scene.sun.y, the same values the SVG <Sun> draws at) — converted to the
 * shader's y-up convention here, once, so every caller can keep passing the
 * ordinary app-side value without needing to know the shader flips it.
 * `windSpeed`/`hazeAmount`: already-normalised 0..1 scene channels.
 * `windowsLit`: drives the cabin's warm reflected glow.
 */
export function buildSceneUniforms(params: {
  sunElevationDeg: number
  sunX: number
  sunY: number
  windSpeed: number
  hazeAmount: number
  rainIntensity?: number
  fogAmount?: number
  moonX?: number
  moonY?: number
  moonStrength?: number
  directLight?: number
  cloudCover?: number
  palette: ScenePalette
  windowsLit: boolean
}): SceneUniforms {
  const {
    sunElevationDeg,
    sunX,
    sunY,
    windSpeed,
    hazeAmount,
    rainIntensity = 0,
    fogAmount = 0,
    moonX = 0.5,
    moonY = 0.5,
    moonStrength = 0,
    directLight = 1,
    cloudCover = 0,
    palette,
    windowsLit,
  } = params

  const cabin: CabinPatch = {
    x0: CABIN_X0,
    x1: CABIN_X1,
    wallColor: hexToRgb('#a67f4a'),
    roofColor: hexToRgb('#4c3a2c'),
    roofFraction: 0.4,
    glowColor: hexToRgb('#ffd27a'),
    glow: windowsLit ? 1 : 0,
  }

  // The near-shore treeline sits closer to the water than any mountain range
  // — its own reflection is what the lake directly shows at those columns,
  // not whatever peak happens to reach higher on screen (see
  // terrainProfile.ts's forestCanopyTopAt). Without this the water reflected
  // a mountain-only silhouette with no trace of the forest actually standing
  // at its edge.
  const forest: ForestPatch = {
    trees: [...BACK_ROW, ...MID_ROW, ...NEAR_ROW],
    color: hexToRgb(lerpHex(palette.ramp[3], '#0a1208', 0.15)),
  }

  const profile = buildTerrainProfile(
    [
      { vertices: ridgeVertices(FAR_RANGE_PATH, LAKE_Y), color: hexToRgb(palette.ramp[0]) },
      { vertices: ridgeVertices(MID_RANGE_PATH, LAKE_Y), color: hexToRgb(palette.ramp[2]) },
      { vertices: ridgeVertices(FOOTHILLS_PATH, LAKE_Y), color: hexToRgb(palette.ramp[3]) },
    ],
    { canvasWidth: CANVAS_W, canvasHeight: CANVAS_H, lakeY: LAKE_Y, samples: PROFILE_SAMPLES, cabin, forest },
  )

  return {
    sunElevationRad: (sunElevationDeg * Math.PI) / 180,
    sunX,
    sunY: 1 - sunY,
    wind: Math.max(0, Math.min(1, windSpeed)),
    haze: Math.max(0, Math.min(1, hazeAmount)),
    rain: Math.max(0, Math.min(1, rainIntensity ?? 0)),
    fog: Math.max(0, Math.min(1, fogAmount ?? 0)),
    moonX: unit(moonX, 0.5),
    moonY: 1 - unit(moonY, 0.5),
    moonStrength: unit(moonStrength),
    directLight: unit(directLight),
    cloudCover: unit(cloudCover),
    horizonV: 1 - LAKE_Y / CANVAS_H,
    terrainProfile: packTerrainProfile(profile),
    profileSamples: profile.length,
  }
}
