// WebGL2 setup, FBO/bloom plumbing, and a single `render()` entry point.
// Adapted from the standalone prototype's main.js, with the render LOOP
// pulled out (the React wrapper drives it, so it can do nothing under
// prefers-reduced-motion instead of always running requestAnimationFrame).
//
// Not unit-tested directly — there is no WebGL implementation in jsdom — but
// every piece of DATA it consumes (terrain profile, uniform mapping, feature
// detection) is pure and tested in isolation. This class is thin plumbing
// deliberately kept free of scene logic so a visual bug can only be a real
// GL/shader bug, not a hidden data-mapping bug.

import { BLUR_FRAG_SRC, BRIGHT_FRAG_SRC, COMPOSITE_FRAG_SRC, SCENE_FRAG_SRC, VERT_SRC } from './shaders'
import { sceneFrame } from '../core/framing'

export interface RenderUniforms {
  timeSeconds: number
  sunElevationRad: number
  sunX: number
  sunY: number
  wind: number
  haze: number
  rain: number
  fog: number
  moonX: number
  moonY: number
  moonStrength: number
  directLight: number
  cloudCover: number
  horizonV: number
  terrainProfile: Float32Array
  profileSamples: number
  /** Fixed at 0 whenever the SVG <Sun> layer is also mounted — see shaders.ts header note. */
  showSunDisc: number
  /** Fixed at 1 whenever the SVG Sky's own aureole rect is skipped (hybrid mode). */
  mieStrength: number
}

type UniformMap = Record<string, WebGLUniformLocation | null>

export class SkyWaterRenderer {
  private gl: WebGL2RenderingContext
  private linearFloatFilter: boolean

  private sceneProg: WebGLProgram
  private brightProg: WebGLProgram
  private blurProg: WebGLProgram
  private compositeProg: WebGLProgram

  private sceneU: UniformMap = {}
  private brightU: UniformMap = {}
  private blurU: UniformMap = {}
  private compU: UniformMap = {}
  private parallelCompile: { COMPLETION_STATUS_KHR: number } | null

  private vao: WebGLVertexArrayObject

  private sceneTex: WebGLTexture | null = null
  private sceneFBO: WebGLFramebuffer | null = null
  private bloomTexA: WebGLTexture | null = null
  private bloomFBOA: WebGLFramebuffer | null = null
  private bloomTexB: WebGLTexture | null = null
  private bloomFBOB: WebGLFramebuffer | null = null
  private bloomW = 0
  private bloomH = 0

  // The scene/bloom render targets' actual size — may end up smaller than
  // the canvas's own drawing-buffer size if buildTargets() had to retry at a
  // reduced resolution. The final composite pass still fills the full
  // canvas; only the intermediate HDR passes render at this (possibly
  // smaller) size, and UV-based texture sampling upscales it transparently.
  private renderW = 0
  private renderH = 0

  private profileTex: WebGLTexture
  private profileWidth = 0

  private disposed = false

