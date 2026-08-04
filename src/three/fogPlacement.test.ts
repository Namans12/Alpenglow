import { describe, expect, it } from 'vitest'
import { FOG_BANKS, fogDriftX } from './fogPlacement'

describe('FOG_BANKS', () => {
  it('defines at least two banks near the shoreline', () => {
    expect(FOG_BANKS.length).toBeGreaterThanOrEqual(2)
    FOG_BANKS.forEach((b) => {
      expect(b.y).toBeGreaterThan(600)
      expect(b.y).toBeLessThan(800)
    })
  })

  it('banks are out of phase so they do not drift in lockstep', () => {
    const [a, b] = FOG_BANKS
    expect(a.phase).not.toBe(b.phase)
  })
})

describe('fogDriftX', () => {
  it('stays within the configured amplitude', () => {
    const bank = FOG_BANKS[0]
    for (let t = 0; t < 100; t += 0.7) {
      const x = fogDriftX(bank, t)
      expect(Math.abs(x)).toBeLessThanOrEqual(bank.driftAmp + 1e-9)
    }
  })

  it('is periodic across its drift period', () => {
    const bank = FOG_BANKS[0]
    expect(fogDriftX(bank, 5)).toBeCloseTo(fogDriftX(bank, 5 + bank.driftPeriod), 5)
  })

  it('out-of-phase banks are offset from each other', () => {
    const [a, b] = FOG_BANKS
    const t = a.driftPeriod / 4
    expect(fogDriftX(a, t)).not.toBeCloseTo(fogDriftX(b, t), 2)
  })
})
