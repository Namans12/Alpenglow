import { useEffect, useRef, useState } from 'react'
import {
  toWeatherState,
  type AirQualityObservation,
  type CurrentObservation,
} from './observation'
import type { WeatherState } from './weather'

// Live conditions for the demo app. The library component itself never touches
// the network — the host opts in by calling this hook and passing the result
// down as the `weather` prop.
//
// Everything degrades: no geolocation, no network, a 500, or a malformed body
// all leave `weather` undefined, and the scene falls back to seeded ambient
// weather. A last-good payload is persisted so a reload during an outage still
// shows real conditions rather than snapping back to the simulation.

const FORECAST_TTL_MS = 10 * 60_000
const AIR_QUALITY_TTL_MS = 45 * 60_000
const PLACE_TTL_MS = 7 * 24 * 3_600_000
const REQUEST_TIMEOUT_MS = 8_000
const RETRY_MS = 60_000
const CACHE_KEY = 'rtl.liveWeather.v2'

const CURRENT_FIELDS = [
  'weather_code',
  'temperature_2m',
  'relative_humidity_2m',
  'dew_point_2m',
  'is_day',
  'precipitation',
  'rain',
  'showers',
  'snowfall',
  'snow_depth',
  'cloud_cover',
  'cloud_cover_low',
  'cloud_cover_mid',
  'cloud_cover_high',
  'visibility',
  'wind_speed_10m',
  'wind_direction_10m',
  'wind_gusts_10m',
  'pressure_msl',
  'cape',
  'freezing_level_height',
  'shortwave_radiation',
  'direct_radiation',
  'diffuse_radiation',
  'direct_normal_irradiance',
  'terrestrial_radiation',
  'sunshine_duration',
].join(',')

const AIR_QUALITY_FIELDS = 'aerosol_optical_depth,dust,pm10'

export interface LiveWeather {
  weather: WeatherState | undefined
  latitude: number | undefined
  longitude: number | undefined
  /** Human-readable place label, once reverse geocoding resolves. */
  place: string | undefined
  /** True while the very first fetch is in flight. */
  loading: boolean
  /** Set when live data could not be obtained; the scene stays on ambient. */
  error: string | undefined
}

export interface LiveWeatherOptions {
  enabled?: boolean
  /** Skip geolocation and use these coordinates (tests, fixed-location hosts). */
  latitude?: number
  longitude?: number
  /** Resolve a place name for the coordinates. Costs one extra request. */
  resolvePlace?: boolean
  /** Where the last good report is kept; give each simultaneous use its own. */
  cacheKey?: string
}

interface CachedPayload {
  weather: WeatherState
  latitude: number
  longitude: number
  place?: string
  fetchedAt: number
}

const readCache = (key: string): CachedPayload | undefined => {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as CachedPayload
    return typeof parsed?.weather?.cloudDensity === 'number' ? parsed : undefined
  } catch {
    return undefined
  }
}

const writeCache = (key: string, payload: CachedPayload) => {
  try {
    localStorage.setItem(key, JSON.stringify(payload))
  } catch {
    // private mode / quota — caching is best-effort
  }
}

async function getJson(url: string, signal: AbortSignal): Promise<unknown> {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data: unknown = await res.json()
  // Open-Meteo signals errors in a 200 body.
  if (data && typeof data === 'object' && (data as { error?: boolean }).error === true) {
    throw new Error(String((data as { reason?: string }).reason ?? 'API error'))
  }
  return data
}

/** Coordinates are rounded to 2dp: ~1 km, plenty for weather, and it keeps the
 *  request URL stable so the CDN and our own cache actually hit. */
const round2 = (v: number) => Math.round(v * 100) / 100

