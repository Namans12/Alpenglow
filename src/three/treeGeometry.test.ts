import { describe, expect, it } from 'vitest'
import { buildBoughSnow, buildConiferGeometry } from './treeGeometry'

describe('conifer bough geometry', () => {
  it('reduces distant foliage cost while retaining nonempty crowns', () => {
    const near = buildConiferGeometry('spire'), far = buildConiferGeometry('spire', 'far')
    expect(far.getAttribute('position').count).toBeGreaterThan(0)
    expect(far.getAttribute('position').count).toBeLessThan(near.getAttribute('position').count * 0.6)
    near.dispose(); far.dispose()
  })
  it('generates distinct, deterministic crowns with finite normals', () => {
    const spire = buildConiferGeometry('spire'), bushy = buildConiferGeometry('bushy')
    const repeat = buildConiferGeometry('spire')
    expect(spire.getAttribute('position').array).toEqual(repeat.getAttribute('position').array)
    expect(spire.getAttribute('position').count).not.toBe(bushy.getAttribute('position').count)
    for (const geo of [spire, bushy]) {
      expect(Array.from(geo.getAttribute('normal').array).every(Number.isFinite)).toBe(true)
      const snow = buildBoughSnow(geo)
      expect(snow.getAttribute('position').count).toBeGreaterThan(0)
      expect(snow.getAttribute('position').count).toBeLessThanOrEqual(geo.getAttribute('position').count)
      snow.dispose()
      geo.dispose()
    }
    repeat.dispose()
  })
})
