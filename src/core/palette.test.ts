import { describe, expect, it } from 'vitest'
import { clamp, lerpHex, shadeHex, skyPalette } from './palette'

const HEX = /^#[0-9a-f]{6}$/

const channels = (hex: string): number[] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

describe('color helpers', () => {
  it('lerpHex interpolates midway', () => {
    expect(lerpHex('#000000', '#ffffff', 0.5)).toBe('#808080')
    expect(lerpHex('#ff0000', '#ff0000', 0.3)).toBe('#ff0000')
  })

  it('shadeHex darkens toward black', () => {
    expect(shadeHex('#ffffff', 0.5)).toBe('#808080')
    expect(shadeHex('#ffffff', 0)).toBe('#000000')
    expect(shadeHex('#ffffff', 2)).toBe('#ffffff')
  })

  it('clamp bounds values', () => {
    expect(clamp(5, 0, 1)).toBe(1)
    expect(clamp(-5, 0, 1)).toBe(0)
    expect(clamp(0.5, 0, 1)).toBe(0.5)
  })
})

describe('skyPalette', () => {
  it('returns valid hex colors at all elevations', () => {
    for (let e = -90; e <= 90; e += 5) {
      const p = skyPalette(e)
      expect(p.top).toMatch(HEX)
      expect(p.mid).toMatch(HEX)
      expect(p.horizon).toMatch(HEX)
      expect(p.ambient).toMatch(HEX)
      expect(p.lightIntensity).toBeGreaterThanOrEqual(0)
      expect(p.lightIntensity).toBeLessThanOrEqual(1)
    }
  })

  it('is continuous — no color jumps between adjacent elevations', () => {
    let prev = skyPalette(-90)
    for (let e = -89.5; e <= 90; e += 0.5) {
      const cur = skyPalette(e)
      for (const key of ['top', 'mid', 'horizon', 'ambient'] as const) {
        const a = channels(prev[key])
        const b = channels(cur[key])
        for (let c = 0; c < 3; c++) {
          expect(Math.abs(a[c] - b[c])).toBeLessThan(14)
        }
      }
      prev = cur
    }
  })

  it('gets brighter from night to noon', () => {
    expect(skyPalette(-90).lightIntensity).toBeLessThan(skyPalette(0).lightIntensity)
    expect(skyPalette(0).lightIntensity).toBeLessThan(skyPalette(90).lightIntensity)
  })

  it('golden hour horizon is warm (red > blue)', () => {
    const [r, , b] = channels(skyPalette(1).horizon)
    expect(r).toBeGreaterThan(b)
  })
})
