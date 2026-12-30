// Hand-written minimal types for the bits of the Spotify Web Playback SDK
// this widget actually touches — the full SDK surface is much larger, and
// pulling in a whole @types package for four methods isn't worth the
// dependency.

export interface SpotifySdkTrack {
  album?: { images?: Array<{ url: string }> }
  id: string
  name: string
  artists: Array<{ name: string }>
  duration_ms: number
  uri: string
}

export interface SpotifySdkPlaybackState {
  paused: boolean
  position: number
  duration: number
  track_window: {
    current_track: SpotifySdkTrack
    // The SDK reports the nearby queue directly, no Web API call involved —
    // this is what lets the song list survive Spotify refusing to serve the
    // playlist's track listing over the Web API.
    previous_tracks: SpotifySdkTrack[]
    next_tracks: SpotifySdkTrack[]
  }
}

export interface SpotifySdkPlayer {
  connect(): Promise<boolean>
  disconnect(): void
  addListener(event: 'ready' | 'not_ready', cb: (data: { device_id: string }) => void): void
  addListener(event: 'player_state_changed', cb: (state: SpotifySdkPlaybackState | null) => void): void
  addListener(
    event: 'initialization_error' | 'authentication_error' | 'account_error' | 'playback_error',
    cb: (data: { message: string }) => void,
  ): void
  removeListener(event: string): void
  togglePlay(): Promise<void>
  nextTrack?(): Promise<void>
  previousTrack?(): Promise<void>
  pause(): Promise<void>
  seek(positionMs: number): Promise<void>
  setVolume(volume: number): Promise<void>
  activateElement(): Promise<void>
  getCurrentState(): Promise<SpotifySdkPlaybackState | null>
}

export interface SpotifySdkPlayerOptions {
  name: string
  getOAuthToken: (callback: (token: string) => void) => void
  volume?: number
}

declare global {
  interface Window {
    Spotify?: {
      Player: new (options: SpotifySdkPlayerOptions) => SpotifySdkPlayer
    }
    onSpotifyWebPlaybackSDKReady?: () => void
  }
}
