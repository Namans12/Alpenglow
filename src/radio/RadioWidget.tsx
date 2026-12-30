import { useEffect, useRef, useState } from 'react'
import './radio.css'
import { ROTATIONS } from './rotations'
import { useSpotifyPlayer } from './useSpotifyPlayer'
import { YOUTUBE_MOUNT_ELEMENT_ID, useYouTubePlayer } from './useYouTubePlayer'
import { parseYouTubePlaylistId } from './youtubeUtils'
import { formatDuration } from './playerUtils'
import type { PlayerView } from '../SettingsPanel'

type Source = 'spotify' | 'youtube'

/** Sources own persistent sessions; panel visibility never destroys playback state. */
export function RadioWidget({ view = 'player', onViewChange }: { view?: PlayerView; onViewChange?: (view: PlayerView) => void }) {
  const [source, setSource] = useState<Source | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [youtubeStarted, setYoutubeStarted] = useState(false)
  const [rotationIndex, setRotationIndex] = useState(0)
  const [seekDraft, setSeekDraft] = useState<number | null>(null)
  const widgetRef = useRef<HTMLDivElement>(null)
  const detailsButton = useRef<HTMLButtonElement>(null)
  const rotation = ROTATIONS[rotationIndex]
  const spotify = useSpotifyPlayer(rotation.spotifyPlaylistId ?? null, source === 'spotify')
  const youtube = useYouTubePlayer(
    youtubeStarted && rotation.youtubePlaylistId ? parseYouTubePlaylistId(rotation.youtubePlaylistId) : null,
    youtubeStarted ? rotation.youtubeVideoIds : null,
    source === 'youtube' && expanded && view === 'player',
  )
  useEffect(() => { setSeekDraft(null) }, [source, spotify.currentTrackId, youtube.videoId])
  useEffect(() => {
    if (source === 'spotify' && spotify.status === 'ready') setExpanded(false)
  }, [source, spotify.status])
  const close = () => {
    if (source === 'youtube') youtube.pause()
    setExpanded(false)
  }
  useEffect(() => {
    if (view !== 'player') {
      setExpanded(false)
      if (source === 'youtube') youtube.pause()
    }
  }, [view, source, youtube.pause])
  useEffect(() => {
    if (!expanded) return
    const outside = (event: PointerEvent) => {
      if (!widgetRef.current?.contains(event.target as Node)) close()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { close(); detailsButton.current?.focus() }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [expanded, source, youtube.pause])

  const choose = (next: Source) => {
    if (source !== next) {
      if (source === 'spotify') spotify.pause()
      if (source === 'youtube') youtube.pause()
      setSeekDraft(null)
    }
    setSource(next); setExpanded(next === 'youtube' || spotify.status !== 'ready')
    if (next === 'youtube') setYoutubeStarted(true)
  }
  const player = source === 'spotify' ? spotify : youtube
  const ready = source === 'spotify' ? spotify.status === 'ready' : source === 'youtube' && youtube.isReady
  const track = spotify.currentTrack ?? spotify.tracks.find(t => t.id === spotify.currentTrackId)
  const artwork = source === 'spotify' ? track?.imageUrl
    : source === 'youtube' && youtube.videoId && /^[\w-]{11}$/.test(youtube.videoId) ? `https://i.ytimg.com/vi/${youtube.videoId}/mqdefault.jpg` : undefined
  const [failedArtwork, setFailedArtwork] = useState<string | null>(null)
  const art = artwork && artwork !== failedArtwork ? <img src={artwork} alt="" onError={() => setFailedArtwork(artwork)} /> : <span>♫</span>
  const title = source === 'spotify' ? track?.name ?? spotify.playlist?.name ?? rotation.label
    : source === 'youtube' ? youtube.currentTitle ?? rotation.label : 'Alpenglow Radio'
  const subtitle = source === 'spotify' ? track?.artists ?? 'Spotify · Instrumental'
    : source === 'youtube' ? youtube.currentAuthor ?? 'YouTube · Instrumental' : 'Music for a quieter moment'
  const position = seekDraft ?? player.positionMs
  const error = source ? player.errorMessage : null
  const songs = spotify.tracks.length ? spotify.tracks : spotify.sdkQueue
  const providerUrl = source === 'spotify'
    ? `https://open.spotify.com/playlist/${rotation.spotifyPlaylistId}`
    : `https://www.youtube.com/playlist?list=${rotation.youtubePlaylistId ? parseYouTubePlaylistId(rotation.youtubePlaylistId) : ''}`
  const commitSeek = () => { if (seekDraft !== null) { player.seek(seekDraft); setSeekDraft(null) } }

  return (
    <div ref={widgetRef} className="radio-widget" data-view={view} data-source={source} hidden={view === 'hidden'} data-testid="radio-widget" aria-label="Alpenglow music player">
      <div className="radio-disc glass-surface" hidden={view !== 'disc'}>
        <button className="radio-disc__record" aria-label={`Open player: ${title}`} onClick={() => onViewChange?.('player')}><span className="radio-disc__spindle" data-playing={player.isPlaying}>{art}</span></button>
        <div><strong>{title}</strong><small>{source === 'youtube' ? 'Video paused · open player to listen' : subtitle}</small></div>
        {source === 'spotify' && <button disabled={!ready} aria-label={player.isPlaying ? 'Pause disc' : 'Play disc'} onClick={player.togglePlayPause}>{player.isPlaying ? 'Ⅱ' : '▶'}</button>}
      </div>
      <section className="radio-widget__details glass-surface" id="radio-details" hidden={!expanded || view !== 'player'}>
        <header className="radio-widget__detail-header">
          <span>{source === 'spotify' ? 'Spotify' : 'YouTube'} · {rotation.label}</span>
          <button onClick={close} aria-label="Minimize player">⌄</button>
        </header>
        {ROTATIONS.length > 1 && <select aria-label="Rotation" value={rotationIndex} onChange={e => { player.pause(); setSeekDraft(null); setRotationIndex(Number(e.target.value)) }}>
          {ROTATIONS.map((r, i) => <option key={r.id} value={i}>{r.label}</option>)}
        </select>}
        {/* Keep the SDK mount stable. Hidden video is always paused first. */}
        <div className="radio-widget__video" hidden={source !== 'youtube'} id={YOUTUBE_MOUNT_ELEMENT_ID} />
        {source === 'youtube' && <p className="radio-widget__hint" role="status">
          {youtube.isBuffering ? 'Buffering…' : youtube.isReady ? 'Keep the video open while listening.' : 'Loading YouTube…'}
        </p>}
        {source === 'spotify' && <>
          {spotify.status === 'unconfigured' && <p className="radio-widget__hint">Spotify is not configured yet. You can still listen on Spotify or use YouTube here.</p>}
          {spotify.status === 'loggedOut' && <><p className="radio-widget__hint">No saved Spotify session was found for this site address. If your playlist worked before, open the same browser and address you used then, or reconnect here.</p><button className="radio-widget__action" onClick={spotify.login}>Connect Spotify</button></>}
          {spotify.status === 'connecting' && <p className="radio-widget__hint" role="status">Connecting to Spotify…</p>}
          {spotify.status === 'ready' && <div className="radio-widget__songs">
            {spotify.tracksLoading ? <p className="radio-widget__hint">Loading songs…</p> : <>
              {!spotify.tracks.length && <p className="radio-widget__hint">{spotify.listingBlocked ? 'Playlist listing unavailable. Showing the playback queue as songs load.' : 'Press play to start this playlist.'}</p>}
              <ul aria-label="Playlist tracks">{songs.map(t => <li key={t.id}>
                <button aria-current={t.id === spotify.currentTrackId ? 'true' : undefined} onClick={() => spotify.playTrack(t.uri)}>
                  <span><strong>{t.name}</strong><small>{t.artists}</small></span><time>{formatDuration(t.durationMs)}</time>
                </button>
              </li>)}</ul>
            </>}
          </div>}
        </>}
        {error && <div className="radio-widget__error" role="status">
          <span>{source === 'spotify' && spotify.listingBlocked ? 'Spotify cannot load the full playlist listing.' : error}</span>
          {source === 'spotify' && spotify.listingBlocked && <details><summary>Connection details</summary>{error}</details>}
          {(source === 'youtube' || spotify.status === 'error') && <button className="radio-widget__action" onClick={player.retry}>Retry connection</button>}
        </div>}
        {source && <a className="radio-widget__provider-link" href={providerUrl} target="_blank" rel="noopener noreferrer">Open playlist on {source === 'spotify' ? 'Spotify' : 'YouTube'} ↗</a>}
      </section>
      <div className="radio-widget__dock glass-surface" hidden={view !== 'player'}>
        <div className="radio-widget__main">
          <div className="radio-widget__art" aria-hidden="true">{art}</div>
          <div className="radio-widget__metadata"><strong title={title}>{title}</strong><small title={subtitle}>{subtitle}</small></div>
          <div className="radio-widget__transport">
            <button aria-label="Previous track" disabled={!ready || (source === 'youtube' && !expanded)} onClick={player.previous}>⏮</button>
            <button className="radio-widget__play" aria-label={player.isPlaying ? 'Pause' : 'Play'} disabled={!ready}
              onClick={() => { if (source === 'youtube' && !expanded) { setExpanded(true); return } player.togglePlayPause() }}>
              {player.isPlaying ? 'Ⅱ' : '▶'}
            </button>
            <button aria-label="Next track" disabled={!ready || (source === 'youtube' && !expanded)} onClick={player.next}>⏭</button>
          </div>
          <button ref={detailsButton} aria-label={expanded ? 'Minimize player' : 'Expand player'} aria-expanded={expanded} aria-controls="radio-details"
            onClick={() => expanded ? close() : source ? setExpanded(true) : choose('youtube')}>{expanded ? '⌄' : '⌃'}</button>
        </div>
        {source && <div className="radio-widget__progress">
          <time>{formatDuration(position)}</time>
          <input aria-label="Playback position" type="range" min="0" max={Math.max(1, player.durationMs)} value={Math.min(position, Math.max(1, player.durationMs))}
            disabled={!ready || !player.durationMs} onChange={e => setSeekDraft(Number(e.target.value))}
            onPointerUp={commitSeek} onKeyUp={commitSeek} onBlur={commitSeek} onPointerCancel={() => setSeekDraft(null)} />
          <time>{formatDuration(player.durationMs)}</time>
        </div>}
        <div className="radio-widget__footer">
          <div className="radio-widget__sources" aria-label="Music source">
            <button aria-pressed={source === 'spotify'} onClick={() => choose('spotify')}><span className="radio-widget__dot radio-widget__dot--spotify" />Spotify</button>
            <button aria-pressed={source === 'youtube'} onClick={() => choose('youtube')}><span className="radio-widget__dot radio-widget__dot--youtube" />YouTube</button>
          </div>
          {source && <label className="radio-widget__volume"><span>Volume</span><input aria-label="Volume" type="range" min="0" max="100" value={player.volume} disabled={!ready} onChange={e => player.setVolume(Number(e.target.value))} /></label>}
          {error && !expanded && <button className="radio-widget__notice" aria-label="View playback issue" onClick={() => setExpanded(true)}>!</button>}
        </div>
        {onViewChange && <div className="radio-widget__view-controls"><button onClick={() => { close(); onViewChange('disc') }}>◉ Disc mode</button><button onClick={() => { close(); onViewChange('hidden') }}>Hide player</button>{source === 'youtube' && <small>Hiding video pauses YouTube</small>}</div>}
      </div>
    </div>
  )
}
