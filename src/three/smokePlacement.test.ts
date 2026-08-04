import { describe, expect, it } from 'vitest'
import { buildSmokePuffs } from './smokePlacement'

describe('buildSmokePuffs', () => {
  it('is deterministic for the same seed', () => {
    expect(buildSmokePuffs(1)).toEqual(buildSmokePuffs(1))
  })

  it('produces the requested count', () => {
    expect(buildSmokePuffs(1, 7)).toHaveLength(7)
  })

  it('puffs do not share a rise phase (no lockstep)', () => {
    const puffs = buildSmokePuffs(1, 20)
    const phases = new Set(puffs.map((p) => p.phase))
    expect(phases.size).toBeGreaterThan(15)
  })

  it('every puff has positive speed, sway, and size multipliers', () => {
    buildSmokePuffs(2, 10).forEach((p) => {
      expect(p.speedMul).toBeGreaterThan(0)
      expect(p.swayAmp).toBeGreaterThan(0)
      expect(p.sizeMul).toBeGreaterThan(0)
    })
  })
})
