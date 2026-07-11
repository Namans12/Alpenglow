import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { toWeatherState, useLiveWeather } from './liveWeather'

describe('toWeatherState', () => {
  it('maps WMO weather codes onto rain intensity and storm flag', () => {
    expect(toWeatherState(0, 10, 4)).toEqual({
      cloudDensity: 0.1,
      rainIntensity: 0,
      windSpeed: 0.1,
      storm: false,
    })
    expect(toWeatherState(53, 60).rainIntensity).toBe(0.3) // drizzle
    expect(toWeatherState(63, 80).rainIntensity).toBe(0.6) // rain
    expect(toWeatherState(81, 90).rainIntensity).toBe(0.8) // showers
    expect(toWeatherState(95, 100, 40)).toEqual({
      cloudDensity: 1,
      rainIntensity: 1,
      windSpeed: 1,
      storm: true,
    })
  })

  it('clamps cloud cover and wind into [0, 1]', () => {
    expect(toWeatherState(0, 250).cloudDensity).toBe(1)
    expect(toWeatherState(0, -5).cloudDensity).toBe(0)
    expect(toWeatherState(0, 50, 120).windSpeed).toBe(1)
    expect(toWeatherState(0, 50, -3).windSpeed).toBe(0)
  })
})

describe('useLiveWeather', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const stubGeolocation = (impl: Geolocation['getCurrentPosition']) => {
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: impl } })
  }

  it('fetches live weather once geolocation resolves', async () => {
    stubGeolocation((ok) => {
      ok({ coords: { latitude: 51.5, longitude: 0.1 } } as unknown as GeolocationPosition)
    })
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ current: { weather_code: 95, cloud_cover: 90 } })),
    )
    vi.stubGlobal('fetch', fetchMock)

    const { result } = renderHook(() => useLiveWeather())
    await waitFor(() => expect(result.current.weather).toBeDefined())

    expect(result.current.latitude).toBe(51.5)
    expect(result.current.weather).toEqual({
      cloudDensity: 0.9,
      rainIntensity: 1,
      windSpeed: 0.25, // wind_speed_10m absent in payload → 10 km/h default
      storm: true,
    })
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('api.open-meteo.com'))
  })

  it('leaves everything undefined (ambient fallback) when permission is denied', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    stubGeolocation((_ok, err) => {
      err?.({ code: 1, message: 'denied' } as GeolocationPositionError)
    })

    const { result } = renderHook(() => useLiveWeather())

    expect(result.current.weather).toBeUndefined()
    expect(result.current.latitude).toBeUndefined()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('keeps the ambient fallback when the fetch fails', async () => {
    stubGeolocation((ok) => {
      ok({ coords: { latitude: 28, longitude: 77 } } as unknown as GeolocationPosition)
    })
    vi.stubGlobal('fetch', vi.fn(async () => new Response('oops', { status: 500 })))

    const { result } = renderHook(() => useLiveWeather())
    // latitude arrives from geolocation even though weather stays ambient
    await waitFor(() => expect(result.current.latitude).toBe(28))
    expect(result.current.weather).toBeUndefined()
  })

  it('does nothing when disabled', () => {
    const getCurrentPosition = vi.fn()
    stubGeolocation(getCurrentPosition)
    const { result } = renderHook(() => useLiveWeather(false))
    expect(getCurrentPosition).not.toHaveBeenCalled()
    expect(result.current.weather).toBeUndefined()
  })
})
