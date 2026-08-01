import { mulberry32 } from './prng'

import type { PrecipKind } from './wmo'

/**
 * Scene weather.
 *
 * The first four fields are the original public contract and stay REQUIRED, so
 * `weatherAt()` and any host passing the old shape keep working unchanged.
 * Everything below them is optional and comes from a real observation.
 *
 * These extra fields are deliberately CONTINUOUS CHANNELS rather than a list of
 * named conditions. "Sunlit drizzle", "night cloudy", "freezing fog", "dust
 * haze at sunset" are not special-cased anywhere — each is just a point in this
 * space, so the case coverage is exhaustive by construction.
 */
export interface WeatherState {
  cloudDensity: number
  rainIntensity: number
  /** 0..1 — drives grass sway, smoke drift, cloud speed, rain slant. */
  windSpeed: number
  storm: boolean

  // --- Precipitation ------------------------------------------------------
  /** Which particle system to draw. Absent means "infer from rainIntensity". */
  precipKind?: PrecipKind
  /** 0..1 falling-snow rate, independent of rainIntensity. */
  snowIntensity?: number
  /** 0..1 lying snow — whitens meadow, roof, forest crowns. */
  snowCover?: number
  /** Convective: broken deck, sun breaks, localised shafts (WMO 80-86, 95-99). */
  showery?: boolean
  /** Supercooled precipitation — reads glassy and cold. */
  freezing?: boolean
  hail?: boolean

  // --- Cloud decks (real measurements beat a synthesised single density) ---
  /** 0..1 high cloud — cirrus family. */
  cirrus?: number
  /** 0..1 mid cloud — altocumulus / altostratus. */
  cumulus?: number
  /** 0..1 low cloud — stratocumulus / stratus / nimbostratus. */
  stratus?: number
  /** 0..1 — how much sky shows through the deck; gates rays and cast shadow. */
  cloudBreakiness?: number

  // --- Obscuration --------------------------------------------------------
  /** 0..1 from measured visibility, log-scaled. */
  fogDensity?: number
  /** Depositing rime fog — frosts vegetation white. */
  rimeFog?: boolean
  /** 0..1 aerosol load — washes out the sky, reddens low sun. */
  hazeAmount?: number
  /** 0..1 dust — pushes the haze ochre. */
  dustTint?: number
  visibilityM?: number

  // --- Wind ---------------------------------------------------------------
  /** -1..1 horizontal drift direction. +1 = toward screen-right. */
  windDirX?: number
  /** 0..1 gust factor above the mean — drives sway jitter. */
  gustiness?: number

  // --- Light quality (the fix for "the sun just shows a sun") -------------
  /** 0..1 beam fraction. >0.7 hard shadows + crepuscular rays; <0.25 fully diffuse. */
  directFrac?: number
  /** 0..1 measured vs theoretical max irradiance. */
  clearIndex?: number
  /** 0..1 fraction of the last interval that had direct sun. */
  sunFraction?: number
  /** 0..1 cast-shadow opacity. 0 = draw no shadows at all. */
  shadowHardness?: number

  // --- Thermal / seasonal -------------------------------------------------
  temperatureC?: number
  /** 0..1 cold desaturation + blue shift. */
  coldTint?: number
  /** 0..1 height of the snow line on the ranges. 0 = snow down to the lake. */
  snowLineFrac?: number

  // --- Storm --------------------------------------------------------------
  /** 0..1 from CAPE. */
  stormSeverity?: number
  /** 0..1 lightning frequency. */
  flashRate?: number

  // --- Provenance ---------------------------------------------------------
  /** Original WMO code, for debugging and the demo overlay. */
  code?: number
  label?: string
  isDay?: boolean
  /** Epoch ms of the observation — lets the UI show staleness. */
  observedAt?: number
}

interface Condition {
  weight: number
  cloud: number
  rain: number
  wind: number
  storm: boolean
}

const CONDITIONS: Condition[] = [
  { weight: 0.45, cloud: 0.12, rain: 0, wind: 0.15, storm: false }, // clear
  { weight: 0.25, cloud: 0.45, rain: 0, wind: 0.3, storm: false },  // partly cloudy
  { weight: 0.15, cloud: 0.8, rain: 0, wind: 0.4, storm: false },   // overcast
  { weight: 0.1,  cloud: 0.9, rain: 0.6, wind: 0.6, storm: false }, // rain
  { weight: 0.05, cloud: 1, rain: 1, wind: 1, storm: true },        // storm
]

const BLOCK_MS = 3 * 3_600_000

function blockCondition(blockIndex: number): Condition {
  // Knuth multiplicative hash spreads consecutive block indices across seeds.
  const rng = mulberry32(Math.imul(blockIndex, 2654435761))
  let r = rng()
  for (const c of CONDITIONS) {
    if (r < c.weight) return c
    r -= c.weight
  }
  return CONDITIONS[0]
}

// Deterministic ambient weather: each 3-hour block draws a condition from a
// seeded PRNG, and values cross-fade linearly from one block to the next, so
// weather evolves smoothly and reloading the page shows the same sky.
export function weatherAt(date: Date): WeatherState {
  const blockIndex = Math.floor(date.getTime() / BLOCK_MS)
  const f = (date.getTime() - blockIndex * BLOCK_MS) / BLOCK_MS
  const cur = blockCondition(blockIndex)
  const next = blockCondition(blockIndex + 1)
  return {
    cloudDensity: cur.cloud + (next.cloud - cur.cloud) * f,
    rainIntensity: cur.rain + (next.rain - cur.rain) * f,
    windSpeed: cur.wind + (next.wind - cur.wind) * f,
    storm: f < 0.5 ? cur.storm : next.storm,
  }
}
