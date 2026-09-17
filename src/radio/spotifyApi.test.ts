import { describe, expect, it } from 'vitest'
import { parsePlaylistId } from './spotifyApi'

describe('parsePlaylistId', () => {
  it('extracts the ID from a full open.spotify.com playlist URL', () => {
    expect(parsePlaylistId('https://open.spotify.com/playlist/2nAhUyJ1Uh00g4mYv6q4oY?si=931584cd0376429f')).toBe(
      '2nAhUyJ1Uh00g4mYv6q4oY',
    )
  })

  it('extracts the ID from a spotify: URI', () => {
    expect(parsePlaylistId('spotify:playlist:2nAhUyJ1Uh00g4mYv6q4oY')).toBe('2nAhUyJ1Uh00g4mYv6q4oY')
  })

  it('passes through a bare ID unchanged', () => {
    expect(parsePlaylistId('2nAhUyJ1Uh00g4mYv6q4oY')).toBe('2nAhUyJ1Uh00g4mYv6q4oY')
  })

  it('trims surrounding whitespace', () => {
    expect(parsePlaylistId('  2nAhUyJ1Uh00g4mYv6q4oY  ')).toBe('2nAhUyJ1Uh00g4mYv6q4oY')
  })
})
