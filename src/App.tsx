import { useLiveWeather } from './core/liveWeather'
import { clamp } from './core/palette'
import { RealTimeLandscape, type RealTimeLandscapeProps } from './RealTimeLandscape'
import type { WeatherState } from './core/weather'

/**
 * Dev-only scene override via query string, e.g.
 *   ?t=720&lat=28&clouds=0.2&rain=0&wind=0.2&storm=0
 * Lets the snapshot harness render deterministic dayparts/weathers without
 * geolocation. Absent any params, the app runs on live/ambient conditions.
 */
function parseDevOverride(): RealTimeLandscapeProps['devOverride'] | null {
  if (typeof window === 'undefined') return null
  const p = new URLSearchParams(window.location.search)
  if (!p.has('t')) return null
  const f = (k: string, d: number) => Number(p.get(k) ?? d)
  const weather: WeatherState = {
    cloudDensity: clamp(f('clouds', 0.2), 0, 1),
    rainIntensity: clamp(f('rain', 0), 0, 1),
    windSpeed: clamp(f('wind', 0.2), 0, 1),
    storm: p.get('storm') === '1',
  }
  return {
    minutes: clamp(f('t', 720), 0, 1439),
    latitude: p.has('lat') ? f('lat', 28) : undefined,
    weather,
  }
}

export default function App() {
  // Live conditions from Open-Meteo once the viewer grants location access;
  // until then (or on denial/offline) both props fall back to the built-in
  // seeded ambient weather and the default latitude.
  const { weather, latitude, place } = useLiveWeather({ resolvePlace: true })
  const devOverride = parseDevOverride()
  return (
    <>
      <RealTimeLandscape
        weather={weather}
        latitude={latitude}
        devOverride={devOverride ?? undefined}
        style={{ position: 'fixed', inset: 0 }}
      />
      {!devOverride && weather?.label && (
        <div className="rtl-conditions">
          {place ? `${place} — ` : ''}
          {weather.label}
          {weather.temperatureC != null && ` · ${Math.round(weather.temperatureC)}°C`}
        </div>
      )}
    </>
  )
}
