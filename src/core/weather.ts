import { mulberry32 } from './prng'

export interface WeatherState {
  cloudDensity: number
  rainIntensity: number
  /** 0..1 — drives grass sway, smoke drift, cloud speed, rain slant. */
  windSpeed: number
  storm: boolean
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
