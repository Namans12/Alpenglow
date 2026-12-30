import { moonState } from './moon'
import { computeOptics, type OpticsState } from './optics'
import { clamp, lerpHex, scenePalette, shadeHex, type ScenePalette } from './palette'
import { clampLat, solarPosition } from './sun'
import { weatherAt, type WeatherState } from './weather'
import { directTransmission, horizonTransmission, normalizeWeather } from './lightTransport'

export interface SceneConfig {
  latitude?: number
  weather?: WeatherState
}

export interface BodyState {
  elevationDeg: number
  x: number
  y: number
  visible: boolean
}

export interface CloudMix {
  /** High thin streaks — prominent in clear/partly-cloudy skies. */
  cirrus: number
  /** Puffy mid-level clouds — the workhorse layer. */
  cumulus: number
  /** Flat dark deck — overcast and storms. */
  stratus: number
  /** Low mist hugging the lake — calm dawns/dusks and rain. */
  fog: number
}

export interface Glitter {
  /** Screen x fraction of the light column on the water. */
  x: number
  /** 0..1 — brightness of the glitter path. */
  strength: number
  /** True for sun (warm tint), false for moon (cool tint). */
  warm: boolean
}

/**
 * Directional key-light state derived from whichever body is up. Graphic,
 * not physically simulated — it lets terrain facets, snow, clouds, and the
 * cabin react to whether the light comes from the left, right, or above.
 */
export interface LightingState {
  /** -1 (key light from the left) .. 1 (from the right); ~0 is overhead. */
  keyX: number
  /** 0..1 — golden-hour warmth, peaks at the horizon. */
  warmth: number
  /** 0..1 — strength of cast shadow / facet contrast. */
  shadowStrength: number
  /** 0..1 — edge/rim light, strongest at golden hour and on bright nights. */
  rimStrength: number
  /** 0..1 — darkness, drives cool nocturnal fills. */
  night: number
}

export interface SceneState {
  date: Date
  sun: BodyState
  moon: BodyState & { phase: number; illumination: number }
  sky: ScenePalette
  starOpacity: number
  weather: WeatherState
  /** 0..1 — global wind driving grass, smoke, clouds, rain slant. */
  wind: number
  /** 0..1 — sun-near-horizon glare boost (drives bloom + flare size). */
  glare: number
  clouds: CloudMix
  /** Light column on the lake from whichever body is up, or null. */
  glitter: Glitter | null
  /** Directional key-light state shared across terrain, clouds, cabin. */
  lighting: LightingState
  /** Derived atmospheric optics: aureole, godrays, twilight bands, alpenglow. */
  optics: OpticsState
  flags: {
    isNight: boolean
    isGoldenHour: boolean
    windowsLit: boolean
    firefliesActive: boolean
    birdsActive: boolean
  }
}

export const DEFAULT_LATITUDE = 28
export const HORIZON_Y = 0.78

// The scene's visual horizon is the mountain ridgeline (~y 0.48), not the
// lake: a body at elevation 0° sits on the ridge and sinks behind it.
function toScreen(hourAngleDeg: number, elevationDeg: number) {
  return {
    x: clamp(0.5 + hourAngleDeg / 220, 0.06, 0.94),
    y: clamp(0.48 - (elevationDeg / 90) * 0.42, 0.04, 1),
  }
}

// Heavy cloud grays and dims the whole world — every layer reads the
// palette, so blending here propagates the overcast look everywhere.
function overcast(p: ScenePalette, cloudDensity: number): ScenePalette {
  if (cloudDensity <= 0.01) return p
  const t = Math.pow(cloudDensity, 1.4) * 0.55
  const lightIntensity = p.lightIntensity * (1 - 0.45 * cloudDensity)
  const gray = shadeHex('#93a0b1', 0.2 + 0.8 * lightIntensity)
  const mix = (c: string) => lerpHex(c, gray, t)
  const glowCore = lerpHex(p.glowCore, gray, t * 0.8)
  return {
    sky: p.sky.map(mix) as ScenePalette['sky'],
    glow: glowCore,
    glowCore,
    glowEdge: lerpHex(p.glowEdge, gray, t * 0.8),
    haze: mix(p.haze),
    ramp: p.ramp.map(mix) as ScenePalette['ramp'],
    ambient: mix(p.ambient),
    lightIntensity,
  }
}

