import { useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { isSpotifyConfigured } from '../radio/spotifyAuth'
import { CloseIcon, LinkIcon, NextIcon, NoteIcon, PauseIcon, PlayIcon, PrevIcon } from '../ui/icons'
import { DEFAULT_QUEUE, DEFAULT_SPOTIFY, parseMusicLink, parseSpotifyLink, type MusicSource } from './link'
import { useSpotify } from './useSpotify'
import { useYouTube, type Music } from './useYouTube'

type Service = 'spotify' | 'youtube'
const SERVICE = 'alpenglow.service', VOLUME = 'alpenglow.volume', LINK = { spotify: 'alpenglow.spotify.link', youtube: 'alpenglow.music' }
const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* storage blocked */ } }
const savedVolume = () => { const v = Number(read(VOLUME) ?? 60); return v > 0 && v <= 100 ? v : 60 } // a silent start looks broken

interface CardProps { onClose: () => void; onSwitch: () => void }

/** Spotify is sound only. YouTube has to show its player, so it is the second choice. */
export function MusicPlayer({ onClose, returning = false }: { onClose: () => void; returning?: boolean }) {
  const [service, setService] = useState<Service>(() => returning ? 'spotify' : (read(SERVICE) as Service | null) ?? (isSpotifyConfigured() ? 'spotify' : 'youtube'))
  const to = (s: Service) => { write(SERVICE, s); setService(s) }
  return service === 'spotify'
    ? <SpotifyCard onClose={onClose} onSwitch={() => to('youtube')} autoStart={!returning} />
    : <YouTubeCard onClose={onClose} onSwitch={() => to('spotify')} />
}

function SpotifyCard({ onClose, onSwitch, autoStart }: CardProps & { autoStart: boolean }) {
  const [uri, setUri] = useState(() => parseSpotifyLink(read(LINK.spotify) ?? '') ?? DEFAULT_SPOTIFY)
  const music = useSpotify(uri, savedVolume(), autoStart)
  const title = music.title || { unconfigured: 'Spotify is not set up', signedOut: 'Spotify', connecting: 'Connecting…', ready: 'Ready to play', failed: 'Nothing playing' }[music.status]
  return (
    <section className="music panel" aria-label="Music" data-quiet={music.status === 'ready' && !music.error ? '' : undefined}>
      <div className="music-row">
        {music.art ? <img className="music-art" src={music.art} alt="" /> : <span className="music-art"><NoteIcon /></span>}
        <Title moving title={title} artist={music.artist || (music.status === 'signedOut' ? 'Sound only, needs Premium' : 'Spotify')} />
        {music.status === 'signedOut' ? <button className="music-connect" onClick={music.connect}>Connect</button>
          : music.status === 'failed' ? <button className="music-connect" onClick={music.retry}>Try again</button> : <Transport music={music} />}
      </div>
      <Tools music={music} service="spotify" onClose={onClose} onSwitch={onSwitch} onDisconnect={music.status === 'ready' || music.status === 'failed' ? music.disconnect : undefined}
        note={music.status === 'unconfigured' ? 'Add VITE_SPOTIFY_CLIENT_ID to .env.local.' : music.error}
        onLink={text => { const next = text ? parseSpotifyLink(text) : DEFAULT_SPOTIFY; if (next) setUri(next); return Boolean(next) }} />
    </section>
  )
}

function YouTubeCard({ onClose, onSwitch }: CardProps) {
  const mount = useRef<HTMLDivElement>(null)
  const [source, setSource] = useState<MusicSource>(() => parseMusicLink(read(LINK.youtube) ?? '') ?? { queue: DEFAULT_QUEUE })
  const music = useYouTube(mount, source, savedVolume())
  return (
    <section className="music panel" aria-label="Music">
      <div className="music-split">
        <div className="music-video" ref={mount} />
        <div className="music-side">
          <Title title={music.title || (music.error ? 'Nothing playing' : 'Loading…')} artist={music.artist || 'YouTube Music'} />
          <div className="music-row"><Transport music={music} /></div>
        </div>
      </div>
      <Tools music={music} service="youtube" onClose={onClose} onSwitch={onSwitch} note={music.error}
        onLink={text => { const next = text ? parseMusicLink(text) : { queue: DEFAULT_QUEUE }; if (next) setSource(next); return Boolean(next) }} />
    </section>
  )
}