  constructor(
    private canvas: HTMLCanvasElement,
    opts: { linearFloatFilter: boolean },
  ) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false })
    if (!gl) throw new Error('WebGL2 context creation failed')
    this.gl = gl
    this.parallelCompile = gl.getExtension('KHR_parallel_shader_compile')

    // Extensions are enabled PER CONTEXT, not globally: RGBA16F only becomes
    // colour-renderable in a given context once that context has actually
    // called getExtension('EXT_color_buffer_float'). detectWebglCapability()
    // probes a separate throwaway canvas, so its enabling does NOT carry over
    // here — omitting this call makes every float framebuffer come back
    // FRAMEBUFFER_INCOMPLETE_ATTACHMENT at any size, on any GPU.
    if (!gl.getExtension('EXT_color_buffer_float')) {
      throw new Error('EXT_color_buffer_float unavailable on this context')
    }
    // Ask on this context too rather than trusting the probe's answer, so the
    // sampling filter matches what this context can really do.
    this.linearFloatFilter = !!gl.getExtension('OES_texture_float_linear') && opts.linearFloatFilter

    this.sceneProg = this.createProgram(VERT_SRC, SCENE_FRAG_SRC)
    this.brightProg = this.createProgram(VERT_SRC, BRIGHT_FRAG_SRC)
    this.blurProg = this.createProgram(VERT_SRC, BLUR_FRAG_SRC)
    this.compositeProg = this.createProgram(VERT_SRC, COMPOSITE_FRAG_SRC)

    const vao = gl.createVertexArray()
    if (!vao) throw new Error('createVertexArray failed')
    this.vao = vao
    gl.bindVertexArray(vao)
    const profileTex = gl.createTexture()
    if (!profileTex) throw new Error('createTexture (terrain profile) failed')
    this.profileTex = profileTex
  }

  /** Defer link-status and uniform-location queries: both can synchronously
   * wait for the driver and freeze the UI during cold shader compilation. */
  whenReady(): Promise<void> {
    const programs = [this.sceneProg,this.brightProg,this.blurProg,this.compositeProg]
    return new Promise((resolve,reject) => {
      const started=performance.now()
      const check=()=>{
        if(this.disposed){resolve();return}
        if(this.parallelCompile && programs.some(program=>!this.gl.getProgramParameter(program,this.parallelCompile!.COMPLETION_STATUS_KHR))){
          if(performance.now()-started>15000){reject(new Error('Shader compilation timed out'));return}
          setTimeout(check,10);return
        }
        for(const program of programs)if(!this.gl.getProgramParameter(program,this.gl.LINK_STATUS)){
          reject(new Error('Program link error: '+this.gl.getProgramInfoLog(program)));return
        }
        this.initializeUniforms();resolve()
      }
      check()
    })
  }

  private initializeUniforms() {
    this.sceneU = this.uniformLocations(this.sceneProg, [
      'u_resolution', 'u_frameCenter', 'u_time', 'u_sunElevation', 'u_sunX', 'u_sunY',
      'u_wind', 'u_haze', 'u_rain', 'u_fog', 'u_horizon', 'u_showSunDisc', 'u_mieStrength', 'u_terrainProfile',
      'u_moonX', 'u_moonY', 'u_moonStrength', 'u_directLight', 'u_cloudCover',
    ])
    this.brightU = this.uniformLocations(this.brightProg, ['u_tex', 'u_threshold'])
    this.blurU = this.uniformLocations(this.blurProg, ['u_tex', 'u_texelSize', 'u_direction'])
    this.compU = this.uniformLocations(this.compositeProg, ['u_scene', 'u_bloom', 'u_bloomStrength', 'u_exposure'])

  }

  private compileShader(type: number, src: string): WebGLShader {
    const gl = this.gl
    const sh = gl.createShader(type)
    if (!sh) throw new Error('createShader failed')
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    if (!this.parallelCompile && !gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh)
      gl.deleteShader(sh)
      throw new Error('Shader compile error: ' + log)
    }
    return sh
  }

  private createProgram(vertSrc: string, fragSrc: string): WebGLProgram {
    const gl = this.gl
    const vs = this.compileShader(gl.VERTEX_SHADER, vertSrc)
    const fs = this.compileShader(gl.FRAGMENT_SHADER, fragSrc)
    const prog = gl.createProgram()
    if (!prog) throw new Error('createProgram failed')
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!this.parallelCompile && !gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog)
      throw new Error('Program link error: ' + log)
    }
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    return prog
  }

  private uniformLocations(prog: WebGLProgram, names: string[]): UniformMap {
    const out: UniformMap = {}
    for (const n of names) out[n] = this.gl.getUniformLocation(prog, n)
    return out
  }

  private makeFloatTarget(w: number, h: number): { tex: WebGLTexture; fbo: WebGLFramebuffer } {
    const gl = this.gl
    const tex = gl.createTexture()
    if (!tex) throw new Error('createTexture failed')
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, null)
    const filter = this.linearFloatFilter ? gl.LINEAR : gl.NEAREST
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)

    const fbo = gl.createFramebuffer()
    if (!fbo) throw new Error('createFramebuffer failed')
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    // detectWebglCapability() already proves a float target is renderable
    // before this class is ever constructed, so this should never fire in
    // practice — but failing loudly here beats silently drawing into a
    // broken framebuffer every frame and producing a black canvas with no
    // visible error, which is what happened before this check existed.
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      throw new Error(`Framebuffer incomplete (status 0x${status.toString(16)})`)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { tex, fbo }
  }

  private destroyTargets() {
    const gl = this.gl
    for (const t of [this.sceneTex, this.bloomTexA, this.bloomTexB]) if (t) gl.deleteTexture(t)
    for (const f of [this.sceneFBO, this.bloomFBOA, this.bloomFBOB]) if (f) gl.deleteFramebuffer(f)
  }

  // A background sky/water layer does not need per-pixel sharpness — it is
  // inherently soft (wave-blurred water, a smooth sky gradient) — so there is
  // no reason to demand a float-renderable target at full device-pixel
  // resolution. A large monitor at a high device pixel ratio can ask for a
  // texture well past what some GPUs/drivers will actually back as
  // float-renderable, even though a tiny capability-probe texture (built at
  // a fixed small size) succeeds on the exact same hardware. Capping the
  // long edge keeps the request modest regardless of the display, and the
  // canvas's own CSS size (100%/100%) upscales the result — completely
  // standard practice for a background render target.
  private static readonly MAX_RENDER_DIM = 2048
  // If even the capped size fails, keep halving before giving up for good —
  // a genuinely constrained GPU still gets a working (if softer) hybrid
  // render instead of no hybrid render at all.
  private static readonly MAX_SIZE_RETRIES = 3

  private logDiagnostics(w: number, h: number, err: unknown) {
    const gl = this.gl
    try {
      console.error('SkyWaterRenderer: float target creation failed, diagnostics:', {
        requestedSize: [w, h],
        devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio : undefined,
        screen:
          typeof window !== 'undefined' ? [window.screen?.width, window.screen?.height] : undefined,
        maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
        maxRenderbufferSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
        renderer: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
        vendor: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_VENDOR_WEBGL ?? gl.VENDOR),
        error: err,
      })
    } catch {
      // Diagnostics are best-effort; never let logging itself break the retry loop.
    }
  }

  private buildTargets(w: number, h: number) {
    this.destroyTargets()

    let sceneW = w
    let sceneH = h
    let lastErr: unknown
    for (let attempt = 0; attempt <= SkyWaterRenderer.MAX_SIZE_RETRIES; attempt++) {
      try {
        const scene = this.makeFloatTarget(sceneW, sceneH)
        this.sceneTex = scene.tex
        this.sceneFBO = scene.fbo

        this.bloomW = Math.max(1, Math.floor(sceneW / 2))
        this.bloomH = Math.max(1, Math.floor(sceneH / 2))
        const a = this.makeFloatTarget(this.bloomW, this.bloomH)
        const b = this.makeFloatTarget(this.bloomW, this.bloomH)
        this.bloomTexA = a.tex
        this.bloomFBOA = a.fbo
        this.bloomTexB = b.tex
        this.bloomFBOB = b.fbo

        this.renderW = sceneW
        this.renderH = sceneH
        if (attempt > 0) {
          console.warn(
            `SkyWaterRenderer: full-size float target failed, succeeded at ${sceneW}x${sceneH} after ${attempt} retries`,
          )
        }
        return
      } catch (err) {
        lastErr = err
        this.destroyTargets()
        sceneW = Math.max(1, Math.floor(sceneW / 2))
        sceneH = Math.max(1, Math.floor(sceneH / 2))
      }
    }
    // Log once, on final give-up — logging per attempt buried the actual
    // error under four identical dumps.
    this.logDiagnostics(w, h, lastErr)
    throw lastErr instanceof Error ? lastErr : new Error('float render target creation failed')
  }

  /** Call on resize (and once up front). No-ops if the backing CSS size is unchanged. */
  resize(cssW: number, cssH: number, dpr: number) {
    const scale = Math.min(dpr || 1, 2)
    let w = Math.max(1, Math.floor((cssW || 1) * scale))
    let h = Math.max(1, Math.floor((cssH || 1) * scale))
    const longEdge = Math.max(w, h)
    if (longEdge > SkyWaterRenderer.MAX_RENDER_DIM) {
      const shrink = SkyWaterRenderer.MAX_RENDER_DIM / longEdge
      w = Math.max(1, Math.floor(w * shrink))
      h = Math.max(1, Math.floor(h * shrink))
    }
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
      this.buildTargets(w, h)
    }
  }

  private uploadProfile(profile: Float32Array, samples: number) {
    const gl = this.gl
    // Bind on an explicit unit rather than whatever was last left active —
    // otherwise this silently rebinds onto TEXTURE0 or TEXTURE1 depending on
    // which pass last ran, clobbering that unit's binding for whichever call
    // happens to follow.
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.profileTex)
    if (samples !== this.profileWidth) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, samples, 1, 0, gl.RGBA, gl.FLOAT, profile)
      const filter = this.linearFloatFilter ? gl.LINEAR : gl.NEAREST
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      this.profileWidth = samples
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, samples, 1, gl.RGBA, gl.FLOAT, profile)
    }
  }

  private drawFullscreenTriangle() {
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3)
  }

  render(u: RenderUniforms) {
    if (this.disposed) return
    const gl = this.gl
    if (!this.sceneFBO || !this.bloomFBOA || !this.bloomFBOB) return // resize() not called yet
    // The scene/bloom HDR passes render at renderW/renderH, which may be
    // smaller than the canvas's own backing-buffer size if buildTargets()
    // had to retry at a reduced resolution (see MAX_RENDER_DIM / retry loop
    // above). Only the final composite pass below fills the full canvas.
    const w = this.renderW
    const h = this.renderH

    this.uploadProfile(u.terrainProfile, u.profileSamples)

    // pass 1: scene (sky+water) to HDR target
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFBO)
    gl.viewport(0, 0, w, h)
    gl.useProgram(this.sceneProg)
    gl.uniform2f(this.sceneU.u_resolution, w, h)
    const frame = sceneFrame(this.canvas.width, this.canvas.height)
    gl.uniform2f(this.sceneU.u_frameCenter, frame.cx / 1600, 1 - frame.cy / 900)
    gl.uniform1f(this.sceneU.u_time, u.timeSeconds)
    gl.uniform1f(this.sceneU.u_sunElevation, u.sunElevationRad)
    gl.uniform1f(this.sceneU.u_sunX, u.sunX)
    gl.uniform1f(this.sceneU.u_sunY, u.sunY)
    gl.uniform1f(this.sceneU.u_wind, u.wind)
    gl.uniform1f(this.sceneU.u_haze, u.haze)
    gl.uniform1f(this.sceneU.u_rain, u.rain)
    gl.uniform1f(this.sceneU.u_fog, u.fog)
    gl.uniform1f(this.sceneU.u_moonX, u.moonX)
    gl.uniform1f(this.sceneU.u_moonY, u.moonY)
    gl.uniform1f(this.sceneU.u_moonStrength, u.moonStrength)
    gl.uniform1f(this.sceneU.u_directLight, u.directLight)
    gl.uniform1f(this.sceneU.u_cloudCover, u.cloudCover)
    gl.uniform1f(this.sceneU.u_horizon, u.horizonV)
    gl.uniform1f(this.sceneU.u_showSunDisc, u.showSunDisc)
    gl.uniform1f(this.sceneU.u_mieStrength, u.mieStrength)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.profileTex)
    gl.uniform1i(this.sceneU.u_terrainProfile, 1)
    this.drawFullscreenTriangle()

    // pass 2: bright-pass extract at half res
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFBOA)
    gl.viewport(0, 0, this.bloomW, this.bloomH)
    gl.useProgram(this.brightProg)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex)
    gl.uniform1i(this.brightU.u_tex, 0)
    gl.uniform1f(this.brightU.u_threshold, 1.0)
    this.drawFullscreenTriangle()

    // pass 3/4: separable blur, ping-ponged
    let readTex = this.bloomTexA
    let writeFBO = this.bloomFBOB
    let writeTex = this.bloomTexB
    let readFBO = this.bloomFBOA
    const iterations = 3
    gl.useProgram(this.blurProg)
    gl.uniform2f(this.blurU.u_texelSize, 1 / this.bloomW, 1 / this.bloomH)
    for (let i = 0; i < iterations; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, writeFBO)
      gl.viewport(0, 0, this.bloomW, this.bloomH)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, readTex)
      gl.uniform1i(this.blurU.u_tex, 0)
      gl.uniform2f(this.blurU.u_direction, 1, 0)
      this.drawFullscreenTriangle()
      ;[readTex, writeTex] = [writeTex, readTex]
      ;[readFBO, writeFBO] = [writeFBO, readFBO]

      gl.bindFramebuffer(gl.FRAMEBUFFER, writeFBO)
      gl.viewport(0, 0, this.bloomW, this.bloomH)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, readTex)
      gl.uniform1i(this.blurU.u_tex, 0)
      gl.uniform2f(this.blurU.u_direction, 0, 1)
      this.drawFullscreenTriangle()
      ;[readTex, writeTex] = [writeTex, readTex]
      ;[readFBO, writeFBO] = [writeFBO, readFBO]
    }
    void readFBO

    // pass 5: composite to screen. Fills the FULL canvas backing-buffer size
    // (not renderW/renderH) — the scene/bloom textures sampled below are read
    // by UV coordinate, so a smaller intermediate size upscales transparently.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.useProgram(this.compositeProg)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex)
    gl.uniform1i(this.compU.u_scene, 0)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, readTex)
    gl.uniform1i(this.compU.u_bloom, 1)
    gl.uniform1f(this.compU.u_bloomStrength, 0.9)
    gl.uniform1f(this.compU.u_exposure, 1.0)
    this.drawFullscreenTriangle()
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    const gl = this.gl
    this.destroyTargets()
    gl.deleteTexture(this.profileTex)
    gl.deleteProgram(this.sceneProg)
    gl.deleteProgram(this.brightProg)
    gl.deleteProgram(this.blurProg)
    gl.deleteProgram(this.compositeProg)
    gl.deleteVertexArray(this.vao)

    // Deleting individual objects does NOT release the WebGL context itself
    // — that only happens on garbage collection, which browsers do not run
    // promptly, or via this extension's explicit loseContext(). Without it,
    // every mount/unmount cycle (React StrictMode's dev-mode double-invoke
    // mounts and tears down each component twice; HMR reloads during
    // development do it repeatedly) leaves a context alive but idle. Once a
    // page accumulates enough of these, browsers start silently degrading
    // NEW contexts under GPU resource pressure — which reproduces exactly as
    // "a tiny capability-probe texture completes fine, but the real
    // full-size float render target reports FRAMEBUFFER_INCOMPLETE" despite
    // identical code, because the probe ran on a fresh, unpressured context
    // and the real one didn't.
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
