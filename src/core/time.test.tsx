import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSceneTime } from './time'

describe('useSceneTime', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 8, 9, 30, 0))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts in real mode at the current time', () => {
    const { result } = renderHook(() => useSceneTime())
    expect(result.current.mode).toBe('real')
    expect(result.current.date.getHours()).toBe(9)
    expect(result.current.date.getMinutes()).toBe(30)
  })

  it('ticks real time forward every 30 seconds', () => {
    const { result } = renderHook(() => useSceneTime())
    act(() => {
      vi.setSystemTime(new Date(2026, 6, 8, 9, 35, 0))
      vi.advanceTimersByTime(30_000)
    })
    expect(result.current.date.getMinutes()).toBe(35)
  })

  it('toggleMode enters scrub mode seeded at the current time', () => {
    const { result } = renderHook(() => useSceneTime())
    act(() => result.current.toggleMode())
    expect(result.current.mode).toBe('scrub')
    expect(result.current.scrubMinutes).toBe(9 * 60 + 30)
  })

  it('setScrubMinutes drives the reported date', () => {
    const { result } = renderHook(() => useSceneTime())
    act(() => result.current.toggleMode())
    act(() => result.current.setScrubMinutes(720))
    expect(result.current.date.getHours()).toBe(12)
    expect(result.current.date.getMinutes()).toBe(0)
  })

  it('playSpeed advances scrubbed time and wraps at midnight', () => {
    const { result } = renderHook(() => useSceneTime())
    act(() => result.current.toggleMode())
    act(() => result.current.setScrubMinutes(1435))
    act(() => result.current.setPlaySpeed(10))
    act(() => vi.advanceTimersByTime(1000))
    expect(result.current.scrubMinutes).toBe(5)
  })

  it('toggling back returns to (fresh) real time', () => {
    const { result } = renderHook(() => useSceneTime())
    act(() => result.current.toggleMode())
    act(() => result.current.setScrubMinutes(0))
    act(() => result.current.toggleMode())
    expect(result.current.mode).toBe('real')
    expect(result.current.date.getHours()).toBe(9)
  })
})