// Real measured decks beat anything synthesised from a single density: the
// three cloud_cover_low/mid/high fields map straight onto the three families,
// which is what stops every sky from looking like the same sky.
function cloudMix(weather: WeatherState, sunElevationDeg: number): CloudMix {
  const d = weather.cloudDensity
  // Fallbacks for the seeded ambient simulation, which has only one density:
  // stratus takes over as it approaches overcast, cumulus dominates the middle,
  // cirrus streaks belong to mostly-clear skies.
  const stratus = weather.stratus ?? clamp((d - 0.6) / 0.4, 0, 1)
  const cumulus =
    weather.cumulus ?? clamp((d - 0.1) * 2, 0, 1) * (1 - stratus * 0.8)
  const cirrus =
    weather.cirrus ??
    clamp(0.25 + d * 1.2, 0, 0.8) * (1 - clamp((d - 0.4) / 0.3, 0, 1))
  const dawnDusk = clamp(1 - Math.abs(sunElevationDeg) / 8, 0, 1)
  const calm = clamp(1 - weather.windSpeed / 0.45, 0, 1)
  const ambientFog = dawnDusk * calm * 0.8 + weather.rainIntensity * 0.25
  // A measured visibility beats the dawn heuristic whenever it is worse.
  const fog = clamp(Math.max(weather.fogDensity ?? 0, ambientFog), 0, 1)
  return { cirrus, cumulus, stratus, fog }
}

export function computeScene(date: Date, config: SceneConfig = {}): SceneState {
  const latitude = clampLat(config.latitude ?? DEFAULT_LATITUDE)
  const sun = solarPosition(date, latitude)
  const moon = moonState(date, latitude)
  const weather = normalizeWeather(config.weather ?? weatherAt(date))
  const sky = overcast(scenePalette(sun.elevationDeg), weather.cloudDensity)

  const darkness = clamp((-sun.elevationDeg - 3) / 9, 0, 1)
  const starOpacity = darkness * Math.pow(1 - weather.cloudDensity, 2) * Math.exp(-4 * (weather.fogDensity ?? 0))

  const sunScreen = toScreen(sun.hourAngleDeg, sun.elevationDeg)
  const moonScreen = toScreen(moon.hourAngleDeg, moon.elevationDeg)
  const sunVisible = sun.elevationDeg > -10
  const moonVisible = moon.elevationDeg > -8

  // Glare peaks with the sun on the horizon and fades out by ~20° up
  // (or 10° below, once the sun is truly gone). Cloud cover mutes it.
  const glare = sunVisible
    ? clamp(1 - Math.abs(sun.elevationDeg) / 20, 0, 1) *
      clamp(1 - weather.cloudDensity * 0.6, 0, 1)
    : 0

  // Whichever body is up lays a light column on the water. Clouds mute it,
  // and a fully overcast sky kills it entirely.
  const cloudMute = directTransmission(weather)
  let glitter: Glitter | null = null
  if (sunVisible && sun.elevationDeg > -2) {
    glitter = { x: sunScreen.x, strength: clamp(0.35 + glare * 0.65, 0, 1) * cloudMute * horizonTransmission(sun.elevationDeg), warm: true }
  } else if (moonVisible && moon.illumination > 0.15) {
    glitter = { x: moonScreen.x, strength: 0.55 * moon.illumination * cloudMute * horizonTransmission(moon.elevationDeg), warm: false }
  }
  if (glitter && glitter.strength < 0.05) glitter = null

  // Directional key light: whichever body is up sets the horizontal key.
  // The sun's hour angle is negative in the morning (east/left) and
  // positive in the evening (west/right); at noon it is ~0 (overhead).
  const keySource = sunVisible
    ? sun.hourAngleDeg
    : moonVisible
      ? moon.hourAngleDeg
      : 0
  const lighting: LightingState = {
    keyX: clamp(keySource / 95, -1, 1),
    warmth: glare,
    shadowStrength: clamp(sky.lightIntensity, 0, 1) * cloudMute,
    rimStrength: clamp(Math.max(glare, darkness * 0.35), 0, 1),
    night: darkness,
  }

  return {
    date,
    sun: {
      elevationDeg: sun.elevationDeg,
      ...sunScreen,
      visible: sunVisible,
    },
    moon: {
      elevationDeg: moon.elevationDeg,
      ...moonScreen,
      visible: moonVisible,
      phase: moon.phase,
      illumination: moon.illumination,
    },
    sky,
    starOpacity,
    weather,
    wind: weather.windSpeed,
    glare,
    clouds: cloudMix(weather, sun.elevationDeg),
    glitter,
    lighting,
    optics: computeOptics(sun.elevationDeg, sunScreen, weather),
    flags: {
      isNight: sun.elevationDeg < -6,
      isGoldenHour: sun.elevationDeg > -4 && sun.elevationDeg < 8,
      windowsLit: sun.elevationDeg < 0,
      firefliesActive: sun.elevationDeg < -5 && weather.rainIntensity === 0,
      birdsActive:
        sun.elevationDeg > 0 && sun.elevationDeg < 20 && sun.hourAngleDeg < 0,
    },
  }
}
