import { prepareTerrainAssets } from './terrainAssets'
self.onmessage = () => {
  const steps = prepareTerrainAssets()
  let step = steps.next()
  while (!step.done) step = steps.next()
  const assets = step.value
  const buffers = [assets.rockPixels.buffer, ...assets.ranges.flatMap(range =>
    [range.positions,range.indices,range.rowT,range.normals,range.uvs,range.detail,range.snowBoundary,range.slope].map(array=>array.buffer))]
  self.postMessage(assets, { transfer: buffers })
}
