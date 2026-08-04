import { describe, expect, it } from 'vitest'
import { fbm1D, valueNoise1D } from './noise'

describe('valueNoise1D', () => {
  it('is deterministic for the same seed and x', () => {
    expect(valueNoise1D(7, 3.14)).toBe(valueNoise1D(7, 3.14))
  })

  it('stays within [-1, 1]', () => {
    for (let x = 0; x < 200; x += 0.37) {
      const v = valueNoise1D(1, x)
      expect(v).toBeGreaterThanOrEqual(-1)
      expect(v).toBeLessThanOrEqual(1)
    }
  })

  it('is continuous — small steps in x produce small steps in value', () => {
    let prev = valueNoise1D(3, 0)
    for (let x = 0.01; x < 20; x += 0.01) {
      const v = valueNoise1D(3, x)
      expect(Math.abs(v - prev)).toBeLessThan(0.05)
      prev = v
    }
  })

  it('different seeds produce different sequences', () => {
    const a = Array.from({ length: 20 }, (_, i) => valueNoise1D(1, i * 0.3))
    const b = Array.from({ length: 20 }, (_, i) => valueNoise1D(2, i * 0.3))
    expect(a).not.toEqual(b)
  })
})

describe('fbm1D', () => {
  it('is deterministic', () => {
    expect(fbm1D(5, 12.3)).toBe(fbm1D(5, 12.3))
  })

  it('stays within roughly [-1, 1] regardless of octave count', () => {
    for (const octaves of [1, 2, 4, 6]) {
      for (let x = 0; x < 100; x += 3.1) {
        const v = fbm1D(9, x, octaves)
        expect(v).toBeGreaterThanOrEqual(-1.01)
        expect(v).toBeLessThanOrEqual(1.01)
      }
    }
  })

  it('has no short-period repeat the way a single sine wave would', () => {
    // A pure sine at any frequency f repeats exactly every 2*PI/f. Sample a
    // wide range and confirm no small shift value makes the whole sequence
    // line back up with itself (autocorrelation stays well below 1).
    const samples = Array.from({ length: 400 }, (_, i) => fbm1D(11, i * 0.5))
    for (const shift of [10, 20, 40, 80]) {
      let dot = 0
      let normA = 0
      let normB = 0
      for (let i = 0; i + shift < samples.length; i++) {
        dot += samples[i] * samples[i + shift]
        normA += samples[i] * samples[i]
        normB += samples[i + shift] * samples[i + shift]
      }
      const correlation = dot / Math.sqrt(normA * normB)
      expect(correlation).toBeLessThan(0.9)
    }
  })
})
