import type { WeatherState } from './weather'

/** Bounded input channels prevent malformed observations reaching GPU uniforms. */
export function unit(value: number | undefined, fallback = 0): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value!)) : fallback
}

/** Effective beam transmission; measured direct radiation takes precedence. */
export function directTransmission(weather: WeatherState): number {
  const cover = unit(weather.cloudDensity)
  const beam = weather.directFrac == null
    ? Math.pow(1 - cover, 2)
    : unit(weather.directFrac)
  return beam * Math.exp(-3 * unit(weather.fogDensity))
}

export function horizonTransmission(elevation: number): number {
  const x = unit(elevation / 6)
  return x * x * (3 - 2 * x)
}

export function normalizeWeather(input: WeatherState): WeatherState {
  const result = { ...input }
  const channels = ['cloudDensity', 'rainIntensity', 'windSpeed', 'snowIntensity',
    'snowCover', 'cirrus', 'cumulus', 'stratus', 'cloudBreakiness', 'fogDensity',
    'hazeAmount', 'dustTint', 'directFrac', 'clearIndex', 'sunFraction',
    'shadowHardness', 'coldTint', 'snowLineFrac', 'stormSeverity', 'flashRate'] as const
  for (const key of channels) {
    if (input[key] !== undefined) result[key] = unit(input[key])
  }
  result.cloudDensity = unit(input.cloudDensity)
  result.rainIntensity = unit(input.rainIntensity)
  result.windSpeed = unit(input.windSpeed)
  if (input.windDirX != null) result.windDirX = Number.isFinite(input.windDirX)
    ? Math.max(-1, Math.min(1, input.windDirX)) : 1
  return result
}
