// Thin wrapper over the parts of the Spotify Web API this widget needs:
// reading a playlist's name/tracks, and driving playback on whichever
// device (the Web Playback SDK's in-browser "device") is currently active.

const API_BASE = 'https://api.spotify.com/v1'

/** Carries the HTTP status so callers can tell "expired token" apart from
 *  "this playlist is off-limits" apart from "rate limited," instead of
 *  pattern-matching the message string. */
export class SpotifyApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'SpotifyApiError'
    this.status = status
  }
}

export interface SpotifyTrack {
  imageUrl?: string
  id: string
  name: string
  artists: string
  durationMs: number
  uri: string
}

export interface SpotifyPlaylistInfo {
  id: string
  name: string
  totalTracks: number
}

async function spotifyFetch(path: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  })
  if (!res.ok && res.status !== 204) {
    const body = await res.text().catch(() => '')
    throw new SpotifyApiError(res.status, `Spotify API ${path} failed: ${res.status} ${body}`)
  }
  return res
}

export interface SpotifyProbe {
  path: string
  status: number
  detail: string
}

/**
 * Issues one GET and reports the raw status instead of throwing — the point
 * is to compare which endpoints a token is allowed to touch. A token that can
 * read /me but not /playlists/{id} says something very different from one
 * that is refused everywhere.
 */
export async function probeEndpoint(accessToken: string, path: string): Promise<SpotifyProbe> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    const text = await res.text().catch(() => '')
    if (!res.ok) return { path, status: res.status, detail: text.slice(0, 160) }
    let detail = 'ok'
    try {
      const json = JSON.parse(text)
      if (json.display_name || json.product) {
        detail = `ok - ${json.display_name ?? '?'}, product=${json.product ?? '?'}, country=${json.country ?? '?'}`
      } else if (json.name) {
        detail = `ok - "${json.name}"${json.owner?.id ? `, owner=${json.owner.id}` : ''}${
          json.public === undefined ? '' : `, public=${json.public}`
        }`
      } else if (json.items) {
        detail = `ok - ${json.items.length} item(s) returned`
      }
    } catch {
      /* non-JSON success body is fine — the status is what matters */
    }
    return { path, status: res.status, detail }
  } catch (err) {
    return { path, status: 0, detail: err instanceof Error ? err.message : String(err) }
  }
}

/** Accepts a bare ID, a `spotify:playlist:ID` URI, or a full open.spotify.com
 *  playlist URL — whatever someone actually pastes in. */
export function parsePlaylistId(input: string): string {
  const trimmed = input.trim()
  const uriMatch = trimmed.match(/^spotify:playlist:([A-Za-z0-9]+)$/)
  if (uriMatch) return uriMatch[1]
  const urlMatch = trimmed.match(/open\.spotify\.com\/playlist\/([A-Za-z0-9]+)/)
  if (urlMatch) return urlMatch[1]
  return trimmed
}

/** A playlist-items page as the API returns it: entries can be null for
 *  local files and removed tracks. */
export interface PlaylistItemsPage {
  items?: Array<{ track: unknown } | null> | null
  next?: string | null
  total?: number
}

/** Pure mapping of a playlist-items page onto our track shape, skipping the
 *  nulls Spotify emits for local files and removed tracks. */
export function mapPlaylistItems(page: PlaylistItemsPage): SpotifyTrack[] {
  const out: SpotifyTrack[] = []
  for (const item of page.items ?? []) {
    const t = (item as { track?: Record<string, unknown> } | null)?.track
    if (!t || typeof t.id !== 'string') continue
    out.push({
      id: t.id as string,
      name: (t.name as string) ?? '',
      artists: Array.isArray(t.artists)
        ? (t.artists as Array<{ name: string }>).map((a) => a.name).join(', ')
        : '',
      durationMs: (t.duration_ms as number) ?? 0,
      uri: (t.uri as string) ?? '',
    })
  }
  return out
}

export interface PlaylistWithTracks {
  info: SpotifyPlaylistInfo
  tracks: SpotifyTrack[]
  /** True when the playlist has more tracks than we were able to read — the
   *  extra pages live behind /tracks, which some apps are refused. */
  truncated: boolean
}

/**
 * Reads the playlist and its songs in ONE call to `/playlists/{id}`.
 *
 * Deliberately not the dedicated `/playlists/{id}/tracks` endpoint: Spotify
 * can return 403 for that sub-resource while serving the parent playlist
 * happily (confirmed against a public, self-owned playlist — 200 on the
 * playlist, 403 on its /tracks). The parent response already embeds the first
 * page of items, so asking for them there sidesteps the refusal entirely.
 *
 * Only playlists longer than one page need /tracks at all, and if that is
 * refused we keep the songs we have and report `truncated` instead of
 * failing the whole listing.
 */
export async function fetchPlaylistWithTracks(
  accessToken: string,
  playlistId: string,
): Promise<PlaylistWithTracks> {
  const res = await spotifyFetch(
    `/playlists/${playlistId}?fields=id,name,tracks(total,next,items(track(id,name,uri,duration_ms,artists(name))))`,
    accessToken,
  )
  const json = await res.json()
  const page: PlaylistItemsPage = json.tracks ?? {}
  const tracks = mapPlaylistItems(page)
  const total = page.total ?? tracks.length
  const info: SpotifyPlaylistInfo = { id: json.id, name: json.name, totalTracks: total }

  let next = page.next ?? null
  let truncated = false
  while (next) {
    try {
      const pageRes = await spotifyFetch(next.replace(API_BASE, ''), accessToken)
      const pageJson: PlaylistItemsPage = await pageRes.json()
      tracks.push(...mapPlaylistItems(pageJson))
      next = pageJson.next ?? null
    } catch (err) {
      // Paging lives behind /tracks. If that is the endpoint being refused,
      // showing the first 100 songs beats showing none.
      if (err instanceof SpotifyApiError && (err.status === 403 || err.status === 404)) {
        truncated = true
        break
      }
      throw err
    }
  }
  return { info, tracks, truncated: truncated || tracks.length < total }
}

export async function playPlaylist(accessToken: string, deviceId: string, playlistId: string, offsetUri?: string): Promise<void> {
  await spotifyFetch(`/me/player/play?device_id=${deviceId}`, accessToken, {
    method: 'PUT',
    body: JSON.stringify({
      context_uri: `spotify:playlist:${playlistId}`,
      ...(offsetUri ? { offset: { uri: offsetUri } } : {}),
    }),
  })
}

export async function pausePlayback(accessToken: string, deviceId: string): Promise<void> {
  await spotifyFetch(`/me/player/pause?device_id=${deviceId}`, accessToken, { method: 'PUT' })
}

export async function resumePlayback(accessToken: string, deviceId: string): Promise<void> {
  await spotifyFetch(`/me/player/play?device_id=${deviceId}`, accessToken, { method: 'PUT' })
}

export async function skipToNext(accessToken: string, deviceId: string): Promise<void> {
  await spotifyFetch(`/me/player/next?device_id=${deviceId}`, accessToken, { method: 'POST' })
}

export async function skipToPrevious(accessToken: string, deviceId: string): Promise<void> {
  await spotifyFetch(`/me/player/previous?device_id=${deviceId}`, accessToken, { method: 'POST' })
}
