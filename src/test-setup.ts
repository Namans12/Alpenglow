// jsdom has no WebGL implementation: HTMLCanvasElement.getContext('webgl2')
// logs a noisy "Not implemented" error via jsdom's virtual console before
// returning null. That null is the CORRECT, expected result (it's exactly
// what makes every WebGL-aware component fall back to SVG under test), so
// the logging is a false alarm, not a real failure — stub it away quietly
// rather than let every test run print a stack trace that looks like one.
const realGetContext = HTMLCanvasElement.prototype.getContext

HTMLCanvasElement.prototype.getContext = function (
  this: HTMLCanvasElement,
  contextId: string,
  ...args: unknown[]
) {
  if (contextId === 'webgl2' || contextId === 'webgl') return null
  return (realGetContext as (...a: unknown[]) => unknown).apply(this, [contextId, ...args])
} as typeof HTMLCanvasElement.prototype.getContext
