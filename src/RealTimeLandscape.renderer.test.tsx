import { useEffect } from 'react'
import { act, render, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { QUALITY_PROFILES } from './performance/quality'
import type { TerrainForestCabinCanvasProps } from './three/TerrainForestCabinCanvas'
const state = vi.hoisted(() => ({ mounts: 0, props: null as TerrainForestCabinCanvasProps | null }))
vi.mock('./webgl/useWebglSupport', () => ({ useWebglSupport: () => ({ supported: false }) }))
vi.mock('./three/useThreeSupport', () => ({ useThreeSupport: () => ({ supported: true }) }))
vi.mock('./three/TerrainForestCabinCanvas', () => ({
  TerrainForestCabinCanvas: (props: TerrainForestCabinCanvasProps) => {
    state.props = props
    useEffect(() => { state.mounts++; props.onReady?.() }, [])
    return <div data-testid="mock-3d" />
  },
}))
import { RealTimeLandscape } from './RealTimeLandscape'
beforeEach(() => { state.mounts = 0; state.props = null })
it('keeps the 3D scene visible when the separate HDR sky is unavailable', async () => {
  const { container } = render(<RealTimeLandscape scene3D />)
  await waitFor(() => expect(container.querySelector('[data-scene-ready=true]')).toBeTruthy())
  expect(container.querySelector('[data-testid=scene-background]')).toBeTruthy()
  expect(container.querySelector('rect[fill="url(#rtl-sky-grad)"]')).toBeNull()
})
it('changes budgets without remounting scenery and restores a complete fallback after failure', async () => {
  const { container, rerender } = render(<RealTimeLandscape scene3D />)
  await waitFor(() => expect(state.props).not.toBeNull())
  rerender(<RealTimeLandscape scene3D quality={QUALITY_PROFILES.low} qualityTier="low" />)
  expect(state.mounts).toBe(1)
  expect(state.props?.quality?.maxDpr).toBe(0.75)
  act(() => state.props?.onFailure?.())
  expect(container.querySelector('[data-testid=mock-3d]')).toBeNull()
  expect(container.querySelector('rect[fill="url(#rtl-sky-grad)"]')).toBeTruthy()
  expect(container.querySelector('[data-testid=mountains]')).toBeTruthy()
})
