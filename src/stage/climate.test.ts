import { describe, expect, it } from 'vitest'
import { PRESETS } from '../ui/presets'
import { seasonalSnow, seasonalTemperature, suitWeather } from './climate'
import { auroraActivity, computeStage } from './drive'
import { airFor, footOf } from './StageRenderer'
import { FUJI_LAKE, LAKE_CABIN, NORDIC_FJORD, pictureFor, sceneById, SCENES, seasonOf, type StageScene } from './scenes'

const preset = (id: string) => PRESETS.find(p => p.id === id)!.weather
const jan = new Date(Date.UTC(2027, 0, 20, 20)), jul = new Date(Date.UTC(2027, 6, 5, 20))
const never: StageScene = { ...LAKE_CABIN, ground: 'never' }

describe('suitWeather', () => {
  it('leaves the weather alone where the ground follows it', () => expect(suitWeather(LAKE_CABIN, preset('snow'), undefined, jul)).toBe(preset('snow')))
  it('turns rain to snow while it is freezing at the real place', () => {
    const w = suitWeather(NORDIC_FJORD, preset('rain'), undefined, jan)
    expect(w.precipKind).toBe('snow'); expect(w.snowIntensity).toBeGreaterThan(0.3); expect(w.snowCover).toBeGreaterThan(0.8)
  })
  it('keeps the viewer\'s sky and wind', () => {
    const w = suitWeather(NORDIC_FJORD, preset('storm'), undefined, jan)
    expect(w.cloudDensity).toBe(1); expect(w.windSpeed).toBe(0.9); expect(w.storm).toBe(false)
  })
  it('turns snow to rain, over bare ground, in the northern summer', () => {
    const w = suitWeather(NORDIC_FJORD, preset('snow'), undefined, jul)
    expect(w.precipKind).toBe('rain'); expect(w.snowIntensity).toBe(0); expect(w.snowCover).toBe(0)
  })
  it('rains onto the snow on a mild winter day, and keeps the ground white', () => {
    const w = suitWeather(NORDIC_FJORD, preset('rain'), { ...preset('clear'), snowCover: 0.1, temperatureC: 6 }, jan)
    expect(w.precipKind).toBe('rain'); expect(w.snowCover).toBe(1); expect(w.snowLineFrac).toBe(0)
  })
  it('believes a report of early snow', () => {
    const w = suitWeather(NORDIC_FJORD, preset('rain'), { ...preset('clear'), snowCover: 0.8, temperatureC: -2 }, new Date(Date.UTC(2027, 8, 20)))
    expect(w.snowCover).toBe(0.8); expect(w.precipKind).toBe('snow')
  })
  it('never lets snow fall or lie where it does not belong', () => {
    for (const p of PRESETS) for (const d of [jan, jul]) {
      const s = computeStage(never, d, 60, suitWeather(never, p.weather, undefined, d))
      expect(s.snow).toBe(0); expect(s.snowCover).toBe(0)
    }
    expect(computeStage(never, jan, 60, suitWeather(never, preset('snow'), undefined, jan)).rain).toBeGreaterThan(0)
  })
})

describe('seasonalSnow', () => {
  it('is deep in arctic January, gone in July, absent in the tropics, and reversed in the south', () => {
    expect(seasonalSnow(69.7, jan)).toBe(1); expect(seasonalSnow(69.7, jul)).toBe(0); expect(seasonalSnow(10, jan)).toBe(0); expect(seasonalSnow(-69.7, jan)).toBe(0)
  })
})

describe('scenes', () => {
  it('have unique ids and fall back to the first', () => {
    expect(new Set(SCENES.map(s => s.id)).size).toBe(SCENES.length); expect(sceneById('gone')).toBe(LAKE_CABIN); expect(sceneById('nordic-fjord')).toBe(NORDIC_FJORD)
  })
  it('swap to the winter picture, as one stable object', () => {
    expect(pictureFor(NORDIC_FJORD, true, jul).dir).toBe(NORDIC_FJORD.seasons!.winter); expect(pictureFor(NORDIC_FJORD, true, jul)).toBe(pictureFor(NORDIC_FJORD, true, jan))
    expect(pictureFor(NORDIC_FJORD, false, jan)).toBe(NORDIC_FJORD); expect(pictureFor(LAKE_CABIN, true, jan)).toBe(LAKE_CABIN)
  })
  it('follow the calendar of the real place, and snow on the ground before that', () => {
    const on = (m: number, d: number, white = false) => seasonOf(FUJI_LAKE, white, new Date(2027, m - 1, d))
    expect([on(1, 1), on(3, 31), on(4, 12), on(5, 1), on(10, 20), on(10, 21), on(11, 10), on(12, 1), on(12, 31)]).toEqual(['winter', 'winter', 'spring', 'summer', 'summer', 'autumn', 'autumn', 'winter', 'winter'])
    expect(on(11, 10, true)).toBe('winter')
  })
  it('let petals fall in spring and leaves in autumn, and nothing else', () => {
    const p = (m: number) => pictureFor(FUJI_LAKE, false, new Date(2027, m - 1, 10))
    expect(p(4).drift).toBeDefined(); expect(p(11).drift).toBeDefined(); expect(p(7).drift).toBeUndefined(); expect(p(1).drift).toBeUndefined(); expect(p(4)).toBe(p(4))
  })
})

