import { useEffect, useMemo, useRef, useState } from 'react'
import './radio.css'
import { ROTATIONS } from './rotations'
import { useSpotifyPlayer } from './useSpotifyPlayer'
import { YOUTUBE_MOUNT_ELEMENT_ID, useYouTubePlayer } from './useYouTubePlayer'
import { parseYouTubePlaylistId } from './youtubeUtils'

type Source = 'spotify' | 'youtube'

function formatDuration(ms: number): string {
  const totalSec = Math.round(ms / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

// Original glyphs (brand color + generic play/soundwave motifs), not traces
// of Spotify's or YouTube's actual trademarked logos.
function SpotifyIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#1db954" />
      <path d="M6.5 9.5c3.5-1 8-0.7 11 1" stroke="#06210f" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <path d="M7 12.5c3-0.8 7-0.5 9.5 0.9" stroke="#06210f" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <path d="M7.5 15.3c2.5-0.6 5.5-0.4 7.5 0.7" stroke="#06210f" strokeWidth="1.2" strokeLinecap="round" fill="none" />
    </svg>
  )
}

function YouTubeMusicIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#e02020" />
      <path d="M10 8l6 4-6 4z" fill="#fff" />
    </svg>
  )
}

/**
 * The ambient radio widget: a Spotify/YouTube Music source picker. Collapsed,
 * it shows just two bare icons; clicking one enlarges that source's full
 * panel (song list, connect/loading state, transport controls) and hides the
 * other — only one source panel is ever open at a time.
 */
