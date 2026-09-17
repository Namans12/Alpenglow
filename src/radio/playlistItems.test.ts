import { describe, expect, it } from 'vitest'
import { mapPlaylistItems } from './spotifyApi'

describe('mapPlaylistItems', () => {
  it('maps a page of playlist items', () => {
    expect(
      mapPlaylistItems({
        total: 2,
        items: [
          {
            track: {
              id: 't1',
              name: 'Cornfield Chase',
              uri: 'spotify:track:t1',
              duration_ms: 127_000,
              artists: [{ name: 'Hans Zimmer' }],
            },
          },
          {
            track: {
              id: 't2',
              name: 'interstellar.',
              uri: 'spotify:track:t2',
              duration_ms: 98_000,
              artists: [{ name: 'pandora.' }, { name: 'chillwithme' }],
            },
          },
        ],
      }),
    ).toEqual([
      { id: 't1', name: 'Cornfield Chase', artists: 'Hans Zimmer', durationMs: 127_000, uri: 'spotify:track:t1' },
      { id: 't2', name: 'interstellar.', artists: 'pandora., chillwithme', durationMs: 98_000, uri: 'spotify:track:t2' },
    ])
  })

  it('skips the nulls Spotify emits for local files and removed tracks', () => {
    const out = mapPlaylistItems({
      items: [
        { track: null },
        null,
        { track: { id: 'keep', name: 'Kept', uri: 'spotify:track:keep', duration_ms: 1000, artists: [] } },
      ],
    })
    expect(out.map((t) => t.id)).toEqual(['keep'])
  })

  it('skips entries with no usable id rather than emitting junk rows', () => {
    // A track object without an id cannot be played or keyed in the list.
    expect(mapPlaylistItems({ items: [{ track: { name: 'No id', artists: [] } }] })).toEqual([])
  })

  it('tolerates a missing or empty items array', () => {
    expect(mapPlaylistItems({})).toEqual([])
    expect(mapPlaylistItems({ items: null })).toEqual([])
  })

  it('defaults absent artists and duration instead of throwing', () => {
    const [track] = mapPlaylistItems({ items: [{ track: { id: 'x', name: 'X', uri: 'spotify:track:x' } }] })
    expect(track).toEqual({ id: 'x', name: 'X', artists: '', durationMs: 0, uri: 'spotify:track:x' })
  })
})
