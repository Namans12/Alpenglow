import { useCallback, useEffect, useRef, useState } from 'react'
import { YT_PLAYER_STATE, type YouTubePlayer } from './youtubeSdkTypes'
import { loadPlayerSdk } from './sdkLoader'

export const YOUTUBE_MOUNT_ELEMENT_ID = 'alpenglow-yt-player'
const MAX_CONSECUTIVE_SKIPS = 5
export function describeYouTubeError(code: number): string {
  switch (code) {
    case 2: return 'Invalid YouTube video or playlist.'
    case 5: return 'This video cannot play in this browser.'
    case 100: return 'This video is private or unavailable.'
    case 101: case 150: return 'This video does not allow embedded playback.'
    case 153: return 'YouTube could not identify this site. Open the playlist on YouTube or check the site referrer policy.'
    default: return `YouTube playback error (${code}).`
  }
}
export function canSkipYouTubeError(code: number): boolean { return [100, 101, 150].includes(code) }

export interface YouTubePlayerState {
  isReady: boolean; isPlaying: boolean; isBuffering: boolean
  currentTitle: string | null; currentAuthor: string | null; videoId: string | null
  positionMs: number; durationMs: number; volume: number; errorMessage: string | null
  togglePlayPause: () => void; next: () => void; previous: () => void
  pause: () => void; seek: (ms: number) => void; setVolume: (volume: number) => void; retry: () => void
}

/** A persistent official player. Closing its visible panel pauses it; source
 * switches pause it too, but neither action destroys the queue or position. */
