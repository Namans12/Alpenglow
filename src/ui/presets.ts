import type { WeatherState } from '../core/weather'

export type PresetId = 'clear' | 'cloudy' | 'overcast' | 'rain' | 'storm' | 'snow' | 'fog'
const base: WeatherState = { cloudDensity: 0.08, rainIntensity: 0, windSpeed: 0.15, storm: false, temperatureC: 19, windDirX: 1 }
export const PRESETS: { id: PresetId; label: string; weather: WeatherState }[] = [
  { id: 'clear', label: 'Clear', weather: { ...base, cirrus: 0.25 } },
  { id: 'cloudy', label: 'Cloudy', weather: { ...base, cloudDensity: 0.48, windSpeed: 0.3, directFrac: 0.7 } },
  { id: 'overcast', label: 'Overcast', weather: { ...base, cloudDensity: 0.95, stratus: 0.9, windSpeed: 0.25, directFrac: 0.05 } },
  { id: 'rain', label: 'Rain', weather: { ...base, cloudDensity: 0.94, stratus: 0.9, rainIntensity: 0.6, precipKind: 'rain', windSpeed: 0.4, directFrac: 0 } },
  { id: 'storm', label: 'Storm', weather: { ...base, cloudDensity: 1, stratus: 1, rainIntensity: 1, precipKind: 'rain', windSpeed: 0.9, storm: true, flashRate: 0.8, directFrac: 0 } },
  { id: 'snow', label: 'Snow', weather: { ...base, cloudDensity: 0.9, stratus: 0.85, snowIntensity: 0.7, precipKind: 'snow', snowCover: 0.9, snowLineFrac: 0, temperatureC: -3, directFrac: 0.05 } },
  { id: 'fog', label: 'Fog', weather: { ...base, cloudDensity: 0.7, fogDensity: 0.55, windSpeed: 0.05, directFrac: 0.2, temperatureC: 8 } },
]
