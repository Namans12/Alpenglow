import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useYouTubePlayer, YOUTUBE_MOUNT_ELEMENT_ID, canSkipYouTubeError } from './useYouTubePlayer'
import type { YouTubePlayer, YouTubePlayerOptions } from './youtubeSdkTypes'
import { loadPlayerSdk } from './sdkLoader'
import { formatDuration } from './playerUtils'

describe('YouTube playback lifecycle', () => {
  let options: YouTubePlayerOptions
  let instance: YouTubePlayer
  let created: number
  beforeEach(() => {
    vi.useFakeTimers()
    created = 0
    const mount = document.createElement('div'); mount.id = YOUTUBE_MOUNT_ELEMENT_ID; document.body.appendChild(mount)
    instance = {
      playVideo: vi.fn(), pauseVideo: vi.fn(), nextVideo: vi.fn(), previousVideo: vi.fn(), destroy: vi.fn(),
      seekTo: vi.fn(), setVolume: vi.fn(), getCurrentTime: () => 12, getDuration: () => 120,
      getPlayerState: () => 2, getVideoData: () => ({ title: 'A real title', author: 'Artist', video_id: 'video' }),
    }
    window.YT = { Player: class { constructor(_host: string | HTMLElement, opts: YouTubePlayerOptions) { options = opts; created++; return instance } } as unknown as NonNullable<Window['YT']>['Player'] }
  })
  afterEach(() => { vi.useRealTimers(); delete window.YT; document.getElementById(YOUTUBE_MOUNT_ELEMENT_ID)?.remove() })
  async function ready() { await act(async () => { await Promise.resolve() }); act(() => options.events?.onReady?.({ target: instance, data: 0 })) }

  it('keeps the queue and position when inactive, pauses, and destroys only on unmount', async () => {
    const { result, rerender, unmount } = renderHook(({ active }) => useYouTubePlayer('playlist', ['first', 'second'], active), { initialProps: { active: true } })
    await ready()
    expect(result.current.currentTitle).toBe('A real title')
    expect(result.current.positionMs).toBe(12000)
    expect(options.playerVars).toMatchObject({ playlist: 'first,second', controls: 1, autoplay: 0 })
    expect(options.height).toBe('200')
    rerender({ active: false })
    expect(instance.pauseVideo).toHaveBeenCalled()
    expect(created).toBe(1); expect(instance.destroy).not.toHaveBeenCalled()
    rerender({ active: true }); expect(created).toBe(1)
    unmount(); expect(instance.destroy).toHaveBeenCalledOnce()
  })
  it('clamps seek and volume and polls elapsed time', async () => {
    const { result } = renderHook(() => useYouTubePlayer('playlist'))
    await ready()
    act(() => { result.current.seek(999000); result.current.setVolume(140) })
    expect(instance.seekTo).toHaveBeenCalledWith(120, true)
    expect(instance.setVolume).toHaveBeenLastCalledWith(100)
    act(() => vi.advanceTimersByTime(500))
    expect(result.current.durationMs).toBe(120000)
  })
  it('limits unavailable-video skips even when each failed video is cued', async () => {
    const { result } = renderHook(() => useYouTubePlayer('playlist'))
    await ready(); act(() => result.current.togglePlayPause())
    for (let i = 0; i < 8; i++) act(() => {
      options.events?.onStateChange?.({ target: instance, data: 5 })
      options.events?.onError?.({ target: instance, data: 100 })
    })
    expect(instance.nextVideo).toHaveBeenCalledTimes(5)
    expect(result.current.errorMessage).toContain('unavailable')
  })
  it('does not skip site-identity failures; reports browser autoplay blocking', async () => {
    const { result } = renderHook(() => useYouTubePlayer('playlist'))
    await ready(); act(() => result.current.togglePlayPause())
    act(() => options.events?.onError?.({ target: instance, data: 153 }))
    expect(instance.nextVideo).not.toHaveBeenCalled()
    expect(result.current.errorMessage).toContain('identify this site')
    act(() => options.events?.onAutoplayBlocked?.({ target: instance }))
    expect(result.current.errorMessage).toContain('Press play')
    expect(canSkipYouTubeError(2)).toBe(false)
  })
  it('pauses unsolicited playback while inactive', async () => {
    renderHook(() => useYouTubePlayer('playlist', undefined, false))
    await ready()
    act(() => options.events?.onStateChange?.({ target: instance, data: 1 }))
    expect(instance.pauseVideo).toHaveBeenCalled()
  })
})

describe('SDK loading', () => {
  afterEach(() => { vi.useRealTimers(); delete window.onYouTubeIframeAPIReady })
  it('shares one injection and preserves an existing ready callback', async () => {
    const previous = vi.fn(); window.onYouTubeIframeAPIReady = previous
    const first = loadPlayerSdk('https://example.test/shared-sdk', 'onYouTubeIframeAPIReady', () => false)
    const second = loadPlayerSdk('https://example.test/shared-sdk', 'onYouTubeIframeAPIReady', () => false)
    expect(first).toBe(second)
    window.onYouTubeIframeAPIReady?.(); await first
    expect(previous).toHaveBeenCalledOnce()
    expect(window.onYouTubeIframeAPIReady).toBe(previous)
    document.querySelector('script[src="https://example.test/shared-sdk"]')?.remove()
  })
  it('times out, removes failed scripts, and permits retry', async () => {
    vi.useFakeTimers()
    const url = 'https://example.test/timeout-sdk'
    const first = loadPlayerSdk(url, 'onYouTubeIframeAPIReady', () => false)
    const rejection = expect(first).rejects.toThrow('too long')
    await vi.advanceTimersByTimeAsync(15000); await rejection
    expect(document.querySelector(`script[src="${url}"]`)).toBeNull()
    const second = loadPlayerSdk(url, 'onYouTubeIframeAPIReady', () => false)
    expect(second).not.toBe(first)
    window.onYouTubeIframeAPIReady?.(); await second
    document.querySelector(`script[src="${url}"]`)?.remove()
  })
})
it('formats finite durations without rounding past the current second', () => {
  expect(formatDuration(59999)).toBe('0:59')
  expect(formatDuration(NaN)).toBe('0:00')
})
