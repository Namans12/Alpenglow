import { describe, expect, it } from 'vitest'
import { parseYouTubePlaylistId } from './youtubeUtils'

describe('parseYouTubePlaylistId', () => {
  it('extracts the list ID from a youtube.com playlist URL', () => {
    expect(parseYouTubePlaylistId('https://www.youtube.com/playlist?list=PLabc123XYZ')).toBe('PLabc123XYZ')
  })

  it('extracts the list ID from a music.youtube.com URL', () => {
    expect(parseYouTubePlaylistId('https://music.youtube.com/playlist?list=PLabc123XYZ&feature=share')).toBe(
      'PLabc123XYZ',
    )
  })

  it('passes through a bare ID unchanged', () => {
    expect(parseYouTubePlaylistId('PLabc123XYZ')).toBe('PLabc123XYZ')
  })

  it('trims surrounding whitespace', () => {
    expect(parseYouTubePlaylistId('  PLabc123XYZ  ')).toBe('PLabc123XYZ')
  })
})
