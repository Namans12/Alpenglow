import { describe, expect, it } from 'vitest'
import { buildFlowerField, buildGrassField } from './vegetationPlacement'

describe('buildGrassField', () => {
  it('is deterministic for the same seed', () => {
    expect(buildGrassField(4242)).toEqual(buildGrassField(4242))
  })

  it('produces a non-trivial number of blades spread across the width', () => {
    const blades = buildGrassField(4242)
    expect(blades.length).toBeGreaterThan(30)
    const xs = blades.map((b) => b.x)
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(1300)
  })

  it('keeps every blade clear of the cabin footprint', () => {
    const blades = buildGrassField(4242)
    for (const b of blades) {
      const insideCabinBox = b.x >= 220 && b.x <= 570 && b.y >= 680 && b.y <= 900
      expect(insideCabinBox).toBe(false)
    }
  })

  it('varies each blade\'s out-of-plane tilt, not just its screen-plane bend', () => {
    const blades = buildGrassField(4242)
    const tilts = new Set(blades.map((b) => b.tiltDeg))
    expect(tilts.size).toBeGreaterThan(10)
    blades.forEach((b) => expect(Math.abs(b.tiltDeg)).toBeLessThanOrEqual(25))
  })

  it('varies cluster density instead of a uniform count everywhere', () => {
    const blades = buildGrassField(4242)
    const counts = new Map<number, number>()
    for (const b of blades) {
      const bucket = Math.round(b.x / 100)
      counts.set(bucket, (counts.get(bucket) ?? 0) + 1)
    }
    const values = [...counts.values()]
    expect(Math.max(...values)).toBeGreaterThan(Math.min(...values))
  })
})

describe('buildFlowerField', () => {
  it('is deterministic for the same seed', () => {
    expect(buildFlowerField(7777)).toEqual(buildFlowerField(7777))
  })

  it('produces the requested count, avoiding the cabin footprint', () => {
    const flowers = buildFlowerField(7777, 34)
    expect(flowers.length).toBeGreaterThan(20)
    for (const f of flowers) {
      const insideCabinBox = f.x >= 220 && f.x <= 570 && f.y >= 680 && f.y <= 900
      expect(insideCabinBox).toBe(false)
    }
  })

  it('includes both species', () => {
    const flowers = buildFlowerField(7777, 40)
    expect(flowers.some((f) => f.species === 0)).toBe(true)
    expect(flowers.some((f) => f.species === 1)).toBe(true)
  })

  it('is not one-to-one with grass placement (independent scatter)', () => {
    const grass = buildGrassField(4242)
    const flowers = buildFlowerField(7777)
    const grassPositions = new Set(grass.map((b) => `${Math.round(b.x)},${Math.round(b.y)}`))
    const overlap = flowers.filter((f) => grassPositions.has(`${Math.round(f.x)},${Math.round(f.y)}`))
    expect(overlap.length).toBe(0)
  })
})
