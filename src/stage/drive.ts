// Turns the scene-detection engine's output (date, latitude, live weather) into
// light: where the sun and moon are, how bright and what colour everything is.
import { bustle } from './walkers'
import { directTransmission, normalizeWeather, unit } from '../core/lightTransport'
import { clockLongitude, skyPositions } from '../core/ephemeris'
import { clampLat } from '../core/sun'
import { weatherAt, type WeatherState } from '../core/weather'
import { Atmosphere, cityGlow, type RGB } from './atmosphere'
import { lightWeights, type LayerWeight, type StageScene } from './scenes'

const DEG = Math.PI / 180
const smooth = (a: number, b: number, x: number) => { const t = unit((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const mix3 = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
const mul3 = (a: RGB, s: number): RGB => [a[0] * s, a[1] * s, a[2] * s]
export const luminance = (c: RGB) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722

/** Compass bearing of a body, degrees clockwise from north. */
export function bearing(latDeg: number, declDeg: number, hourAngleDeg: number): number {
  const lat = clampLat(latDeg) * DEG, d = declDeg * DEG, h = hourAngleDeg * DEG
  return (Math.atan2(-Math.cos(d) * Math.sin(h), Math.sin(d) * Math.cos(lat) - Math.cos(d) * Math.cos(h) * Math.sin(lat)) / DEG + 360) % 360
}
/** Hour angle at which a body sinks to `el` degrees, or 180 if it never gets that low. */
function settingHour(latDeg: number, declDeg: number, el: number): number {
  const lat = clampLat(latDeg) * DEG, d = declDeg * DEG
  const c = (Math.sin(el * DEG) - Math.sin(lat) * Math.sin(d)) / (Math.cos(lat) * Math.cos(d))
  return Math.acos(Math.max(-1, Math.min(1, c))) / DEG
}
/** Azimuth relative to the picture. The view faces wherever the body will set today, so every sunset lands over the lake. */
export function stageAzimuth(latDeg: number, declDeg: number, hourAngleDeg: number): number {
  const view = bearing(latDeg, declDeg, settingHour(latDeg, declDeg, 5))
  let rel = ((bearing(latDeg, declDeg, hourAngleDeg) - view + 540) % 360) - 180
  if (latDeg < 0) rel = -rel // southern skies run the other way round; mirror them onto the baked arc
  return rel
}

export interface StageState {
  /** Radians. Azimuth 0 looks into the picture, positive to the right. */
  sun: { az: number; el: number; color: RGB; disc: number }
  moon: {
    az: number; el: number; light: number; visible: number
    /** Direction sunlight reaches the disc, in screen axes (x right, y up, z toward the viewer). */
    lit: RGB
    /** Lean of the disc, radians counter-clockwise. */
    axis: number
    /** Apparent size against the average. */
    size: number
  }
  layers: LayerWeight[]
  /** Colour of the directional light (sun, or moon at night). */
  key: RGB
  skyFront: RGB
  skyBack: RGB
  skyScale: number
  night: number
  nightSky: RGB
  exposure: number
  stars: number
  lamps: number
  /** Share of the rooms with a light on, 0..1. */
  rooms: number
  /** How far a fountain runs, 0..1: hard frost stops it. */
  flow: number
  /** Carp near the surface, 0..1: in cold water they lie still at the bottom. */
  koi: number
  /** Open flames set out for the evening, 0..1. */
  flames: number
  /** The tower glitters for the first five minutes of every hour after dark, until one in the morning. */
  sparkle: number
  /** How busy the street is, 0..1. */
  bustle: number
  clouds: { low: number; high: number; dark: number; base: number; shadow: number }
  cloudSun: RGB
  /** Light on ice cloud high up, where the sun sets later. Same as on the low cloud when absent. */
  cirrusSun?: RGB
  cloudAmbient: RGB
  fogColor: RGB
  haze: number
  mist: number
  fog: number
  wind: number
  windDir: number
  rain: number
  snow: number
  snowCover: number
  snowLine: number
  wet: number
  /** Steam from a hot drink, 0..1. */
  steam: number
  flash: number
  fireflies: number
  /** Strength of the northern lights, 0..1. */
  aurora: number
}

/** Slow swells of activity with the odd strong half hour, the same for everyone at the same moment. Never quite still. */
export function auroraActivity(date: Date): number {
  const m = date.getTime() / 60_000, s = (p: number, o: number) => 0.5 + 0.5 * Math.sin(m / p * 2 * Math.PI + o)
  return unit(0.34 + 0.28 * s(47, 1) * s(113, 2) + 0.5 * smooth(0.62, 0.95, s(29, 0.4) * 0.55 + s(171, 4) * 0.45))
}

/** Height of the swell on an open coast, metres from the mean: it never lies quite flat, and a gale builds it up. */
export const swellHeight = (wind: number) => 0.42 + 1.15 * unit(wind) ** 1.3

/** How a flag flies in a wind of 0..1: how far it streams from its pole, how hard it shakes, how fast folds run along it. */
export function flagFlight(wind: number) {
  const w = unit(wind)
  return { stream: smooth(0.12, 0.58, w), shake: smooth(0.3, 0.9, w), pace: 1 + 11 * w * w }
}

/** Share of people still up, by the sun's own clock (hours). Lamps follow the dark; bedtime follows the night. */
export function awake(hour: number, city = false): number {
  const at: [number, number][] = city ? [[0, 0.42], [1.5, 0.3], [4.5, 0.24], [6, 0.5], [7, 0.85], [20, 0.85], [22, 0.68], [24, 0.42]] : [[0, 0.24], [0.5, 0.15], [4.5, 0.12], [6, 0.6], [7, 1], [21.5, 1], [24, 0.24]]
  const i = Math.max(1, at.findIndex(([h]) => h >= hour)), [h0, a] = at[i - 1], [h1, b] = at[i]
  return mix(a, b, unit((hour - h0) / (h1 - h0)))
}

/** Fireflies fly from May into August; half a year later south of the equator, and in the warm months of both halves near it. */
export function flySeason(date: Date, latitude: number): number {
  const day = (date.getTime() - new Date(date.getFullYear(), 0, 1).getTime()) / 86_400_000, at = latitude < 0 ? (day + 182.5) % 365 : day, wide = 45 * (1 - smooth(10, 35, Math.abs(latitude)))
  return smooth(115 - wide, 140 - wide, at) * (1 - smooth(215 + wide, 245 + wide, at))
}
/** How far haze near the ground has lost the colours of a clear sky: it is lit by the whole sky, not just the gaps in the cloud. */
export const hazeGrey = (low: number): number => smooth(0.2, 0.62, low)

/** Thick fog is close to white: many bounces inside it even out the colours that reach it. */
const plain = (c: RGB, k: number): RGB => mix3(c, mul3([0.98, 1, 1.03], luminance(c)), k)
const GREY: RGB = [0.93, 0.98, 1.06]
let cached: { haze: number; atmosphere: Atmosphere } | null = null
export function atmosphereFor(haze: number): Atmosphere {
  const h = Math.round(haze * 10) / 10
  if (cached?.haze !== h) cached = { haze: h, atmosphere: new Atmosphere(h) }
  return cached.atmosphere
}

export function computeStage(scene: StageScene, date: Date, latitude: number, input?: WeatherState, longitude = clockLongitude(date)): StageState & { atmosphere: Atmosphere } {
  const w = normalizeWeather(input ?? weatherAt(date))
  const { sun: solar, moon: lunar } = skyPositions(date, clampLat(latitude), longitude)
  const sunEl = solar.elevationDeg, sunAz = stageAzimuth(latitude, solar.declinationDeg, solar.hourAngleDeg)
  const haze = unit(w.hazeAmount), atmosphere = atmosphereFor(haze)
  atmosphere.build(Math.max(-18, sunEl) * DEG)
  const cover = unit(w.cloudDensity)
  // Reported layers are fractions of sky; the visual deck follows whichever is thickest.
  const stratus = w.stratus ?? unit((cover - 0.55) / 0.45)
  const high = w.cirrus ?? unit(0.35 + cover * 0.5) * (1 - smooth(0.7, 1, cover))
  const beam = directTransmission(w)
  const rain = w.precipKind === 'snow' || w.precipKind === 'snowGrains' ? 0 : unit(w.rainIntensity)
  const snow = unit(w.snowIntensity ?? (w.precipKind === 'snow' || w.precipKind === 'snowGrains' ? Math.max(0.35, w.rainIntensity) : 0))
  // Steady rain or snow falls from a closed deck; a shower under broken cloud keeps its gaps.
  const closed = smooth(0.02, 0.3, rain + snow) * smooth(0.5, 0.8, cover)
  const low = unit(Math.max(cover * 0.94, stratus * 0.92, unit(w.cumulus) * 0.55, closed))
  const overcast = smooth(0.72, 1, low)
  // Over a wide city sky a light cover is mostly ice cloud, which keeps the sun's colour long after it has set.
  const heaps = scene.city ? low * mix(0.35, 1, smooth(0.25, 0.62, low)) : low
  const dark = unit(0.25 * overcast + 0.45 * rain + 0.08 * snow + (w.storm ? 0.4 : 0))

  const T = atmosphere.transmittance(300, Math.sin(Math.max(-3, sunEl) * DEG))
  const up = smooth(-1.2, 1.5, sunEl)
  const sunColor = mul3(T, up)
  const { front, back } = atmosphere.ambient(sunAz * DEG)

  const night = smooth(-3, -13, sunEl)
  // The moon crosses the visible sky on a compressed arc, keeping its true rise, set and phase.
  const mSet = settingHour(latitude, lunar.declinationDeg, 0), mt = lunar.hourAngleDeg / Math.max(1, mSet)
  const moonUp = smooth(0, 5, lunar.elevationDeg)
  const moonAz = (-4.3 + 8.1 * Math.max(-1, Math.min(1, mt))) * DEG, moonEl = (1.5 + 15 * Math.cos(Math.max(-1, Math.min(1, mt)) * Math.PI / 2)) * DEG
  const moonLight = lunar.illumination ** 1.3 * moonUp, limb = lunar.limbDeg * DEG, tilt = Math.sin(lunar.phaseAngleDeg * DEG)

  // Everything below is in "sunlit white card = 1" units, before exposure.
  const veil = mix(1, 0.24 - 0.13 * dark, overcast)
  const total = luminance(sunColor) * Math.max(0, Math.sin(sunEl * DEG)) + luminance(front) * 0.5 + luminance(back) * 0.5
  const mean = mix3(front, back, 0.5), grey: RGB = mul3(GREY, total * veil)
  const greyFront = mix3(grey, mul3(front, 0.45), 0.25 * (1 - dark)), cloudy = smooth(0.15, 0.95, low)
  const NIGHT_KEY: RGB = [0.0105, 0.0135, 0.0195]
  const nightSky: RGB = mul3([0.0012, 0.0017, 0.0026], 1 + 1.7 * moonLight * (1 - 0.5 * cover))
  const nightAmbient = mul3(nightSky, mix(1, 0.75, overcast))
  const aurora = scene.aurora ? auroraActivity(date) * smooth(-7, -13, sunEl) * (1 - 0.35 * moonLight) : 0
  const add = (a: RGB, b: RGB, s: number): RGB => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]
  // Partial cloud whitens the ambient light; a full deck replaces it.
  const skyFront = add(mix3(front, greyFront, cloudy), nightAmbient, night), skyBack = add(mix3(back, grey, cloudy), nightAmbient, night)
  if (aurora > 0) { const seen = aurora * (1 - 0.85 * overcast), glow: RGB = [0.0006, 0.0026, 0.0014]; for (const s of [skyFront, skyBack]) for (let i = 0; i < 3; i++) s[i] += glow[i] * seen }
  const useMoon = sunEl < -4
  const key = useMoon ? mul3(NIGHT_KEY, moonLight * beam * smooth(-4, -9, sunEl)) : mul3(sunColor, beam)
  const layers = useMoon ? lightWeights(scene, moonAz / DEG - 70, 30) : lightWeights(scene, sunAz, sunEl)

  // Eye-like adaptation: most of the way, so noon still feels brighter than dusk and dusk than midnight.
  const seen = luminance(key) * 0.42 + (luminance(skyFront) + luminance(skyBack)) * 0.55
  // Under the trees the eye opens wide, but not when snow or fog throws the light back at it.
  const open = mix(scene.daylight ?? 1, 1.75, scene.eaves ? Math.max(unit(w.snowCover), smooth(0.15, 0.6, w.fogDensity ?? 0)) : 0)
  const exposure = 1.02 * Math.pow(0.62 / Math.max(seen, 1e-4), 0.8) * mix(1, 0.92, dark) * mix(1, mix(0.5, 0.68, overcast), night) * (scene.city ? mix(1, open, smooth(5, 25, sunEl)) * mix(1, 0.68, night) : mix(open, 1, night)) * (1 - 0.3 * aurora * (1 - overcast)) * (1 + (0.2 * smooth(5, 30, sunEl) + 0.35 * overcast * (1 - 0.6 * dark) + 0.3 * rain) * (1 - night))
  const wind = unit(w.windSpeed), fog = unit(w.fogDensity) * (scene.deck ? 0.5 : 1)
  const dawn = Math.max(0, 1 - Math.abs(sunEl - 3) / 11) * unit(1 - wind * 2) * (solar.hourAngleDeg < 0 ? 1 : 0.45) * (1 - overcast * 0.5)
  // Lamps answer to how dark it is outside, whether the hour or the weather made it so. A clear noon is about 0.9, an overcast
  // one 0.3, a storm 0.08. A low sun still lights walls and windows fully, so it never counts for less than a slanting one.
  const daylight = useMoon ? 0 : luminance(key) * Math.max(0.5, Math.sin(sunEl * DEG)) + (luminance(skyFront) + luminance(skyBack)) / 2
  const lamps = smooth(Math.log(0.22), Math.log(0.02), Math.log(daylight + 1e-6)), hour = (((solar.hourAngleDeg / 15 + 12) % 24) + 24) % 24
  const cloudAmbient = add(mix3(mean, grey, 0.55 + 0.45 * cloudy), nightSky, night * 1.2 * (1 - 0.5 * aurora))
  return {
    atmosphere,
    sun: { az: sunAz * DEG, el: sunEl * DEG, color: sunColor, disc: beam > 0.02 ? up * Math.pow(beam, 0.6) : 0 },
    moon: {
      az: moonAz, el: moonEl, light: moonLight, axis: lunar.axisDeg * DEG, size: 384400 / lunar.distanceKm,
      lit: [-Math.sin(limb) * tilt, Math.cos(limb) * tilt, Math.cos(lunar.phaseAngleDeg * DEG)],
      // By day only a well-lit moon stands out against the blue; a thin crescent is lost in it.
      visible: moonUp * (1 - overcast) * mix(1, smooth(0.12, 0.4, lunar.illumination), smooth(-5, 2, sunEl)),
    },
    layers, key, skyFront, skyBack, skyScale: 1, night, nightSky: mul3(nightSky, 1 - 0.45 * aurora), exposure, // the eye settles on the aurora, and the sky behind it deepens
    // City light drowns all but the brighter stars.
    stars: (scene.city ? 0.3 : 1) * smooth(-7, -15, sunEl) * (1 - 0.35 * moonLight),
    lamps, rooms: Math.min(lamps, awake(hour, scene.city)), flow: scene.fountain ? smooth(-5, -1.5, w.temperatureC ?? 15) : 0, koi: scene.eaves ? smooth(4, 9, w.temperatureC ?? 15) * (1 - unit(w.snowCover)) : 0,
    // Little oil lamps are put out at dusk, on evenings dry and still enough for them, and burn down before midnight.
    sparkle: scene.sparkles && date.getMinutes() < 5 && (hour > 12 || hour < 1.6) ? smooth(0.6, 0.95, lamps) : 0,
    bustle: scene.walkers ? bustle(hour, Math.min(1, rain + snow)) : 0,
    flames: hour > 12 ? smooth(0.55, 0.95, lamps) * (1 - smooth(22.5, 23.7, hour)) * (1 - smooth(0.01, 0.06, rain + snow)) * (1 - smooth(0.45, 0.7, unit(w.windSpeed))) : 0,
    clouds: { low: heaps, high, dark, base: mix(2300, 1050, unit(overcast * 0.6 + dark * 0.5)), shadow: smooth(0.12, 0.45, low) * (1 - smooth(0.7, 0.95, low)) * smooth(2, 12, sunEl) },
    // What we see low in the west hangs a few hundred kilometres nearer the sun.
    cirrusSun: scene.city && !useMoon ? mul3(atmosphere.transmittance(9500, Math.sin((sunEl + 1.8) * DEG)), 0.8 * mix(1, 0.2, Math.max(overcast, dark))) : undefined,
    cloudSun: useMoon ? mul3(key, 1.1) : mul3(sunColor, mix(1, 0.2, Math.max(overcast, dark)) * (1 - 0.9 * closed * overcast * (1 - smooth(8, 25, sunEl)))), // no low sun finds its way under a deck that rains from edge to edge
    // Distant rain and fog take the colour of the deck above them, never brighter than it.
    cloudAmbient, fogColor: scene.city ? add(plain(mix3(mul3(skyFront, 1 - 0.3 * dark), mul3(cloudAmbient, 0.74 - 0.36 * dark), overcast), smooth(0, 0.25, fog) * (1 - night) * 0.8), cityGlow(sunEl), 0.75 - 0.25 * overcast) : mix3(mul3(skyFront, 1 - 0.3 * dark), mul3(cloudAmbient, 0.74 - 0.36 * dark), overcast), haze, mist: scene.city ? dawn * 0.1 : dawn, fog, // streets hold no valley mist
    wind, windDir: w.windDirX ?? 1, rain, snow,
    snowCover: unit(Math.max(w.snowCover ?? 0, snow * 0.5)),
    // The highest line still whitens the tops. Pictures with their own painted summit snow get none on top of it.
    snowLine: scene.city || scene.calendar && (w.snowLineFrac ?? 1) >= 1 ? 9 : w.snowLineFrac ?? 1,
    wet: unit(rain * 2.2) * (1 - unit(w.snowCover)),
    // Cold air shows it best; rain, snow and wind leave nothing of it.
    steam: scene.mugs ? mix(1, 0.45, smooth(5, 26, w.temperatureC ?? 15)) * (1 - smooth(0.01, 0.05, rain + snow)) * (1 - smooth(0.35, 0.65, wind)) : 0,
    flash: w.storm ? Math.max(0.35, unit(w.flashRate)) : 0,
    aurora: aurora * smooth(0.86, 0.55, low), // broken cloud covers it by itself; a closed deck hides it all
    fireflies: scene.fireflies === false ? 0 : flySeason(date, latitude) * night * smooth(11, 18, w.temperatureC ?? 20) * (1 - unit(rain * 4)) * (1 - unit(wind * 1.5) * 0.7) * (1 - unit(w.snowCover)),
  }
}
