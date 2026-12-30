import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { GraphicsControl } from './GraphicsControl'
import { GRAPHICS_STORAGE_KEY, useGraphicsQuality } from './useGraphicsQuality'
import { useSceneActivity } from './useSceneActivity'

beforeEach(() => { localStorage.clear(); window.history.replaceState(null, '', '/') })
afterEach(() => vi.restoreAllMocks())
it('persists an explicit choice, overrides it for preview URLs, and does not persist Auto downgrades', () => {
  const { result, unmount } = renderHook(useGraphicsQuality)
  act(() => result.current.setQualityMode('low'))
  expect(result.current.tier).toBe('low')
  expect(localStorage.getItem(GRAPHICS_STORAGE_KEY)).toBe('low')
  unmount()
  window.history.replaceState(null, '', '/?quality=high')
  const preview = renderHook(useGraphicsQuality)
  expect(preview.result.current.mode).toBe('high')
  expect(localStorage.getItem(GRAPHICS_STORAGE_KEY)).toBe('low')
  act(() => preview.result.current.setQualityMode('auto'))
  act(() => { for (let i = 0; i < 240; i++) preview.result.current.onFrame(33) })
  expect(preview.result.current.tier).not.toBe('high')
  expect(localStorage.getItem(GRAPHICS_STORAGE_KEY)).toBe('auto')
})
it('does not adapt manual quality and tolerates blocked storage', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
  const { result } = renderHook(useGraphicsQuality)
  act(() => result.current.setQualityMode('high'))
  act(() => { for (let i = 0; i < 1000; i++) result.current.onFrame(80) })
  expect(result.current.tier).toBe('high')
})
it('offers accessible quality choices', () => {
  const change = vi.fn()
  render(<GraphicsControl mode="auto" tier="balanced" onChange={change} />)
  fireEvent.change(screen.getByRole('combobox', { name: 'Graphics quality' }), { target: { value: 'low' } })
  expect(change).toHaveBeenCalledWith('low')
  expect(screen.getAllByRole('option')).toHaveLength(4)
})
it('reacts to visibility and reduced-motion changes and cleans listeners', () => {
  let motionListener: (() => void) | undefined
  const media = { matches: false, addEventListener: vi.fn((_name, callback) => { motionListener = callback }),
    removeEventListener: vi.fn() }
  vi.stubGlobal('matchMedia', () => media)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  const { result, unmount } = renderHook(useSceneActivity)
  act(() => { hidden.mockReturnValue(true); document.dispatchEvent(new Event('visibilitychange')) })
  expect(result.current.visible).toBe(false)
  act(() => { media.matches = true; motionListener?.() })
  expect(result.current.reducedMotion).toBe(true)
  unmount(); expect(media.removeEventListener).toHaveBeenCalled()
  vi.unstubAllGlobals()
})
