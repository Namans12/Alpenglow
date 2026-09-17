// Personal config for the radio widget's "rotations" — named playlists,
// each optionally backed by a Spotify playlist and/or a YouTube Music one.
// Same DIY spirit as the reference site (deluxesalon.in): no settings UI,
// just edit this list.
//
// To add a YouTube Music rotation: open the playlist in YouTube Music, use
// its "Share" link (it resolves to an ordinary youtube.com/playlist?list=...
// URL — YT Music playlists live in the same ID space as regular YouTube
// ones), and paste it as `youtubePlaylistId` below. youtubeUtils.ts accepts
// either the full URL or a bare ID.
//
// IMPORTANT — YT Music playlists and the classic embed API don't always get
// along: confirmed against this exact playlist that `listType: 'playlist'`
// refuses to load it (error 150) even when every video inside embeds fine
// individually and the playlist itself is Unlisted/public. If a playlist
// you add hits the same wall, list its video IDs explicitly in
// `youtubeVideoIds` (in order) — the player then queues them directly and
// never touches YouTube's playlist-loading mechanism at all. Get the IDs
// from the playlist's `youtube.com/playlist?list=...` page (each video's
// `watch?v=` URL).

import { parsePlaylistId } from './spotifyApi'

export interface Rotation {
  id: string
  label: string
  spotifyPlaylistId?: string
  youtubePlaylistId?: string
  /** Takes priority over youtubePlaylistId when set — see the note above. */
  youtubeVideoIds?: string[]
}

export const ROTATIONS: Rotation[] = [
  {
    id: 'main',
    label: 'Instrumental',
    spotifyPlaylistId: parsePlaylistId(
      'https://open.spotify.com/playlist/2nAhUyJ1Uh00g4mYv6q4oY?si=5b5fc2605fd34fbb',
    ),
    youtubePlaylistId: 'https://music.youtube.com/playlist?list=PLb2l5WHcoKEE&si=Pa33ZXPoxsVU-vW0',
    // The 17 playable videos in "Instrumental", in playlist order — verified
    // one by one against the real player (title/order match exactly). The
    // 18th item YouTube itself lists as "1 unavailable video" and is
    // excluded; there's nothing playable to queue for it.
    youtubeVideoIds: [
      'D7QTXbm54j8', // Solas x Interstellar — Gabriel Albuquerque
      'NMRhx71bGo4', // Let It Happen — Tame Impala
      'xrNDZa7fLLg', // Beneath the Moon — Gabriel Albuquerque
      'iGZ-uiaEUlI', // Richter: On the Nature of Daylight
      '4JZ-o3iAJv4', // Can You Hear The Music — Ludwig Göransson
      'PvM79DJ2PmM', // The Less I Know The Better — Tame Impala
      'X9PBCSlhaY4', // Van Gogh — Virginio Aiello
      'BwmzXTjDt7A', // A Moment Apart — ODESZA
      'Wp5_YW67kYU', // Succession (Main Title Theme) — Nicholas Britell
      'nc91s-8aaBM', // interstellar. — pandora.
      'Kcy4FYUVS-Y', // Intermezzo in C Minor - "Money Wins" — Nicholas Britell
      '3PKFEPFxZjg', // Concerto Grosso in C Minor + End Credits — Nicholas Britell
      'UysO8R1vqA8', // American Prometheus — Ludwig Göransson
      '7GlsxNI4LVI', // Cornfield Chase — Hans Zimmer
      'MU3EOO4fWQo', // S.T.A.Y. — Hans Zimmer
      '2zPGWGqdfJ8', // oh yeah? — Steve Lacy
      'ilLEuwH4hws', // Bastille - Pompeii (Lyric Video)
    ],
  },
]
