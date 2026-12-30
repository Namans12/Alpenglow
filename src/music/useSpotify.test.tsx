// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({ tokens: true, begin: vi.fn(() => Promise.resolve()) }))
vi.mock('../radio/spotifyAuth', () => ({
  isSpotifyConfigured: () => true, loadTokens: () => auth.tokens ? {} : null, clearTokens: () => { auth.tokens = false },
  completeSpotifyLoginIfRedirected: () => Promise.resolve(null), getValidAccessToken: () => Promise.resolve('token'), beginSpotifyLogin: auth.begin,
}))
vi.mock('../radio/sdkLoader', () => ({ loadPlayerSdk: () => Promise.resolve() }))
import { useSpotify } from './useSpotify'

type Listener = (v: unknown) => void
const on: Record<string, Listener> = {}
const sdk = { connect: vi.fn(() => Promise.resolve(true)), disconnect: vi.fn(), addListener: (n: string, f: Listener) => { on[n] = f }, togglePlay: vi.fn(() => Promise.resolve()), activateElement: vi.fn(() => Promise.resolve()), nextTrack: vi.fn(() => Promise.resolve()), setVolume: vi.fn(() => Promise.resolve()) }
const request = vi.fn((_url: string, _init: RequestInit) => Promise.resolve({ ok: true, status: 204 }))
const A = 'spotify:playlist:2nAhUyJ1Uh00g4mYv6q4oY', B = 'spotify:track:2nAhUyJ1Uh00g4mYv6q4oY'
const body = (n: number) => JSON.parse(request.mock.calls[n][1].body as string)

beforeEach(() => {
  auth.tokens = true; request.mockClear(); sdk.togglePlay.mockClear(); vi.stubGlobal('fetch', request)
  window.Spotify = { Player: function () { return sdk } } as unknown as typeof window.Spotify
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })
const open = async (uri = A, autoStart = false) => {
  const h = renderHook(({ u }) => useSpotify(u, 40, autoStart), { initialProps: { u: uri } })
  await waitFor(() => expect(sdk.connect).toHaveBeenCalled()); await waitFor(() => expect(on.ready).toBeTruthy())
  act(() => on.ready({ device_id: 'dev' }))
  return h
}

describe('useSpotify', () => {
  it('asks to connect when signed out, and never opens a player', async () => {
    auth.tokens = false; sdk.connect.mockClear()
    const { result } = renderHook(() => useSpotify(A)); await waitFor(() => expect(result.current.status).toBe('signedOut')); expect(sdk.connect).not.toHaveBeenCalled()
  })
  it('first press starts the playlist, the next one pauses it', async () => {
    const { result } = await open(); expect(result.current.ready).toBe(true); expect(request).not.toHaveBeenCalled()
    await act(async () => result.current.toggle()); await waitFor(() => expect(request).toHaveBeenCalledTimes(1)); expect(body(0)).toEqual({ context_uri: A })
    await act(async () => result.current.toggle()); expect(sdk.togglePlay).toHaveBeenCalledTimes(1); expect(request).toHaveBeenCalledTimes(1)
  })
  it('plays by itself only when asked to', async () => { await open(A, true); await waitFor(() => expect(request).toHaveBeenCalledTimes(1)) })
  it('plays a newly pasted link', async () => { const h = await open(); await act(async () => h.rerender({ u: B })); await waitFor(() => expect(request).toHaveBeenCalledTimes(1)); expect(body(0)).toEqual({ uris: [B] }) })
  it('shows the track, and explains a refusal', async () => {
    const { result } = await open()
    act(() => on.player_state_changed({ paused: false, track_window: { current_track: { name: 'Cornfield Chase', artists: [{ name: 'Hans Zimmer' }] } } }))
    expect(result.current).toMatchObject({ playing: true, title: 'Cornfield Chase', artist: 'Hans Zimmer' })
    request.mockResolvedValueOnce({ ok: false, status: 403 }); await act(async () => result.current.toggle()); await waitFor(() => expect(result.current.error).toContain('Premium'))
  })
})
