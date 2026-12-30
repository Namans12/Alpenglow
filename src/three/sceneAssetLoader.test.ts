import { afterEach, expect, it, vi } from 'vitest'
import { loadTerrainAssets } from './sceneAssetLoader'
import type { TerrainAssets } from './terrainAssets'
const assets: TerrainAssets={ ranges:[],rockPixels:new Uint8Array(4) }
function* tiny(){yield;yield;return assets}
const fake=()=>({postMessage:vi.fn(),terminate:vi.fn(),onmessage:null as null|((e:{data:TerrainAssets})=>void),onerror:null as null|(()=>void),onmessageerror:null as null|(()=>void)})
afterEach(()=>vi.useRealTimers())
it('receives transferable assets and stops the worker',async()=>{
  const worker=fake(), pending=loadTerrainAssets(()=>worker as unknown as Worker)
  worker.onmessage!({data:assets})
  expect(await pending).toBe(assets)
  expect(worker.terminate).toHaveBeenCalledOnce()
})
it.each(['constructor','error','decode','timeout'])('yields through worker %s failure',async failure=>{
  vi.useFakeTimers()
  const worker=fake(),generate=vi.fn(tiny)
  const pending=loadTerrainAssets(()=>{if(failure==='constructor')throw Error('blocked');return worker as unknown as Worker},generate,100)
  if(failure==='error'){worker.onerror!();worker.onerror!()}
  if(failure==='decode')worker.onmessageerror!()
  if(failure==='timeout')await vi.advanceTimersByTimeAsync(100)
  worker.onmessage?.({data:{ranges:[],rockPixels:new Uint8Array()}})
  await vi.runAllTimersAsync()
  expect(await pending).toBe(assets);expect(generate).toHaveBeenCalledOnce()
})
