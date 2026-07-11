import { useEffect, useState } from 'react'
import type { WeatherState } from './weather'

// Maps Open-Meteo's current conditions onto the scene's WeatherState.
// WMO code ladder: 95+ thunderstorm, 80+ showers (incl. snow showers),
// 61+ rain/snow, 51+ drizzle. Snow renders as precipitation — the scene
// has no snow layer. Wind normalizes ~40 km/h to full strength.
export function toWeatherState(
  code: number,
  cloudCover: number,
  windKmh = 10,
): WeatherState {
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
  const rainIntensity =
    code >= 95 ? 1 : code >= 80 ? 0.8 : code >= 61 ? 0.6 : code >= 51 ? 0.3 : 0
  return {
    cloudDensity: clamp01(cloudCover / 100),
    rainIntensity,
    windSpeed: clamp01(windKmh / 40),
    storm: code >= 95,
  }
}

export interface LiveWeather {
  weather: WeatherState | undefined
  latitude: number | undefined
}

const REFRESH_MS = 15 * 60_000

// Live weather for the demo app: geolocate once, then poll Open-Meteo
// (keyless, CORS-enabled) every 15 minutes. Everything degrades to the
// seeded ambient weather: `weather` stays undefined until a fetch succeeds,
// and on permission denial or network failure it simply never resolves.
export function useLiveWeather(enabled = true): LiveWeather {
  const [state, setState] = useState<LiveWeather>({
    weather: undefined,
    latitude: undefined,
  })

  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined' || !navigator.geolocation) return
    let cancelled = false
    let timer: ReturnType<typeof setInterval> | undefined

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (cancelled) return
        const { latitude, longitude } = position.coords
        setState((prev) => ({ ...prev, latitude }))

        const load = async () => {
          try {
            const url =
              'https://api.open-meteo.com/v1/forecast' +
              `?latitude=${latitude.toFixed(4)}&longitude=${longitude.toFixed(4)}` +
              '&current=weather_code,cloud_cover,wind_speed_10m'
            const res = await fetch(url)
            if (!res.ok) return
            const data: unknown = await res.json()
            const current = (
              data as {
                current?: {
                  weather_code?: unknown
                  cloud_cover?: unknown
                  wind_speed_10m?: unknown
                }
              }
            ).current
            if (cancelled || typeof current?.weather_code !== 'number') return
            const cloudCover =
              typeof current.cloud_cover === 'number' ? current.cloud_cover : 50
            const windKmh =
              typeof current.wind_speed_10m === 'number' ? current.wind_speed_10m : 10
            setState({
              latitude,
              weather: toWeatherState(current.weather_code, cloudCover, windKmh),
            })
          } catch {
            // network failure: keep whatever we had (ambient fallback)
          }
        }

        void load()
        timer = setInterval(() => void load(), REFRESH_MS)
      },
      () => {
        // permission denied / unavailable: stay on ambient weather
      },
      { maximumAge: 3_600_000, timeout: 10_000 },
    )

    return () => {
      cancelled = true
      if (timer) clearInterval(timer)
    }
  }, [enabled])

  return state
}
