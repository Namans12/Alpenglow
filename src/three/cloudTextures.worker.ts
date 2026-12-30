import { generateCloudTextures } from './cloudDensity'

const scope = self as unknown as { onmessage: () => void; postMessage: (data: unknown, transfer: ArrayBuffer[]) => void }
scope.onmessage = () => {
  const steps = generateCloudTextures()
  let step = steps.next()
  while (!step.done) step = steps.next()
  scope.postMessage(step.value, step.value.map(texture => texture.data.buffer as ArrayBuffer))
}
