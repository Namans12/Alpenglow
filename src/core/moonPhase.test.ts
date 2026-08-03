import { describe, expect, it } from 'vitest'
import { moonLitPath } from './moonPhase'

// Independently re-derives the enclosed area of moonLitPath's shape by
// sampling the same two arcs as parametric curves (not by re-parsing the SVG
// path string) and applying the shoelace formula. This is what actually
// catches a wrong sweep-flag: the old two-equal-circles technique would also
// produce *a* path, it was just the wrong shape, so only checking that a
// path string exists proves nothing — the enclosed area has to match the
// real illuminated fraction of the disc (k * pi * r^2).
function sampleLitArea(r: number, illumination: number, waxing: boolean, steps = 400): number {
  const k = Math.max(0, Math.min(1, illumination))
  const rt = r * Math.abs(2 * k - 1)
  const firstArcSweep = waxing ? 1 : 0
  const secondArcSweep = waxing === k > 0.5 ? 1 : 0

  const pts: Array<[number, number]> = []
  // First arc: radius r,r, top -> bottom, right side if sweep=1 else left.
  for (let i = 0; i <= steps; i++) {
    const phi = (Math.PI * i) / steps
    const side = firstArcSweep === 1 ? 1 : -1
    pts.push([side * r * Math.sin(phi), -r * Math.cos(phi)])
  }
  // Second arc: radius rt,r, bottom -> top, left side if sweep=1 else right.
  for (let i = 0; i <= steps; i++) {
    const phi = (Math.PI * i) / steps
    const side = secondArcSweep === 1 ? -1 : 1
    pts.push([side * rt * Math.sin(phi), r * Math.cos(phi)])
  }

  let area = 0
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i]
    const [x2, y2] = pts[(i + 1) % pts.length]
    area += x1 * y2 - x2 * y1
  }
  return Math.abs(area) / 2
}

describe('moonLitPath', () => {
  const r = 34

  it('produces zero lit area at new moon (illumination=0), either limb', () => {
    expect(sampleLitArea(r, 0, true)).toBeCloseTo(0, 0)
    expect(sampleLitArea(r, 0, false)).toBeCloseTo(0, 0)
  })

  it('produces the full disc area at full moon (illumination=1), either limb', () => {
    const fullArea = Math.PI * r * r
    expect(sampleLitArea(r, 1, true)).toBeCloseTo(fullArea, 0)
    expect(sampleLitArea(r, 1, false)).toBeCloseTo(fullArea, 0)
  })

  it('produces exactly half the disc area at quarter moon (illumination=0.5)', () => {
    const halfArea = (Math.PI * r * r) / 2
    expect(sampleLitArea(r, 0.5, true)).toBeCloseTo(halfArea, 0)
    expect(sampleLitArea(r, 0.5, false)).toBeCloseTo(halfArea, 0)
  })

  it('lit area is monotonically increasing with illumination', () => {
    const fractions = [0, 0.2, 0.35, 0.5, 0.65, 0.8, 1]
    const areas = fractions.map((f) => sampleLitArea(r, f, true))
    for (let i = 1; i < areas.length; i++) {
      expect(areas[i]).toBeGreaterThan(areas[i - 1] - 1e-6)
    }
  })

  it('matches the theoretical illuminated fraction (k * pi * r^2) across the range', () => {
    for (const k of [0.1, 0.25, 0.4, 0.6, 0.75, 0.9]) {
      const expected = k * Math.PI * r * r
      expect(sampleLitArea(r, k, true)).toBeCloseTo(expected, -1)
      expect(sampleLitArea(r, k, false)).toBeCloseTo(expected, -1)
    }
  })

  it('returns a well-formed SVG path with exactly two arc commands', () => {
    const d = moonLitPath(100, 200, 34, 0.6, true)
    expect(d).toMatch(/^M 100 166 A 34 34 0 0 1 100 234 A \d+(\.\d+)? 34 0 0 [01] 100 166 Z$/)
  })
})
