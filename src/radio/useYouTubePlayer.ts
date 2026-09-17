import { useEffect, useRef, useState } from 'react'
import { YT_PLAYER_STATE, type YouTubePlayer } from './youtubeSdkTypes'

const IFRAME_API_SRC = 'https://www.youtube.com/iframe_api'
const MOUNT_ELEMENT_ID = 'alpenglow-yt-player'

// Same one-script-ever-injected pattern as useSpotifyPlayer's SDK loader.
let apiReadyPromise: Promise<void> | null = null
function loadYouTubeIframeApi(): Promise<void> {
  if (window.YT) return Promise.resolve()
  if (apiReadyPromise) return apiReadyPromise
  apiReadyPromise = new Promise((resolve) => {
    window.onYouTubeIframeAPIReady = () => resolve()
    const script = document.createElement('script')
    script.src = IFRAME_API_SRC
    script.async = true
    document.body.appendChild(script)
  })
  return apiReadyPromise
}

export interface YouTubePlayerState {
  isReady: boolean
  isPlaying: boolean
  currentTitle: string | null
  errorMessage: string | null
  togglePlayPause: () => void
  next: () => void
  previous: () => void
}

// Per YouTube's documented onError codes. 101/150 in particular is a
// per-video restriction (the uploader disabled embedding — common for
// official label/artist music uploads), not a playlist-wide setting, which
// is why a mixed playlist can have some tracks play fine and others not.
const MAX_CONSECUTIVE_SKIPS = 5

function describeYouTubeError(code: number): string {
  switch (code) {
    case 2:
      return 'Invalid YouTube video/playlist ID.'
    case 5:
      return "This track can't be played in the embedded player."
    case 100:
      return 'Track not found or has been made private.'
    case 101:
    case 150:
      return "This track's owner has disabled embedded playback."
    default:
      return `YouTube playback error (code ${code}).`
  }
}

/**
 * Plays a YouTube (or YouTube Music — same ID space, see youtubeUtils.ts)
 * playlist through the official IFrame Player API. No auth: this is a
 * public embed, not an authenticated "Premium" API call — the ad-free
 * experience only happens because the browser is already signed into a
 * YouTube Premium Google account, the same way any other embedded YouTube
 * video on any site plays ad-free for a Premium viewer.
 *
 * The player is mounted 1x1px off in a corner rather than hidden with
 * display:none — some browsers pause iframes with no rendered box at all,
 * which would silently kill audio.
 *
 * Accepts an explicit `videoIds` queue as an alternative to `playlistId`,
 * and prefers it when both are given. This is not a style choice: confirmed
 * live against a real YT Music playlist that YouTube's own playlist-loading
 * mechanism (`listType: 'playlist'`) can flatly refuse to load it (error
 * 150 — "owner has disabled embedding") even though the playlist is
 * Unlisted/public and every individual video in it embeds fine on its own.
 * Handing the player an explicit list of video IDs via `playerVars.playlist`
 * instead never touches that mechanism at all, so it can't be refused the
 * same way.
 */