const Title = ({ title, artist, moving }: { title: string; artist: string; moving?: boolean }) => (
  <div className="music-title">{moving ? <MovingTitle key={title} title={title} /> : <strong title={title}>{title}</strong>}<span title={artist}>{artist}</span></div>
)

const PIXELS_PER_SECOND = 32, GAP = 40
/** One line that slides only when the title does not fit, and stays still for people who ask for less motion. */
function MovingTitle({ title }: { title: string }) {
  const line = useRef<HTMLElement>(null), text = useRef<HTMLElement>(null)
  const [width, setWidth] = useState(0) // of the whole title when it is too long, otherwise 0
  useLayoutEffect(() => {
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const measure = () => {
      const full = text.current!.getBoundingClientRect().width
      setWidth(!calm?.matches && full > line.current!.parentElement!.clientWidth - 4 ? full : 0)
    }
    measure()
    calm?.addEventListener('change', measure)
    // The buttons beside the title come and go, which changes the room it has.
    const room = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    room?.observe(line.current!.parentElement!)
    return () => { calm?.removeEventListener('change', measure); room?.disconnect() }
  }, [])
  // The slide is three quarters of the cycle; the rest is the pause at the start.
  const style = width ? { '--time': `${((width + GAP) / PIXELS_PER_SECOND / 0.75).toFixed(1)}s` } as CSSProperties : undefined
  return (
    <strong ref={line} title={title} data-moving={width ? '' : undefined} style={style}>
      <i><b ref={text}>{title}</b></i>{width > 0 && <i aria-hidden="true">{title}</i>}
    </strong>
  )
}

const Transport = ({ music }: { music: Music }) => (
  <>
    <button onClick={music.previous} disabled={!music.ready} aria-label="Previous"><PrevIcon /></button>
    <button onClick={music.toggle} disabled={!music.ready} aria-label={music.playing ? 'Pause' : 'Play'}>{music.playing ? <PauseIcon /> : <PlayIcon />}</button>
    <button onClick={music.next} disabled={!music.ready} aria-label="Next"><NextIcon /></button>
  </>
)

const TEXT = {
  spotify: { label: 'Paste a Spotify link', placeholder: 'open.spotify.com/playlist/…', bad: 'That is not a Spotify link.', other: 'Use YouTube Music instead' },
  youtube: { label: 'Paste a YouTube Music or YouTube link', placeholder: 'music.youtube.com/playlist?list=…', bad: 'That is not a YouTube link.', other: 'Use Spotify, sound only' },
}

function Tools({ music, service, note, onLink, onClose, onSwitch, onDisconnect }: CardProps & {
  music: Music; service: Service; note?: string | null; onLink: (text: string) => boolean; onDisconnect?: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [link, setLink] = useState(() => read(LINK[service]) ?? '')
  const [bad, setBad] = useState(false)
  const text = TEXT[service]
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!onLink(link.trim())) { setBad(true); return }
    setBad(false); setEditing(false); write(LINK[service], link.trim())
  }
  return (
    <>
      {note && <p className="music-note" role="status">{note}</p>}
      <div className="music-row music-tools">
        <input type="range" min="0" max="100" value={music.volume} aria-label="Volume" onChange={e => { music.setVolume(Number(e.target.value)); write(VOLUME, e.target.value) }} />
        <button onClick={() => setEditing(v => !v)} aria-label="Change music" aria-expanded={editing}><LinkIcon /></button>
        <button onClick={onClose} aria-label="Stop music and close"><CloseIcon /></button>
      </div>
      {editing && (
        <form className="music-form" onSubmit={submit}>
          <label htmlFor="music-link">{text.label}</label>
          <div>
            <input id="music-link" value={link} autoFocus placeholder={text.placeholder} onChange={e => { setLink(e.target.value); setBad(false) }} aria-invalid={bad} />
            <button type="submit">Play</button>
          </div>
          <p className="music-note" role="status">{bad ? text.bad : 'Song, album or playlist. Leave empty for the built-in mix.'}</p>
          <p className="music-note"><button type="button" className="link" onClick={onSwitch}>{text.other}</button>
            {onDisconnect && <> {' · '} <button type="button" className="link" onClick={onDisconnect}>Disconnect</button></>}</p>
        </form>
      )}
    </>
  )
}
