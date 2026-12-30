export interface ThreeCapability {
  supported: boolean
  reason?: string
}

const unsupported = (reason: string): ThreeCapability => ({ supported: false, reason })

/**
 * Three's WebGL renderer needs a real WebGL2 context. Keep this probe small
 * and independent from the HDR-specific WebGL hybrid probe: scene3D can run
 * on hardware that cannot render the hybrid's float targets.
 */
export function detectThreeCapability(
  createCanvas: () => HTMLCanvasElement | null = () =>
    typeof document === 'undefined' ? null : document.createElement('canvas'),
): ThreeCapability {
  const canvas = createCanvas()
  if (!canvas) return unsupported('no document/canvas available')
  try {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: true })
    return gl ? { supported: true } : unsupported('webgl2 context unavailable')
  } catch {
    return unsupported('getContext threw')
  }
}
