import { describe, expect, it } from 'vitest'
import { CLOUD_DECKS, cloudDensityField, generateCloudTextures } from './cloudDensity'

describe('cloud density', () => {
  it.each(CLOUD_DECKS)('%s has bounded density and transparent card borders', deck => {
    const field = cloudDensityField(deck, 0)
    let mass = 0
    for (let y = 0; y <= 24; y++) for (let x = 0; x <= 48; x++) {
      const density = field(x / 48, y / 24)
      expect(density).toBeGreaterThanOrEqual(0)
      expect(density).toBeLessThanOrEqual(1)
      if (x === 0 || x === 48 || y === 0 || y === 24) expect(density).toBe(0)
      mass += density
    }
    expect(mass).toBeGreaterThan(10)
  })
  it('keeps cumulus noise inside the mass, not scattered across empty sky', () => {
    for (let variant = 0; variant < 3; variant++) {
      const field = cloudDensityField('cumulus', variant)
      for (let x = 0; x <= 50; x++) {
        expect(field(x / 50, 0.10)).toBe(0)
        expect(field(x / 50, 0.95)).toBe(0)
      }
    }
  })
  it('is deterministic but has distinct silhouette variants', () => {
    const values = (variant: number) => {
      const field = cloudDensityField('cumulus', variant)
      return Array.from({ length: 30 }, (_, i) => field(i / 30, 0.60))
    }
    expect(values(0)).toEqual(values(0))
    expect(values(0)).not.toEqual(values(1))
  })
  it('packs nine normal/thickness maps and yields small cooperative chunks', () => {
    const generator = generateCloudTextures(32, 16)
    let step = generator.next(), yields = 0
    while (!step.done) { yields++; step = generator.next() }
    expect(yields).toBeGreaterThan(60)
    expect(step.value).toHaveLength(9)
    for (const texture of step.value) {
      expect(texture.data).toHaveLength(32 * 16 * 4)
      expect(texture.data.some((v, i) => i % 4 === 3 && v > 0)).toBe(true)
      for (let i = 0; i < texture.data.length; i += 4) {
        const normal = Array.from(texture.data.slice(i, i + 3), v => v / 255 * 2 - 1)
        expect(Math.hypot(...normal)).toBeCloseTo(1, 1)
      }
    }
  })
})
