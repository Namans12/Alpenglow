// WMO 4677 weather interpretation codes, as emitted by Open-Meteo.
//
// The codes are NOT an ordered severity scale: 82 (violent rain shower) sorts
// above 71 (slight snow) but the two are unrelated. Decomposing each code into
// orthogonal flags — rather than thresholding the number — is what lets the
// scene tell drizzle from snow grains from a hailstorm.
//
// Two axes carry most of the visual weight:
//   * `kind`      — which particle system to render, if any.
//   * `convective`— showers (80-86) and thunderstorms fall out of broken
//                   cumulonimbus with sun breaks between them; stratiform
//                   precipitation (51-77) comes from a flat uniform deck.
//                   This is precisely the "sunlight with drizzle" case, and
//                   it is readable straight off the code.

export type PrecipKind = 'none' | 'drizzle' | 'rain' | 'snow' | 'snowGrains' | 'hail'

export interface WmoCondition {
  /** The code this was decoded from, or -1 when unrecognised. */
  code: number
  /** Human-readable label — used in the demo overlay and for debugging. */
  label: string
  kind: PrecipKind
  /** 0..1 nominal strength implied by the code alone, before real mm/h refines it. */
  baseIntensity: number
  /** Showery/convective: broken cloud, sun breaks, localised shafts. */
  convective: boolean
  /** Supercooled — reads visually cold and glassy (freezing drizzle/rain). */
  freezing: boolean
  /** Fog or depositing rime fog. */
  fog: boolean
  /** Rime fog specifically: frosts the trees white. */
  rime: boolean
  /** Thunderstorm — enables lightning. */
  thunder: boolean
  /** Hail is reported (Central Europe models only — never gate lightning on it). */
  hail: boolean
  /** Cloud cover implied when no measured cover is available, 0..1. */
  impliedCover: number
}

function make(
  code: number,
  label: string,
  kind: PrecipKind,
  baseIntensity: number,
  impliedCover: number,
  extra: Partial<WmoCondition> = {},
): WmoCondition {
  return {
    code,
    label,
    kind,
    baseIntensity,
    impliedCover,
    convective: false,
    freezing: false,
    fog: false,
    rime: false,
    thunder: false,
    hail: false,
    ...extra,
  }
}

const TABLE: Record<number, WmoCondition> = {
  0: make(0, 'Clear sky', 'none', 0, 0.02),
  1: make(1, 'Mainly clear', 'none', 0, 0.2),
  2: make(2, 'Partly cloudy', 'none', 0, 0.5),
  3: make(3, 'Overcast', 'none', 0, 0.95),

  45: make(45, 'Fog', 'none', 0, 0.9, { fog: true }),
  48: make(48, 'Depositing rime fog', 'none', 0, 0.9, { fog: true, rime: true }),

  51: make(51, 'Light drizzle', 'drizzle', 0.18, 0.9),
  53: make(53, 'Moderate drizzle', 'drizzle', 0.3, 0.95),
  55: make(55, 'Dense drizzle', 'drizzle', 0.42, 1),
  56: make(56, 'Light freezing drizzle', 'drizzle', 0.2, 0.95, { freezing: true }),
  57: make(57, 'Dense freezing drizzle', 'drizzle', 0.38, 1, { freezing: true }),

  61: make(61, 'Slight rain', 'rain', 0.3, 0.95),
  63: make(63, 'Moderate rain', 'rain', 0.55, 1),
  65: make(65, 'Heavy rain', 'rain', 0.85, 1),
  66: make(66, 'Light freezing rain', 'rain', 0.35, 1, { freezing: true }),
  67: make(67, 'Heavy freezing rain', 'rain', 0.75, 1, { freezing: true }),

  71: make(71, 'Slight snow', 'snow', 0.28, 0.95),
  73: make(73, 'Moderate snow', 'snow', 0.55, 1),
  75: make(75, 'Heavy snow', 'snow', 0.85, 1),
  77: make(77, 'Snow grains', 'snowGrains', 0.25, 0.95),

  80: make(80, 'Slight rain showers', 'rain', 0.35, 0.6, { convective: true }),
  81: make(81, 'Moderate rain showers', 'rain', 0.6, 0.7, { convective: true }),
  82: make(82, 'Violent rain showers', 'rain', 0.95, 0.85, { convective: true }),
  85: make(85, 'Slight snow showers', 'snow', 0.35, 0.65, { convective: true }),
  86: make(86, 'Heavy snow showers', 'snow', 0.8, 0.85, { convective: true }),

  95: make(95, 'Thunderstorm', 'rain', 0.8, 0.9, { convective: true, thunder: true }),
  96: make(96, 'Thunderstorm with slight hail', 'hail', 0.85, 0.95, {
    convective: true,
    thunder: true,
    hail: true,
  }),
  99: make(99, 'Thunderstorm with heavy hail', 'hail', 1, 1, {
    convective: true,
    thunder: true,
    hail: true,
  }),
}

/** Unrecognised codes degrade to "no precipitation, trust the measured cover". */
const UNKNOWN = make(-1, 'Unknown', 'none', 0, 0.5)

export function decodeWmo(code: number | undefined | null): WmoCondition {
  if (typeof code !== 'number' || !Number.isFinite(code)) return UNKNOWN
  return TABLE[code] ?? UNKNOWN
}

/** Every code the table knows — used by tests to assert full coverage. */
export const WMO_CODES: readonly number[] = Object.keys(TABLE).map(Number)
