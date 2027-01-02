import { describe, expect, it } from 'vitest'
import { Atmosphere } from './atmosphere'
import { flySeason, hazeGrey, bearing, computeStage, flagFlight, luminance, stageAzimuth, swellHeight } from './drive'
import { BALI_TERRACES, INDIA_LANE, ITALIAN_VILLA, KERALA_BACKWATERS, KYOTO_GARDEN, LAKE_CABIN, LIGHTHOUSE, MONASTERY, PARIS_ROOFTOP, MAPLE_STREET, NEW_YORK, UDAIPUR_LAKE, lightWeights, pictureFor } from './scenes'
import { suitWeather } from './climate'
import { cloudLook, cropFor, jumped } from './StageRenderer'
import { PRESETS } from '../ui/presets'
import { clockLongitude, skyPositions } from '../core/ephemeris'

const at = (h: number, month = 11, day = 28) => new Date(2026, month, day, Math.floor(h), Math.round((h % 1) * 60))
const clear = PRESETS.find(p => p.id === 'clear')!.weather
const stage = (h: number, w = clear, lat = 28, month = 11) => computeStage(LAKE_CABIN, at(h, month), lat, w)

describe('bearings', () => {
  it('puts the sun east in the morning, south at noon and west in the evening', () => {
    expect(bearing(28, 0, -90)).toBeCloseTo(90, 0)
    expect(bearing(28, 0, 0)).toBeCloseTo(180, 0)
    expect(bearing(28, 0, 90)).toBeCloseTo(270, 0)
  })
  it.each([[-60, 1], [-33, 6], [0, 3], [28, 11], [28, 5], [51, 5], [64, 11]])('sets the sun inside the picture (lat %i, month %i)', (lat, month) => {
    for (let h = 12; h < 24; h += 0.05) {
      const s = skyPositions(at(h, month), lat, clockLongitude(at(h, month))).sun
      if (s.elevationDeg < 5 && s.elevationDeg > 1) expect(Math.abs(stageAzimuth(lat, s.declinationDeg, s.hourAngleDeg))).toBeLessThan(29)
    }
  })
})

describe('light weights', () => {
  it('always sum to one, use at most four layers and only layers that were baked', () => {
    const baked = new Set(LAKE_CABIN.rings.flatMap(r => r.az.map(a => `sun_${r.el}_${-a}`)))
    for (let az = -360; az <= 360; az += 13) for (let el = -5; el <= 90; el += 4) {
      const l = lightWeights(LAKE_CABIN, az, el)
      expect(l.reduce((s, x) => s + x.weight, 0)).toBeCloseTo(1, 3)
      expect(l.length).toBeLessThanOrEqual(4)
      l.forEach(x => expect(baked.has(x.name)).toBe(true))
    }
  })
  it('hits a baked direction exactly', () => expect(lightWeights(LAKE_CABIN, -90, 18)).toEqual([{ name: 'sun_18_90', weight: 1 }]))
})

describe('atmosphere', () => {
  const a = new Atmosphere(0)
  it('is blue overhead at noon', () => { const c = a.radiance(1.2, 1, 1); expect(c[2]).toBeGreaterThan(c[0] * 1.8) })
  it('reddens the sun at the horizon', () => { const t = a.transmittance(0, 0.03); expect(t[0]).toBeGreaterThan(t[2] * 4) })
  it('glows warm toward a low sun', () => { const c = a.radiance(0.03, 0.1, 0.03); expect(c[0]).toBeGreaterThan(c[2]) })
  it('fades through twilight', () => {
    const l = [5, 0, -5, -10].map(e => luminance(a.radiance(0.3, 1, e * Math.PI / 180)))
    expect(l[0]).toBeGreaterThan(l[1]); expect(l[1]).toBeGreaterThan(l[2]); expect(l[2]).toBeGreaterThan(l[3])
  })
})

