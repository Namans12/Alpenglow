import { describe, expect, it } from 'vitest'
import { clamp, lerpHex, scenePalette, shadeHex } from './palette'

const HEX = /^#[0-9a-f]{6}$/

const channels = (hex: string): number[] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

const allColors = (p: ReturnType<typeof scenePalette>): string[] => [
  ...p.sky,
  p.glow,
  p.haze,
  ...p.ramp,
  p.ambient,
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

describe('scenePalette', () => {
  it('returns valid hex for every color at all elevations', () => {
    for (let e = -90; e <= 90; e += 5) {
      const p = scenePalette(e)
      for (const color of allColors(p)) expect(color).toMatch(HEX)
      expect(p.sky).toHaveLength(4)
      expect(p.ramp).toHaveLength(6)
      expect(p.lightIntensity).toBeGreaterThanOrEqual(0)
      expect(p.lightIntensity).toBeLessThanOrEqual(1)
    }
  })

  it('is continuous — no color jumps between adjacent elevations', () => {
    let prev = scenePalette(-90)
    for (let e = -89.5; e <= 90; e += 0.5) {
      const cur = scenePalette(e)
      const prevColors = allColors(prev)
      const curColors = allColors(cur)
      for (let c = 0; c < prevColors.length; c++) {
        const a = channels(prevColors[c])
        const b = channels(curColors[c])
        for (let ch = 0; ch < 3; ch++) {
          expect(Math.abs(a[ch] - b[ch])).toBeLessThan(14)
        }
      }
      prev = cur
    }
  })

  it('gets brighter from night to noon', () => {
    expect(scenePalette(-90).lightIntensity).toBeLessThan(scenePalette(0).lightIntensity)
    expect(scenePalette(0).lightIntensity).toBeLessThan(scenePalette(90).lightIntensity)
  })

  it('golden hour horizon is warm (red > blue)', () => {
    const [r, , b] = channels(scenePalette(1).sky[3])
    expect(r).toBeGreaterThan(b)
  })

  it('silhouette ramp keeps snow lighter and forest darker than far peaks', () => {
    for (const e of [-30, 0, 30, 75]) {
      const p = scenePalette(e)
      const lum = (hex: string) => channels(hex).reduce((s, v) => s + v, 0)
      expect(lum(p.ramp[1])).toBeGreaterThan(lum(p.ramp[0]))
      expect(lum(p.ramp[3])).toBeLessThan(lum(p.ramp[0]))
    }
  })

  it('daylight forest is green; night forest is near-dark', () => {
    const [rDay, gDay] = channels(scenePalette(60).ramp[3])
    expect(gDay).toBeGreaterThan(rDay)
    const night = channels(scenePalette(-40).ramp[3])
    expect(night.reduce((s, v) => s + v, 0)).toBeLessThan(140)
  })
})
