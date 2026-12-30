import { describe, expect, it } from 'vitest'
import { moonName, skyPositions } from './ephemeris'

const utc = (...a: [number, number, number, number, number]) => new Date(Date.UTC(...a))
const near = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180)

describe('moon', () => {
  // Meeus, examples 47.a and 48.a: 1992 April 12, 0h.
  const { moon } = skyPositions(utc(1992, 3, 12, 0, 0), 0, 0)
  it('matches the published position', () => {
    expect(near(moon.raDeg, 134.688)).toBeLessThan(0.15); expect(moon.declinationDeg).toBeCloseTo(13.768, 0); expect(Math.abs(moon.distanceKm - 368410)).toBeLessThan(400)
  })
  it('matches the published lit fraction', () => { expect(moon.illumination).toBeCloseTo(0.6786, 2); expect(Math.abs(moon.phaseAngleDeg - 69.08)).toBeLessThan(0.3) })
  it.each([
    [utc(2024, 0, 11, 11, 57), 0], [utc(2024, 0, 25, 17, 54), 0.5], [utc(2025, 2, 14, 6, 55), 0.5], [utc(2026, 7, 12, 17, 37), 0],
  ])('agrees with the almanac at %s', (d, phase) => expect(near(skyPositions(d, 28, 77).moon.phase * 360, phase * 360)).toBeLessThan(0.5))
  it('tips the crescent with latitude: a boat near the equator, upright further north', () => {
    const d = utc(2026, 2, 21, 13, 30) // young evening crescent
    const low = skyPositions(d, 5, 77).moon, high = skyPositions(d, 60, 10).moon
    expect(low.phase).toBeLessThan(0.2); expect(Math.abs(Math.abs(low.limbDeg) - 180)).toBeLessThan(35); expect(Math.abs(Math.abs(high.limbDeg) - 180)).toBeGreaterThan(Math.abs(Math.abs(low.limbDeg) - 180))
  })
  it('flips between hemispheres', () => {
    const d = utc(2026, 2, 26, 12, 0), n = skyPositions(d, 45, 0).moon, s = skyPositions(d, -45, 0).moon
    expect(near(n.axisDeg, s.axisDeg)).toBeGreaterThan(60)
  })
})
describe('sun', () => {
  it('is overhead near the equator at equinox noon', () => expect(skyPositions(utc(2026, 2, 20, 12, 7), 0, 0).sun.elevationDeg).toBeGreaterThan(89))
  it('sets in Delhi at the published time (28 Dec, 17:33 IST)', () => { const e = skyPositions(utc(2026, 11, 28, 12, 3), 28.61, 77.21).sun.elevationDeg; expect(Math.abs(e + 0.83)).toBeLessThan(0.6) })
})
it('names phases', () => { expect(moonName(0.99)).toBe('New moon'); expect(moonName(0.12)).toBe('Waxing crescent'); expect(moonName(0.5)).toBe('Full moon'); expect(moonName(0.9)).toBe('Waning crescent') })
