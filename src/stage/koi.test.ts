import { describe, expect, it } from 'vitest'
import { KOI, koiAt } from './koi'

describe('the carp in the pond', () => {
  it('keep to open water, never jump, and swim the way they point', () => {
    for (let i = 0; i < KOI; i++) for (let t = 0; t < 3600; t += 7.3) {
      const [x, z, a] = koiAt(i, t), [x1, z1, a1, effort] = koiAt(i, t + 0.1)
      expect(x).toBeGreaterThan(-5.7); expect(x).toBeLessThan(-1); expect(z).toBeGreaterThan(9.3); expect(z).toBeLessThan(15.9)
      expect(Math.hypot(x1 - x, z1 - z)).toBeLessThan(0.05)
      expect(effort).toBeGreaterThanOrEqual(0); expect(effort).toBeLessThanOrEqual(1)
      if (Math.hypot(x1 - x, z1 - z) > 0.004) expect(Math.cos(a1 - a)).toBeGreaterThan(0.9)
    }
  })
})
