export interface MusicSource { videoId?: string; listId?: string; queue?: string[] }

const VIDEO = /^[\w-]{11}$/
const LIST = /^[\w-]{12,}$/

/** Understands links shared from YouTube and YouTube Music: songs, albums, playlists, short links. */
export function parseMusicLink(input: string): MusicSource | null {
  const text = input.trim()
  if (!text) return null
  if (VIDEO.test(text)) return { videoId: text }
  let url: URL
  try { url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`) } catch { return null }
  const host = url.hostname.replace(/^(www|m|music)\./, '')
  if (host !== 'youtube.com' && host !== 'youtu.be' && host !== 'youtube-nocookie.com') {
    return LIST.test(text) && !text.includes('.') ? { listId: text } : null
  }
  const parts = url.pathname.split('/').filter(Boolean)
  const candidate = host === 'youtu.be' ? parts[0] : url.searchParams.get('v') ?? (['embed', 'shorts', 'live'].includes(parts[0]) ? parts[1] : undefined)
  const videoId = candidate && VIDEO.test(candidate) ? candidate : undefined
  const list = url.searchParams.get('list') ?? undefined
  const listId = list && LIST.test(list) ? list : undefined
  return videoId || listId ? { ...(videoId && { videoId }), ...(listId && { listId }) } : null
}

/** The starting queue: the "Instrumental" playlist this project has always used. */
export const DEFAULT_QUEUE = [
  'D7QTXbm54j8', 'NMRhx71bGo4', 'xrNDZa7fLLg', 'iGZ-uiaEUlI', '4JZ-o3iAJv4', 'PvM79DJ2PmM', 'X9PBCSlhaY4', 'BwmzXTjDt7A', 'Wp5_YW67kYU',
  'nc91s-8aaBM', 'Kcy4FYUVS-Y', '3PKFEPFxZjg', 'UysO8R1vqA8', '7GlsxNI4LVI', 'MU3EOO4fWQo', '2zPGWGqdfJ8', 'ilLEuwH4hws',
]

/** Understands Spotify share links and URIs, including regional ones like open.spotify.com/intl-de/album/... */
export function parseSpotifyLink(input: string): string | null {
  const m = input.trim().match(/^(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z]+\/)?(playlist|album|artist|track)\/([A-Za-z0-9]{22})(?:[/?#]|$)/)
    ?? input.trim().match(/^spotify:(playlist|album|artist|track):([A-Za-z0-9]{22})$/)
  return m ? `spotify:${m[1]}:${m[2]}` : null
}

/** The same "Instrumental" mix on Spotify. */
export const DEFAULT_SPOTIFY = 'spotify:playlist:2nAhUyJ1Uh00g4mYv6q4oY'
