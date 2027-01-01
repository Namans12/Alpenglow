import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLiveWeather } from './liveWeather'

const CURRENT = {
  weather_code: 95,
  cloud_cover: 90,
  cloud_cover_low: 80,
  cloud_cover_mid: 40,
  cloud_cover_high: 20,
  wind_speed_10m: 30,
  wind_direction_10m: 270,
  temperature_2m: 18,
  visibility: 8000,
  cape: 1800,
  rain: 4,
}

// Typed with fetch's signature so `mock.calls[0][0]` is the requested URL
// rather than an empty tuple.
const okJson =
  (body: unknown) =>
  async (_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> =>
    new Response(JSON.stringify(body))

describe('useLiveWeather', () => {
  beforeEach(() => {
    localStorage.clear()
  })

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
    const fetchMock = vi.fn(okJson({ current: CURRENT, elevation: 40 }))
    vi.stubGlobal('fetch', fetchMock)

    const { result } = renderHook(() => useLiveWeather())
    await waitFor(() => expect(result.current.weather).toBeDefined())

    expect(result.current.latitude).toBe(51.5)
    expect(result.current.longitude).toBe(0.1)
    expect(result.current.weather).toMatchObject({
      cloudDensity: 0.9,
      storm: true,
      precipKind: 'rain',
      showery: true,
    })
    // Real deck measurements make it through rather than being synthesised.
    expect(result.current.weather?.stratus).toBeCloseTo(0.8, 5)
    expect(result.current.weather?.cirrus).toBeCloseTo(0.2, 5)
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('api.open-meteo.com'),
      expect.anything(),
    )
  })

  it('requests the full field surface, not just three fields', async () => {
    const fetchMock = vi.fn(okJson({ current: CURRENT }))
    vi.stubGlobal('fetch', fetchMock)

    const { result } = renderHook(() =>
      useLiveWeather({ latitude: 28, longitude: 77 }),
    )
    await waitFor(() => expect(result.current.weather).toBeDefined())

    const url = String(fetchMock.mock.calls[0][0])
    for (const field of [
      'cloud_cover_low',
      'cloud_cover_mid',
      'cloud_cover_high',
      'visibility',
      'snowfall',
      'snow_depth',
      'direct_radiation',
      'shortwave_radiation',
      'wind_direction_10m',
      'wind_gusts_10m',
      'cape',
      'freezing_level_height',
    ]) {
      expect(url, field).toContain(field)
    }
  })

  it('asks for the location again after a passing failure, but not after a refusal', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      for (const [code, asked] of [[3, 2], [1, 1]] as const) {
        const ask = vi.fn((_ok: PositionCallback, fail?: PositionErrorCallback | null) => fail?.({ code } as GeolocationPositionError))
        stubGeolocation(ask)
        const { unmount } = renderHook(() => useLiveWeather())
        act(() => { vi.advanceTimersByTime(61_000) })
        expect(ask).toHaveBeenCalledTimes(asked)
        unmount()
      }
    } finally { vi.useRealTimers() }
  })

  it('accepts fixed coordinates and never asks for geolocation', async () => {
    const getCurrentPosition = vi.fn()
    stubGeolocation(getCurrentPosition)
    vi.stubGlobal('fetch', vi.fn(okJson({ current: CURRENT })))

    const { result } = renderHook(() => useLiveWeather({ latitude: -33.9, longitude: 151.2 }))
    await waitFor(() => expect(result.current.weather).toBeDefined())

    expect(getCurrentPosition).not.toHaveBeenCalled()
    expect(result.current.latitude).toBe(-33.9)
  })

  it('rounds coordinates to 2dp so the request URL stays cacheable', async () => {
    const fetchMock = vi.fn(okJson({ current: CURRENT }))
    vi.stubGlobal('fetch', fetchMock)

    const { result } = renderHook(() =>
      useLiveWeather({ latitude: 51.507351, longitude: -0.127758 }),
    )
    await waitFor(() => expect(result.current.weather).toBeDefined())

    const url = String(fetchMock.mock.calls[0][0])
    expect(url).toContain('latitude=51.51')
    expect(url).toContain('longitude=-0.13')
  })

  it('reports an error and keeps the ambient fallback when permission is denied', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    stubGeolocation((_ok, err) => {
      err?.({ code: 1, message: 'denied' } as GeolocationPositionError)
    })

    const { result } = renderHook(() => useLiveWeather())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.weather).toBeUndefined()
    expect(result.current.error).toBe('location unavailable')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('keeps the ambient fallback when the fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('oops', { status: 500 })))

    const { result } = renderHook(() => useLiveWeather({ latitude: 28, longitude: 77 }))

    await waitFor(() => expect(result.current.error).toBeDefined())
    expect(result.current.weather).toBeUndefined()
    expect(result.current.latitude).toBe(28)
  })

  it('tries again a minute after a lost request, and stops once it is gone from the page', async () => {
    vi.useFakeTimers()
    try {
      const fetch = vi.fn<(url: string) => Promise<unknown>>(async () => { throw new Error('offline') })
      vi.stubGlobal('fetch', fetch)
      const forecasts = () => fetch.mock.calls.filter(([url]) => url.includes('/v1/forecast')).length
      const { result, unmount } = renderHook(() => useLiveWeather({ latitude: 28, longitude: 77 }))
      await act(() => vi.advanceTimersByTimeAsync(10))
      expect(forecasts()).toBe(1); expect(result.current.weather).toBeUndefined()
      fetch.mockImplementation(okJson({ current: CURRENT }) as never)
      await act(() => vi.advanceTimersByTimeAsync(60_000))
      expect(forecasts()).toBe(2); expect(result.current.weather).toBeDefined(); expect(result.current.error).toBeUndefined()
      await act(() => vi.advanceTimersByTimeAsync(120_000))
      expect(forecasts()).toBe(2)
      fetch.mockImplementation(async () => { throw new Error('offline') })
      await act(() => vi.advanceTimersByTimeAsync(430_000))
      expect(forecasts()).toBe(3); unmount()
      await vi.advanceTimersByTimeAsync(300_000)
      expect(forecasts()).toBe(3)
    } finally { vi.useRealTimers() }
  })

  it('treats an error body returned with HTTP 200 as a failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(okJson({ error: true, reason: 'Latitude must be in range' })),
    )

    const { result } = renderHook(() => useLiveWeather({ latitude: 999, longitude: 0 }))

    await waitFor(() => expect(result.current.error).toBeDefined())
    expect(result.current.weather).toBeUndefined()
  })

  it('serves the last good payload from cache while refetching', async () => {
    vi.stubGlobal('fetch', vi.fn(okJson({ current: CURRENT })))
    const { result, unmount } = renderHook(() =>
      useLiveWeather({ latitude: 28, longitude: 77 }),
    )
    await waitFor(() => expect(result.current.weather).toBeDefined())
    unmount()

    // Now go offline: the cached observation must still be shown.
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    const second = renderHook(() => useLiveWeather({ latitude: 28, longitude: 77 }))

    expect(second.result.current.weather).toBeDefined()
    await waitFor(() => expect(second.result.current.loading).toBe(false))
    // A cached payload means no error is surfaced.
    expect(second.result.current.error).toBeUndefined()
  })

  it('does nothing when disabled', () => {
    const getCurrentPosition = vi.fn()
    stubGeolocation(getCurrentPosition)
    const { result } = renderHook(() => useLiveWeather(false))
    expect(getCurrentPosition).not.toHaveBeenCalled()
    expect(result.current.weather).toBeUndefined()
    expect(result.current.loading).toBe(false)
  })
})
