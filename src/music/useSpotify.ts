import { useCallback, useEffect, useRef, useState } from 'react'
import { loadPlayerSdk } from '../radio/sdkLoader'
import { beginSpotifyLogin, clearTokens, completeSpotifyLoginIfRedirected, getValidAccessToken, isSpotifyConfigured, loadTokens } from '../radio/spotifyAuth'
import type { SpotifySdkPlaybackState, SpotifySdkPlayer } from '../radio/spotifySdkTypes'
import type { Music } from './useYouTube'

export type SpotifyStatus = 'unconfigured' | 'signedOut' | 'connecting' | 'ready' | 'failed'
export interface SpotifyMusic extends Music { status: SpotifyStatus; art?: string; connect: () => void; disconnect: () => void; retry: () => void }

// The ?code= in the address works once, and StrictMode mounts twice: share a single exchange.
let exchange: Promise<string | null> | null = null
/** Resolves to what went wrong, or null. */
const finishLogin = () => exchange ??= (async () => {
  if (isSpotifyReturn(window.location.search) && new URLSearchParams(window.location.search).has('error')) {
    window.history.replaceState({}, '', window.location.pathname)
    return 'Spotify was not connected.'
  }
  return completeSpotifyLoginIfRedirected().then(() => null, () => 'That Spotify sign-in did not finish. Press Connect to try again.')
})()

/** True when Spotify has just sent the browser back here, whether the person agreed or not. */
export const isSpotifyReturn = (search: string) => { const p = new URLSearchParams(search); return p.has('state') && (p.has('code') || p.has('error')) }

export function describeSpotify(status: number): string {
  if (status === 401) return 'Your Spotify session ended. Connect again.'
  if (status === 403) return 'Spotify refused to play this. It needs a Premium account that is on this app’s user list.'
  if (status === 404) return 'Spotify lost this player or cannot find that link. Press play to try again.'
  if (status === 429) return 'Spotify is busy. Try again in a minute.'
  return 'Spotify did not respond. Try again.'
}

const message = (e: unknown) => e instanceof Error ? e.message : String(e)

/** Audio only: this tab becomes a Spotify speaker, with no picture at all. `uri` is a playlist, album, artist or track. */
export function useSpotify(uri: string, initialVolume = 60, autoStart = false): SpotifyMusic {
  const [status, setStatus] = useState<SpotifyStatus>(() => !isSpotifyConfigured() ? 'unconfigured' : 'connecting')
  const [track, setTrack] = useState({ playing: false, title: '', artist: '', art: undefined as string | undefined })
  const [error, setError] = useState<string | null>(null)
  const [volume, setVol] = useState(initialVolume)
  const [attempt, setAttempt] = useState(0)
  const player = useRef<SpotifySdkPlayer | null>(null), device = useRef<string | null>(null)
  const loaded = useRef<string | null>(null), wanted = useRef(uri), vol = useRef(initialVolume), auto = useRef(autoStart)
  wanted.current = uri

  const start = useCallback(async () => {
    const id = device.current, target = wanted.current
    if (!id) { setError('Still connecting to Spotify. Try again in a moment.'); return }
    try {
      const token = await getValidAccessToken()
      if (!token) { setStatus('signedOut'); setError(describeSpotify(401)); return }
      const res = await fetch(`https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(id)}`, {
        method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(target.startsWith('spotify:track:') ? { uris: [target] } : { context_uri: target }),
      })
      if (!res.ok) { setError(describeSpotify(res.status)); return }
      loaded.current = target; setError(null)
    } catch (e) { setError(message(e)) }
  }, [])

  useEffect(() => {
    if (!isSpotifyConfigured()) return
    let gone = false, timer = 0, p: SpotifySdkPlayer | null = null
    const fail = (text: string) => { if (gone) return; clearTimeout(timer); setTrack(t => ({ ...t, playing: false })); setError(text); setStatus('failed') }
    const open = async () => {
      const problem = await finishLogin()
      if (gone) return
      if (!loadTokens()) { setStatus('signedOut'); setError(problem); return }
      setStatus('connecting'); setError(null)
      await loadPlayerSdk('https://sdk.scdn.co/spotify-player.js', 'onSpotifyWebPlaybackSDKReady', () => Boolean(window.Spotify?.Player))
      if (gone || !window.Spotify) return
      p = new window.Spotify.Player({ name: 'Alpenglow', volume: vol.current / 100, getOAuthToken: cb => { getValidAccessToken().then(t => cb(t ?? ''), () => cb('')) } })
      player.current = p
      timer = window.setTimeout(() => fail('Spotify did not connect. Check your connection and try again.'), 20_000)
      p.addListener('ready', ({ device_id }) => {
        if (gone) return
        clearTimeout(timer); device.current = device_id; setStatus('ready'); setError(null)
        if (auto.current) { auto.current = false; void start() }
      })
      p.addListener('not_ready', () => { if (!gone) { device.current = null; loaded.current = null; setStatus('connecting') } })
      p.addListener('player_state_changed', (s: SpotifySdkPlaybackState | null) => {
        if (gone) return
        const t = s?.track_window?.current_track
        if (!s || !t) { setTrack(v => ({ ...v, playing: false })); loaded.current = null; return }
        const art = t.album?.images
        setTrack({ playing: !s.paused, title: t.name, artist: t.artists.map(a => a.name).join(', '), art: (art?.[1] ?? art?.[0])?.url })
      })
      p.addListener('account_error', () => fail('Spotify only plays here with a Premium account.'))
      p.addListener('initialization_error', () => fail('This browser cannot play protected audio, so Spotify will not start.'))
      p.addListener('authentication_error', () => { if (loadTokens()) fail('Spotify did not accept the saved sign-in. Try again, or disconnect and reconnect.'); else if (!gone) { clearTimeout(timer); setStatus('signedOut'); setError(describeSpotify(401)) } })
      p.addListener('playback_error', () => { if (!gone) setError('Spotify could not play that track.') })
      if (!await p.connect()) fail('Spotify could not connect. Try again.')
    }
    open().catch(e => fail(message(e)))
    return () => { gone = true; clearTimeout(timer); p?.disconnect(); player.current = null; device.current = null; loaded.current = null }
  }, [attempt, start])

  // A new link pasted while connected plays straight away.
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } if (device.current) void start() }, [uri, start])

  const act = (f: (p: SpotifySdkPlayer) => Promise<unknown>) => { const p = player.current; if (p) f(p).catch(e => setError(message(e))) }
  return {
    status, ...track, volume, error, ready: status === 'ready', buffering: status === 'connecting',
    toggle: () => {
      act(p => p.activateElement()) // must run inside the click, or the browser keeps the tab silent
      if (loaded.current === wanted.current) act(p => p.togglePlay()); else void start()
    },
    next: () => act(async p => p.nextTrack?.()), previous: () => act(async p => p.previousTrack?.()), pause: () => act(p => p.pause()),
    setVolume: v => { vol.current = v; setVol(v); act(p => p.setVolume(v / 100)) },
    connect: () => { beginSpotifyLogin().catch(e => setError(message(e))) },
    disconnect: () => { clearTokens(); setTrack({ playing: false, title: '', artist: '', art: undefined }); setAttempt(n => n + 1) },
    retry: () => { setStatus('connecting'); setError(null); setAttempt(n => n + 1) },
  }
}
