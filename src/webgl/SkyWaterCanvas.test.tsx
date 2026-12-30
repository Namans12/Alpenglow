import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SkyWaterCanvas } from './SkyWaterCanvas'
import type { SceneUniforms } from './sceneUniforms'

const state=vi.hoisted(()=>({renderer:{whenReady:vi.fn(),resize:vi.fn(),render:vi.fn(),dispose:vi.fn()}}))
vi.mock('./renderer',()=>({SkyWaterRenderer:vi.fn(function(){return state.renderer})}))
let finish:()=>void, reject:(error:Error)=>void
let frame:FrameRequestCallback|undefined
beforeEach(()=>{
  vi.clearAllMocks();frame=undefined
  state.renderer.whenReady.mockReturnValue(new Promise<void>((resolve,fail)=>{finish=resolve;reject=fail}))
  vi.stubGlobal('ResizeObserver',class{observe(){}disconnect(){}})
  vi.stubGlobal('requestAnimationFrame',vi.fn((callback:FrameRequestCallback)=>{frame=callback;return 1}))
  vi.stubGlobal('cancelAnimationFrame',vi.fn())
})
afterEach(()=>vi.unstubAllGlobals())
const uniforms={} as SceneUniforms

it('keeps the fallback until compilation and an actual painted frame',async()=>{
  const ready=vi.fn(),failure=vi.fn()
  const view=render(<SkyWaterCanvas uniforms={uniforms} linearFloatFilter onReady={ready} onFailure={failure}/> )
  expect(state.renderer.resize).not.toHaveBeenCalled()
  expect(state.renderer.render).not.toHaveBeenCalled()
  await act(async()=>finish())
  expect(ready).not.toHaveBeenCalled()
  act(()=>frame!(performance.now()))
  expect(state.renderer.render).toHaveBeenCalledOnce()
  expect(ready).toHaveBeenCalledOnce();expect(failure).not.toHaveBeenCalled()
  view.unmount();expect(state.renderer.dispose).toHaveBeenCalledOnce()
})
it('paints reduced motion once after shader preparation without a frame loop',async()=>{
  const view=render(<SkyWaterCanvas uniforms={uniforms} linearFloatFilter reducedMotion onFailure={vi.fn()}/> )
  await act(async()=>finish())
  expect(state.renderer.render).toHaveBeenCalledOnce()
  expect(requestAnimationFrame).not.toHaveBeenCalled()
  view.unmount()
})
it('ignores compilation completion after unmount',async()=>{
  const view=render(<SkyWaterCanvas uniforms={uniforms} linearFloatFilter onFailure={vi.fn()}/> )
  view.unmount();await act(async()=>finish())
  expect(state.renderer.render).not.toHaveBeenCalled()
  expect(state.renderer.resize).not.toHaveBeenCalled()
})
it('reports shader failure and retains the fallback',async()=>{
  vi.spyOn(console,'error').mockImplementation(()=>{})
  const failure=vi.fn()
  const view=render(<SkyWaterCanvas uniforms={uniforms} linearFloatFilter onFailure={failure}/> )
  await act(async()=>reject(Error('compile failed')))
  expect(failure).toHaveBeenCalledOnce();expect(state.renderer.render).not.toHaveBeenCalled()
  view.unmount();vi.restoreAllMocks()
})
