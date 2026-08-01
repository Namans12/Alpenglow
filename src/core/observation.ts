// Pure mapping from a raw Open-Meteo `current` block onto WeatherState.
// No network, no React — every formula here is a testable pure function.
//
// The guiding idea: do NOT branch on named weather conditions. Decode the WMO
// code into orthogonal flags (see wmo.ts), then express everything else as
// continuous channels. Named cases the user cares about — "sunlight with
// drizzle", "night cloudy", "freezing fog" — are points in that space, not
// branches, so adding a case costs nothing.

import { clamp } from './palette'
import { decodeWmo } from './wmo'
import type { WeatherState } from './weather'

const clamp01 = (v: number) => clamp(v, 0, 1)

/** Raw `current` block. Every field optional — models differ by region. */
export interface CurrentObservation {
  time?: string
  weather_code?: number
  temperature_2m?: number
  dew_point_2m?: number
  relative_humidity_2m?: number
  is_day?: number
  precipitation?: number
  rain?: number
  showers?: number
  snowfall?: number
  snow_depth?: number
  cloud_cover?: number
  cloud_cover_low?: number
  cloud_cover_mid?: number
  cloud_cover_high?: number
  visibility?: number
  wind_speed_10m?: number
  wind_direction_10m?: number
  wind_gusts_10m?: number
  pressure_msl?: number
  cape?: number
  lightning_potential?: number
  freezing_level_height?: number
  shortwave_radiation?: number
  direct_radiation?: number
  diffuse_radiation?: number
  direct_normal_irradiance?: number
  terrestrial_radiation?: number
  sunshine_duration?: number
}

/** Optional air-quality block — drives haze and sunset chroma. */
export interface AirQualityObservation {
  aerosol_optical_depth?: number
  dust?: number
  pm10?: number
}

export interface ObservationContext {
  /** Ground elevation in metres, from the forecast response. */
  elevationM?: number
  airQuality?: AirQualityObservation
  /** Epoch ms the observation was fetched. */
  observedAt?: number
}

const num = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback

/**
 * Fog from visibility, log-scaled: ~1.0 at 200 m, 0 at 20 km. Visibility is
 * perceptually logarithmic — a linear map would leave everything from 5-20 km
 * looking identically clear.
 */
export function fogFromVisibility(visibilityM: number): number {
  const hi = Math.log10(20000)
  const lo = Math.log10(200)
  return clamp01((hi - Math.log10(Math.max(visibilityM, 50))) / (hi - lo))
}

