import { describe, expect, it } from 'vitest'
import { mulberry32 } from './prng'
import { weatherAt } from './weather'

describe('mulberry32', () => {
  it('is deterministic for a given seed and varies across seeds', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    const seq1 = [a(), a(), a()]
    const seq2 = [b(), b(), b()]
    expect(seq1).toEqual(seq2)
    const c = mulberry32(43)
    expect([c(), c(), c()]).not.toEqual(seq1)
  })

  it('outputs floats in [0, 1)', () => {
    const rng = mulberry32(7)
    for (let i = 0; i < 1000; i++) {
      const v = rng()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
})

describe('weatherAt', () => {
  it('is deterministic — same instant, same weather', () => {
    const d = new Date(2026, 6, 8, 14, 30)
    expect(weatherAt(d)).toEqual(weatherAt(new Date(2026, 6, 8, 14, 30)))
  })

  it('stays in bounds across a month of samples', () => {
    for (let day = 1; day <= 30; day++) {
      for (let hour = 0; hour < 24; hour += 3) {
        const w = weatherAt(new Date(2026, 6, day, hour, 17))
        expect(w.cloudDensity).toBeGreaterThanOrEqual(0)
        expect(w.cloudDensity).toBeLessThanOrEqual(1)
        expect(w.rainIntensity).toBeGreaterThanOrEqual(0)
        expect(w.rainIntensity).toBeLessThanOrEqual(1)
        expect(w.windSpeed).toBeGreaterThanOrEqual(0)
        expect(w.windSpeed).toBeLessThanOrEqual(1)
      }
    }
  })

  it('there is always at least a whisper of wind', () => {
    for (let day = 1; day <= 30; day++) {
      expect(weatherAt(new Date(2026, 6, day, 12, 0)).windSpeed).toBeGreaterThan(0.1)
    }
  })

  it('storms are windier than clear skies', () => {
    // Scan for a storm block and a clear block; compare their winds.
    let stormWind = -1
    let clearWind = -1
    for (let day = 1; day <= 90 && (stormWind < 0 || clearWind < 0); day++) {
      for (let hour = 1; hour < 24; hour += 3) {
        const w = weatherAt(new Date(2026, 3, day, hour, 30))
        if (w.storm && w.rainIntensity > 0.9) stormWind = w.windSpeed
        if (w.cloudDensity < 0.2) clearWind = w.windSpeed
      }
    }
    expect(stormWind).toBeGreaterThan(clearWind)
  })

  it('varies across days (not stuck on one condition)', () => {
    const densities = new Set<string>()
    for (let day = 1; day <= 30; day++) {
      densities.add(weatherAt(new Date(2026, 6, day, 12, 0)).cloudDensity.toFixed(3))
    }
    expect(densities.size).toBeGreaterThan(3)
  })

  it('heavy rain implies clouds', () => {
    // Guard at 0.5 (not lower): during a cross-fade out of a storm into a
    // clear block, moderate rain can coexist with thinning clouds.
    for (let day = 1; day <= 60; day++) {
      const w = weatherAt(new Date(2026, 3, day, 9, 0))
      if (w.rainIntensity > 0.5) expect(w.cloudDensity).toBeGreaterThan(0.5)
    }
  })
})
