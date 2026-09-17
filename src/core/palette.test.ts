import { describe, expect, it } from 'vitest'
import { albedoHex, clamp, lerpHex, scenePalette, shadeHex } from './palette'

const HEX = /^#[0-9a-f]{6}$/

const channels = (hex: string): number[] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

const allColors = (p: ReturnType<typeof scenePalette>): string[] => [
  ...p.sky,
  p.glow,
  p.glowCore,
  p.glowEdge,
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

  // This is the fix for the "cabin walls vanish at night" bug: a palette
  // color authored as a final unlit pixel (night ramp colors are very dark
  // by design) must not stay that dark once it becomes a LIT material's
  // albedo, or the real light's own night-dimming multiplies with it and
  // crushes the result to near-black.
  describe('albedoHex', () => {
    it('floors lightness on a very dark color without touching its hue', () => {
      // A real night ramp value (core/palette.ts KEYFRAMES[-90].ramp[0]).
      const lifted = albedoHex('#262f4d')
      expect(lifted).toMatch(HEX)
      const [lr, lg, lb] = channels(lifted)
      const [dr, dg, db] = channels('#262f4d')
      // Lifted, not darkened further.
      expect(lr + lg + lb).toBeGreaterThan(dr + dg + db)
      // Still recognizably the same (cool, blue-leaning) color — the hue
      // ordering between channels is preserved, only overall lightness
      // moved.
      expect(lb).toBeGreaterThan(lr)
      expect(lb).toBeGreaterThan(lg)
    })

    it('leaves an already-light color unchanged', () => {
      // A noon ramp value (KEYFRAMES[60].ramp[0]) — already well above the
      // floor, so there is nothing to lift.
      expect(albedoHex('#8fb0cf')).toBe('#8fb0cf')
    })

    it('passes pure white and pure black through predictably', () => {
      expect(albedoHex('#ffffff')).toBe('#ffffff')
      // Black has no hue/saturation to preserve — flooring lightness on an
      // achromatic color just produces a neutral gray at the floor.
      expect(albedoHex('#000000', 0.4)).toBe('#666666')
    })

    it('never darkens — output lightness is always >= the requested floor', () => {
      for (const hex of ['#0c111f', '#070b16', '#12182e', '#1c2440']) {
        const [r, g, b] = channels(albedoHex(hex, 0.4))
        // 0.4 lightness on a fully desaturated channel spread is ~102/255;
        // allow generous rounding slack rather than reimplement HSL math here.
        expect(Math.max(r, g, b)).toBeGreaterThanOrEqual(95)
      }
    })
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
      expect(p.sky).toHaveLength(6)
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
    const [r, , b] = channels(scenePalette(1).sky[5])
    expect(r).toBeGreaterThan(b)
  })

  it('sky darkens monotonically from horizon up to zenith at every elevation', () => {
    const lum = (hex: string) => channels(hex).reduce((s, v) => s + v, 0)
    for (let e = -90; e <= 90; e += 5) {
      const { sky } = scenePalette(e)
      for (let i = 0; i < sky.length - 1; i++) {
        expect(lum(sky[i]), `stop ${i} vs ${i + 1} @ ${e}°`).toBeLessThanOrEqual(lum(sky[i + 1]))
      }
    }
  })

  it('splits the bloom: the core stays lighter than the outer edge', () => {
    // At sunset the tight halo is still yellow-white while the dome has gone
    // deep orange — one color cannot serve both.
    const lum = (hex: string) => channels(hex).reduce((s, v) => s + v, 0)
    for (const e of [-6, 0, 6, 15, 60]) {
      const p = scenePalette(e)
      expect(lum(p.glowCore), `${e}°`).toBeGreaterThan(lum(p.glowEdge))
    }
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
