import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { loadPlayerSdk } from '../radio/sdkLoader'
import type { YouTubePlayer, YouTubePlayerOptions } from '../radio/youtubeSdkTypes'
import type { MusicSource } from './link'

const PLAYING = 1, BUFFERING = 3
const UNAVAILABLE = new Set([5, 100, 101, 150])
const MAX_SKIPS = 6

export function describeError(code: number, list: boolean): string {
  if (code === 153) return 'YouTube could not verify this page. Reload and try again.'
  if (list) return 'YouTube will not play this playlist here. Set it to Public or Unlisted, or paste a song link instead.'
  if (code === 100) return 'That video is private or was removed.'
  if (code === 101 || code === 150) return 'The owner does not allow this one to play outside YouTube.'
  return 'That link did not play. Try another one.'
}

export interface Music {
  ready: boolean; playing: boolean; buffering: boolean
  title: string; artist: string; volume: number; error: string | null
  toggle: () => void; next: () => void; previous: () => void; pause: () => void; setVolume: (v: number) => void
}

/** One official YouTube player, mounted in `mount`, playing `source` on repeat. */
export function useYouTube(mount: RefObject<HTMLDivElement | null>, source: MusicSource | null, initialVolume = 60): Music {
  const [state, setState] = useState({ ready: false, playing: false, buffering: false, title: '', artist: '', error: null as string | null })
  const [volume, setVol] = useState(initialVolume)
  const player = useRef<YouTubePlayer | null>(null), vol = useRef(initialVolume)
  const key = source ? JSON.stringify(source) : null

  useEffect(() => {
    if (!key) return
    const src = JSON.parse(key) as MusicSource
    let gone = false, skips = 0, started = false, stall = 0, p: YouTubePlayer | null = null, host: HTMLElement | null = null
    setState({ ready: false, playing: false, buffering: true, title: '', artist: '', error: null })
    const patch = (s: Partial<typeof state>) => { if (!gone) setState(prev => ({ ...prev, ...s })) }
    const timer = window.setTimeout(() => patch({ buffering: false, error: 'YouTube is not responding. Check your connection.' }), 20_000)
    loadPlayerSdk('https://www.youtube.com/iframe_api', 'onYouTubeIframeAPIReady', () => Boolean(window.YT?.Player)).then(() => {
      if (gone || !window.YT || !mount.current) return
      host = document.createElement('div'); mount.current.appendChild(host)
      const queue = src.queue ?? (src.listId ? undefined : [src.videoId!])
      const options: YouTubePlayerOptions = {
        width: '100%', height: '100%', ...(src.videoId && { videoId: src.videoId }),
        playerVars: {
          autoplay: 1, controls: 1, playsinline: 1, origin: window.location.origin, loop: 1,
          ...(queue ? { playlist: queue.join(',') } : { listType: 'playlist' as const, list: src.listId }),
        },
        events: {
          onReady: e => { if (gone) return; clearTimeout(timer); e.target.setVolume(vol.current); patch({ ready: true }); e.target.playVideo()
            // A private or restricted playlist sometimes loads silently as an empty player.
            stall = window.setTimeout(() => { if (!started && !e.target.getVideoData()?.title) patch({ buffering: false, error: describeError(150, Boolean(src.listId)) }) }, 7000) },
          onStateChange: e => {
            if (gone) return
            const d = e.target.getVideoData()
            if (e.data === PLAYING) { skips = 0; started = true }
            patch({ playing: e.data === PLAYING, buffering: e.data === BUFFERING, title: d.title || '', artist: (d.author || '').replace(/ - Topic$/, ''), ...(e.data === PLAYING ? { error: null } : {}) })
          },
          onAutoplayBlocked: () => patch({ playing: false, buffering: false, error: 'Press play to start.' }),
          onError: e => {
            if (gone) return
            clearTimeout(timer)
            const many = Boolean(src.listId || (src.queue && src.queue.length > 1))
            if (many && UNAVAILABLE.has(e.data) && ++skips <= MAX_SKIPS) { e.target.nextVideo(); return }
            patch({ playing: false, buffering: false, error: describeError(e.data, Boolean(src.listId)) })
          },
        },
      }
      p = new window.YT.Player(host, options); player.current = p
    }).catch((e: Error) => { clearTimeout(timer); patch({ buffering: false, error: e.message }) })
    return () => { gone = true; clearTimeout(timer); clearTimeout(stall); player.current = null; try { p?.destroy() } catch { /* already gone */ } host?.remove() }
  }, [key, mount])

  const act = useCallback((f: (p: YouTubePlayer) => void) => { if (player.current) f(player.current) }, [])
  return {
    ...state, volume,
    toggle: () => act(p => p.getPlayerState?.() === PLAYING ? p.pauseVideo() : p.playVideo()),
    next: () => act(p => p.nextVideo()), previous: () => act(p => p.previousVideo()), pause: () => act(p => p.pauseVideo?.()),
    setVolume: v => { vol.current = v; setVol(v); act(p => p.setVolume?.(v)) },
  }
}
