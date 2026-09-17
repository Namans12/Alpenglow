// Pure URL parsing for YouTube / YouTube Music playlist links. A playlist
// made in YouTube Music shares the same backend/ID space as a regular
// YouTube playlist — its "share" link resolves to an ordinary
// youtube.com/playlist?list=... URL, which is what this expects.

/** Accepts a bare playlist ID, or a youtube.com / music.youtube.com URL
 *  with a `list=` query param — whatever gets pasted in. */
export function parseYouTubePlaylistId(input: string): string {
  const trimmed = input.trim()
  try {
    const url = new URL(trimmed)
    const list = url.searchParams.get('list')
    if (list) return list
  } catch {
    // Not a URL — fall through and treat it as a bare ID.
  }
  return trimmed
}
