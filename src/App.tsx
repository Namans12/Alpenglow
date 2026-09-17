import { useLiveWeather } from './core/liveWeather'
import { clamp } from './core/palette'
import { ClockReadout } from './radio/ClockReadout'
import { RadioWidget } from './radio/RadioWidget'
import { RealTimeLandscape, type RealTimeLandscapeProps } from './RealTimeLandscape'
import type { WeatherState } from './core/weather'

/**
 * Dev-only scene override via query string, e.g.
 *   ?t=720&lat=28&clouds=0.2&rain=0&wind=0.2&storm=0
 * Lets the snapshot harness (and manual browser checks) render deterministic
 * dayparts/weathers without geolocation. Absent any params, the app runs on
 * live/ambient conditions.
 *
 * The four original fields cover the public WeatherState contract; the rest
 * below are optional passthroughs for the richer fields added for live
 * weather, so hero scenes that depend on them (rainbow, halo, ground snow,
 * snow line) are reachable without a real API response.
 */
function parseDevOverride(): RealTimeLandscapeProps['devOverride'] | null {
  if (typeof window === 'undefined') return null
  const p = new URLSearchParams(window.location.search)
  if (!p.has('t')) return null
  const f = (k: string, d: number) => Number(p.get(k) ?? d)
  const fOpt = (k: string): number | undefined => (p.has(k) ? Number(p.get(k)) : undefined)
  const weather: WeatherState = {
    cloudDensity: clamp(f('clouds', 0.2), 0, 1),
    rainIntensity: clamp(f('rain', 0), 0, 1),
    windSpeed: clamp(f('wind', 0.2), 0, 1),
    storm: p.get('storm') === '1',
    precipKind: p.get('kind') as WeatherState['precipKind'],
    showery: p.has('showery') ? p.get('showery') === '1' : undefined,
    directFrac: fOpt('directFrac'),
    snowIntensity: fOpt('snowIntensity'),
    cirrus: fOpt('cirrus'),
    stratus: fOpt('stratus'),
    snowCover: fOpt('snowCover'),
    snowLineFrac: fOpt('snowLineFrac'),
    hazeAmount: fOpt('haze'),
    visibilityM: fOpt('visibility'),
  }
  return {
    minutes: clamp(f('t', 720), 0, 1439),
    latitude: p.has('lat') ? f('lat', 28) : undefined,
    weather,
  }
}

function parseRenderer(): RealTimeLandscapeProps['renderer'] {
  if (typeof window === 'undefined') return 'auto'
  const r = new URLSearchParams(window.location.search).get('renderer')
  return r === 'webgl' || r === 'svg' ? r : 'auto'
}

function parseScene3D(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('scene3D') === '1'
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
        renderer={parseRenderer()}
        scene3D={parseScene3D()}
        style={{ position: 'fixed', inset: 0 }}
      />
      <RadioWidget />
      <div className="corner-stack-left">
        <ClockReadout />
        {!devOverride && weather?.label && (
          <div className="rtl-conditions">
            {place ? `${place} · ` : ''}
            {weather.label}
            {weather.temperatureC != null && ` · ${Math.round(weather.temperatureC)}°C`}
          </div>
        )}
      </div>
    </>
  )
}
