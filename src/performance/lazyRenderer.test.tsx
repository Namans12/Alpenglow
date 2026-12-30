import { Suspense } from 'react'
import { render, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { lazyRenderer } from './lazyRenderer'
it('reports a failed chunk to the parent fallback instead of crashing the app', async () => {
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const onFailure = vi.fn()
  const Renderer = lazyRenderer<{ onFailure: () => void }>(async () => { throw new Error('offline') })
  const { container } = render(<><span>Radio remains available</span><Suspense fallback={null}><Renderer onFailure={onFailure} /></Suspense></>)
  await waitFor(() => expect(onFailure).toHaveBeenCalledOnce())
  expect(container.textContent).toContain('Radio remains available')
  warning.mockRestore()
})
