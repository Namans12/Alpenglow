// WebGL2 capability detection. Kept as a pure function taking an injectable
// canvas factory so it is unit-testable without a real browser: jsdom (the
// test environment) has no WebGL implementation and always returns null from
// getContext('webgl2'), which is exactly the "unsupported" path every other
// consumer must also handle gracefully — so the test suite doubles as proof
// that the SVG fallback actually engages.

export interface WebglCapability {
  supported: boolean
  /** EXT_color_buffer_float — required for the HDR scene/bloom render targets. */
  floatRenderable: boolean
  /** OES_texture_float_linear — nice-to-have; NEAREST sampling is used without it. */
  linearFloatFilter: boolean
  reason?: string
}

const UNSUPPORTED = (reason: string): WebglCapability => ({
  supported: false,
  floatRenderable: false,
  linearFloatFilter: false,
  reason,
})

export function detectWebglCapability(
  createCanvas: () => HTMLCanvasElement | null = () =>
    typeof document === 'undefined' ? null : document.createElement('canvas'),
): WebglCapability {
  const canvas = createCanvas()
  if (!canvas) return UNSUPPORTED('no document/canvas available')

  let gl: WebGL2RenderingContext | null
  try {
    gl = canvas.getContext('webgl2', { antialias: false, alpha: false })
  } catch {
    return UNSUPPORTED('getContext threw')
  }
  if (!gl) return UNSUPPORTED('webgl2 context unavailable')

  const extensionPresent = !!gl.getExtension('EXT_color_buffer_float')
  const linearFloatFilter = !!gl.getExtension('OES_texture_float_linear')

  if (!extensionPresent) {
    // The HDR scene/bloom pipeline needs a float-renderable target; without
    // it the sun's overexposed core has nothing to compress in the tonemap
    // pass and the whole point of the hybrid (real bloom) is lost. Treat as
    // unsupported rather than rendering a visibly worse result.
    return UNSUPPORTED('EXT_color_buffer_float unavailable')
  }

  // The extension STRING being present is not sufficient proof: some
  // headless/software-rendered environments (observed in CI-style headless
  // Chromium, likely a SwiftShader fallback) expose the extension via ANGLE's
  // translation layer without actually backing a complete float-renderable
  // framebuffer. Only trust a real trial allocation, not the capability
  // string, or the hybrid renderer silently produces a black frame instead
  // of falling back to SVG.
  const floatRenderable = canActuallyRenderToFloatTexture(gl)
  if (!floatRenderable) {
    return UNSUPPORTED('EXT_color_buffer_float present but framebuffer is not actually renderable')
  }

  return { supported: true, floatRenderable, linearFloatFilter }
}

function canActuallyRenderToFloatTexture(gl: WebGL2RenderingContext): boolean {
  const tex = gl.createTexture()
  const fbo = gl.createFramebuffer()
  try {
    if (!tex || !fbo) return false
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 4, 4, 0, gl.RGBA, gl.FLOAT, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
    return status === gl.FRAMEBUFFER_COMPLETE
  } catch {
    return false
  } finally {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.deleteFramebuffer(fbo)
    gl.deleteTexture(tex)
  }
}
