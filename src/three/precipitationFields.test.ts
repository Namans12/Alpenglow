import { describe, expect, it } from 'vitest'
import {
  buildHailField,
  buildRainField,
  buildSnowField,
  lightningFlashOpacity,
} from './precipitationFields'

describe('buildRainField', () => {
  it('is deterministic for the same seed', () => {
    expect(buildRainField(1)).toEqual(buildRainField(1))
  })

  it('spreads drops across the full width', () => {
    const drops = buildRainField(1, 100)
    const xs = drops.map((d) => d.x)
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(1400)
  })

  it('drops do not all share the same fall phase (no lockstep)', () => {
    const drops = buildRainField(1, 50)
    const phases = new Set(drops.map((d) => d.phase))
    expect(phases.size).toBeGreaterThan(40)
  })
})

describe('buildSnowField', () => {
  it('is deterministic and varies fall speed per flake', () => {
    expect(buildSnowField(2)).toEqual(buildSnowField(2))
    const flakes = buildSnowField(2, 50)
    const speeds = new Set(flakes.map((f) => f.speedMul))
    expect(speeds.size).toBeGreaterThan(40)
  })
})

describe('buildHailField', () => {
  it('is deterministic', () => {
    expect(buildHailField(3)).toEqual(buildHailField(3))
  })
})

describe('lightningFlashOpacity', () => {
  it('is zero for almost the entire cycle', () => {
    const cycle = 9
    let zeroCount = 0
    const samples = 200
    for (let i = 0; i < samples; i++) {
      const t = (i / samples) * cycle
      if (lightningFlashOpacity(t, cycle) === 0) zeroCount++
    }
    expect(zeroCount).toBeGreaterThan(samples * 0.85)
  })

  it('produces a bright peak near the end of the cycle', () => {
    const cycle = 9
    let peak = 0
    for (let i = 0; i < 400; i++) {
      peak = Math.max(peak, lightningFlashOpacity((i / 400) * cycle, cycle))
    }
    expect(peak).toBeGreaterThan(0.7)
  })

  it('is periodic across cycle boundaries', () => {
    const cycle = 9
    expect(lightningFlashOpacity(2, cycle)).toBeCloseTo(lightningFlashOpacity(2 + cycle, cycle), 5)
  })

  it('phase-offsets shift when the flash occurs', () => {
    const cycle = 9
    const a = lightningFlashOpacity(8.7, cycle, 0)
    const b = lightningFlashOpacity(8.7, cycle, 4.5)
    expect(a).not.toBeCloseTo(b, 2)
  })

  it('never returns a negative or out-of-range value', () => {
    for (let i = 0; i < 100; i++) {
      const v = lightningFlashOpacity(i * 0.37, 9)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
    }
  })
})
