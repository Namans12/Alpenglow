import { useCallback, useEffect, useRef, useState } from 'react'
import {
  beginSpotifyLogin,
  completeSpotifyLoginIfRedirected,
  getValidAccessToken,
  isSpotifyConfigured,
  loadTokens,
  type SpotifyTokens,
} from './spotifyAuth'
import {
  fetchPlaylistWithTracks,
  pausePlayback,
  playPlaylist,
  probeEndpoint,
  resumePlayback,
  skipToNext,
  skipToPrevious,
  SpotifyApiError,
  type SpotifyPlaylistInfo,
  type SpotifyTrack,
} from './spotifyApi'
import type { SpotifySdkPlaybackState, SpotifySdkPlayer, SpotifySdkTrack } from './spotifySdkTypes'
import { loadPlayerSdk } from './sdkLoader'

const SDK_SRC = 'https://sdk.scdn.co/spotify-player.js'
const PLAYER_NAME = 'Alpenglow Radio'

// Module-level so the SDK script is only ever injected once, no matter how
// many times this hook mounts (React StrictMode double-invokes effects in
// dev, and the widget itself could in principle remount).
function loadSpotifySdk(): Promise<void> {
  return loadPlayerSdk(SDK_SRC, 'onSpotifyWebPlaybackSDKReady', () => Boolean(window.Spotify?.Player))
}

// The redirect exchange is one-shot by nature: it consumes the ?code= from the
// URL and then scrubs it. Under StrictMode the mount effect runs twice, and the
// second pass would find the URL already clean, resolve null immediately, and
// check localStorage *before* the first pass's token POST had landed — so the
// app concluded "not logged in" and sat on the Connect button until a manual
// reload. Memoising the promise makes both passes await the same exchange.
let redirectExchange: Promise<SpotifyTokens | null> | null = null
function completeLoginOnce(): Promise<SpotifyTokens | null> {
  if (!redirectExchange) redirectExchange = completeSpotifyLoginIfRedirected()
  return redirectExchange
}

/**
 * Turns a refused playlist read into a statement of fact rather than a guess.
 * The two failure shapes look identical to the user but have completely
 * different fixes, and only Spotify can say which one this is:
 *   - /me also refused  -> the app itself cannot use the Web API
 *   - /me fine, playlist refused -> this account cannot see that playlist
 */
async function explainListingFailure(reason: unknown, token: string, playlistId: string): Promise<string> {
  const base = reason instanceof Error ? reason.message : String(reason)
  if (!(reason instanceof SpotifyApiError) || reason.status !== 403) return base

  const [me, playlist] = await Promise.all([
    probeEndpoint(token, '/me'),
    probeEndpoint(token, `/playlists/${playlistId}`),
  ])

  if (me.status === 403) {
    return (
      'Spotify refuses every Web API call for this app (403 on /me too), so it is the app registration, not ' +
      'the playlist. In the Spotify Developer Dashboard open this app, and under Settings make sure "Web API" ' +
      'is ticked, and that your account is listed under User Management while the app is in Development Mode.'
    )
  }
  if (me.status !== 200) {
    return `${base} (also could not read /me: ${me.status} ${me.detail})`
  }
  if (playlist.status === 200) {
    // The playlist itself is readable; only something under it was refused.
    return (
      `Signed in as ${me.detail.replace(/^ok - /, '')} and the playlist itself reads fine, but Spotify ` +
      'refused part of its track listing. The songs shown come from the playlist response itself; any ' +
      'beyond the first 100 need the /tracks endpoint, which this app is not being served.'
    )
  }
  return (
    `Signed in as ${me.detail.replace(/^ok - /, '')}, but Spotify refused this playlist ` +
    `(${playlist.status} on /playlists/${playlistId}). Usually that means the playlist belongs to a ` +
    'different Spotify account than the one signed in here, or it is not actually public. ' +
    'Playback may still work - the player uses a different endpoint.'
  )
}

export type SpotifyPlaybackStatus =
  | 'unconfigured' // VITE_SPOTIFY_CLIENT_ID missing
  | 'loggedOut'
  | 'connecting'
  | 'ready'
  | 'error'