describe('computeStage', () => {
  it.each([-90, -35, 0, 28, 60, 90])('stays finite for every hour, season and weather at latitude %i', lat => {
    for (const m of [0, 5]) for (let h = 0; h < 24; h += 3) for (const p of PRESETS) {
      const { atmosphere: _a, layers, ...s } = stage(h, p.weather, lat, m)
      const flat = JSON.stringify(s, (_k, v) => typeof v === 'number' && !Number.isFinite(v) ? 'BAD' : v)
      expect(flat).not.toContain('BAD'); expect(layers.length).toBeGreaterThan(0); expect(s.exposure).toBeGreaterThan(0)
    }
  })
  it('lights lamps and stars at night only', () => {
    expect(stage(23).lamps).toBe(1); expect(stage(23).stars).toBeGreaterThan(0.5)
    expect(stage(12).lamps).toBe(0); expect(stage(12).stars).toBe(0)
  })
  it('brings the lamps up as it gets darker outside, by the hour or by the weather', () => {
    const lamps = (id: string, h: number, month = 11) => stage(h, PRESETS.find(p => p.id === id)!.weather, 28, month).lamps
    for (const id of ['clear', 'cloudy', 'overcast', 'fog']) expect(lamps(id, 12)).toBeLessThan(0.02)
    expect(lamps('rain', 12)).toBeGreaterThan(0.15); expect(lamps('storm', 12)).toBeGreaterThan(lamps('rain', 12))
    expect(lamps('storm', 12, 5)).toBeLessThan(lamps('storm', 12)) // a summer noon is brighter behind the same cloud
    expect(lamps('clear', 16)).toBeLessThan(0.02); expect(lamps('overcast', 16)).toBeGreaterThan(0.15)
    for (const p of PRESETS) {
      expect(lamps(p.id, 20)).toBe(1)
      let last = 0
      for (const h of [12, 14, 15, 16, 16.5, 16.75, 17, 17.25, 17.5, 18, 23]) { const l = lamps(p.id, h); expect(l).toBeGreaterThanOrEqual(last - 1e-9); last = l }
    }
  }, 20_000)
  it('lights rooms one by one after sunset and leaves few of them on after midnight, while the lamps stay on', () => {
    const lane = (h: number, w = clear) => computeStage(INDIA_LANE, at(h), 23, w)
    expect(lane(12).rooms).toBe(0)
    const evening = [16.5, 17.25, 17.5, 17.75, 18, 19].map(h => lane(h).rooms)
    evening.reduce((a, b) => { expect(b).toBeGreaterThanOrEqual(a); return b }); expect(evening.some(r => r > 0.1 && r < 0.9)).toBe(true); expect(evening[5]).toBe(1)
    expect(lane(2).rooms).toBeLessThan(0.2); expect(lane(2).rooms).toBeGreaterThan(0); expect(lane(2).lamps).toBe(1)
    expect(lane(12, PRESETS.find(p => p.id === 'storm')!.weather).rooms).toBeGreaterThan(0.1) // a black noon brings them on too
  })
  it('puts oil flames out only on dry, still evenings', () => {
    const lane = (h: number, w = clear) => computeStage(INDIA_LANE, at(h), 23, w).flames
    expect(lane(20)).toBe(1); expect(lane(12)).toBe(0); expect(lane(3)).toBe(0)
    expect(lane(20, PRESETS.find(p => p.id === 'rain')!.weather)).toBe(0); expect(lane(20, { ...clear, windSpeed: 0.9 })).toBe(0)
  })
  it('lets the flag hang in still air, lifts it in a breeze and flies it in a gale', () => {
    const [still, breeze, gale] = [0.05, 0.38, 0.9].map(flagFlight) // about 0, 10 and 57 km/h
    expect(still.stream).toBe(0); expect(breeze.stream).toBeGreaterThan(0.3); expect(breeze.stream).toBeLessThan(0.8); expect(gale.stream).toBe(1)
    expect(gale.shake).toBeGreaterThan(breeze.shake); expect(gale.pace).toBeGreaterThan(breeze.pace * 2); expect(flagFlight(NaN).stream).toBe(0)
  })
  it('gives the city thin evening air, ice cloud lit after sunset, and pale fog', () => {
    const w = { ...clear, cloudDensity: 0.3 }, dusk = computeStage(NEW_YORK, at(19.9, 5, 19), 40.8, w), cabin = computeStage(LAKE_CABIN, at(19.9, 5, 19), 40.8, w)
    expect(cabin.cirrusSun).toBeUndefined(); expect(dusk.cirrusSun![0]).toBeGreaterThan(dusk.cloudSun[0])
    expect(dusk.clouds.low).toBeLessThan(cabin.clouds.low); expect(computeStage(NEW_YORK, at(6, 5, 19), 40.8, w).mist).toBeLessThan(0.15)
    const blue = (scene: typeof NEW_YORK) => { const [r, , b] = computeStage(scene, at(12), 40.8, { ...clear, fogDensity: 0.8 }).fogColor; return b / r - 1 }
    expect(blue(NEW_YORK)).toBeGreaterThan(0); expect(blue(NEW_YORK)).toBeLessThan(blue(LAKE_CABIN) * 0.6)
  })
  it('takes the sunset out of the haze under heavy cloud, not under scattered cloud', () => {
    const low = (c: number) => computeStage(LAKE_CABIN, at(17.5), 26.9, { ...clear, cloudDensity: c }).clouds.low
    expect(hazeGrey(low(0.2))).toBe(0); expect(hazeGrey(low(0.3))).toBeLessThan(0.15); expect(hazeGrey(low(0.6))).toBeGreaterThan(0.85); expect(hazeGrey(low(1))).toBe(1)
  })
  it('lets the city light its own haze at night, and only there', () => {
    const red = (scene: typeof NEW_YORK, h: number) => { const c = computeStage(scene, at(h), 26.9, { ...clear, cloudDensity: 1 }).fogColor; return c[0] / c[2] }
    expect(red(NEW_YORK, 21)).toBeGreaterThan(red(LAKE_CABIN, 21) * 1.3); expect(red(NEW_YORK, 12)).toBeCloseTo(red(LAKE_CABIN, 12), 5)
  })
  it('deepens the evening sky overhead without touching the shared one', () => {
    const { atmosphere: a, sun } = computeStage(NEW_YORK, at(19.9, 5, 19), 40.8, clear), before = Array.from(a.sky), out = a.evening(sun.el), top = (24 * 64 + 20) * 4
    expect(Array.from(a.sky)).toEqual(before); expect(out[top + 2] / out[top]).toBeGreaterThan(before[top + 2] / before[top]); expect(out.every(Number.isFinite)).toBe(true)
    a.build(0.9); expect(Array.from(a.evening(0.9))).toEqual(Array.from(a.sky))
  })
  it('keeps more of a big city awake at night, and no snow line across its towers', () => {
    const city = (h: number, w = clear) => computeStage(NEW_YORK, at(h), 40.8, w)
    expect(city(20).rooms).toBeGreaterThan(0.75); expect(city(12).rooms).toBe(0)
    expect(city(2).rooms).toBeGreaterThan(computeStage(LAKE_CABIN, at(2), 40.8, clear).rooms + 0.1); expect(city(2).rooms).toBeLessThan(0.6)
    expect(city(12, { ...clear, snowLineFrac: 0.05 }).snowLine).toBeGreaterThan(1)
  })
  it('lets coffee steam in still, dry air only, and most in the cold', () => {
    const steam = (w: Partial<typeof clear>, scene = NEW_YORK) => computeStage(scene, at(12), 40.8, { ...clear, windSpeed: 0.1, ...w }).steam
    expect(steam({ temperatureC: 0 })).toBeGreaterThan(steam({ temperatureC: 28 })); expect(steam({ temperatureC: 28 })).toBeGreaterThan(0.2)
    expect(steam({ rainIntensity: 0.4, precipKind: 'rain' })).toBe(0); expect(steam({ windSpeed: 0.9 })).toBe(0); expect(steam({}, LAKE_CABIN)).toBe(0)
  })
  it('plants flowers on the New York terrace from spring to autumn, and evergreens in winter or under snow', () => {
    const dir = (month: number, white = false) => pictureFor(NEW_YORK, white, new Date(2026, month, 25, 12)).dir
    expect(dir(6)).toBe('/stage/new-york-summer'); expect(dir(4)).toBe('/stage/new-york-summer')
    expect(dir(0)).toBe('/stage/new-york-winter'); expect(dir(10)).toBe('/stage/new-york-winter'); expect(dir(3, true)).toBe('/stage/new-york-winter')
  })
  it('runs the villa fountain in any weather but hard frost, and only there', () => {
    const flow = (temperatureC: number, scene = ITALIAN_VILLA) => computeStage(scene, at(12), 46, { ...clear, temperatureC }).flow
    expect(flow(20)).toBe(1); expect(flow(1)).toBe(1); expect(flow(-3)).toBeGreaterThan(0); expect(flow(-3)).toBeLessThan(1); expect(flow(-8)).toBe(0); expect(flow(20, LAKE_CABIN)).toBe(0)
  })
  it('takes the Kyoto garden through blossom, green, red leaves and bare branches, with leaves falling only from trees that let go of them', () => {
    const p = (month: number, day: number, white = false) => pictureFor(KYOTO_GARDEN, white, new Date(2026, month - 1, day))
    expect(p(4, 5).dir).toContain('spring'); expect(p(7, 1).dir).toContain('summer'); expect(p(11, 25).dir).toContain('autumn'); expect(p(12, 31).dir).toContain('winter'); expect(p(2, 1).dir).toContain('winter'); expect(p(11, 25, true).dir).toContain('winter')
    expect(p(4, 5).drift).toBeDefined(); expect(p(11, 25).drift).toBeDefined(); expect(p(7, 1).drift).toBeUndefined(); expect(p(2, 1).drift).toBeUndefined()
  })
  it('greens the hills of Udaipur for the monsoon, never shows snow there, and lights its oil lamps on dry evenings', () => {
    const p = (month: number, day: number) => pictureFor(UDAIPUR_LAKE, false, new Date(2026, month - 1, day)).dir
    expect(p(1, 1)).toContain('dry'); expect(p(5, 20)).toContain('dry'); expect(p(8, 1)).toContain('green'); expect(p(10, 20)).toContain('green'); expect(p(12, 1)).toContain('dry')
    expect(UDAIPUR_LAKE.ground).toBe('never')
    const flames = (w: Partial<typeof clear>) => computeStage(UDAIPUR_LAKE, at(20.5), 24, { ...clear, ...w }).flames
    expect(flames({})).toBeGreaterThan(0.9); expect(flames({ rainIntensity: 0.6 })).toBe(0)
  })
  it('takes the maple street through its seasons, with maple leaves falling only in autumn', () => {
    const p = (month: number, day: number, white = false) => pictureFor(MAPLE_STREET, white, new Date(2026, month - 1, day))
    expect(p(5, 10).dir).toContain('spring'); expect(p(7, 1).dir).toContain('summer'); expect(p(10, 10).dir).toContain('autumn'); expect(p(1, 15).dir).toContain('winter'); expect(p(10, 10, true).dir).toContain('winter')
    expect(p(10, 10).drift?.[4]).toBe(1); expect(p(7, 1).drift).toBeUndefined(); expect(p(1, 15).drift).toBeUndefined()
  })
  it('wets the deck of the boat in a monsoon shower, never lets snow lie on the palms, and cools the tea only in the rain', () => {
    const s = (w: Partial<typeof clear>) => computeStage(KERALA_BACKWATERS, at(12, 6), 9.5, suitWeather(KERALA_BACKWATERS, { ...clear, temperatureC: 27, ...w }, undefined, at(12, 6)))
    expect(s({}).wet).toBe(0); expect(s({}).steam).toBeGreaterThan(0.3)
    const shower = s({ rainIntensity: 0.7, precipKind: 'rain', cloudDensity: 1 }); expect(shower.wet).toBe(1); expect(shower.steam).toBe(0)
    const snow = s({ snowIntensity: 0.6, precipKind: 'snow', snowCover: 1, cloudDensity: 1 }); expect(snow.snowCover).toBe(0); expect(snow.snow).toBe(0); expect(snow.rain).toBeGreaterThan(0)
  })
  it('keeps the rice terraces green all year and wets the paving of the pavilion', () => {
    const s = (w: Partial<typeof clear>) => computeStage(BALI_TERRACES, at(12, 0), -8.4, suitWeather(BALI_TERRACES, { ...clear, temperatureC: 27, ...w }, undefined, at(12, 0)))
    expect(s({}).wet).toBe(0); expect(s({ rainIntensity: 0.7, precipKind: 'rain', cloudDensity: 1 }).wet).toBe(1)
    const snow = s({ snowIntensity: 0.6, precipKind: 'snow', snowCover: 1, cloudDensity: 1 }); expect(snow.snowCover).toBe(0); expect(snow.snow).toBe(0)
  })
  it('never lets the sea lie flat, builds it up with the wind, and lights the lighthouse by darkness alone', () => {
    expect(swellHeight(0)).toBeGreaterThan(0.3); expect(swellHeight(1)).toBeGreaterThan(3 * swellHeight(0)); expect(swellHeight(0.5)).toBeGreaterThan(swellHeight(0.2))
    const lamps = (h: number, w: Partial<typeof clear> = {}) => computeStage(LIGHTHOUSE, at(h), 54.6, { ...clear, ...w }).lamps
    expect(lamps(12)).toBe(0); expect(lamps(23)).toBe(1)
  })
  it('sends the carp to the bottom in the cold, and keeps them out of every other water', () => {
    const koi = (w: Partial<typeof clear>, scene = KYOTO_GARDEN) => computeStage(scene, at(12), 35, { ...clear, ...w }).koi
    expect(koi({ temperatureC: 20 })).toBe(1); expect(koi({ temperatureC: 2 })).toBe(0); expect(koi({ temperatureC: 20, snowCover: 1 })).toBe(0); expect(koi({ temperatureC: 20 }, ITALIAN_VILLA)).toBe(0)
  })
  it('opens the eye to the shaded garden by day, but less when snow or fog lights it up, and not at all by night', () => {
    const gain = (hour: number, w: Partial<typeof clear> = {}) => { const s = (scene: typeof KYOTO_GARDEN) => computeStage(scene, at(hour), 35, { ...clear, ...w }).exposure; return s(KYOTO_GARDEN) / s({ ...KYOTO_GARDEN, daylight: 1, eaves: undefined }) }
    expect(gain(12)).toBeCloseTo(3); expect(gain(12, { snowCover: 1 })).toBeCloseTo(1.75); expect(gain(12, { fogDensity: 0.8 })).toBeCloseTo(1.75); expect(gain(0)).toBeCloseTo(1)
  })
  it('sets lemons out at the villa from spring, reddens its vine in autumn and shows bare woods in winter or under snow', () => {
    const dir = (month: number, day: number, white = false) => pictureFor(ITALIAN_VILLA, white, new Date(2026, month, day)).dir
    expect(dir(3, 10)).toContain('summer'); expect(dir(6, 1)).toContain('summer'); expect(dir(10, 5)).toContain('autumn'); expect(dir(11, 31)).toContain('winter'); expect(dir(1, 10)).toContain('winter'); expect(dir(6, 1, true)).toContain('winter')
  })
  it('hides the sun and direct light under rain', () => {
    const wet = stage(12, PRESETS.find(p => p.id === 'rain')!.weather)
    expect(luminance(wet.key)).toBeLessThan(0.02); expect(wet.wet).toBeGreaterThan(0.5); expect(wet.rain).toBeGreaterThan(0)
  })
  it('snows instead of raining when the report says snow', () => {
    const s = stage(12, { ...clear, precipKind: 'snow', rainIntensity: 0.6 })
    expect(s.rain).toBe(0); expect(s.snow).toBeGreaterThan(0.5)
  })
})