describe('the lake under Fuji', () => {
  const april = new Date(2027, 3, 12), january = new Date(2027, 0, 25)
  it('never lets snow fall on the blossom or lie on the summer cone from elsewhere', () => {
    const w = suitWeather(FUJI_LAKE, preset('snow'), undefined, april)
    expect(w.precipKind).toBe('rain'); expect(w.snowCover).toBe(0)
    // Checked where the picture gets it: the weather is tidied on the way, and a line of 1 still whitens the top.
    expect(computeStage(FUJI_LAKE, april, 35.5, w).snowLine).toBeGreaterThan(1.5)
    expect(computeStage(NORDIC_FJORD, april, 68, { ...w, snowLineFrac: 1 }).snowLine).toBe(1)
  })
  it('lets it snow there in January, over ground that is bare until its own report says otherwise', () => {
    const w = suitWeather(FUJI_LAKE, preset('snow'), undefined, january)
    expect(w.precipKind).toBe('snow'); expect(w.snowCover).toBe(0)
    expect(suitWeather(FUJI_LAKE, preset('clear'), { ...preset('clear'), snowCover: 0.7, temperatureC: -2 }, january).snowCover).toBe(0.7)
  })
  it('knows its usual temperatures', () => { expect(seasonalTemperature(FUJI_LAKE, january)).toBeCloseTo(-1, 0); expect(seasonalTemperature(FUJI_LAKE, new Date(2027, 6, 28))).toBeCloseTo(23, 0) })
})

describe('northern lights', () => {
  const at = (scene: StageScene, d: Date, id: string) => computeStage(scene, d, 69.7, preset(id), 18.6).aurora
  it('show on clear polar nights, only in the scene that has them', () => {
    expect(at(NORDIC_FJORD, jan, 'clear')).toBeGreaterThan(0.2); expect(at(LAKE_CABIN, jan, 'clear')).toBe(0)
  })
  it('are hidden by cloud and by the midnight sun', () => { expect(at(NORDIC_FJORD, jan, 'overcast')).toBeLessThan(0.05); expect(at(NORDIC_FJORD, jul, 'clear')).toBe(0) })
  it('vary slowly and stay in range', () => {
    let last = auroraActivity(jan), lo = 1, hi = 0
    for (let m = 1; m < 1440; m++) { const a = auroraActivity(new Date(jan.getTime() + m * 60_000)); expect(Math.abs(a - last)).toBeLessThan(0.15); lo = Math.min(lo, a); hi = Math.max(hi, a); last = a }
    expect(lo).toBeGreaterThan(0.2); expect(hi).toBeLessThanOrEqual(1); expect(hi - lo).toBeGreaterThan(0.4)
  })
})

describe('distant air and water', () => {
  const sky = (night: number, low: number) => ({ night, clouds: { low } }) as Parameters<typeof airFor>[1]
  const blueness = (a: number[]) => a[2] / a[0]
  it('is clearer over Fuji, and never blue at night or under cloud', () => {
    expect(airFor(FUJI_LAKE, sky(0, 0.2))[2]).toBeLessThan(airFor(NORDIC_FJORD, sky(0, 0.2))[2])
    expect(blueness(airFor(FUJI_LAKE, sky(1, 0.2)))).toBeLessThan(blueness(airFor(FUJI_LAKE, sky(0, 0.2))) / 2); expect(blueness(airFor(FUJI_LAKE, sky(0, 1)))).toBeLessThan(2.5)
  })
  it('keeps reflections out of the gap below a far shore', () => { expect(footOf(FUJI_LAKE)).toBeGreaterThan(0.004); expect(footOf(FUJI_LAKE)).toBeLessThan(0.01); expect(footOf(NORDIC_FJORD)).toBe(0.0015) })
})
