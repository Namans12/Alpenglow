import { describe, expect, it } from 'vitest'
import { cloudDriftX } from './cloudDrift'

describe('cloudDriftX', () => {
  const puff = { x: 400, y: 120, layer: 'cumulus' as const }

  it('is deterministic for the same puff and time', () => {
    expect(cloudDriftX(puff, 12.5)).toBe(cloudDriftX(puff, 12.5))
  })

  it('is periodic across its own period', () => {
    // Cumulus has a 150s calm-air period, shortened by the shared wind clock.
    const windFactor = 0.55 + 0.2 * 1.45
    const period = 150 / windFactor
    expect(cloudDriftX(puff, 10, 0.2)).toBeCloseTo(cloudDriftX(puff, 10 + period, 0.2), 5)
  })

  it('stays within each layer\'s configured amplitude', () => {
    const layers = ['cirrus', 'cumulus', 'stratus'] as const
    for (const layer of layers) {
      const p = { x: 200, y: 80, layer }
      for (let t = 0; t < 300; t += 11) {
        expect(Math.abs(cloudDriftX(p, t))).toBeLessThanOrEqual(70 + 1e-9)
      }
    }
  })

  it('puffs at different positions drift out of phase with each other', () => {
    const a = { x: 100, y: 50, layer: 'cirrus' as const }
    const b = { x: 900, y: 300, layer: 'cirrus' as const }
    expect(cloudDriftX(a, 5)).not.toBeCloseTo(cloudDriftX(b, 5), 2)
  })

  it('different layers drift at different rates (different amplitude table)', () => {
    const cirrus = { x: 400, y: 120, layer: 'cirrus' as const }
    const stratus = { x: 400, y: 120, layer: 'stratus' as const }
    // Same seed position, different layer — amplitudes differ, so at most
    // times the two drift values won't coincide.
    let differs = 0
    for (let t = 0; t < 100; t += 7) {
      if (Math.abs(cloudDriftX(cirrus, t) - cloudDriftX(stratus, t)) > 1) differs++
    }
    expect(differs).toBeGreaterThan(5)
  })

  it('wind speed changes the travel rate and direction reverses coherently', () => {
    const calm = cloudDriftX(puff, 37, 0)
    const windy = cloudDriftX(puff, 37, 1)
    expect(windy).not.toBeCloseTo(calm, 3)
    expect(cloudDriftX(puff, 37, 0.6, -1)).toBeCloseTo(-cloudDriftX(puff, 37, 0.6, 1), 8)
  })
})