export interface SpotifyPlayerState {
  status: SpotifyPlaybackStatus
  errorMessage: string | null
  playlist: SpotifyPlaylistInfo | null
  tracksLoading: boolean
  tracks: SpotifyTrack[]
  /** The track *listing* is unavailable (Spotify refuses the playlist
   *  endpoints) while playback itself may still work perfectly well. */
  listingBlocked: boolean
  /** Song list built from the SDK's own queue (previous/current/next), which
   *  needs no Web API call — see sdkStateToQueue. Populates as you play. */
  sdkQueue: SpotifyTrack[]
  currentTrackId: string | null
  /** Now-playing straight from the Web Playback SDK. Crucially this needs no
   *  Web API call at all, so it still works when playlist reads are refused. */
  currentTrack: SpotifyTrack | null
  isPlaying: boolean
  positionMs: number
  durationMs: number
  volume: number
  pause: () => void
  seek: (ms: number) => void
  setVolume: (volume: number) => void
  retry: () => void
  login: () => void
  playTrack: (trackUri: string) => void
  playFromStart: () => void
  togglePlayPause: () => void
  next: () => void
  previous: () => void
}

function mapSdkTrack(t: SpotifySdkTrack): SpotifyTrack {
  return {
    ...(t.album?.images?.[0]?.url ? { imageUrl: t.album.images[0].url } : {}),
    id: t.id,
    name: t.name,
    artists: (t.artists ?? []).map((a) => a.name).join(', '),
    durationMs: t.duration_ms,
    uri: t.uri,
  }
}

/** Maps an SDK playback state to our track shape. Exported for tests: this
 *  is what keeps now-playing alive when the Web API refuses the listing. */
export function sdkStateToTrack(state: SpotifySdkPlaybackState): SpotifyTrack | null {
  const t = state.track_window?.current_track
  return t ? mapSdkTrack(t) : null
}

/**
 * Builds a song list purely from the SDK's own queue window — previous,
 * current, and next tracks — with zero Web API calls. This is what the
 * widget falls back to when Spotify serves playback fine but refuses to
 * list the playlist's tracks over the Web API (confirmed to happen even
 * against a playlist's own embedded track field, not just the dedicated
 * /tracks endpoint — so no Web API request for this data is guaranteed to
 * work). It only grows as you play through, rather than showing the whole
 * playlist upfront, but it is always real and current.
 */
export function sdkStateToQueue(state: SpotifySdkPlaybackState): SpotifyTrack[] {
  const w = state.track_window
  if (!w?.current_track) return []
  const seen = new Set<string>()
  const queue: SpotifyTrack[] = []
  for (const t of [...(w.previous_tracks ?? []), w.current_track, ...(w.next_tracks ?? [])]) {
    if (!t?.id || seen.has(t.id)) continue
    seen.add(t.id)
    queue.push(mapSdkTrack(t))
  }
  return queue
}

/**
 * Owns the whole Spotify side of the radio widget: login state, the Web
 * Playback SDK's in-browser "device," and high-level transport controls
 * bound to whichever playlist is passed in. `playlistId` is expected to
 * already be a bare Spotify playlist ID — see spotifyApi.parsePlaylistId.
 */