export function toWeatherState(
  current: CurrentObservation,
  ctx: ObservationContext = {},
): WeatherState {
  const cond = decodeWmo(current.weather_code)

  // --- Cloud decks. Measured cover beats anything synthesised from one number.
  const hasDecks =
    typeof current.cloud_cover_low === 'number' ||
    typeof current.cloud_cover_mid === 'number' ||
    typeof current.cloud_cover_high === 'number'
  const totalCover =
    typeof current.cloud_cover === 'number'
      ? clamp01(current.cloud_cover / 100)
      : cond.impliedCover
  const stratus = hasDecks ? clamp01(num(current.cloud_cover_low, 0) / 100) : undefined
  const cumulus = hasDecks ? clamp01(num(current.cloud_cover_mid, 0) / 100) : undefined
  const cirrus = hasDecks ? clamp01(num(current.cloud_cover_high, 0) / 100) : undefined

  // Convective skies keep gaps even at high total cover — that is what makes a
  // sunlit shower possible. A stratiform deck closes over completely.
  const cape = num(current.cape, 0)
  const convective = cond.convective || cape > 800
  const cloudBreakiness = convective
    ? clamp01(1 - (stratus ?? totalCover)) * 0.9
    : clamp01(1 - totalCover)

  // --- Precipitation. Real mm/h refines the code's nominal intensity.
  const liquidMm = num(current.rain, 0) + num(current.showers, 0)
  const snowCm = num(current.snowfall, 0)
  const anyPrecip = num(current.precipitation, 0)

  const measuredRain = clamp01(Math.sqrt(liquidMm / 8))
  const measuredSnow = clamp01(Math.sqrt(snowCm / 3))
  const isSnowKind = cond.kind === 'snow' || cond.kind === 'snowGrains'

  // Prefer measured rates; fall back to the code's nominal intensity when the
  // model reports a code but no amount (common with drizzle and snow grains).
  let rainIntensity = isSnowKind ? 0 : Math.max(measuredRain, cond.kind === 'none' ? 0 : cond.baseIntensity)
  let snowIntensity = isSnowKind ? Math.max(measuredSnow, cond.baseIntensity) : measuredSnow

  // Model reports precipitation but the code says none: trust the measurement
  // and split by temperature.
  if (cond.kind === 'none' && anyPrecip > 0.05) {
    const t = num(current.temperature_2m, 10)
    if (t <= 1) snowIntensity = Math.max(snowIntensity, clamp01(Math.sqrt(anyPrecip / 3)))
    else rainIntensity = Math.max(rainIntensity, clamp01(Math.sqrt(anyPrecip / 8)))
  }

  // --- Obscuration
  let fogDensity = typeof current.visibility === 'number'
    ? fogFromVisibility(current.visibility)
    : 0
  if (cond.fog) fogDensity = Math.max(fogDensity, 0.75)

  // Mist forms even without a fog code when the dew-point depression is small
  // and the air is calm — classic dawn-over-water condition.
  const temperatureC = num(current.temperature_2m, 12)
  const dewSpread = temperatureC - num(current.dew_point_2m, temperatureC - 5)
  const windKmh = num(current.wind_speed_10m, 8)
  const mistBias = clamp01((2.5 - dewSpread) / 2.5) * clamp01(1 - windKmh / 12)
  fogDensity = Math.max(fogDensity, mistBias * 0.55)

  const aod = ctx.airQuality?.aerosol_optical_depth
  const hazeAmount = typeof aod === 'number' ? clamp01((aod - 0.06) / 0.6) : 0.15
  const dustTint = clamp01(num(ctx.airQuality?.dust, 0) / 80)

  // --- Light quality. This is the data behind "the sun just shows a sun":
  // without a beam fraction there is no principled way to decide whether to
  // draw crepuscular rays, hard shadows, and a sharp glitter path.
  const shortwave = num(current.shortwave_radiation, 0)
  const direct = num(current.direct_radiation, 0)
  const terrestrial = num(current.terrestrial_radiation, 0)
  const directFrac = shortwave > 5 ? clamp01(direct / shortwave) : 0
  const clearIndex = terrestrial > 5 ? clamp01(shortwave / terrestrial) : 0
  const sunFraction =
    typeof current.sunshine_duration === 'number'
      ? clamp01(current.sunshine_duration / 900)
      : clearIndex
  const shadowHardness = clamp01(directFrac * 1.25)

  // --- Wind. sqrt keeps a gale distinguishable from a stiff breeze instead of
  // saturating at 40 km/h like the old linear map.
  const windSpeed = clamp01(Math.sqrt(windKmh / 70))
  const gustKmh = num(current.wind_gusts_10m, windKmh)
  const gustiness = clamp01((gustKmh / Math.max(windKmh, 3) - 1) / 1.5)
  // Meteorological convention: direction is where wind blows FROM.
  const windDirX = -Math.sin((num(current.wind_direction_10m, 270) * Math.PI) / 180)

  // --- Storm. lightning_potential is Central-Europe only, so CAPE is the
  // worldwide fallback — otherwise every storm outside Europe is silent.
  const stormSeverity = clamp01(cape / 2500)
  const flashRate =
    typeof current.lightning_potential === 'number'
      ? clamp01(current.lightning_potential / 3)
      : cond.thunder
        ? 0.4 + 0.6 * stormSeverity
        : 0

  // --- Terrain / season
  const snowCover = clamp01(num(current.snow_depth, 0) / 0.25)
  const freezingLevel = num(current.freezing_level_height, 3500)
  const snowLineFrac = clamp01((freezingLevel - num(ctx.elevationM, 0)) / 2500)
  const coldTint = clamp01((5 - temperatureC) / 20)

  return {
    // Original contract
    cloudDensity: totalCover,
    rainIntensity,
    windSpeed,
    storm: cond.thunder,

    // Precipitation
    precipKind: cond.kind,
    snowIntensity,
    snowCover,
    showery: cond.convective,
    freezing: cond.freezing,
    hail: cond.hail,

    // Decks
    cirrus,
    cumulus,
    stratus,
    cloudBreakiness,

    // Obscuration
    fogDensity,
    rimeFog: cond.rime,
    hazeAmount,
    dustTint,
    visibilityM: current.visibility,

    // Wind
    windDirX,
    gustiness,

    // Light quality
    directFrac,
    clearIndex,
    sunFraction,
    shadowHardness,

    // Thermal / seasonal
    temperatureC,
    coldTint,
    snowLineFrac,

    // Storm
    stormSeverity,
    flashRate,

    // Provenance
    code: cond.code >= 0 ? cond.code : undefined,
    label: cond.label,
    isDay: typeof current.is_day === 'number' ? current.is_day === 1 : undefined,
    observedAt: ctx.observedAt,
  }
}
