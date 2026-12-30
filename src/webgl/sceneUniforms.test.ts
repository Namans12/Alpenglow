import { describe, expect, it } from 'vitest'
import { scenePalette } from '../core/palette'
import { buildSceneUniforms, CANVAS_H, CANVAS_W, PROFILE_SAMPLES } from './sceneUniforms'

const palette = scenePalette(20)

describe('buildSceneUniforms', () => {
  it('converts elevation to radians and passes sunX through, flipping sunY to y-up', () => {
    const u = buildSceneUniforms({
      sunElevationDeg: 90,
      sunX: 0.5,
      sunY: 0.1,
      windSpeed: 0.4,
      hazeAmount: 0.2,
      rainIntensity: 0.3,
      fogAmount: 0.4,
      palette,
      windowsLit: false,
    })
    expect(u.sunElevationRad).toBeCloseTo(Math.PI / 2, 5)
    expect(u.sunX).toBe(0.5)
    // sunX has no up/down sense so it passes through unchanged; sunY does,
    // and the shader's fullscreen-triangle trick is y-up (1 = top) while the
    // app's own scene.sun.y (matching where the SVG <Sun> draws) is y-down —
    // so a sun near the TOP of the frame (small y-down value) must arrive at
    // the shader as a value near 1, not near 0.
    expect(u.sunY).toBeCloseTo(0.9, 5)
  })

  it('a sun near the bottom of the frame (y-down) flips to near 0 (y-up)', () => {
    const u = buildSceneUniforms({
      sunElevationDeg: -5,
      sunX: 0.5,
      sunY: 0.95,
      windSpeed: 0.2,
      hazeAmount: 0.1,
      palette,
      windowsLit: false,
    })
    expect(u.sunY).toBeCloseTo(0.05, 5)
  })

  it('clamps wind and haze into 0..1 even if given out-of-range values', () => {
    const u = buildSceneUniforms({
      sunElevationDeg: 10,
      sunX: 0.5,
      sunY: 0.3,
      windSpeed: 1.5,
      hazeAmount: -0.3,
      palette,
      windowsLit: false,
    })
    expect(u.wind).toBe(1)
    expect(u.haze).toBe(0)
  })

  it('clamps rain and fog into 0..1', () => {
    const u = buildSceneUniforms({
      sunElevationDeg: 10,
      sunX: 0.5,
      sunY: 0.3,
      windSpeed: 0.2,
      hazeAmount: 0.1,
      rainIntensity: 2,
      fogAmount: -1,
      palette,
      windowsLit: false,
    })
    expect(u.rain).toBe(1)
    expect(u.fog).toBe(0)
  })

  it('derives the horizon from the shared LAKE_Y constant, flipped to y-up', () => {
    const u = buildSceneUniforms({
      sunElevationDeg: 10,
      sunX: 0.5,
      sunY: 0.3,
      windSpeed: 0.2,
      hazeAmount: 0.1,
      palette,
      windowsLit: false,
    })
    // LAKE_Y=700 out of 900 is y-down (78% of the way DOWN from the top).
    // The shader's y-up UV has 1 at the top, so the same physical line sits
    // at 1 - 700/900 there — passing 700/900 unconverted would put the
    // sky/water boundary at the wrong end of the frame entirely.
    expect(u.horizonV).toBeCloseTo(1 - 700 / CANVAS_H, 5)
  })

  it('packs exactly PROFILE_SAMPLES terrain samples at 4 floats each', () => {
    const u = buildSceneUniforms({
      sunElevationDeg: 10,
      sunX: 0.5,
      sunY: 0.3,
      windSpeed: 0.2,
      hazeAmount: 0.1,
      palette,
      windowsLit: false,
    })
    expect(u.profileSamples).toBe(PROFILE_SAMPLES)
    expect(u.terrainProfile.length).toBe(PROFILE_SAMPLES * 4)
  })

  it('is deterministic for identical inputs', () => {
    const params = {
      sunElevationDeg: 10,
      sunX: 0.5,
      sunY: 0.3,
      windSpeed: 0.2,
      hazeAmount: 0.1,
      palette,
      windowsLit: true,
    }
    expect(buildSceneUniforms(params).terrainProfile).toEqual(
      buildSceneUniforms(params).terrainProfile,
    )
  })

  it('changes the terrain profile when the cabin lights turn on', () => {
    const params = {
      sunElevationDeg: -10,
      sunX: 0.5,
      sunY: 0.9,
      windSpeed: 0.2,
      hazeAmount: 0.1,
      palette,
    }
    const unlit = buildSceneUniforms({ ...params, windowsLit: false }).terrainProfile
    const lit = buildSceneUniforms({ ...params, windowsLit: true }).terrainProfile
    expect(lit).not.toEqual(unlit)
  })

  it('reacts to a different palette (different mountain colours reflected)', () => {
    const params = {
      sunElevationDeg: 10,
      sunX: 0.5,
      sunY: 0.3,
      windSpeed: 0.2,
      hazeAmount: 0.1,
      windowsLit: false,
    }
    const noon = buildSceneUniforms({ ...params, palette: scenePalette(80) }).terrainProfile
    const night = buildSceneUniforms({ ...params, palette: scenePalette(-60) }).terrainProfile
    expect(noon).not.toEqual(night)
  })

  it('exposes the canvas dimensions the profile was built against', () => {
    expect(CANVAS_W).toBe(1600)
    expect(CANVAS_H).toBe(900)
  })
})
