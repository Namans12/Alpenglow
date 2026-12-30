import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SpotifySdkPlaybackState, SpotifySdkPlayer } from './spotifySdkTypes'
vi.mock('./spotifyAuth', () => ({
  isSpotifyConfigured: () => true, loadTokens: () => ({ accessToken: 'test' }),
  completeSpotifyLoginIfRedirected: async () => null, getValidAccessToken: async () => 'test',
  clearTokens: vi.fn(), beginSpotifyLogin: vi.fn(),
}))
vi.mock('./spotifyApi', async importOriginal => ({
  ...await importOriginal<typeof import('./spotifyApi')>(),
  fetchPlaylistWithTracks: async () => ({ info: { name: 'Test playlist', totalTracks: 0 }, tracks: [], truncated: false }),
  playPlaylist: vi.fn(async () => {}), pausePlayback: vi.fn(async () => {}),
  resumePlayback: vi.fn(async () => {}), skipToNext: vi.fn(async () => {}), skipToPrevious: vi.fn(async () => {}),
}))
import { useSpotifyPlayer } from './useSpotifyPlayer'

let listeners: Record<string, (value: never) => void>
let player: SpotifySdkPlayer
beforeEach(() => {
  vi.useFakeTimers(); listeners = {}
  player = {
    connect: vi.fn(async () => true), disconnect: vi.fn(), pause: vi.fn(async () => {}),
    seek: vi.fn(async () => {}), setVolume: vi.fn(async () => {}), activateElement: vi.fn(async () => {}),
    togglePlay: vi.fn(async () => {}), getCurrentState: vi.fn(async () => null), removeListener: vi.fn(),
    addListener: ((name: string, listener: (v: never) => void) => { listeners[name] = listener }) as SpotifySdkPlayer['addListener'],
  }
  window.Spotify = { Player: class { constructor() { return player } } as unknown as NonNullable<Window['Spotify']>['Player'] }
})
afterEach(() => { vi.useRealTimers(); delete window.Spotify })
async function ready() {
  await act(async () => { await Promise.resolve(); await Promise.resolve() })
  act(() => listeners.ready({ device_id: 'device' } as never))
}
it('retains a ready device, unlocks playback, polls, and pauses on source switches', async () => {
  const { result, rerender, unmount } = renderHook(({ active }) => useSpotifyPlayer('playlist', active), { initialProps: { active: true } })
  await ready()
  expect(result.current.status).toBe('ready')
  expect(player.disconnect).not.toHaveBeenCalled()
  act(() => result.current.togglePlayPause())
  expect(player.activateElement).toHaveBeenCalledOnce()
  const state: SpotifySdkPlaybackState = { paused: false, position: 30000, duration: 120000,
    track_window: { current_track: { id: 'a', uri: 'spotify:track:a', name: 'Track', artists: [], duration_ms: 120000 }, next_tracks: [], previous_tracks: [] } }
  act(() => listeners.player_state_changed(state as never))
  expect(result.current.positionMs).toBe(30000)
  act(() => { result.current.seek(999000); result.current.setVolume(-3) })
  expect(player.seek).toHaveBeenCalledWith(120000); expect(player.setVolume).toHaveBeenCalledWith(0)
  rerender({ active: false })
  await act(async () => { await Promise.resolve() })
  expect(player.pause).toHaveBeenCalled(); expect(player.disconnect).not.toHaveBeenCalled()
  unmount(); expect(player.disconnect).toHaveBeenCalledOnce()
})
it('ignores late SDK errors from a disconnected player', async () => {
  const { unmount } = renderHook(() => useSpotifyPlayer('playlist'))
  await ready(); unmount()
  expect(() => listeners.authentication_error({ message: 'late' } as never)).not.toThrow()
})
it('retains a saved session after an SDK authentication failure and retries without login', async () => {
  const { result } = renderHook(() => useSpotifyPlayer('playlist'))
  await ready()
  act(() => listeners.authentication_error({ message: 'Temporary failure' } as never))
  expect(result.current.status).toBe('error')
  expect(result.current.errorMessage).toContain('login is saved')
  await act(async () => { result.current.retry(); await Promise.resolve() })
  expect(result.current.status).toBe('connecting')
  await act(async () => { listeners.ready({ device_id: 'new-device' } as never); await Promise.resolve() })
  expect(result.current.status).toBe('ready')
})
