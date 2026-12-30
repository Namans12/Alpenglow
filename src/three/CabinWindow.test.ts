import { describe, expect, it } from 'vitest'
import { windowMoisture } from './CabinWindow'

const clear = { cloudDensity: 0, rainIntensity: 0, windSpeed: 0, storm: false, temperatureC: 20 }
describe('window surface response', () => {
  it('keeps warm dry glass clear and increases diffusion in rain, cold and fog', () => {
    expect(windowMoisture(clear)).toEqual({ rain: 0, condensation: 0 })
    expect(windowMoisture({ ...clear, rainIntensity: 1 }).condensation).toBeGreaterThan(0)
    expect(windowMoisture({ ...clear, temperatureC: -5, fogDensity: 1 }).condensation).toBeGreaterThan(0.6)
  })
  it('bounds malformed channels without sending NaN to materials', () => {
    expect(windowMoisture({ ...clear, rainIntensity: Infinity, fogDensity: NaN })).toEqual({ rain: 0, condensation: 0 })
    expect(windowMoisture({ ...clear, rainIntensity: 10, fogDensity: 10, temperatureC: -100 }).condensation).toBe(1)
  })
})
