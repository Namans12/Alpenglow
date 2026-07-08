import { describe, expect, it } from 'vitest'
import { clampLat, solarPosition } from './sun'

const at = (month: number, day: number, hour: number) =>
  new Date(2026, month, day, hour, 0, 0)

describe('solarPosition', () => {
  it('peaks near 85° at local noon on the summer solstice at 28°N', () => {
    const { elevationDeg } = solarPosition(at(5, 21, 12), 28)
    expect(elevationDeg).toBeGreaterThan(82)
    expect(elevationDeg).toBeLessThan(88)
  })

  it('is low (~38°) at local noon on the winter solstice at 28°N', () => {
    const { elevationDeg } = solarPosition(at(11, 21, 12), 28)
    expect(elevationDeg).toBeGreaterThan(35)
    expect(elevationDeg).toBeLessThan(42)
  })

  it('is below the horizon at local midnight in every season', () => {
    expect(solarPosition(at(5, 21, 0), 28).elevationDeg).toBeLessThan(0)
    expect(solarPosition(at(11, 21, 0), 28).elevationDeg).toBeLessThan(0)
  })

  it('rises through the morning', () => {
    const e8 = solarPosition(at(3, 10, 8), 28).elevationDeg
    const e11 = solarPosition(at(3, 10, 11), 28).elevationDeg
    expect(e11).toBeGreaterThan(e8)
  })

  it('reports hour angle 0 at local noon, negative in the morning', () => {
    expect(solarPosition(at(3, 10, 12), 28).hourAngleDeg).toBe(0)
    expect(solarPosition(at(3, 10, 9), 28).hourAngleDeg).toBe(-45)
  })

  it('clamps latitude to ±66', () => {
    expect(clampLat(89)).toBe(66)
    expect(clampLat(-89)).toBe(-66)
    expect(clampLat(28)).toBe(28)
  })
})
