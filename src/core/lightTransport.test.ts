import { describe, expect, it } from 'vitest'
import { directTransmission, horizonTransmission, normalizeWeather } from './lightTransport'
import { computeScene } from './scene'

describe('weather and light transport boundaries', () => {
  const base = { cloudDensity: 0, rainIntensity: 0, windSpeed: 0, storm: false }
  it('removes direct beams under solid overcast and respects measured sun breaks', () => {
    expect(directTransmission({ ...base, cloudDensity: 1 })).toBe(0)
    expect(directTransmission({ ...base, cloudDensity: 1, directFrac: 0.4 })).toBe(0.4)
    expect(directTransmission({ ...base, fogDensity: 1 })).toBeLessThan(0.05)
    expect(horizonTransmission(-3)).toBe(0)
    expect(horizonTransmission(6)).toBe(1)
  })
  it('keeps malformed and extreme weather out of rendering arithmetic', () => {
    const result = normalizeWeather({ ...base, cloudDensity: NaN, windSpeed: Infinity, rainIntensity: -3, snowCover: 5, fogDensity: NaN })
    expect(result).toMatchObject({ cloudDensity: 0, windSpeed: 0, rainIntensity: 0, snowCover: 1, fogDensity: 0 })
  })
  it('keeps all dayparts and polar latitudes finite through weather extremes', () => {
    for (const latitude of [-90, -66, 0, 66, 90]) for (const month of [0, 5, 11]) {
      for (const hour of [0, 6, 12, 18]) for (const amount of [0, 1]) {
        const scene = computeScene(new Date(2026, month, 21, hour), {
          latitude, weather: { ...base, cloudDensity: amount, rainIntensity: amount, fogDensity: amount, windSpeed: amount },
        })
        for (const body of [scene.sun, scene.moon]) {
          expect(Number.isFinite(body.elevationDeg)).toBe(true)
          expect(body.x).toBeGreaterThanOrEqual(0)
          expect(body.x).toBeLessThanOrEqual(1)
        }
        expect(Number.isFinite(scene.starOpacity)).toBe(true)
        if (amount === 1) expect(scene.glitter).toBeNull()
      }
    }
  })
})
