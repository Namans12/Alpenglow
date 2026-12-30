import { describe, expect, it } from 'vitest'
import { cloudLightLevels } from './cloudLighting'
const weather = { cloudDensity: 0, rainIntensity: 0, windSpeed: 0, storm: false }
describe('cloud illumination', () => {
  it('fades white daylight through twilight and warms low-sun clouds', () => {
    const noon = cloudLightLevels(weather, 50, 0, 0, 0)
    const sunset = cloudLightLevels(weather, 0, 0, 0, 0)
    const twilight = cloudLightLevels(weather, -6, 0, 0, 0.2)
    expect(sunset.daylight).toBeLessThan(noon.daylight)
    expect(twilight.daylight).toBeLessThan(sunset.daylight)
    expect(sunset.warmth).toBeGreaterThan(noon.warmth)
    expect(cloudLightLevels(weather, -20, 40, 1, 1).warmth).toBe(0)
  })
  it('removes direct light from sources below the horizon', () => {
    expect(cloudLightLevels(weather, -10, -5, 1, 1)).toMatchObject({ sun: 0, moon: 0 })
  })
  it('dims moonlight with lunar phase and retains cool night fill', () => {
    expect(cloudLightLevels(weather, -20, 40, 0, 1)).toMatchObject({ moon: 0, daylight: 0 })
    expect(cloudLightLevels(weather, -20, 40, 0.5, 1).moon).toBe(0.5)
    expect(cloudLightLevels(weather, -20, 40, 1, 1).moon).toBe(1)
  })
  it('attenuates direct light through fog and dense overcast', () => {
    const clear = cloudLightLevels(weather, 40, 40, 1, 1)
    const fog = cloudLightLevels({ ...weather, fogDensity: 1 }, 40, 40, 1, 1)
    expect(fog.sun).toBeLessThan(clear.sun)
    expect(fog.moon).toBeLessThan(clear.moon)
    expect(cloudLightLevels({ ...weather, cloudDensity: 1 }, 40, 40, 1, 1).sun).toBe(0)
  })
  it('bounds malformed optional observations before GPU upload', () => {
    const values = cloudLightLevels({ ...weather, directFrac: NaN, rainIntensity: Infinity }, NaN, NaN, NaN, NaN)
    for (const value of Object.values(values)) {
      expect(Number.isFinite(value)).toBe(true)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
    }
  })
})
