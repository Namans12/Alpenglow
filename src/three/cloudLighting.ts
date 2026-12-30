import { directTransmission, horizonTransmission, unit } from '../core/lightTransport'
import type { WeatherState } from '../core/weather'

/** Exposure-scaled cloud illumination, not an absolute radiometric model. */
export function cloudLightLevels(weather: WeatherState, sunElevation: number, moonElevation: number, moonIllumination: number, night: number) {
  const beam = directTransmission(weather)
  return {
    sun: beam * unit((sunElevation + 6) / 12),
    moon: beam * horizonTransmission(moonElevation) * unit(moonIllumination) * unit(night),
    daylight: (1 - unit(night)) * unit((sunElevation + 12) / 24),
    warmth: unit(1 - Math.abs(sunElevation - 2) / 16) * (1 - unit(night)),
    storm: weather.storm ? 1 : unit(weather.rainIntensity),
  }
}