describe('fireflies', () => {
  it('keep to early summer, on either side of the equator, even when the temperature is unknown', () => {
    const on = (month: number, lat: number) => flySeason(new Date(2026, month, 15), lat)
    expect([0, 2, 9, 11].map(m => on(m, 46))).toEqual([0, 0, 0, 0]); expect(on(5, 46)).toBe(1); expect(on(6, 27)).toBe(1); expect(on(11, 27)).toBe(0)
    expect(on(11, -34)).toBe(1); expect(on(5, -34)).toBe(0)
    expect(stage(23, { ...clear, temperatureC: undefined }, 28, 11).fireflies).toBe(0)
  })
})

describe('cloud redraws', () => {
  const look = (h: number, w = clear) => cloudLook(stage(h, w))
  it('are not forced by the ordinary passing of a minute, sunrise and sunset included', () => {
    // Two minutes at a time through both twilights, when light changes fastest.
    for (const from of [345, 1035]) for (let m = from, last = look(m / 60); m < from + 90; m += 2) { const next = look((m + 2) / 60); expect(jumped(last, next), `minute ${m}`).toBe(false); last = next }
  }, 20_000)
  it('happen at once when the hour or the weather is changed', () => {
    expect(jumped(look(12), look(17.5))).toBe(true); expect(jumped(look(12), look(23))).toBe(true)
    expect(jumped(look(12), look(12, PRESETS.find(p => p.id === 'overcast')!.weather))).toBe(true)
  })
})