export function useSpotifyPlayer(playlistId: string | null, active = true): SpotifyPlayerState {
  const [status, setStatus] = useState<SpotifyPlaybackStatus>(
    isSpotifyConfigured() ? 'loggedOut' : 'unconfigured',
  )
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [playlist, setPlaylist] = useState<SpotifyPlaylistInfo | null>(null)
  const [tracksLoading, setTracksLoading] = useState(false)
  const [tracks, setTracks] = useState<SpotifyTrack[]>([])
  const [listingBlocked, setListingBlocked] = useState(false)
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null)
  const [currentTrack, setCurrentTrack] = useState<SpotifyTrack | null>(null)
  // Grows monotonically as SDK playback events arrive — see sdkStateToQueue.
  const [sdkQueue, setSdkQueue] = useState<SpotifyTrack[]>([])
  const [isPlaying, setIsPlaying] = useState(false)
  const [positionMs, setPositionMs] = useState(0), [durationMs, setDurationMs] = useState(0)
  const [volume, setVolumeState] = useState(60), volumeRef = useRef(60)
  const [retryKey, setRetryKey] = useState(0)
  const activeRef = useRef(active); activeRef.current = active
  // Deliberately separate from `status`: this gates the SDK player's lifetime,
  // and it must NOT change as playback state advances. See the player effect.
  const [hasSession, setHasSession] = useState(false)

  const playerRef = useRef<SpotifySdkPlayer | null>(null)
  const deviceIdRef = useRef<string | null>(null)
  const pause = useCallback(() => {
    if (!playerRef.current) return
    playerRef.current.pause().then(() => setIsPlaying(false)).catch(err => setErrorMessage(err instanceof Error ? err.message : String(err)))
  }, [])
  useEffect(() => { if (!active) pause() }, [active, pause])

  // Redirect-completion + initial login check, once.
  useEffect(() => {
    if (!isSpotifyConfigured()) return
    let cancelled = false
    completeLoginOnce()
      .catch((err) => {
        if (!cancelled) setErrorMessage(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (cancelled) return
        if (loadTokens()) {
          setStatus('connecting')
          setHasSession(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Stand up the SDK player once a session exists, and keep it alive for the
  // whole session.
  //
  // This effect must depend on `hasSession`, never on `status`: its own
  // 'ready' listener calls setStatus('ready'), so a [status] dependency made
  // React tear the effect down the instant the device registered — the
  // cleanup's player.disconnect() killed the brand-new device, the re-run
  // bailed out on `status !== 'connecting'` so nothing replaced it, and
  // deviceIdRef kept pointing at a device Spotify had already dropped. Every
  // later play/skip then failed with "404 Device not found".
  useEffect(() => {
    if (!hasSession) return
    let cancelled = false
    let poll: number | undefined
    let readinessTimer: number | undefined

    loadSpotifySdk().then(() => {
      if (cancelled || !window.Spotify) return
      const player = new window.Spotify.Player({
        name: PLAYER_NAME,
        volume: volumeRef.current / 100,
        getOAuthToken: (cb) => {
          getValidAccessToken().then((token) => {
            // Handing back an empty string makes the SDK raise
            // authentication_error, which we surface. Never calling cb at all
            // (the old behaviour) left the SDK hanging silently forever.
            cb(token ?? '')
          }).catch(() => cb(''))
        },
      })

      player.addListener('ready', ({ device_id }) => {
        if (cancelled) return
        deviceIdRef.current = device_id
        clearTimeout(readinessTimer)
        setStatus('ready')
      })
      player.addListener('not_ready', () => {
        if (cancelled) return
        deviceIdRef.current = null
        setIsPlaying(false)
        setStatus('connecting')
      })
      player.addListener('player_state_changed', (state) => {
        if (cancelled) return
        if (!state) { setIsPlaying(false); return }
        if (!activeRef.current && !state.paused) { player.pause().catch(() => {}); return }
        setIsPlaying(!state.paused)
        setPositionMs(state.position); setDurationMs(state.duration)
        const track = sdkStateToTrack(state)
        setCurrentTrackId(track?.id ?? null)
        setCurrentTrack(track)
        // Merge rather than replace: next_tracks is only a lookahead window,
        // so tracks that scroll out of it should stay in the list once seen.
        setSdkQueue((prev) => {
          const merged = new Map(prev.map((t) => [t.id, t]))
          for (const t of sdkStateToQueue(state)) merged.set(t.id, t)
          return Array.from(merged.values())
        })
      })
      player.addListener('account_error', () => {
        if (cancelled) return
        clearTimeout(readinessTimer)
        setIsPlaying(false)
        setErrorMessage('Spotify playback needs a Premium account.')
        setStatus('error')
      })
      player.addListener('authentication_error', ({ message }) => {
        if (cancelled) return
        clearTimeout(readinessTimer)
        setIsPlaying(false)
        const savedSession = Boolean(loadTokens())
        if (!savedSession) setHasSession(false)
        setStatus(savedSession ? 'error' : 'loggedOut')
        setErrorMessage(savedSession
          ? 'Spotify could not authenticate playback. Your login is saved; retry the connection to renew it.'
          : message ? `Spotify sign-in failed: ${message}` : 'Spotify sign-in expired - reconnect.')
      })
      player.addListener('initialization_error', ({ message }) => {
        if (cancelled) return
        clearTimeout(readinessTimer)
        setErrorMessage(message)
        setStatus('error')
      })
      player.addListener('playback_error', ({ message }) => {
        if (cancelled) return
        setErrorMessage(`Spotify playback error: ${message}`)
      })

      readinessTimer = window.setTimeout(() => {
        if (!cancelled) { setStatus('error'); setErrorMessage('Spotify did not connect. Check your connection and retry.') }
      }, 15000)
      player.connect().then(connected => {
        if (!cancelled && !connected) { clearTimeout(readinessTimer); setStatus('error'); setErrorMessage('Spotify could not connect. Please retry.') }
      }).catch(err => { if (!cancelled) { clearTimeout(readinessTimer); setStatus('error'); setErrorMessage(String(err)) } })
      poll = window.setInterval(() => {
        player.getCurrentState().then(state => {
          if (cancelled) return
          if (!state) { setIsPlaying(false); return }
          if (!activeRef.current && !state.paused) { player.pause().catch(() => {}); return }
          setPositionMs(state.position); setDurationMs(state.duration); setIsPlaying(!state.paused)
        }).catch(() => {})
      }, 1000)
      playerRef.current = player
    }).catch(err => { if (!cancelled) { setErrorMessage(err instanceof Error ? err.message : String(err)); setStatus('error') } })

    return () => {
      cancelled = true
      clearInterval(poll); clearTimeout(readinessTimer)
      playerRef.current?.disconnect()
      playerRef.current = null
      deviceIdRef.current = null
    }
  }, [hasSession, retryKey])

  // Fetch the playlist's name + track list once we're ready and a playlist
  // is configured — independent of playback so the song list can show up
  // even before the user presses play.
  useEffect(() => {
    if (status !== 'ready' || !playlistId) return
    let cancelled = false
    setTracksLoading(true)
    setErrorMessage(null)
    getValidAccessToken()
      .then(async (token) => {
        if (cancelled) return
        if (!token) {
          setErrorMessage('Spotify session expired - please reconnect.')
          return
        }
        // One request, not two: /playlists/{id} carries both the name and the
        // first page of songs, and it is served even where /playlists/{id}/tracks
        // is refused with a 403. See fetchPlaylistWithTracks.
        try {
          const { info, tracks: list, truncated } = await fetchPlaylistWithTracks(token, playlistId)
          if (cancelled) return
          setPlaylist(info)
          setTracks(list)
          setListingBlocked(false)
          setErrorMessage(
            truncated
              ? `Showing ${list.length} of ${info.totalTracks} songs - Spotify would not serve the rest of the listing.`
              : null,
          )
        } catch (err) {
          if (cancelled) return
          setTracks([])
          setListingBlocked(true)
          const why = await explainListingFailure(err, token, playlistId)
          if (!cancelled) setErrorMessage(why)
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMessage(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        // Must run on every path — an early `return` used to leave the panel
        // stuck on "Loading songs…" forever.
        if (!cancelled) setTracksLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [status, playlistId])

  const login = useCallback(() => {
    // beginSpotifyLogin is async and throws on missing config; without this
    // catch that became an invisible unhandled rejection.
    beginSpotifyLogin().catch((err) => {
      setErrorMessage(err instanceof Error ? err.message : String(err))
    })
  }, [])

  const withDeviceAndToken = useCallback(
    (fn: (token: string, deviceId: string) => Promise<void>) => {
      const deviceId = deviceIdRef.current
      if (!deviceId) {
        // Previously a silent no-op — clicking play/skip while the SDK's
        // device briefly isn't registered did nothing with zero feedback,
        // which is indistinguishable from a real bug.
        setErrorMessage('Not connected to Spotify playback yet - try again in a moment.')
        playerRef.current?.connect().catch(err => setErrorMessage(String(err)))
        return
      }
      setErrorMessage(null)
      // Unlock audio synchronously within the user's gesture (important on iOS).
      playerRef.current?.activateElement().catch(err => setErrorMessage(String(err)))
      getValidAccessToken().then((token) => {
        if (!token) {
          setErrorMessage('Spotify session expired - please reconnect.')
          return
        }
        fn(token, deviceId).catch((err) => {
          if (err instanceof SpotifyApiError && err.status === 404) {
            // Spotify retires web-playback devices that have sat idle, so a
            // long-open tab can hold a device_id the server has forgotten.
            // Re-register rather than dead-ending the user.
            deviceIdRef.current = null
            setStatus('connecting')
            playerRef.current?.connect().catch(err => setErrorMessage(String(err)))
            setErrorMessage('Playback device had gone idle - reconnecting it, press play again in a moment.')
            return
          }
          setErrorMessage(err instanceof Error ? err.message : String(err))
        })
      }).catch(err => setErrorMessage(err instanceof Error ? err.message : String(err)))
    },
    [],
  )

  const playTrack = useCallback(
    (trackUri: string) => {
      if (!playlistId) return
      withDeviceAndToken((token, deviceId) => playPlaylist(token, deviceId, playlistId, trackUri))
    },
    [playlistId, withDeviceAndToken],
  )

  /** Start the configured playlist from its first track. Uses only
   *  /me/player/play, so it works even when the listing endpoints are
   *  forbidden and the song list is empty. */
  const playFromStart = useCallback(() => {
    if (!playlistId) return
    withDeviceAndToken((token, deviceId) => playPlaylist(token, deviceId, playlistId))
  }, [playlistId, withDeviceAndToken])

  const togglePlayPause = useCallback(() => {
    if (!currentTrackId && playlistId) {
      // Nothing loaded yet — a bare toggle should start the playlist from
      // the top rather than silently do nothing. Note this no longer bails
      // out when playerRef is null: withDeviceAndToken reports *why*.
      withDeviceAndToken((token, deviceId) => playPlaylist(token, deviceId, playlistId))
      return
    }
    if (isPlaying) {
      withDeviceAndToken((token, deviceId) => pausePlayback(token, deviceId))
    } else {
      withDeviceAndToken((token, deviceId) => resumePlayback(token, deviceId))
    }
  }, [currentTrackId, isPlaying, playlistId, withDeviceAndToken])

  const next = useCallback(() => {
    withDeviceAndToken((token, deviceId) => skipToNext(token, deviceId))
  }, [withDeviceAndToken])

  const previous = useCallback(() => {
    withDeviceAndToken((token, deviceId) => skipToPrevious(token, deviceId))
  }, [withDeviceAndToken])

  return {
    status,
    errorMessage,
    playlist,
    tracksLoading,
    tracks,
    listingBlocked,
    sdkQueue,
    currentTrackId,
    currentTrack,
    isPlaying,
    positionMs, durationMs, volume, pause,
    seek: ms => { playerRef.current?.seek(Math.max(0, Math.min(ms, durationMs))).catch(err => setErrorMessage(String(err))) },
    setVolume: value => { const v = Math.max(0, Math.min(100, value)); volumeRef.current = v; setVolumeState(v); playerRef.current?.setVolume(v / 100).catch(err => setErrorMessage(String(err))) },
    retry: () => {
      setErrorMessage(null); setStatus('connecting')
      getValidAccessToken(true).then(token => {
        if (!token) { setHasSession(false); setStatus('loggedOut'); return }
        setHasSession(true); setRetryKey(n => n + 1)
      }).catch(error => { setStatus('error'); setErrorMessage(error instanceof Error ? error.message : String(error)) })
    },
    login,
    playTrack,
    playFromStart,
    togglePlayPause,
    next,
    previous,
  }
}
