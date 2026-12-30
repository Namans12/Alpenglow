import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => {
  const transport = () => ({ pause: vi.fn(), togglePlayPause: vi.fn(), next: vi.fn(), previous: vi.fn(), seek: vi.fn(), setVolume: vi.fn(), retry: vi.fn(),
    isPlaying: false, positionMs: 12000, durationMs: 120000, volume: 60, errorMessage: null })
  return {
    spotify: { ...transport(), status: 'ready', tracks: [], sdkQueue: [], currentTrack: null, currentTrackId: null, playlist: null,
      tracksLoading: false, listingBlocked: false, login: vi.fn(), playTrack: vi.fn(), playFromStart: vi.fn() },
    youtube: { ...transport(), isReady: true, isBuffering: false, currentTitle: 'Video', currentAuthor: 'Artist', videoId: 'id' },
    useSpotify: vi.fn(), useYoutube: vi.fn(),
  }
})
vi.mock('./useSpotifyPlayer', () => ({ useSpotifyPlayer: (...args: unknown[]) => { mocks.useSpotify(...args); return mocks.spotify } }))
vi.mock('./useYouTubePlayer', () => ({ YOUTUBE_MOUNT_ELEMENT_ID: 'alpenglow-yt-player', useYouTubePlayer: (...args: unknown[]) => { mocks.useYoutube(...args); return mocks.youtube } }))
import { RadioWidget } from './RadioWidget'
beforeEach(() => vi.clearAllMocks())
it('pauses the previous source and retains the YouTube mount when switching and minimizing', () => {
  render(<RadioWidget />)
  fireEvent.click(screen.getByRole('button', { name: 'YouTube' }))
  const mount = document.getElementById('alpenglow-yt-player')
  fireEvent.click(screen.getByRole('button', { name: 'Spotify' }))
  expect(mocks.youtube.pause).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'YouTube' }))
  expect(mocks.spotify.pause).toHaveBeenCalledOnce()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(mocks.youtube.pause).toHaveBeenCalledTimes(2)
  expect(document.getElementById('alpenglow-yt-player')).toBe(mount)
  expect(document.getElementById('radio-details')?.hidden).toBe(true)
  expect(mocks.useYoutube.mock.lastCall?.[0]).toBeTruthy()
  expect(mocks.useYoutube.mock.lastCall?.[2]).toBe(false)
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Expand player' }))
})
it('minimizes Spotify without pausing and commits seeking and volume controls', () => {
  render(<RadioWidget />)
  fireEvent.click(screen.getByRole('button', { name: 'Spotify' }))
  const seek = screen.getByRole('slider', { name: 'Playback position' })
  fireEvent.change(seek, { target: { value: '60000' } }); fireEvent.pointerUp(seek)
  expect(mocks.spotify.seek).toHaveBeenCalledWith(60000)
  fireEvent.change(screen.getByRole('slider', { name: 'Volume' }), { target: { value: '35' } })
  expect(mocks.spotify.setVolume).toHaveBeenCalledWith(35)
  fireEvent.pointerDown(document.body)
  expect(mocks.spotify.pause).not.toHaveBeenCalled()
  expect(document.getElementById('radio-details')?.hidden).toBe(true)
})

it('switches to disc or hidden mode without destroying the YouTube mount, and pauses hidden video', () => {
  const onViewChange = vi.fn()
  const { rerender } = render(<RadioWidget onViewChange={onViewChange} />)
  fireEvent.click(screen.getByRole('button', { name: 'YouTube' }))
  const mount = document.getElementById('alpenglow-yt-player')
  fireEvent.click(screen.getByRole('button', { name: /Disc mode/ }))
  expect(onViewChange).toHaveBeenCalledWith('disc')
  expect(mocks.youtube.pause).toHaveBeenCalled()
  rerender(<RadioWidget view="disc" onViewChange={onViewChange} />)
  expect(screen.getByRole('button', { name: /Open player:/ })).toBeTruthy()
  expect(mocks.useYoutube.mock.lastCall?.[2]).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: /Open player:/ }))
  expect(onViewChange).toHaveBeenCalledWith('player')
  rerender(<RadioWidget view="hidden" onViewChange={onViewChange} />)
  expect(screen.getByTestId('radio-widget').hidden).toBe(true)
  expect(document.getElementById('alpenglow-yt-player')).toBe(mount)
})

it('keeps an authorized Spotify session compact and alive in hidden mode', () => {
  const { rerender } = render(<RadioWidget />)
  fireEvent.click(screen.getByRole('button', { name: 'Spotify' }))
  expect(document.getElementById('radio-details')?.hidden).toBe(true)
  rerender(<RadioWidget view="hidden" />)
  expect(mocks.spotify.pause).not.toHaveBeenCalled()
  expect(mocks.useSpotify.mock.lastCall?.[1]).toBe(true)
})