export function useLiveWeather(
  options: LiveWeatherOptions | boolean = true,
): LiveWeather {
  const opts: LiveWeatherOptions =
    typeof options === 'boolean' ? { enabled: options } : options
  const {
    enabled = true,
    latitude: fixedLat,
    longitude: fixedLon,
    resolvePlace = false,
    cacheKey = CACHE_KEY,
  } = opts

  const [state, setState] = useState<LiveWeather>({
    weather: undefined,
    latitude: undefined,
    longitude: undefined,
    place: undefined,
    loading: enabled,
    error: undefined,
  })

  // Air quality and place change far more slowly than weather; keep them across
  // polls so a 10-minute refresh does not re-request them.
  const airQuality = useRef<{ value: AirQualityObservation; at: number } | undefined>(undefined)
  const place = useRef<{ value: string; at: number } | undefined>(undefined)

  useEffect(() => {
    if (!enabled) {
      setState((p) => ({ ...p, loading: false }))
      return
    }

    let cancelled = false
    let timer: ReturnType<typeof setInterval> | undefined
    let retry: ReturnType<typeof setTimeout> | undefined
    const controllers = new Set<AbortController>()

    const withTimeout = () => {
      const c = new AbortController()
      controllers.add(c)
      const id = setTimeout(() => c.abort(), REQUEST_TIMEOUT_MS)
      const done = () => {
        clearTimeout(id)
        controllers.delete(c)
      }
      return { signal: c.signal, done }
    }

    const loadAirQuality = async (lat: number, lon: number, now: number) => {
      if (airQuality.current && now - airQuality.current.at < AIR_QUALITY_TTL_MS) {
        return airQuality.current.value
      }
      const { signal, done } = withTimeout()
      try {
        const url =
          'https://air-quality-api.open-meteo.com/v1/air-quality' +
          `?latitude=${round2(lat)}&longitude=${round2(lon)}` +
          `&current=${AIR_QUALITY_FIELDS}&domains=cams_global`
        const data = (await getJson(url, signal)) as { current?: AirQualityObservation }
        const value = data.current ?? {}
        airQuality.current = { value, at: now }
        return value
      } catch {
        // Optional signal — haze falls back to a neutral default.
        return airQuality.current?.value
      } finally {
        done()
      }
    }

    const loadPlace = async (lat: number, lon: number, now: number) => {
      if (!resolvePlace) return undefined
      if (place.current && now - place.current.at < PLACE_TTL_MS) return place.current.value
      const { signal, done } = withTimeout()
      try {
        const url =
          'https://api.bigdatacloud.net/data/reverse-geocode-client' +
          `?latitude=${round2(lat)}&longitude=${round2(lon)}&localityLanguage=en`
        const data = (await getJson(url, signal)) as {
          city?: string
          locality?: string
          principalSubdivision?: string
          countryName?: string
        }
        const town = data.city || data.locality || data.principalSubdivision
        const value = [town, data.countryName].filter(Boolean).join(', ')
        if (value) {
          place.current = { value, at: now }
          return value
        }
      } catch {
        // Fall through to the zero-network timezone label.
      } finally {
        done()
      }
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
        return tz?.split('/').pop()?.replace(/_/g, ' ')
      } catch {
        return undefined
      }
    }

    const load = async (lat: number, lon: number) => {
      const now = Date.now()
      const { signal, done } = withTimeout()
      try {
        const url =
          'https://api.open-meteo.com/v1/forecast' +
          `?latitude=${round2(lat)}&longitude=${round2(lon)}` +
          `&current=${CURRENT_FIELDS}` +
          '&timezone=auto&wind_speed_unit=kmh&precipitation_unit=mm&temperature_unit=celsius'
        const data = (await getJson(url, signal)) as {
          current?: CurrentObservation
          elevation?: number
        }
        if (cancelled || !data.current) return

        const [aq, placeName] = await Promise.all([
          loadAirQuality(lat, lon, now),
          loadPlace(lat, lon, now),
        ])
        if (cancelled) return

        const weather = toWeatherState(data.current, {
          elevationM: data.elevation,
          airQuality: aq,
          observedAt: now,
        })
        setState({
          weather,
          latitude: lat,
          longitude: lon,
          place: placeName,
          loading: false,
          error: undefined,
        })
        writeCache(cacheKey, { weather, latitude: lat, longitude: lon, place: placeName, fetchedAt: now })
      } catch (err) {
        if (cancelled) return
        // One lost request must not leave the screen on old or made-up weather until the next round.
        clearTimeout(retry)
        retry = setTimeout(() => void load(lat, lon), RETRY_MS)
        const message = err instanceof Error ? err.message : 'fetch failed'
        // Only surface an error when there is nothing cached to show.
        setState((prev) => ({
          ...prev,
          loading: false,
          error: prev.weather ? undefined : message,
        }))
      } finally {
        done()
      }
    }

    const start = (lat: number, lon: number) => {
      if (cancelled) return
      setState((prev) => ({ ...prev, latitude: lat, longitude: lon }))
      void load(lat, lon)
      timer = setInterval(() => {
        // Do not poll a hidden tab; refetch happens on the visibility change.
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
        void load(lat, lon)
      }, FORECAST_TTL_MS)
    }

    // Seed from the last good payload so an offline reload still shows real
    // conditions instead of snapping back to the simulation.
    const saved = readCache(cacheKey)
    const elsewhere = (lat?: number, lon?: number) => typeof fixedLat === 'number' && typeof fixedLon === 'number' && lat !== undefined && lon !== undefined && (Math.abs(lat - fixedLat) > 0.05 || Math.abs(lon - fixedLon) > 0.05)
    const cached = saved && !elsewhere(saved.latitude, saved.longitude) ? saved : undefined
    airQuality.current = place.current = undefined
    if (!cached) setState((prev) => (elsewhere(prev.latitude, prev.longitude) ? { ...prev, weather: undefined, place: undefined, loading: true } : prev))
    if (cached) {
      setState({
        weather: cached.weather,
        latitude: cached.latitude,
        longitude: cached.longitude,
        place: cached.place,
        loading: true,
        error: undefined,
      })
    }

    if (typeof fixedLat === 'number' && typeof fixedLon === 'number') {
      start(fixedLat, fixedLon)
    } else if (typeof navigator !== 'undefined' && navigator.geolocation) {
      const locate = () => navigator.geolocation.getCurrentPosition(
        (position) => { if (!cancelled) start(position.coords.latitude, position.coords.longitude) },
        (failure) => {
          if (cancelled) return
          // Refused is an answer. Anything else may pass: a screen left on all day must not stay on made-up weather.
          if (failure?.code !== 1) retry = setTimeout(locate, RETRY_MS)
          setState((prev) => ({
            ...prev,
            loading: false,
            error: prev.weather ? undefined : 'location unavailable',
          }))
        },
        { maximumAge: 3_600_000, timeout: 10_000 },
      )
      locate()
    } else {
      setState((prev) => ({ ...prev, loading: false, error: 'geolocation unsupported' }))
    }

    const onWake = () => {
      if (document.visibilityState === 'visible') {
        setState((prev) => {
          if (prev.latitude != null && prev.longitude != null) {
            void load(prev.latitude, prev.longitude)
          }
          return prev
        })
      }
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onWake)
      window.addEventListener('online', onWake)
    }

    return () => {
      cancelled = true
      if (timer) clearInterval(timer)
      clearTimeout(retry)
      controllers.forEach((c) => c.abort())
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onWake)
        window.removeEventListener('online', onWake)
      }
    }
  }, [enabled, fixedLat, fixedLon, resolvePlace, cacheKey])

  return state
}
