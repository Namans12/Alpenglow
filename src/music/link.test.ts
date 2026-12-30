import { describe, expect, it } from 'vitest'
import { DEFAULT_QUEUE, DEFAULT_SPOTIFY, parseMusicLink, parseSpotifyLink } from './link'
import { isSpotifyReturn } from './useSpotify'

describe('parseMusicLink', () => {
  it.each([
    ['https://music.youtube.com/watch?v=7GlsxNI4LVI&si=abc', { videoId: '7GlsxNI4LVI' }],
    ['https://youtu.be/7GlsxNI4LVI?t=3', { videoId: '7GlsxNI4LVI' }],
    ['youtube.com/watch?v=7GlsxNI4LVI', { videoId: '7GlsxNI4LVI' }],
    ['https://www.youtube.com/live/7GlsxNI4LVI', { videoId: '7GlsxNI4LVI' }],
    ['https://music.youtube.com/playlist?list=PLb2l5WHcoKEE&si=x', { listId: 'PLb2l5WHcoKEE' }],
    ['https://www.youtube.com/watch?v=7GlsxNI4LVI&list=PLb2l5WHcoKEE', { videoId: '7GlsxNI4LVI', listId: 'PLb2l5WHcoKEE' }],
    ['7GlsxNI4LVI', { videoId: '7GlsxNI4LVI' }],
  ])('reads %s', (link, expected) => expect(parseMusicLink(link)).toEqual(expected))
  it.each(['', 'hello', 'https://evil.example/watch?v=7GlsxNI4LVI', 'https://youtube.com/', 'https://notyoutube.com/watch?v=7GlsxNI4LVI'])('rejects %s', s => expect(parseMusicLink(s)).toBeNull())
  it('has a valid built-in queue', () => DEFAULT_QUEUE.forEach(id => expect(parseMusicLink(id)).toEqual({ videoId: id })))
})

describe('parseSpotifyLink', () => {
  const id = '2nAhUyJ1Uh00g4mYv6q4oY'
  it.each([
    [`https://open.spotify.com/playlist/${id}?si=abc`, `spotify:playlist:${id}`], [`open.spotify.com/intl-de/album/${id}`, `spotify:album:${id}`],
    [`spotify:track:${id}`, `spotify:track:${id}`], [DEFAULT_SPOTIFY, DEFAULT_SPOTIFY],
  ])('reads %s', (a, b) => expect(parseSpotifyLink(a)).toBe(b))
  it.each(['', 'hello', 'https://evil.example/open.spotify.com/playlist/' + id, `https://open.spotify.com/user/${id}`, 'https://music.youtube.com/watch?v=D7QTXbm54j8'])('rejects %s', a => expect(parseSpotifyLink(a)).toBeNull())
})
describe('isSpotifyReturn', () => {
  it('spots the way back from Spotify only', () => {
    expect(isSpotifyReturn('?code=a&state=b')).toBe(true); expect(isSpotifyReturn('?error=access_denied&state=b')).toBe(true)
    expect(isSpotifyReturn('?t=1080&state=b')).toBe(false); expect(isSpotifyReturn('')).toBe(false)
  })
})
