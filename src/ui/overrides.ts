import { clamp } from '../core/palette'
import type { WeatherState } from '../core/weather'

export interface SceneOverride { minutes: number; latitude?: number; day?: number; scene?: string; weather: WeatherState }

/** Reproducible scenes from the address bar, e.g. ?t=1080&lat=28&clouds=0.4&rain=0&wind=0.3 (day = day of year). */
export function parseOverride(search: string): SceneOverride | null {
  const p = new URLSearchParams(search)
  if (!p.has('t')) return null
  const num = (k: string) => { const v = p.get(k), n = Number(v); return v !== null && v !== '' && Number.isFinite(n) ? n : undefined }
  const unit = (k: string, d: number) => clamp(num(k) ?? d, 0, 1)
  return {
    minutes: clamp(num('t') ?? 720, 0, 1439), latitude: num('lat'), day: num('day'), scene: p.get('scene') ?? undefined,
    weather: {
      cloudDensity: unit('clouds', 0.2), rainIntensity: unit('rain', 0), windSpeed: unit('wind', 0.2), storm: p.get('storm') === '1',
      precipKind: (p.get('kind') as WeatherState['precipKind']) ?? undefined,
      directFrac: num('directFrac'), snowIntensity: num('snowIntensity'), cirrus: num('cirrus'), stratus: num('stratus'), snowCover: num('snowCover'),
      snowLineFrac: num('snowLineFrac'), hazeAmount: num('haze'), fogDensity: num('fog'), windDirX: num('windDirX'), temperatureC: num('temp'),
      flashRate: p.get('storm') === '1' ? 0.8 : undefined,
    },
  }
}