export function RadioWidget() {
  const [openSource, setOpenSource] = useState<Source | null>(null)
  const [rotationIndex, setRotationIndex] = useState(0)
  const widgetRef = useRef<HTMLDivElement>(null)

  const rotation = ROTATIONS[rotationIndex]

  // Panels close by clicking anywhere outside the widget, not by re-clicking
  // their own icon — the icon inside the expanded panel is just a label now.
  useEffect(() => {
    if (!openSource) return
    const onPointerDown = (e: PointerEvent) => {
      if (widgetRef.current && !widgetRef.current.contains(e.target as Node)) {
        setOpenSource(null)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [openSource])

  const spotify = useSpotifyPlayer(rotation.spotifyPlaylistId ?? null)
  // rotations.ts accepts either a bare ID or a full share URL for
  // youtubePlaylistId (unlike spotifyPlaylistId, which is parsed inline at
  // its definition) — normalize it here so either form works.
  const youtubePlaylistId = useMemo(
    () => (rotation.youtubePlaylistId ? parseYouTubePlaylistId(rotation.youtubePlaylistId) : null),
    [rotation.youtubePlaylistId],
  )
  const youtubeOpen = openSource === 'youtube'
  const youtubeConfigured = Boolean(rotation.youtubePlaylistId || rotation.youtubeVideoIds?.length)
  const youtube = useYouTubePlayer(
    youtubeOpen ? youtubePlaylistId : null,
    youtubeOpen ? rotation.youtubeVideoIds : null,
  )

  // The SDK reports the playing track directly, with no Web API call involved,
  // so now-playing keeps working even when the playlist listing is forbidden.
  // The listing lookup stays as a fallback for the moment before the first
  // player_state_changed arrives.
  const currentTrack =
    spotify.currentTrack ?? spotify.tracks.find((t) => t.id === spotify.currentTrackId) ?? null
  const nowPlayingLabel =
    openSource === 'spotify'
      ? currentTrack
        ? `${currentTrack.name} - ${currentTrack.artists}`
        : (spotify.playlist?.name ?? 'Not connected')
      : openSource === 'youtube'
        ? (youtube.currentTitle ?? (youtubeConfigured ? 'Loading…' : 'No YouTube playlist set'))
        : null
  const isPlaying = openSource === 'spotify' ? spotify.isPlaying : openSource === 'youtube' ? youtube.isPlaying : false

  return (
    <div ref={widgetRef} className={`radio-widget${openSource ? ' radio-widget--expanded' : ''}`} data-testid="radio-widget">
      {/* The YouTube IFrame API needs a real element in the DOM to attach
          to — 1x1px, not display:none, since some browsers suspend audio
          on iframes with no rendered box at all. */}
      <div id={YOUTUBE_MOUNT_ELEMENT_ID} style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />

      {/* A real lens-refraction filter, not just blur: gentle turbulence
          bends the scene behind the panel the way glass actually does.
          backdrop-filter can reference an SVG filter by id (Chrome/Edge —
          the browsers this app targets); it renders as plain blur+saturate
          on engines that don't support it, which is a fine fallback. Zero
          size and aria-hidden since it draws nothing on its own. */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <filter id="radio-glass-refraction">
          <feTurbulence type="fractalNoise" baseFrequency="0.009 0.012" numOctaves="2" seed="7" result="noise" />
          <feGaussianBlur in="noise" stdDeviation="3" result="softNoise" />
          <feDisplacementMap in="SourceGraphic" in2="softNoise" scale="12" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>

      {!openSource && (
        <div className="radio-widget__icons">
          <button className="radio-widget__icon-btn" onClick={() => setOpenSource('spotify')} aria-label="Open Spotify">
            <SpotifyIcon />
          </button>
          <button className="radio-widget__icon-btn" onClick={() => setOpenSource('youtube')} aria-label="Open YT Music">
            <YouTubeMusicIcon />
          </button>
        </div>
      )}

      {openSource && (
        <div className="radio-widget__body">
          <div className="radio-widget__row">
            <span className="radio-widget__icon-static" aria-hidden="true">
              {openSource === 'spotify' ? <SpotifyIcon /> : <YouTubeMusicIcon />}
            </span>
            <span className="radio-widget__now-playing">{nowPlayingLabel}</span>
            {ROTATIONS.length > 1 && (
              <select
                className="radio-widget__rotation-select"
                value={rotationIndex}
                onChange={(e) => setRotationIndex(Number(e.target.value))}
                aria-label="Rotation"
              >
                {ROTATIONS.map((r, i) => (
                  <option key={r.id} value={i}>
                    {r.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          {openSource === 'spotify' && <SpotifyPanel spotify={spotify} rotationLabel={rotation.label} />}
          {openSource === 'youtube' && <YouTubePanel youtube={youtube} configured={youtubeConfigured} />}

          <div className="radio-widget__transport">
            <button onClick={openSource === 'spotify' ? spotify.previous : youtube.previous} aria-label="Previous">
              ⏮
            </button>
            <button
              onClick={openSource === 'spotify' ? spotify.togglePlayPause : youtube.togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? '⏸' : '▶'}
            </button>
            <button onClick={openSource === 'spotify' ? spotify.next : youtube.next} aria-label="Next">
              ⏭
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function SpotifyPanel({ spotify, rotationLabel }: { spotify: ReturnType<typeof useSpotifyPlayer>; rotationLabel: string }) {
  if (spotify.status === 'unconfigured') {
    return (
      <p className="radio-widget__hint">
        Add a Spotify Client ID to <code>.env.local</code> (<code>VITE_SPOTIFY_CLIENT_ID</code>) to enable Spotify
        playback.
      </p>
    )
  }
  if (spotify.status === 'error') {
    return <p className="radio-widget__hint radio-widget__hint--error">{spotify.errorMessage}</p>
  }
  if (spotify.status === 'loggedOut') {
    return (
      <button className="radio-widget__connect" onClick={spotify.login}>
        Connect Spotify
      </button>
    )
  }
  if (spotify.status === 'connecting') {
    return <p className="radio-widget__hint">Connecting to Spotify…</p>
  }

  // The Web API listing (spotify.tracks) is preferred when it has anything —
  // it's the whole playlist, in playlist order. When Spotify won't serve it
  // (confirmed to happen even though playback itself works fine), fall back
  // to the SDK's own queue: no Web API call, so nothing to be refused. It
  // only contains what's been played/queued so far, but it's always real.
  const usingSdkQueue = spotify.tracks.length === 0 && spotify.sdkQueue.length > 0
  const songs = spotify.tracks.length > 0 ? spotify.tracks : spotify.sdkQueue

  return (
    <div className="radio-widget__songs">
      <div className="radio-widget__rotation-label">{spotify.playlist?.name ?? rotationLabel}</div>
      {spotify.errorMessage && <p className="radio-widget__hint radio-widget__hint--error">{spotify.errorMessage}</p>}
      {spotify.tracksLoading ? (
        <p className="radio-widget__hint">Loading songs…</p>
      ) : songs.length === 0 ? (
        <div className="radio-widget__empty">
          <p className="radio-widget__hint">
            {spotify.listingBlocked
              ? "Spotify won't list this playlist over the Web API for this app, so there's nothing to show until playback starts."
              : 'No tracks found in this playlist.'}
          </p>
          <button className="radio-widget__connect" onClick={spotify.playFromStart}>
            Play playlist
          </button>
        </div>
      ) : (
        <>
          {usingSdkQueue && (
            <p className="radio-widget__hint">
              Spotify won't list this playlist directly - showing what's played and queued instead:
            </p>
          )}
          <ul>
            {songs.map((track) => (
              <li
                key={track.id}
                className={track.id === spotify.currentTrackId ? 'radio-widget__song radio-widget__song--active' : 'radio-widget__song'}
              >
                <button onClick={() => spotify.playTrack(track.uri)}>
                  <span className="radio-widget__song-title">{track.name}</span>
                  <span className="radio-widget__song-artist">{track.artists}</span>
                  <span className="radio-widget__song-duration">{formatDuration(track.durationMs)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function YouTubePanel({ youtube, configured }: { youtube: ReturnType<typeof useYouTubePlayer>; configured: boolean }) {
  if (!configured) {
    return (
      <p className="radio-widget__hint">
        No YouTube Music playlist set for this rotation - add one in <code>src/radio/rotations.ts</code>.
      </p>
    )
  }
  if (youtube.errorMessage) {
    return <p className="radio-widget__hint radio-widget__hint--error">{youtube.errorMessage}</p>
  }
  return (
    <p className="radio-widget__hint">
      {youtube.isReady ? (youtube.currentTitle ?? 'Ready - press play') : 'Loading YouTube player…'}
    </p>
  )
}
