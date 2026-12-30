import { generateCloudTextures, type CloudTextureData } from './cloudDensity'

/** Shared CPU data survives StrictMode/remounts; GPU textures belong to each scene. */
let pending: Promise<CloudTextureData[]> | undefined
export function getCloudTextureData(): Promise<CloudTextureData[]> {
  return pending ??= loadCloudTextureData(() => new Worker(new URL('./cloudTextures.worker.ts', import.meta.url), { type: 'module' }))
}

export function loadCloudTextureData(
  createWorker: () => Worker,
  generate = () => generateCloudTextures(),
  timeoutMs = 15000,
): Promise<CloudTextureData[]> {
  return new Promise(resolve => {
    let worker: Worker | undefined
    let timeout: ReturnType<typeof setTimeout> | undefined
    let finished = false
    let fallingBack = false
    const cleanup = () => { clearTimeout(timeout); worker?.terminate() }
    const complete = (data: CloudTextureData[]) => {
      if (finished) return
      finished = true
      cleanup()
      resolve(data)
    }
    const fallback = () => {
      if (finished || fallingBack) return
      fallingBack = true
      cleanup()
      const steps = generate()
      const advance = () => {
        const step = steps.next()
        if (step.done) complete(step.value)
        else setTimeout(advance, 0)
      }
      setTimeout(advance, 0)
    }
    try {
      worker = createWorker()
      timeout = setTimeout(fallback, timeoutMs)
      worker.onmessage = (event: MessageEvent<CloudTextureData[]>) => {
        if (!fallingBack) complete(event.data)
      }
      worker.onerror = fallback
      worker.onmessageerror = fallback
      worker.postMessage('generate')
    } catch { fallback() }
  })
}