export function useYouTubePlayer(playlistId: string | null, videoIds?: string[] | null, active = true): YouTubePlayerState {
  const [isReady, setIsReady] = useState(false), [isPlaying, setIsPlaying] = useState(false)
  const [isBuffering, setIsBuffering] = useState(false)
  const [currentTitle, setCurrentTitle] = useState<string | null>(null)
  const [currentAuthor, setCurrentAuthor] = useState<string | null>(null)
  const [videoId, setVideoId] = useState<string | null>(null)
  const [positionMs, setPositionMs] = useState(0), [durationMs, setDurationMs] = useState(0)
  const [volume, setVolumeState] = useState(60), volumeRef = useRef(60)
  const [errorMessage, setErrorMessage] = useState<string | null>(null), [retryKey, setRetryKey] = useState(0)
  const playerRef = useRef<YouTubePlayer | null>(null), errors = useRef(0), wantsPlayback = useRef(false)
  const activeRef = useRef(active); activeRef.current = active
  const sourceKey = videoIds?.length ? `ids:${videoIds.join(',')}` : playlistId ? `pl:${playlistId}` : null
  const pause = useCallback(() => { wantsPlayback.current = false; playerRef.current?.pauseVideo(); setIsPlaying(false); setIsBuffering(false) }, [])
  useEffect(() => { if (!active) pause() }, [active])
  useEffect(() => {
    const hidden = () => { if (document.hidden) pause() }
    document.addEventListener('visibilitychange', hidden)
    return () => document.removeEventListener('visibilitychange', hidden)
  }, [])

  useEffect(() => {
    if (!sourceKey) return
    let cancelled = false
    let player: YouTubePlayer | null = null
    let host: HTMLElement | null = null
    let poll: number | undefined
    let readinessTimer: number | undefined
    setIsReady(false); setIsPlaying(false); setIsBuffering(false); setErrorMessage(null)
    setCurrentTitle(null); setCurrentAuthor(null); setVideoId(null); setPositionMs(0); setDurationMs(0)
    errors.current = 0; wantsPlayback.current = false
    const update = () => {
      if (!player || cancelled) return
      const data = player.getVideoData()
      setCurrentTitle(data.title || null); setCurrentAuthor(data.author || null); setVideoId(data.video_id || null)
      setPositionMs(Math.max(0, player.getCurrentTime() || 0) * 1000)
      setDurationMs(Math.max(0, player.getDuration() || 0) * 1000)
    }
    loadPlayerSdk('https://www.youtube.com/iframe_api', 'onYouTubeIframeAPIReady', () => Boolean(window.YT?.Player))
      .then(() => {
        if (cancelled || !window.YT) return
        const container = document.getElementById(YOUTUBE_MOUNT_ELEMENT_ID)
        if (!container) throw new Error('YouTube player could not mount. Please retry.')
        host = document.createElement('div'); container.appendChild(host)
        readinessTimer = window.setTimeout(() => {
          if (!cancelled) setErrorMessage('YouTube did not become ready. Check your connection or open the playlist on YouTube.')
        }, 15000)
        player = new window.YT.Player(host, {
          height: '200', width: '100%',
          playerVars: { ...(sourceKey.startsWith('ids:') ? { playlist: sourceKey.slice(4) } : { listType: 'playlist', list: sourceKey.slice(3) }),
            autoplay: 0, controls: 1, playsinline: 1, origin: window.location.origin },
          events: {
            onReady: event => {
              if (cancelled) return
              clearTimeout(readinessTimer); setIsReady(true); event.target.setVolume(volumeRef.current)
              update(); poll = window.setInterval(update, 500)
            },
            onStateChange: event => {
              if (cancelled) return
              if (event.data === YT_PLAYER_STATE.PLAYING && (!activeRef.current || document.hidden)) { pause(); return }
              setIsPlaying(event.data === YT_PLAYER_STATE.PLAYING)
              setIsBuffering(event.data === 3)
              // CUED isn't successful playback: resetting here caused endless skips.
              if (event.data === YT_PLAYER_STATE.PLAYING) { errors.current = 0; setErrorMessage(null); wantsPlayback.current = true }
              update()
            },
            onAutoplayBlocked: () => {
              if (!cancelled) { setIsPlaying(false); setIsBuffering(false); setErrorMessage('Your browser paused playback. Press play in the YouTube video to continue.') }
            },
            onError: event => {
              if (cancelled) return
              setIsPlaying(false); setIsBuffering(false); errors.current += 1
              const reason = describeYouTubeError(event.data)
              if (canSkipYouTubeError(event.data) && wantsPlayback.current && activeRef.current && errors.current <= MAX_CONSECUTIVE_SKIPS) {
                setErrorMessage(`Skipped unavailable video. ${reason}`); event.target.nextVideo()
              } else { wantsPlayback.current = false; setErrorMessage(reason) }
            },
          },
        })
        playerRef.current = player
      }).catch(err => { if (!cancelled) setErrorMessage(err instanceof Error ? err.message : String(err)) })
    return () => {
      cancelled = true; clearInterval(poll); clearTimeout(readinessTimer)
      player?.destroy(); host?.remove(); playerRef.current = null
    }
  }, [sourceKey, retryKey])

  return { isReady, isPlaying, isBuffering, currentTitle, currentAuthor, videoId, positionMs, durationMs, volume, errorMessage,
    pause,
    retry: () => setRetryKey(n => n + 1),
    togglePlayPause: () => {
      if (!isReady || !playerRef.current) return
      if (playerRef.current.getPlayerState() === YT_PLAYER_STATE.PLAYING) pause()
      else { wantsPlayback.current = true; errors.current = 0; setErrorMessage(null); playerRef.current.playVideo() }
    },
    next: () => { if (isReady) { wantsPlayback.current = true; errors.current = 0; playerRef.current?.nextVideo() } },
    previous: () => { if (isReady) { wantsPlayback.current = true; errors.current = 0; playerRef.current?.previousVideo() } },
    seek: ms => playerRef.current?.seekTo(Math.max(0, Math.min(ms, durationMs)) / 1000, true),
    setVolume: value => { const v = Math.max(0, Math.min(100, value)); volumeRef.current = v; setVolumeState(v); playerRef.current?.setVolume(v) },
  }
}