describe('cropFor', () => {
  it.each([0.46, 0.75, 1, 16 / 9, 2.4, 3.5])('stays inside the picture at aspect %f', aspect => {
    const [x, y, w, h] = cropFor(LAKE_CABIN, aspect)
    expect(x).toBeGreaterThanOrEqual(0); expect(y).toBeGreaterThanOrEqual(0); expect(x + w).toBeLessThanOrEqual(1.0001); expect(y + h).toBeLessThanOrEqual(1.0001)
    expect(w / h * LAKE_CABIN.aspect).toBeCloseTo(aspect, 4)
  })
})

describe('storm skies', () => {
  const late = new Date(2026, 9, 27, 16, 0), low = (w: Partial<typeof clear>) => luminance(computeStage(LIGHTHOUSE, late, 54.6, { ...clear, cloudDensity: 1, ...w }).cloudSun)
  it('let no low sun in under a deck that rains from edge to edge, but leave dry cloud its colour', () => {
    expect(low({ rainIntensity: 0.7, storm: true })).toBeLessThan(low({ rainIntensity: 0 }) * 0.15)
    expect(low({ rainIntensity: 0 })).toBeGreaterThan(0.02)
  })
})

describe('the lens', () => {
  // The page works out where the sun, the sea and the beams stand from the lens the picture was taken with.
  const scripts = import.meta.glob<string>('../../blender/{bali,lighthouse,monastery,paris}.py', { query: '?raw', import: 'default', eager: true })
  it.each([[BALI_TERRACES, 'bali'], [LIGHTHOUSE, 'lighthouse'], [MONASTERY, 'monastery'], [PARIS_ROOFTOP, 'paris']] as const)('is the one the scene was baked with (%#)', (scene, file) => {
    const [, eye, hfov, horizon] = /EYE, HF, HOR, A169 = ([\d.]+), ([\d.]+), ([\d.]+),/.exec(scripts[`../../blender/${file}.py`])!.map(Number)
    expect([scene.eyeHeight, scene.hfov, scene.horizon]).toEqual([eye, hfov, horizon])
  })
})
