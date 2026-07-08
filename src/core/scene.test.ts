import { describe, expect, it } from 'vitest'
import { computeScene } from './scene'

const noonSummer = new Date(2026, 5, 21, 12, 0)
const midnightWinter = new Date(2026, 11, 21, 0, 0)

describe('computeScene', () => {
  it('at summer noon: sun visible and high, no stars, windows dark', () => {
    const s = computeScene(noonSummer)
    expect(s.sun.visible).toBe(true)
    expect(s.sun.elevationDeg).toBeGreaterThan(60)
    expect(s.starOpacity).toBe(0)
    expect(s.flags.windowsLit).toBe(false)
    expect(s.flags.isNight).toBe(false)
  })

  it('at winter midnight: sun gone, stars out, windows lit, night flag set', () => {
    const s = computeScene(midnightWinter)
    expect(s.sun.visible).toBe(false)
    expect(s.starOpacity).toBeGreaterThan(0.2)
    expect(s.flags.windowsLit).toBe(true)
    expect(s.flags.isNight).toBe(true)
  })

  it('keeps screen coordinates within [0, 1]', () => {
    for (let h = 0; h < 24; h++) {
      const s = computeScene(new Date(2026, 2, 15, h, 0))
      for (const body of [s.sun, s.moon]) {
        expect(body.x).toBeGreaterThanOrEqual(0)
        expect(body.x).toBeLessThanOrEqual(1)
        expect(body.y).toBeGreaterThanOrEqual(0)
        expect(body.y).toBeLessThanOrEqual(1)
      }
    }
  })

  it('sun moves left-to-right through the day', () => {
    const morning = computeScene(new Date(2026, 2, 15, 8, 0))
    const evening = computeScene(new Date(2026, 2, 15, 17, 0))
    expect(morning.sun.x).toBeLessThan(0.5)
    expect(evening.sun.x).toBeGreaterThan(0.5)
  })

  it('an injected weather override is used verbatim', () => {
    const weather = { cloudDensity: 1, rainIntensity: 1, storm: true }
    const s = computeScene(noonSummer, { weather })
    expect(s.weather).toEqual(weather)
  })

  it('heavy clouds dim the stars but never erase them completely at night', () => {
    const overcast = computeScene(midnightWinter, {
      weather: { cloudDensity: 1, rainIntensity: 0, storm: false },
    })
    const clear = computeScene(midnightWinter, {
      weather: { cloudDensity: 0, rainIntensity: 0, storm: false },
    })
    expect(overcast.starOpacity).toBeLessThan(clear.starOpacity)
    expect(overcast.starOpacity).toBeGreaterThan(0.1)
  })

  it('fireflies need a dark, rain-free sky', () => {
    const dry = computeScene(midnightWinter, {
      weather: { cloudDensity: 0.2, rainIntensity: 0, storm: false },
    })
    const wet = computeScene(midnightWinter, {
      weather: { cloudDensity: 1, rainIntensity: 0.8, storm: false },
    })
    expect(dry.flags.firefliesActive).toBe(true)
    expect(wet.flags.firefliesActive).toBe(false)
    expect(computeScene(noonSummer).flags.firefliesActive).toBe(false)
  })

  it('birds fly only in the morning daylight', () => {
    // 06:30 on the summer solstice: sun is up (~17°) but still under the 20°
    // "early morning" ceiling. By 07:00 it would already be past it.
    const morning = computeScene(new Date(2026, 5, 21, 6, 30))
    const evening = computeScene(new Date(2026, 5, 21, 18, 30))
    expect(morning.flags.birdsActive).toBe(true)
    expect(evening.flags.birdsActive).toBe(false)
  })
})
