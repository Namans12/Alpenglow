import { describe, expect, it } from 'vitest'
import { decodeWmo, WMO_CODES, type PrecipKind } from './wmo'

describe('decodeWmo', () => {
  it('covers every WMO code Open-Meteo can emit', () => {
    const expected = [
      0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81,
      82, 85, 86, 95, 96, 99,
    ]
    expect([...WMO_CODES].sort((a, b) => a - b)).toEqual(expected)
  })

  it('separates snow from rain instead of ordering codes by severity', () => {
    // The old `code >= 61 ? rain` ladder classified every snowfall as rain.
    for (const code of [71, 73, 75, 85, 86]) {
      expect(decodeWmo(code).kind).toBe<PrecipKind>('snow')
    }
    expect(decodeWmo(77).kind).toBe<PrecipKind>('snowGrains')
    for (const code of [61, 63, 65, 80, 81, 82]) {
      expect(decodeWmo(code).kind).toBe<PrecipKind>('rain')
    }
    for (const code of [51, 53, 55, 56, 57]) {
      expect(decodeWmo(code).kind).toBe<PrecipKind>('drizzle')
    }
  })

  it('marks showers and thunderstorms convective, and stratiform precip not', () => {
    for (const code of [80, 81, 82, 85, 86, 95, 96, 99]) {
      expect(decodeWmo(code).convective).toBe(true)
    }
    // Drizzle, steady rain and steady snow all fall from a flat closed deck.
    for (const code of [51, 55, 61, 65, 71, 75, 77]) {
      expect(decodeWmo(code).convective).toBe(false)
    }
  })

  it('flags freezing precipitation', () => {
    for (const code of [56, 57, 66, 67]) expect(decodeWmo(code).freezing).toBe(true)
    for (const code of [51, 61, 71]) expect(decodeWmo(code).freezing).toBe(false)
  })

  it('flags fog and rime fog separately', () => {
    expect(decodeWmo(45)).toMatchObject({ fog: true, rime: false })
    expect(decodeWmo(48)).toMatchObject({ fog: true, rime: true })
  })

  it('enables thunder for all storm codes, not just the hail variants', () => {
    // 96/99 are Central-Europe only — gating lightning on them silences
    // every thunderstorm elsewhere on Earth.
    for (const code of [95, 96, 99]) expect(decodeWmo(code).thunder).toBe(true)
    expect(decodeWmo(95).hail).toBe(false)
    expect(decodeWmo(96).hail).toBe(true)
    expect(decodeWmo(99).hail).toBe(true)
  })

  it('increases base intensity within each precipitation family', () => {
    expect(decodeWmo(51).baseIntensity).toBeLessThan(decodeWmo(55).baseIntensity)
    expect(decodeWmo(61).baseIntensity).toBeLessThan(decodeWmo(65).baseIntensity)
    expect(decodeWmo(71).baseIntensity).toBeLessThan(decodeWmo(75).baseIntensity)
    expect(decodeWmo(80).baseIntensity).toBeLessThan(decodeWmo(82).baseIntensity)
  })

  it('implies broken cover for convective codes and solid cover for stratiform', () => {
    // A sunlit shower is only possible if showers keep gaps in the deck.
    expect(decodeWmo(80).impliedCover).toBeLessThan(decodeWmo(61).impliedCover)
    expect(decodeWmo(3).impliedCover).toBeGreaterThan(0.9)
    expect(decodeWmo(0).impliedCover).toBeLessThan(0.1)
  })

  it('degrades unknown, missing and non-finite codes to a neutral condition', () => {
    for (const input of [undefined, null, NaN, 4, 123, -7]) {
      const c = decodeWmo(input as number)
      expect(c.kind).toBe<PrecipKind>('none')
      expect(c.code).toBe(-1)
      expect(c.thunder).toBe(false)
    }
  })
})
