import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadCloudTextureData } from './cloudTextureLoader'
import type { CloudTextureData } from './cloudDensity'

const pixels: CloudTextureData[] = [{ deck: 'cumulus', variant: 0, data: new Uint8Array(4) }]
function* tinyGenerator(): Generator<void, CloudTextureData[]> { yield; yield; return pixels }
function fakeWorker() {
  return { postMessage: vi.fn(), terminate: vi.fn(), onmessage: null as null | ((event: { data: CloudTextureData[] }) => void), onerror: null as null | (() => void), onmessageerror: null as null | (() => void) }
}
afterEach(() => vi.useRealTimers())
describe('cloud texture loader', () => {
  it('transfers worker data and terminates the worker on success', async () => {
    const worker = fakeWorker()
    const result = loadCloudTextureData(() => worker as unknown as Worker)
    expect(worker.postMessage).toHaveBeenCalledWith('generate')
    worker.onmessage!({ data: pixels })
    expect(await result).toBe(pixels)
    expect(worker.terminate).toHaveBeenCalledOnce()
  })
  it.each(['constructor', 'error', 'decode', 'timeout'])('cooperatively recovers from worker %s failure', async failure => {
    vi.useFakeTimers()
    const worker = fakeWorker()
    const generate = vi.fn(tinyGenerator)
    const result = loadCloudTextureData(() => {
      if (failure === 'constructor') throw new Error('CSP blocked worker')
      return worker as unknown as Worker
    }, generate, 100)
    if (failure === 'error') { worker.onerror!(); worker.onerror!() }
    if (failure === 'decode') worker.onmessageerror!()
    if (failure === 'timeout') await vi.advanceTimersByTimeAsync(100)
    // Once fallback starts, a late worker result must not replace it.
    worker.onmessage?.({ data: [] })
    await vi.runAllTimersAsync()
    expect(await result).toBe(pixels)
    expect(generate).toHaveBeenCalledOnce()
    if (failure !== 'constructor') expect(worker.terminate).toHaveBeenCalled()
  })
})