export function useYouTubePlayer(playlistId: string | null, videoIds?: string[] | null): YouTubePlayerState {
  const [isReady, setIsReady] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTitle, setCurrentTitle] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const playerRef = useRef<YouTubePlayer | null>(null)
  const hostRef = useRef<HTMLElement | null>(null)
  const consecutiveErrorsRef = useRef(0)

  const hasVideoIds = Boolean(videoIds && videoIds.length > 0)
  // A stable primitive so the effect only re-runs on a genuine change, not on
  // a fresh array/object reference the caller happens to pass each render.
  const sourceKey = hasVideoIds ? `ids:${videoIds!.join(',')}` : playlistId ? `pl:${playlistId}` : null

  useEffect(() => {
    if (!sourceKey) return
    let cancelled = false
    setErrorMessage(null)
    consecutiveErrorsRef.current = 0

    loadYouTubeIframeApi().then(() => {
      if (cancelled || !window.YT) return
      const container = document.getElementById(MOUNT_ELEMENT_ID)
      if (!container) return
      // The IFrame API REPLACES the node it is handed with an <iframe>, and
      // destroy() then removes that node outright. Handing it the container
      // React rendered meant closing the panel deleted the mount point, so
      // reopening it could never build a player again. Give each player its
      // own disposable child instead; the container always survives.
      const host = document.createElement('div')
      container.appendChild(host)
      hostRef.current = host
      const player = new window.YT.Player(host, {
        height: '1',
        width: '1',
        // No top-level videoId here — confirmed live that setting both
        // videoId AND playerVars.playlist makes the player use `playlist`
        // as the WHOLE queue and silently drop videoId, rather than
        // prepending it as track 1 like the docs suggest. Putting every ID
        // (including the first) into `playlist` is what actually starts
        // the queue at the right track.
        playerVars: hasVideoIds
          ? { playlist: videoIds!.join(','), autoplay: 0, controls: 0, playsinline: 1 }
          : { listType: 'playlist', list: playlistId!, autoplay: 0, controls: 0, playsinline: 1 },
        events: {
          onReady: () => {
            if (cancelled) return
            setIsReady(true)
          },
          onStateChange: (event) => {
            if (cancelled) return
            setIsPlaying(event.data === YT_PLAYER_STATE.PLAYING)
            if (event.data === YT_PLAYER_STATE.PLAYING || event.data === YT_PLAYER_STATE.CUED) {
              consecutiveErrorsRef.current = 0
              setErrorMessage(null)
              const data = event.target.getVideoData()
              setCurrentTitle(data.title || null)
            }
          },
          onError: (event) => {
            if (cancelled) return
            consecutiveErrorsRef.current += 1
            // Don't let one unplayable track stall the whole playlist —
            // skip it and try the next one, same as a listener hitting
            // "next" themselves. Cap it so a fully-unembeddable playlist
            // doesn't spin through every track silently.
            if (consecutiveErrorsRef.current <= MAX_CONSECUTIVE_SKIPS) {
              setErrorMessage(`Skipped an unplayable track - ${describeYouTubeError(event.data)}`)
              event.target.nextVideo()
            } else {
              setErrorMessage(
                `Several tracks in a row failed to play (${describeYouTubeError(event.data)}) - this playlist may not be embeddable.`,
              )
            }
          },
        },
      })
      playerRef.current = player
    })

    return () => {
      cancelled = true
      playerRef.current?.destroy()
      playerRef.current = null
      // destroy() usually removes the host itself; drop any remnant so repeat
      // open/close cycles cannot pile up orphaned nodes in the container.
      hostRef.current?.remove()
      hostRef.current = null
      setIsReady(false)
      setIsPlaying(false)
      setCurrentTitle(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sourceKey is the
    // intentional, stable proxy for (playlistId, videoIds); see comment above.
  }, [sourceKey])

  return {
    isReady,
    isPlaying,
    currentTitle,
    errorMessage,
    // Each guards on the player existing, and says so rather than no-opping:
    // a dead transport button with zero feedback is indistinguishable from a bug.
    togglePlayPause: () => {
      const player = playerRef.current
      if (!player) return setErrorMessage('YouTube player is still loading - try again in a moment.')
      if (player.getPlayerState() === YT_PLAYER_STATE.PLAYING) player.pauseVideo()
      else player.playVideo()
    },
    next: () => {
      const player = playerRef.current
      if (!player) return setErrorMessage('YouTube player is still loading - try again in a moment.')
      player.nextVideo()
    },
    previous: () => {
      const player = playerRef.current
      if (!player) return setErrorMessage('YouTube player is still loading - try again in a moment.')
      player.previousVideo()
    },
  }
}

export { MOUNT_ELEMENT_ID as YOUTUBE_MOUNT_ELEMENT_ID }
