import { describe, expect, it } from 'vitest'
import { buildRainbowBands, PRIMARY_BAND_COLORS } from './rainbowBands'

describe('buildRainbowBands', () => {
  it('produces one primary and one secondary band per colour', () => {
    const bands = buildRainbowBands(336)
    expect(bands.primary.length).toBe(PRIMARY_BAND_COLORS.length)
    expect(bands.secondary.length).toBe(PRIMARY_BAND_COLORS.length)
  })

  it('primary bands shrink inward (violet innermost, red outermost)', () => {
    const bands = buildRainbowBands(336)
    for (let i = 1; i < bands.primary.length; i++) {
      expect(bands.primary[i].radius).toBeLessThan(bands.primary[i - 1].radius)
    }
    expect(bands.primary[0].color).toBe('#8a2be2')
    expect(bands.primary[bands.primary.length - 1].color).toBe('#e0453a')
  })

  it('secondary bow sits entirely outside the primary bow, in reversed colour order', () => {
    const bands = buildRainbowBands(336)
    const maxPrimary = Math.max(...bands.primary.map((b) => b.radius))
    const minSecondary = Math.min(...bands.secondary.map((b) => b.radius))
    expect(minSecondary).toBeGreaterThan(maxPrimary)
    expect(bands.secondary[0].color).toBe('#e0453a')
    expect(bands.secondary[bands.secondary.length - 1].color).toBe('#8a2be2')
  })

  it('the inner wash sits inside every primary band', () => {
    const bands = buildRainbowBands(336)
    const minPrimary = Math.min(...bands.primary.map((b) => b.radius))
    expect(bands.washRadius).toBeLessThan(minPrimary)
  })

  it('outerRadius covers the full secondary bow including its stroke', () => {
    const bands = buildRainbowBands(336)
    const outermost = bands.secondary[bands.secondary.length - 1]
    expect(bands.outerRadius).toBeCloseTo(outermost.radius + outermost.strokeWidth / 2, 5)
  })

  it('scales linearly with baseRadius', () => {
    const a = buildRainbowBands(100)
    const b = buildRainbowBands(200)
    expect(b.primary[0].radius).toBeCloseTo(a.primary[0].radius * 2, 5)
    expect(b.outerRadius).toBeCloseTo(a.outerRadius * 2, 5)
  })
})
