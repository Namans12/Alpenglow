import { useEffect } from 'react'
import { render, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

vi.mock('./webgl/useWebglSupport', () => ({ useWebglSupport: () => ({ supported: true, linearFloatFilter: true }) }))
vi.mock('./three/useThreeSupport', () => ({ useThreeSupport: () => ({ supported: true }) }))
vi.mock('./webgl/SkyWaterCanvas', () => ({
  SkyWaterCanvas: ({ onReady }: { onReady?: () => void }) => {
    useEffect(() => { onReady?.() }, [onReady])
    return <div data-testid="ready-sky" />
  },
}))
vi.mock('./three/TerrainForestCabinCanvas', () => ({
  TerrainForestCabinCanvas: () => { throw new Promise(() => {}) },
}))
import { RealTimeLandscape } from './RealTimeLandscape'

it('commits the sky while terrain preparation is suspended, preserving fallback mountains', async () => {
  const { container } = render(<RealTimeLandscape scene3D />)
  await waitFor(() => expect(container.querySelector('[data-testid=ready-sky]')).toBeTruthy())
  expect(container.querySelector('[data-scene-ready=false]')).toBeTruthy()
  expect(container.querySelector('[data-testid=mountains]')).toBeTruthy()
  await waitFor(() => expect(container.querySelector('rect[fill="url(#rtl-sky-grad)"]')).toBeNull())
})
