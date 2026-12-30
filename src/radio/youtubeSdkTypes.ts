// Minimal hand-written types for the YouTube IFrame Player API — same
// reasoning as spotifySdkTypes.ts: only the handful of members this widget
// actually calls, not the full API surface.

export interface YouTubePlayerVars {
  listType?: 'playlist'
  list?: string
  // A comma-separated list of extra video IDs to queue after the top-level
  // `videoId` — the documented way to hand the player an explicit list of
  // videos without going through YouTube's (occasionally refused, see
  // useYouTubePlayer.ts) playlist-loading mechanism.
  playlist?: string
  autoplay?: 0 | 1
  controls?: 0 | 1
  playsinline?: 0 | 1
  loop?: 0 | 1
  origin?: string
}

export interface YouTubePlayerEvent {
  target: YouTubePlayer
  data: number
}

export interface YouTubePlayer {
  playVideo(): void
  pauseVideo(): void
  nextVideo(): void
  previousVideo(): void
  getVideoData(): { video_id: string; title: string; author: string }
  getPlayerState(): number
  getCurrentTime(): number
  getDuration(): number
  seekTo(seconds: number, allowSeekAhead: boolean): void
  setVolume(volume: number): void
  destroy(): void
}

export interface YouTubePlayerOptions {
  height?: string
  width?: string
  /** The first video to load; combine with playerVars.playlist for an
   *  explicit multi-video queue (see useYouTubePlayer.ts). */
  videoId?: string
  playerVars?: YouTubePlayerVars
  events?: {
    onReady?: (event: YouTubePlayerEvent) => void
    onStateChange?: (event: YouTubePlayerEvent) => void
    onError?: (event: YouTubePlayerEvent) => void
    onAutoplayBlocked?: (event: { target: YouTubePlayer }) => void
  }
}

// The numeric state codes the IFrame API sends to onStateChange, per
// YouTube's own documented constants.
export const YT_PLAYER_STATE = {
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  CUED: 5,
} as const

declare global {
  interface Window {
    YT?: {
      // Accepts an element id or the element itself. We pass an element so a
      // destroyed player takes its own throwaway host node with it, never the
      // container React owns.
      Player: new (host: string | HTMLElement, options: YouTubePlayerOptions) => YouTubePlayer
    }
    onYouTubeIframeAPIReady?: () => void
  }
}
