import { describe, expect, it } from 'vitest'
import { buildGodrayShafts, clipPolygonBelowY, type ClipVertex } from './godrayPlacement'

describe('buildGodrayShafts', () => {
  it('is deterministic for the same seed', () => {
    expect(buildGodrayShafts(1)).toEqual(buildGodrayShafts(1))
  })

  it('spans roughly -100 to 100 degrees', () => {
    const shafts = buildGodrayShafts(1)
    expect(shafts[0].angle).toBe(-100)
    expect(shafts[shafts.length - 1].angle).toBeLessThan(100)
    expect(shafts[shafts.length - 1].angle).toBeGreaterThan(80)
  })

  it('has uneven gaps between shafts, not a uniform fan', () => {
    const shafts = buildGodrayShafts(1)
    const gaps = new Set<number>()
    for (let i = 1; i < shafts.length; i++) {
      gaps.add(Math.round((shafts[i].angle - shafts[i - 1].angle) * 10))
    }
    expect(gaps.size).toBeGreaterThan(shafts.length * 0.5)
  })

  it('every shaft has a positive length and half-width', () => {
    const shafts = buildGodrayShafts(1)
    shafts.forEach((s) => {
      expect(s.length).toBeGreaterThan(0)
      expect(s.halfWidthDeg).toBeGreaterThan(0)
      expect(s.opacity).toBeGreaterThan(0)
    })
  })
})

describe('clipPolygonBelowY', () => {
  const apex: ClipVertex = { x: 0, y: 0, u: 0.5, v: 1 }
  const left: ClipVertex = { x: -10, y: 20, u: 0, v: 0 }
  const right: ClipVertex = { x: 10, y: 20, u: 1, v: 0 }

  it('returns the polygon unchanged when fully above the line', () => {
    const clipped = clipPolygonBelowY([apex, left, right], 100)
    expect(clipped).toEqual([apex, left, right])
  })

  it('returns nothing when fully below the line', () => {
    const clipped = clipPolygonBelowY([apex, left, right], -100)
    expect(clipped).toEqual([])
  })

  it('clips to a smaller triangle when only the base is below the line', () => {
    // Line at y=10 cuts through both apex-left and apex-right edges, midway
    // down the triangle (apex at y=0, base at y=20).
    const clipped = clipPolygonBelowY([apex, left, right], 10)
    expect(clipped.length).toBe(3)
    clipped.forEach((v) => expect(v.y).toBeLessThanOrEqual(10))
    // The two new intersection points should sit at the midpoint UV between
    // apex and each base corner (t=0.5 along an edge that spans y 0..20).
    const interpolated = clipped.filter((v) => v !== apex)
    interpolated.forEach((v) => expect(v.v).toBeCloseTo(0.5, 5))
  })

  it('clips to a quad when one base corner is above and one is below', () => {
    const tiltedRight: ClipVertex = { x: 30, y: 5, u: 1, v: 0 }
    const clipped = clipPolygonBelowY([apex, left, tiltedRight], 10)
    expect(clipped.length).toBe(4)
    clipped.forEach((v) => expect(v.y).toBeLessThanOrEqual(10 + 1e-9))
  })
})
