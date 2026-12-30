import { describe, expect, it } from 'vitest'
import { sdkStateToQueue, sdkStateToTrack } from './useSpotifyPlayer'
import type { SpotifySdkPlaybackState, SpotifySdkTrack } from './spotifySdkTypes'

function track(id: string, name: string): SpotifySdkTrack {
  return { id, name, artists: [{ name: 'Someone' }], duration_ms: 100_000, uri: `spotify:track:${id}` }
}

function state(overrides: Partial<SpotifySdkPlaybackState> = {}): SpotifySdkPlaybackState {
  return {
    paused: false,
    position: 0,
    duration: 240_000,
    track_window: {
      current_track: {
        id: 'track-1',
        name: 'Cornfield Chase',
        artists: [{ name: 'Hans Zimmer' }],
        duration_ms: 127_000,
        uri: 'spotify:track:track-1',
      },
      previous_tracks: [],
      next_tracks: [],
    },
    ...overrides,
  }
}

describe('sdkStateToTrack', () => {
  it('keeps album artwork for the dock and compact disc without requiring playlist API access', () => {
    const s = state()
    s.track_window.current_track.album = { images: [{ url: 'https://i.scdn.co/image/example' }] }
    expect(sdkStateToTrack(s)?.imageUrl).toBe('https://i.scdn.co/image/example')
  })
  // This mapping is the whole reason now-playing survives a 403 on the
  // playlist endpoints: it comes from the Web Playback SDK, not the Web API.
  it('maps an SDK playback state to a track', () => {
    expect(sdkStateToTrack(state())).toEqual({
      id: 'track-1',
      name: 'Cornfield Chase',
      artists: 'Hans Zimmer',
      durationMs: 127_000,
      uri: 'spotify:track:track-1',
    })
  })

  it('joins multiple artists the same way the listing does', () => {
    const s = state()
    s.track_window.current_track.artists = [{ name: 'pandora.' }, { name: 'chillwithme' }]
    expect(sdkStateToTrack(s)?.artists).toBe('pandora., chillwithme')
  })

  it('survives a state with no current track', () => {
    const s = state()
    // The SDK really does emit states with an absent track window mid-handoff.
    s.track_window = undefined as unknown as SpotifySdkPlaybackState['track_window']
    expect(sdkStateToTrack(s)).toBeNull()
  })

  it('survives a track with no artists array', () => {
    const s = state()
    s.track_window.current_track.artists = undefined as unknown as Array<{ name: string }>
    expect(sdkStateToTrack(s)?.artists).toBe('')
  })
})

describe('sdkStateToQueue', () => {
  // This is the whole fallback for the case Spotify reported: playback works
  // but Spotify refuses to serve the playlist's track listing over the Web
  // API at all — no Web API call in this function, so nothing to refuse.
  it('orders previous, current, then next', () => {
    const s = state()
    s.track_window.previous_tracks = [track('p1', 'Prev One')]
    s.track_window.next_tracks = [track('n1', 'Next One'), track('n2', 'Next Two')]
    expect(sdkStateToQueue(s).map((t) => t.id)).toEqual(['p1', 'track-1', 'n1', 'n2'])
  })

  it('de-duplicates a track that appears in more than one window', () => {
    // Spotify's queue can legitimately repeat a track (e.g. looped playlists).
    const s = state()
    s.track_window.next_tracks = [track('track-1', 'Cornfield Chase'), track('n1', 'Next One')]
    expect(sdkStateToQueue(s).map((t) => t.id)).toEqual(['track-1', 'n1'])
  })

  it('returns empty with no current track', () => {
    const s = state()
    s.track_window = undefined as unknown as SpotifySdkPlaybackState['track_window']
    expect(sdkStateToQueue(s)).toEqual([])
  })

  it('tolerates missing previous/next arrays', () => {
    const s = state()
    s.track_window.previous_tracks = undefined as unknown as SpotifySdkTrack[]
    s.track_window.next_tracks = undefined as unknown as SpotifySdkTrack[]
    expect(sdkStateToQueue(s).map((t) => t.id)).toEqual(['track-1'])
  })
})
