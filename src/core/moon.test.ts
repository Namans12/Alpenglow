import { describe, expect, it } from 'vitest'
import { moonPhase, moonState } from './moon'

describe('moonPhase', () => {
  it('is ~new on 2024-01-11 (documented new moon)', () => {
    const p = moonPhase(new Date(Date.UTC(2024, 0, 11, 12, 0)))
    expect(Math.min(p, 1 - p)).toBeLessThan(0.05)
  })

  it('is ~full on 2024-01-25 (documented full moon)', () => {
    const p = moonPhase(new Date(Date.UTC(2024, 0, 25, 18, 0)))
    expect(Math.abs(p - 0.5)).toBeLessThan(0.05)
  })

  it('stays in [0, 1)', () => {
    for (let d = 0; d < 60; d++) {
      const p = moonPhase(new Date(2026, 0, 1 + d, 21, 0))
      expect(p).toBeGreaterThanOrEqual(0)
      expect(p).toBeLessThan(1)
    }
  })
})

describe('moonState', () => {
  it('full moon is nearly fully illuminated, new moon nearly dark', () => {
    const full = moonState(new Date(Date.UTC(2024, 0, 25, 18, 0)), 28)
    const nw = moonState(new Date(Date.UTC(2024, 0, 11, 12, 0)), 28)
    expect(full.illumination).toBeGreaterThan(0.95)
    expect(nw.illumination).toBeLessThan(0.05)
  })

  it('a winter full moon is high in the sky around local midnight', () => {
    // 2024-01-25 was a full moon; check near local midnight the following night
    const { elevationDeg } = moonState(new Date(2024, 0, 26, 0, 30), 28)
    expect(elevationDeg).toBeGreaterThan(30)
  })

  it('the new moon tracks the sun (up at noon, down at midnight)', () => {
    const noon = moonState(new Date(2024, 0, 11, 12, 0), 28)
    const midnight = moonState(new Date(2024, 0, 11, 0, 0), 28)
    expect(noon.elevationDeg).toBeGreaterThan(0)
    expect(midnight.elevationDeg).toBeLessThan(0)
  })
})
