import { getCloudTextureData } from './cloudTextureLoader'
import { prepareTerrainAssets, type TerrainAssets } from './terrainAssets'

let pending: ReturnType<typeof loadSceneAssets> | undefined
export function getSceneAssets() { return pending ??= loadSceneAssets() }
function loadSceneAssets() {
  return Promise.all([getCloudTextureData(), loadTerrainAssets()]).then(([clouds, terrain]) => ({ clouds, terrain }))
}

export function loadTerrainAssets(createWorker = () => new Worker(new URL('./terrainAssets.worker.ts', import.meta.url), { type: 'module' }), generate = prepareTerrainAssets, timeoutMs = 15000): Promise<TerrainAssets> {
  return new Promise(resolve => {
    let worker: Worker | undefined, timeout: ReturnType<typeof setTimeout> | undefined
    let settled = false, fallbackStarted = false
    const cleanup = () => { clearTimeout(timeout); worker?.terminate() }
    const complete = (assets: TerrainAssets) => { if (settled) return; settled=true; cleanup(); resolve(assets) }
    const fallback = () => {
      if (settled || fallbackStarted) return
      fallbackStarted=true;cleanup()
      const steps=generate()
      const advance=()=>{ const step=steps.next();if(step.done)complete(step.value);else setTimeout(advance,0) }
      setTimeout(advance,0)
    }
    try {
      worker=createWorker();timeout=setTimeout(fallback,timeoutMs)
      worker.onmessage=(event: MessageEvent<TerrainAssets>)=>{if(!fallbackStarted)complete(event.data)}
      worker.onerror=fallback;worker.onmessageerror=fallback;worker.postMessage('generate')
    } catch { fallback() }
  })
}
