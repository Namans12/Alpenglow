import { describe, expect, it } from 'vitest'
import { detectWebglCapability } from './support'

const FRAMEBUFFER_COMPLETE = 36053
const FRAMEBUFFER_INCOMPLETE = 36054

/**
 * A minimal but complete-enough WebGL2 mock covering every call
 * `detectWebglCapability` makes: extension lookup, plus the trial
 * float-render-target allocation (create/bind/texImage2D/checkStatus/delete).
 */
function makeFakeGl(opts: {
  extensions?: Record<string, unknown>
  framebufferStatus?: number
} = {}) {
  const { extensions = {}, framebufferStatus = FRAMEBUFFER_COMPLETE } = opts
  return {
    getExtension: (name: string) => extensions[name] ?? null,
    createTexture: () => ({}),
    createFramebuffer: () => ({}),
    bindTexture: () => {},
    texImage2D: () => {},
    texParameteri: () => {},
    bindFramebuffer: () => {},
    framebufferTexture2D: () => {},
    checkFramebufferStatus: () => framebufferStatus,
    deleteFramebuffer: () => {},
    deleteTexture: () => {},
    RGBA16F: 1,
    RGBA: 2,
    FLOAT: 3,
    TEXTURE_2D: 4,
    NEAREST: 5,
    TEXTURE_MIN_FILTER: 6,
    TEXTURE_MAG_FILTER: 7,
    FRAMEBUFFER: 8,
    COLOR_ATTACHMENT0: 9,
    FRAMEBUFFER_COMPLETE,
  }
}

function fakeCanvas(gl: object | null): HTMLCanvasElement {
  return { getContext: () => gl } as unknown as HTMLCanvasElement
}

describe('detectWebglCapability', () => {
  it('reports unsupported when no canvas can be created (e.g. no document)', () => {
    const cap = detectWebglCapability(() => null)
    expect(cap.supported).toBe(false)
    expect(cap.reason).toBeTruthy()
  })

  it('reports unsupported when getContext throws', () => {
    const canvas = {
      getContext: () => {
        throw new Error('boom')
      },
    } as unknown as HTMLCanvasElement
    const cap = detectWebglCapability(() => canvas)
    expect(cap.supported).toBe(false)
  })

  it('reports unsupported when webgl2 context creation returns null', () => {
    const cap = detectWebglCapability(() => fakeCanvas(null))
    expect(cap.supported).toBe(false)
    expect(cap.reason).toMatch(/unavailable/)
  })

  it('reports unsupported without EXT_color_buffer_float, even if a context exists', () => {
    const cap = detectWebglCapability(() => fakeCanvas(makeFakeGl()))
    expect(cap.supported).toBe(false)
    expect(cap.reason).toMatch(/EXT_color_buffer_float/)
  })

  it('reports supported when a float target both is extension-advertised AND actually completes', () => {
    const gl = makeFakeGl({ extensions: { EXT_color_buffer_float: {} } })
    const cap = detectWebglCapability(() => fakeCanvas(gl))
    expect(cap.supported).toBe(true)
    expect(cap.floatRenderable).toBe(true)
    expect(cap.linearFloatFilter).toBe(false)
  })

  it('reports the linear float filter when that extension is also present', () => {
    const gl = makeFakeGl({
      extensions: { EXT_color_buffer_float: {}, OES_texture_float_linear: {} },
    })
    const cap = detectWebglCapability(() => fakeCanvas(gl))
    expect(cap.supported).toBe(true)
    expect(cap.linearFloatFilter).toBe(true)
  })

  it('reports UNSUPPORTED when the extension is advertised but the trial framebuffer is incomplete', () => {
    // The real-world case this test guards: some headless/software-rendered
    // environments expose EXT_color_buffer_float via ANGLE's translation
    // layer without actually backing a complete float-renderable
    // framebuffer. Trusting the extension string alone here previously made
    // the hybrid renderer silently produce a black frame instead of falling
    // back to SVG.
    const gl = makeFakeGl({
      extensions: { EXT_color_buffer_float: {} },
      framebufferStatus: FRAMEBUFFER_INCOMPLETE,
    })
    const cap = detectWebglCapability(() => fakeCanvas(gl))
    expect(cap.supported).toBe(false)
    expect(cap.reason).toMatch(/not actually renderable/)
  })

  it('reports unsupported if the trial allocation itself throws', () => {
    const gl = {
      ...makeFakeGl({ extensions: { EXT_color_buffer_float: {} } }),
      texImage2D: () => {
        throw new Error('context lost')
      },
    }
    const cap = detectWebglCapability(() => fakeCanvas(gl))
    expect(cap.supported).toBe(false)
  })

  it('falls back to unsupported end-to-end in the real (jsdom) test environment', () => {
    // No injected factory: uses document.createElement('canvas'), and the
    // test-setup stub makes webgl2 context creation return null, exactly as
    // real unsupported browsers do — proving the fallback path is exercised
    // for real, not just asserted against a mock.
    const cap = detectWebglCapability()
    expect(cap.supported).toBe(false)
  })
})
