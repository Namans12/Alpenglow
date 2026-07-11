import { describe, expect, it } from 'vitest'
import { computeScene } from './scene'
import type { WeatherState } from './weather'

const noonSummer = new Date(2026, 5, 21, 12, 0)
const midnightWinter = new Date(2026, 11, 21, 0, 0)

const weather = (w: Partial<WeatherState>): WeatherState => ({
  cloudDensity: 0.2,
  rainIntensity: 0,
  windSpeed: 0.2,
  storm: false,
  ...w,
})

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
    const w = weather({ cloudDensity: 1, rainIntensity: 1, windSpeed: 1, storm: true })
    const s = computeScene(noonSummer, { weather: w })
    expect(s.weather).toEqual(w)
    expect(s.wind).toBe(1)
  })

  it('heavy clouds dim the stars but never erase them completely at night', () => {
    const overcast = computeScene(midnightWinter, { weather: weather({ cloudDensity: 1 }) })
    const clear = computeScene(midnightWinter, { weather: weather({ cloudDensity: 0 }) })
    expect(overcast.starOpacity).toBeLessThan(clear.starOpacity)
    expect(overcast.starOpacity).toBeGreaterThan(0.1)
  })

  it('fireflies need a dark, rain-free sky', () => {
    const dry = computeScene(midnightWinter, { weather: weather({ cloudDensity: 0.2 }) })
    const wet = computeScene(midnightWinter, {
      weather: weather({ cloudDensity: 1, rainIntensity: 0.8 }),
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

  it('glare peaks near the horizon and vanishes at noon and at night', () => {
    const clear = weather({ cloudDensity: 0 })
    const sunset = computeScene(new Date(2026, 2, 15, 18, 15), { weather: clear })
    expect(sunset.glare).toBeGreaterThan(0.3)
    expect(computeScene(noonSummer, { weather: clear }).glare).toBe(0)
    expect(computeScene(midnightWinter, { weather: clear }).glare).toBe(0)
  })

  it('overcast dims and grays the palette', () => {
    const clear = computeScene(noonSummer, { weather: weather({ cloudDensity: 0 }) })
    const storm = computeScene(noonSummer, {
      weather: weather({ cloudDensity: 1, rainIntensity: 1, windSpeed: 1, storm: true }),
    })
    expect(storm.sky.lightIntensity).toBeLessThan(clear.sky.lightIntensity)
    const blue = (hex: string) => parseInt(hex.slice(5, 7), 16)
    const saturationProxy = (hex: string) =>
      Math.abs(blue(hex) - parseInt(hex.slice(1, 3), 16))
    expect(saturationProxy(storm.sky.sky[0])).toBeLessThan(saturationProxy(clear.sky.sky[0]))
  })

  it('cloud mix: clear sky has no stratus, storm is stratus-dominated', () => {
    const clear = computeScene(noonSummer, { weather: weather({ cloudDensity: 0.1 }) })
    expect(clear.clouds.stratus).toBe(0)
    expect(clear.clouds.cirrus).toBeGreaterThan(0)
    const storm = computeScene(noonSummer, {
      weather: weather({ cloudDensity: 1, rainIntensity: 1, windSpeed: 1, storm: true }),
    })
    expect(storm.clouds.stratus).toBe(1)
    expect(storm.clouds.cirrus).toBe(0)
  })

  it('cloud mix values stay in [0, 1] across a full day', () => {
    for (let h = 0; h < 24; h++) {
      const s = computeScene(new Date(2026, 6, 10, h, 30))
      for (const v of Object.values(s.clouds)) {
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(1)
      }
    }
  })

  it('fog gathers on calm dawns, not on windy noons', () => {
    const dawn = new Date(2026, 5, 21, 5, 20) // sun ~2.6° up at 28°N
    const calmDawn = computeScene(dawn, { weather: weather({ windSpeed: 0.1 }) })
    expect(calmDawn.clouds.fog).toBeGreaterThan(0.3)
    const windyNoon = computeScene(noonSummer, { weather: weather({ windSpeed: 1 }) })
    expect(windyNoon.clouds.fog).toBe(0)
  })

  it('glitter follows the sun by day and the moon on bright nights', () => {
    const day = computeScene(noonSummer, { weather: weather({ cloudDensity: 0 }) })
    expect(day.glitter).not.toBeNull()
    expect(day.glitter!.warm).toBe(true)
    expect(day.glitter!.x).toBeCloseTo(day.sun.x, 5)

    // 2024-01-25 was a full moon; that midnight the moon is high and bright.
    const fullMoonNight = computeScene(new Date(2024, 0, 26, 0, 30), {
      weather: weather({ cloudDensity: 0 }),
    })
    expect(fullMoonNight.glitter).not.toBeNull()
    expect(fullMoonNight.glitter!.warm).toBe(false)
  })

  it('heavy cloud kills the glitter path', () => {
    const s = computeScene(noonSummer, {
      weather: weather({ cloudDensity: 1, rainIntensity: 1, windSpeed: 1, storm: true }),
    })
    expect(s.glitter).toBeNull()
  })
})
