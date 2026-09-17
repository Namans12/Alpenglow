# Future fixes

## Genre-based "radio" stations (Spotify + YouTube Music)

Deferred — revisit later. Goal: pick a genre/mood (like deluxesalon.in's
rotations) instead of only a fixed personal playlist per source.

- **Spotify**: no new setup needed. Use the Search API with a genre filter
  (`GET /search?q=genre:"ambient"&type=track&limit=50`) to collect track
  URIs, then start playback with `PUT /me/player/play` using an explicit
  `uris: string[]` list instead of `context_uri`. Avoids the Recommendations
  endpoint, which Spotify deprecated for apps created after Nov 2024.
- **YouTube Music**: the IFrame Player API has no genre concept on its own.
  Needs the separate YouTube Data API v3 (`search.list` with a genre/mood
  query) to find matching videos, then feed their IDs to the player as an
  explicit playlist (`cuePlaylist({ playlist: [id1, id2, ...] })`). Requires
  creating a free API key in Google Cloud Console (`VITE_YOUTUBE_API_KEY`) —
  a new external dependency beyond what's configured today.

## Spotify: /playlists/{id}/tracks returns 403 (worked around)

Confirmed by endpoint probes against a public, self-owned playlist on a
premium account with every scope granted:

    200  /me
    200  /me/player/devices
    200  /playlists/{id}            -> owner=<self>, public=true
    403  /playlists/{id}/tracks     -> Forbidden

So it is not auth, not scopes, not ownership and not the account: Spotify
simply does not serve that one sub-resource to this app. The listing now
reads songs from /playlists/{id}, whose response embeds the first page of
items, so /tracks is never needed for playlists of 100 songs or fewer.
Longer playlists page through /tracks; if that 403s we keep what we have
and report it as truncated rather than failing the whole listing.
