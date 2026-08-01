import { describe, expect, it } from 'vitest'
import { mulberry32 } from '../core/prng'
import { buildCloudField, cumulusPath } from './cloudShapes'

describe('cumulusPath', () => {
  it('produces a closed path sitting on a flat base', () => {
    const { d } = cumulusPath(mulberry32(1), 40, 5)
    expect(d.startsWith('M ')).toBe(true)
    expect(d.trim().endsWith('Z')).toBe(true)
    expect(d).toContain('C ')
  })

  it('never repeats a silhouette across seeds', () => {
    // Three hardcoded `d` strings reused across a whole sky is exactly what
    // made the old clouds read as clip art.
    const shapes = new Set(
      Array.from({ length: 40 }, (_, i) => cumulusPath(mulberry32(i + 1), 40, 5).d),
    )
    expect(shapes.size).toBe(40)
  })

  it('emits no NaN for any lobe count', () => {
    for (let lobes = 3; lobes <= 9; lobes++) {
      const { d, width } = cumulusPath(mulberry32(lobes), 36, lobes)
      expect(d).not.toContain('NaN')
      expect(Number.isFinite(width)).toBe(true)
      expect(width).toBeGreaterThan(0)
    }
  })

  it('flattens the silhouette as aspect rises (distant clouds)', () => {
    const topOf = (aspect: number) => {
      const { d } = cumulusPath(mulberry32(9), 40, 5, aspect)
      return Math.min(...[...d.matchAll(/-?\d+\.?\d*\s(-?\d+\.?\d*)/g)].map((m) => Number(m[1])))
    }
    // A bigger aspect divides the lift and squash, so the cloud is shorter.
    expect(topOf(2.5)).toBeGreaterThan(topOf(1))
  })
})

describe('buildCloudField', () => {
  const field = buildCloudField(4211, 9, { baseY: 250 })

  it('is deterministic across calls', () => {
    expect(buildCloudField(4211, 9, { baseY: 250 })).toEqual(field)
  })

  it('shares a near-flat base across the deck', () => {
    // Convective clouds all condense at the same lifting condensation level,
    // so their bases line up. Scattered bases are an instant tell.
    const ys = field.map((c) => c.y)
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(46)
  })

  it('spreads sizes at least 3x across the field', () => {
    const scales = field.map((c) => c.scale)
    expect(Math.max(...scales) / Math.min(...scales)).toBeGreaterThan(3)
  })

  it('gives no two clouds the same lobe-count/flip pair', () => {
    const pairs = field.map((c) => `${c.lobes}:${c.flip}`)
    expect(new Set(pairs).size).toBe(pairs.length)
  })

  it('places clouds with even coverage but irregular spacing', () => {
    const xs = field.map((c) => c.x).sort((a, b) => a - b)
    const gaps = xs.slice(1).map((x, i) => x - xs[i])
    // Even coverage: no huge empty stretch.
    expect(Math.max(...gaps)).toBeLessThan(700)
    // Irregular spacing: gaps must genuinely vary.
    const mean = gaps.reduce((s, g) => s + g, 0) / gaps.length
    const spread = Math.max(...gaps) - Math.min(...gaps)
    expect(spread).toBeGreaterThan(mean * 0.35)
  })

  it('flattens and shrinks distant clouds', () => {
    const near = field.reduce((a, b) => (a.t > b.t ? a : b))
    const far = field.reduce((a, b) => (a.t < b.t ? a : b))
    expect(far.squashY).toBeLessThan(near.squashY)
    expect(far.scale).toBeLessThan(near.scale)
  })
})
