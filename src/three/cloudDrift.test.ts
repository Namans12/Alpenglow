import { describe, expect, it } from 'vitest'
import { cloudDriftX } from './cloudDrift'

describe('cloudDriftX', () => {
  const puff = { x: 400, y: 120, layer: 'cumulus' as const }

  it('is deterministic for the same puff and time', () => {
    expect(cloudDriftX(puff, 12.5)).toBe(cloudDriftX(puff, 12.5))
  })

  it('is periodic across its own period', () => {
    // cumulus period is 150s per the layer table.
    expect(cloudDriftX(puff, 10)).toBeCloseTo(cloudDriftX(puff, 160), 5)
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
})
