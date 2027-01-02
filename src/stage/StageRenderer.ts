import type { StageScene, LayerWeight } from './scenes'
import type { StageState } from './drive'
import type { Atmosphere } from './atmosphere'
import { flagFlight, hazeGrey, luminance, swellHeight } from './drive'
import { cityGlow, SKY_H, SKY_W } from './atmosphere'
import { stroll, whereabouts, type WalkPlan, type Walker } from './walkers'
import { AURORA, CLOUDS, COMPOSE, COMPOSE_VERT, COMPOSE_CALDERA, COMPOSE_CANAL, COMPOSE_GARDEN, COMPOSE_PADDY, COMPOSE_POND, COMPOSE_RIVER, COMPOSE_SEA, COMPOSE_WET, FALL_FRAG, FALL_STEPS, FALL_VERT, FIREFLY_FRAG, FIREFLY_VERT, FLAG_FRAG, FLAG_VERT, FLAG_VERTS, FLAME_FRAG, NOISE, PAIR, PETAL_FRAG, PETAL_VERT, PRAYER_FRAG, PRAYER_VERT, PRAYER_VERTS, RELIGHT, SPARK_FRAG, SPARK_VERT, SPRAY_FRAG, SPRAY_VERT, WALKER_FRAG, WALKER_VERT, VERT } from './shaders'
import { KOI, koiAt } from './koi'

type GL = WebGL2RenderingContext
type Uniform = number | readonly number[]
interface Target { fbo: WebGLFramebuffer; tex: WebGLTexture[]; w: number; h: number }
interface Meta { sea?: { box: number[]; size: [number, number]; dir: [number, number]; speed: number; strikes: number[][]; lamp: [number, number, number] }; sunScale: number; skyScale: number; lampScale: number; flames?: [x: number, y: number, size: number][]; flag?: [x: number, y: number, height: number, length: number]; flags?: number[][]; sparks?: [x: number, y: number][]; walk?: WalkPlan; fountain?: { falls: number[][]; pools: [x: number, y: number, radius: number, eye: number][] } }
export interface Frame { state: StageState & { atmosphere: Atmosphere }; version: number }
export interface StageStats { frames: number; cpuMs: number; textureMB: number }

const FPS = 30
const CLOUD_STRIPS = 22
const CLOUD_PERIOD = 5
const FLIES = 30
const PETALS = 34
const FIXED = ['albedo', 'snow', 'depth', 'alpha', 'water', 'veg', 'sky_f', 'sky_b', 'lamps', 'glow']
const FIXED_MIRROR = ['albedo', 'depth', 'alpha', 'sky_f', 'sky_b', 'lamps']
const COLOR = new Set(['albedo', 'snow', 'lamps', 'glow', 'moon', 'windows'])

class Program {
  readonly p: WebGLProgram
  private loc = new Map<string, WebGLUniformLocation | null>()
  constructor(private gl: GL, vert: string, frag: string) {
    const make = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src); gl.compileShader(s)
      return s
    }
    const v = make(gl.VERTEX_SHADER, vert), f = make(gl.FRAGMENT_SHADER, frag)
    this.p = gl.createProgram()!
    gl.attachShader(this.p, v); gl.attachShader(this.p, f); gl.linkProgram(this.p)
    if (!gl.getProgramParameter(this.p, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`Stage shader failed: ${gl.getShaderInfoLog(f) || gl.getShaderInfoLog(v) || gl.getProgramInfoLog(this.p)}`)
    }
    gl.deleteShader(v); gl.deleteShader(f)
  }
  use(values: Record<string, Uniform>, textures: Record<string, WebGLTexture | null> = {}, volume?: WebGLTexture) {
    const { gl } = this
    gl.useProgram(this.p)
    let unit = 0
    for (const [k, t] of Object.entries(textures)) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(this.at(k), unit++) }
    if (volume) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_3D, volume); gl.uniform1i(this.at('uNoise'), unit) }
    for (const [k, v] of Object.entries(values)) {
      const l = this.at(k)
      if (typeof v === 'number') gl.uniform1f(l, v)
      else if (v.length === 2) gl.uniform2f(l, v[0], v[1])
      else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2])
      else gl.uniform4f(l, v[0], v[1], v[2], v[3])
    }
  }
  int(k: string, v: number) { this.gl.uniform1i(this.at(k), v) }
  private at(k: string) {
    if (!this.loc.has(k)) this.loc.set(k, this.gl.getUniformLocation(this.p, k))
    return this.loc.get(k)!
  }
}

const dirOf = (az: number, el: number) => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]

/** Draws one baked stage. Heavy work (relighting, sky, clouds) is done rarely and cached; a frame is one full-screen pass. */
export class StageRenderer {
  private gl: GL
  private programs!: Record<'noise' | 'pair' | 'clouds' | 'aurora' | 'relight' | 'compose' | 'wet' | 'flies' | 'petals' | 'flames' | 'flag' | 'falls', Program>
  private volume!: WebGLTexture
  private skyTex!: WebGLTexture
  /** Stands in for the layers a scene does not have. */
  private none!: WebGLTexture
  private main!: Target
  private mirror!: Target
  /** Three buffers: the two cross-fading on screen (older, newer) and the one being drawn. */
  private clouds: { t: Target; at: number }[] = []
  private aurora: Target | null = null
  private power = -1
  private strip = -1
  private building = { at: 0, drift: [0, 0] }
  private swapAt = -99
  /** The light and cover the clouds on screen were drawn for, and when they were last redrawn in one go. */
  private cloudsFor: number[] = []
  private redrawnAt = -99
  private tex = new Map<string, WebGLTexture>()
  private pending = new Map<string, Promise<void>>()
  private used = new Map<string, number>()
  private meta: Meta = { sunScale: 1.6, skyScale: 1.25, lampScale: 1 }
  private frame: Frame | null = null
  private lit = -1
  private drift = [0, 0]
  private raf = 0
  private last = 0
  private clock = 40
  private flash = 0
  private bolt = 0.4
  private nextFlash = 3
  /** Where the folds of the flag have got to, and which way it blows: 1 right, -1 left. */
  private flutter = 0
  private way = 1
  private flies = new Float32Array(FLIES * 4)
  private petals = new Float32Array(PETALS * 8)
  private flyBuffer!: WebGLBuffer
  private fallBuffer: WebGLBuffer | null = null
  private prayers: Program | null = null
  private prayerBuffer: WebGLBuffer | null = null
  private sparks: Program | null = null
  private sparkBuffer: WebGLBuffer | null = null
  private folk: Program | null = null
  private folkBuffer: WebGLBuffer | null = null
  private crowd: Walker[] = []
  private spray: Program | null = null
  private sprayBuffer: WebGLBuffer | null = null
  private scale = 1
  private slow = 0
  private dead = false
  private bytes = 0
  private size = { w: 2560, h: 1440 }
  readonly stats: StageStats = { frames: 0, cpuMs: 0, textureMB: 0 }
  onReady?: () => void
  onError?: (e: Error) => void

  constructor(private canvas: HTMLCanvasElement, private scene: StageScene, private calm = false) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' })
    if (!gl) throw new Error('WebGL2 is unavailable')
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float render targets are unavailable')
    this.gl = gl
    // Pick the bake size that matches the screen; anything finer would only cost memory.
    const need = Math.max(window.innerWidth, window.innerHeight * scene.aspect) * Math.min(window.devicePixelRatio || 1, 1.5)
    const w = need <= 1500 ? 1600 : need <= 2050 ? 2048 : 2560
    this.size = { w, h: Math.round(w / scene.aspect) }
    const compose = new Program(gl, COMPOSE_VERT, scene.eaves ? COMPOSE_POND : scene.fountain ? COMPOSE_GARDEN : scene.deck ? COMPOSE_RIVER : scene.sea ? COMPOSE_SEA : scene.caldera ? COMPOSE_CALDERA(scene.caldera) : scene.paddies ? COMPOSE_PADDY(scene.paddies) : scene.boat ? COMPOSE_CANAL : COMPOSE)
    this.programs = { noise: new Program(gl, VERT, NOISE), pair: new Program(gl, VERT, PAIR), clouds: new Program(gl, VERT, CLOUDS), aurora: new Program(gl, VERT, AURORA), relight: new Program(gl, VERT, RELIGHT), compose, wet: scene.deck ? new Program(gl, COMPOSE_VERT, COMPOSE_WET) : compose, flies: new Program(gl, FIREFLY_VERT, FIREFLY_FRAG), petals: new Program(gl, PETAL_VERT, PETAL_FRAG), flames: new Program(gl, FIREFLY_VERT, FLAME_FRAG), flag: new Program(gl, FLAG_VERT, FLAG_FRAG), falls: new Program(gl, FALL_VERT, FALL_FRAG) }
    if (scene.sea) this.spray = new Program(gl, SPRAY_VERT, SPRAY_FRAG)
    gl.bindVertexArray(gl.createVertexArray())
    this.makeNoise(96)
    this.skyTex = this.newTexture()
    this.none = this.newTexture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(4))
    const cw = scene.city ? 1152 : 768, // more of its picture is sky
      ch = Math.round(cw / scene.aspect * scene.horizon)
    this.clouds = [0, 1, 2].map(() => ({ t: this.target(cw, ch, 1, gl.RGBA16F), at: 0 }))
    this.main = this.target(w, this.size.h, 2, gl.R11F_G11F_B10F)
    this.mirror = this.target(w / 2, Math.round(this.size.h / 2), 2, gl.R11F_G11F_B10F)
    this.prayers = scene.prayers ? new Program(gl, PRAYER_VERT, PRAYER_FRAG) : null
    this.folk = scene.walkers ? new Program(gl, WALKER_VERT, WALKER_FRAG) : null
    this.sparks = scene.sparkles ? new Program(gl, SPARK_VERT, SPARK_FRAG) : null
    this.flyBuffer = gl.createBuffer()!
  }

  async start() {
    try {
      this.meta = await (await fetch(`${this.scene.dir}/meta.json`)).json() as Meta
      if (this.scene.sea && this.meta.sea) await this.loadSwell(this.meta.sea)
      await Promise.all([this.load('moon'), ...this.fixed(FIXED).map(n => this.load(n)), ...this.fixed(FIXED_MIRROR).map(n => this.load(`mirror_${n}`))])
    } catch (e) { if (!this.dead) this.onError?.(e as Error); return }
    if (this.dead) return
    this.pairUp('mirror_depth', 'mirror_alpha', 0.5)
    if (this.scene.sea || this.scene.paddies || this.scene.caldera) this.pairUp('water', 'surf', 1)
    const tick = (now: number) => {
      if (this.dead) return
      this.raf = requestAnimationFrame(tick)
      if (now - this.last < 1000 / FPS - 4) return
      const dt = Math.min(0.1, (now - this.last) / 1000)
      this.adapt(now - this.last)
      this.last = now
      this.draw(dt)
    }
    this.raf = requestAnimationFrame(tick)
  }

  /** The layers this scene always needs. */
  private fixed(names: string[]) {
    const { ground, rooms, flames, sea, paddies, caldera, walkers } = this.scene
    return [...names.filter(n => n !== 'snow' || ground !== 'never'), ...(rooms ? ['windows'] : []), ...(flames ? ['flames'] : []), ...(walkers && names === FIXED ? ['folk', 'folk_shape'] : []), ...((sea || paddies || caldera) && names === FIXED ? ['surf'] : [])]
  }

  /** How the swell reaches these rocks: lag, distance, exposure and height, as four half floats a cell. */
  private async loadSwell(sea: NonNullable<Meta['sea']>) {
    const res = await fetch(`${this.scene.dir}/sea.bin`)
    if (!res.ok) throw new Error('Missing stage layer sea')
    const data = new Uint16Array(await res.arrayBuffer()), [w, h] = sea.size, { gl } = this
    if (this.dead) return
    this.tex.set('swell', this.newTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, data); this.bytes += data.byteLength
  }

  set(frame: Frame) { this.frame = frame }

  /** A copy of what is on screen, to fade out over a sudden change of weather. Null before the first picture. */
  snapshot(): HTMLCanvasElement | null {
    if (this.dead || this.lit < 0 || this.gl.isContextLost()) return null
    const { canvas } = this, copy = document.createElement('canvas'); copy.width = canvas.width; copy.height = canvas.height
    this.draw(0) // the drawing buffer only holds a picture until the browser next paints
    copy.getContext('2d')?.drawImage(canvas, 0, 0)
    return copy
  }

  dispose() {
    this.dead = true
    cancelAnimationFrame(this.raf)
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  /** Lowers the render resolution only if this machine cannot hold the frame rate. */
  private adapt(ms: number) {
    if (ms > 1000 || document.hidden) { this.slow = 0; return }
    this.slow = this.slow * 0.97 + (ms > 48 ? 0.03 : 0)
    if (this.slow > 0.6 && this.scale > 0.55) { this.scale *= 0.82; this.slow = 0 }
  }

  private newTexture(filter = this.gl.LINEAR) {
    const { gl } = this, t = gl.createTexture()!
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }

  private target(w: number, h: number, count: number, format: number): Target {
    const { gl } = this, fbo = gl.createFramebuffer()!, tex: WebGLTexture[] = []
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    for (let i = 0; i < count; i++) {
      const t = this.newTexture()
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)
      tex.push(t); this.bytes += w * h * (format === gl.RGBA16F ? 8 : 4)
    }
    gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
    return { fbo, tex, w, h }
  }

  private makeNoise(n: number) {
    const { gl } = this, t = this.volume = gl.createTexture()!, fbo = gl.createFramebuffer()
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, t)
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, n, n, n)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, n, n)
    this.programs.noise.use({ uSize: n })
    for (let i = 0; i < n; i++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i)
      this.programs.noise.use({ uSlice: i }); gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    gl.deleteFramebuffer(fbo); this.bytes += n * n * n * 4
  }

  private load(name: string): Promise<void> {
    if (this.tex.has(name)) return Promise.resolve()
    const running = this.pending.get(name)
    if (running) return running
    const job = (async () => {
      const res = await fetch(name === 'moon' ? '/stage/moon.webp' : `${this.scene.dir}/${name}.webp`)
      if (!res.ok) throw new Error(`Missing stage layer ${name}`)
      const mirror = name.startsWith('mirror_'), k = mirror ? 0.5 : 1, folk = name.startsWith('folk'), small = name === 'glow' || name === 'moon' || folk
      const bmp = await createImageBitmap(await res.blob(), {
        premultiplyAlpha: 'none', colorSpaceConversion: 'none',
        ...(this.size.w < 2560 && !small ? { resizeWidth: Math.round(this.size.w * k), resizeHeight: Math.round(this.size.h * k), resizeQuality: 'high' as const } : {}),
      })
      if (this.dead) { bmp.close(); return }
      const { gl } = this, t = this.newTexture(), color = COLOR.has(name.replace('mirror_', '')) || (name === 'veg' && !!(this.scene.fountain || this.scene.boat))
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      if (folk) gl.texImage2D(gl.TEXTURE_2D, 0, name === 'folk' ? gl.RGBA8 : gl.RG8, name === 'folk' ? gl.RGBA : gl.RG, gl.UNSIGNED_BYTE, bmp)
      else gl.texImage2D(gl.TEXTURE_2D, 0, color ? gl.RGB8 : gl.R8, color ? gl.RGB : gl.RED, gl.UNSIGNED_BYTE, bmp)
      this.bytes += bmp.width * bmp.height * (color || name === 'folk' ? 4 : folk ? 2 : 1)
      bmp.close(); this.tex.set(name, t)
    })().finally(() => this.pending.delete(name))
    this.pending.set(name, job)
    return job
  }

  /** Two grey layers as the red and green of one: a shader can read only sixteen pictures. */
  private pairUp(first: string, second: string, k: number) {
    const { gl } = this, depth = this.tex.get(first)!, alpha = this.tex.get(second)!, w = Math.round(this.size.w * k), h = Math.round(this.size.h * k)
    const t = this.target(w, h, 1, gl.RG8)
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, w, h)
    this.programs.pair.use({}, { uR: depth, uG: alpha }); gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.deleteFramebuffer(t.fbo); gl.deleteTexture(depth); gl.deleteTexture(alpha)
    this.tex.delete(second); this.tex.set(first, t.tex[0]); this.bytes -= w * h * 4
  }

  private relight(f: Frame) {
    const { gl, meta } = this, s = f.state
    const pick = (prefix: string) => {
      const l: LayerWeight[] = s.layers.slice(0, 4)
      while (l.length < 4) l.push({ name: l[0].name, weight: 0 })
      const names = l.map(x => prefix + x.name)
      names.forEach(n => this.used.set(n, performance.now()))
      return { weights: l.map(x => x.weight), names }
    }
    const a = pick(''), b = pick('mirror_'), all = [...a.names, ...b.names]
    if (!all.every(n => this.tex.has(n))) {
      Promise.all(all.map(n => this.load(n))).catch(e => this.onError?.(e as Error))
      return
    }
    // Brick and stone keep their own colours under a pink sky: light from all round is paler than any part of it.
    const soft = (c: number[]) => { const l = luminance(c as [number, number, number]), k = this.scene.city ? 0.45 * (1 - s.night) : 0; return c.map(v => (v + (l - v) * k) * 1.3 * (this.scene.city ? 1 + 0.75 * s.lamps * (1 - s.night) : 1)) }
    for (const [t, set, p] of [[this.main, a, ''], [this.mirror, b, 'mirror_']] as const) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h)
      const x = (n: string) => this.tex.get(p + n) ?? null
      this.programs.relight.use({
        uW: set.weights, uRes: [t.w, t.h], uView: this.view(), uKey: this.scene.city ? s.key.map((v, i) => v * 0.6 + luminance(s.key) * [0.62, 0.42, 0.26][i]) : s.key.map(v => v * 1.08), uFront: soft(s.skyFront), uBack: soft(s.skyBack), uLamp: s.lamps * (this.scene.city ? 1.8 + 1.1 * s.night : 0.85) / s.exposure, uRooms: [s.rooms, (this.scene.city ? 0.8 : 1.1) / s.exposure], uFlame: s.flames * 0.75 / s.exposure,
        uSnowCover: s.snowCover, uSnowLine: s.snowLine, uWet: s.wet, uSunScale: meta.sunScale, uSkyScale: meta.skyScale, uLampScale: 1, uMirror: p ? 1 : 0, uCrisp: this.scene.city && !p ? 0.55 : 0,
      }, { uAlbedo: x('albedo'), uSnowTex: p ? x('albedo') : x('snow') ?? x('albedo'), uWindows: x('windows') ?? this.none, uFlames: x('flames') ?? this.none, uDepth: x('depth'), uSkyF: x('sky_f'), uSkyB: x('sky_b'), uLamps: x('lamps'), uL0: this.tex.get(set.names[0])!, uL1: this.tex.get(set.names[1])!, uL2: this.tex.get(set.names[2])!, uL3: this.tex.get(set.names[3])! })
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.skyTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, SKY_W, SKY_H, 0, gl.RGBA, gl.FLOAT, this.scene.city ? s.atmosphere.evening(s.sun.el) : s.atmosphere.sky)
    // Keep only a handful of light layers on the GPU.
    const old = [...this.used].filter(([n]) => this.tex.has(n) && !all.includes(n)).sort((p, q) => p[1] - q[1])
    while (old.length > 4) { const n = old.shift()![0]; gl.deleteTexture(this.tex.get(n)!); this.tex.delete(n); this.used.delete(n); this.bytes -= this.size.w * this.size.h * (n.startsWith('mirror_') ? 0.25 : 1) }
    const first = this.lit < 0
    this.lit = f.version
    if (first) { this.strip = 0; this.cloudStrip(s, true); this.swapAt = -99; this.onReady?.() }
  }

  private view() { const { scene } = this; return [Math.tan(scene.hfov * Math.PI / 360), scene.aspect, scene.horizon, scene.eyeHeight] }

  private keyDir(s: StageState) {
    return s.night > 0.02 && s.sun.el < -0.07 ? dirOf(s.moon.az, s.moon.el) : dirOf(s.sun.az, s.sun.el)
  }

  private cloudStrip(s: StageState, instant = false) {
    const { gl } = this, next = this.clouds[2], dst = next.t
    if (this.strip === 0) this.cloudsFor = cloudLook(s)
    if (this.strip === 0) this.building = { at: this.clock, drift: [...this.drift] }
    const n = instant ? 1 : CLOUD_STRIPS, y0 = Math.floor(dst.h * this.strip / n), y1 = Math.floor(dst.h * (this.strip + 1) / n)
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo); gl.viewport(0, 0, dst.w, dst.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y0, dst.w, y1 - y0)
    this.programs.clouds.use({ uView: this.view(), uRes: [dst.w, dst.h], uTop: this.scene.horizon, uDeck: [s.clouds.low, s.clouds.high, s.clouds.dark, s.clouds.base], uKeyDir: this.keyDir(s), uKeyColor: s.cloudSun, uIceColor: s.cirrusSun ?? s.cloudSun, uUnder: this.scene.city ? cityGlow(s.sun.el * 180 / Math.PI) : [0, 0, 0], uAmbient: s.cloudAmbient, uDrift: this.building.drift, uSeed: 0.37 }, {}, this.volume)
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST)
    if (++this.strip < n) return
    this.strip = -1
    next.at = this.building.at
    // The finished buffer becomes the newer of the pair; the oldest is recycled.
    this.clouds = [this.clouds[1], next, this.clouds[0]]
    this.swapAt = this.clock
  }

  private draw(dt: number) {
    const f = this.frame
    if (!f || this.gl.isContextLost()) return
    const begin = performance.now(), { gl, scene } = this, s = f.state
    this.clock += dt * (this.calm ? 0.35 : 1)
    const speed = 14 + s.wind * 85
    this.drift[0] -= s.windDir * speed * dt; this.drift[1] += speed * 0.35 * dt
    if (this.lit !== f.version) this.relight(f)
    if (this.lit < 0) return
    // A jump in the light or the weather cannot wait for the next slow redraw: old clouds would glare or go black.
    if (this.clock - this.redrawnAt > 0.2 && jumped(this.cloudsFor, cloudLook(s))) { this.strip = 0; this.cloudStrip(s, true); this.swapAt = -99; this.redrawnAt = this.clock }
    else if (this.strip >= 0) this.cloudStrip(s)
    else if (this.clock - this.swapAt > CLOUD_PERIOD - CLOUD_STRIPS / FPS) this.strip = 0
    this.power = this.power < 0 ? s.aurora : this.power + (s.aurora - this.power) * Math.min(1, dt / 12)
    if (this.power > 0.01 && (!this.aurora || this.stats.frames % 3 === 0)) {
      const fresh = !this.aurora // few samples a time, averaged over the last second: it moves slowly, and the grain is gone
      const t = this.aurora ??= this.target(720, Math.round(720 / scene.aspect * scene.horizon), 1, gl.RGBA16F)
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h)
      this.programs.aurora.use({ uView: this.view(), uRes: [t.w, t.h], uTop: scene.horizon, uTime: this.clock, uPower: this.power }, {}, this.volume)
      if (!fresh) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 0.14); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA) }
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND)
    }
    // Lightning: irregular double flashes.
    if (s.flash > 0 && this.clock > this.nextFlash) { this.flash = 1; this.bolt = Math.random(); this.nextFlash = this.clock + (Math.random() < 0.4 ? 0.16 : 3 + Math.random() * 16 / s.flash) }
    this.flash *= Math.exp(-dt * 7)

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * this.scale
    let w = Math.round(this.canvas.clientWidth * dpr), h = Math.round(this.canvas.clientHeight * dpr)
    const cap = Math.min(1, Math.sqrt(2_100_000 / Math.max(1, w * h))); w = Math.max(1, Math.round(w * cap)); h = Math.max(1, Math.round(h * cap))
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h }
    const crop = cropFor(scene, w / h), shift = (at: number) => [s.windDir * speed * (this.clock - at) / (12000 * 2 * this.view()[0]), 0, 0, 0]
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h)
    const T = (n: string) => this.tex.get(n) ?? null, [a, b] = this.clouds, over = Math.max(0, (s.clouds.low - 0.72) / 0.28)
    this.programs[s.wet > 0.01 ? 'wet' : 'compose'].use({
      uView: this.view(), uCrop: crop, uRes: [w, h], uTexel: [1 / 2560, 1 / 1440], uTime: this.clock, uTop: scene.horizon, uBlend: Math.min(1, (this.clock - this.swapAt) / (CLOUD_PERIOD - 0.2)),
      uSun: [s.sun.az, s.sun.el, s.sun.disc, 0], uSunColor: s.sun.color, uNightSky: s.nightSky, uGrey: s.fogColor, uVeil: Math.min(0.98, over * 0.96 + s.fog * 0.8), uExposure: s.exposure, uStars: s.stars * (1 - over),
      uAuroraAmt: this.aurora && this.power > 0.01 ? 0.15 : 0, uGlowAmt: s.lamps * (scene.city ? 0.3 : 0.42) / s.exposure, uFlash: this.flash * 0.35 * (s.flash > 0 ? 1 : 0) / s.exposure, uNight: s.night, uShadow: s.clouds.shadow, uHaze: s.haze * (scene.city ? 1 + 2.5 * s.haze : 1), uMist: s.mist, uFog: s.fog, uCeil: s.clouds.base, uOver: over, uDull: hazeGrey(s.clouds.low),
      uWind: s.wind, uWindDir: s.windDir, uRain: s.rain, uSnow: s.snow, uSmoke: scene.mugs ? s.steam : s.fireflies > 0.6 ? 0.35 : 0.8, uMug2: scene.mugs?.[1] ?? [0, 0], uDeck: [scene.deck ?? 0, scene.deck ? s.wet : 0], uKeyLum: luminance(s.key), uCA: shift(a.at), uCB: shift(b.at), uMoon: [s.moon.az, s.moon.el, 1 / s.exposure, s.moon.visible], uMoonLit: s.moon.lit, uMoonPose: [s.moon.axis, s.moon.size], uMoonLight: s.moon.light,
      uChimney: scene.chimney ? [scene.chimney.x, scene.chimney.y, scene.chimney.size, 1] : scene.mugs ? [...scene.mugs[0], 0.07, 0.17] : [0, 0, 0, 1], uFogColor: s.fogColor, uAir: airFor(scene, s), uPuddles: [scene.puddles ? 1 : 0, s.wet, scene.terrace ?? 0, scene.sunken ?? 0], uFoot: footOf(scene), uEve: scene.city ? s.lamps * (1 - s.night) * (1 - s.fog) : 0, uKey: s.key, uKeyDir: this.keyDir(s), uDrift: this.drift, uBolt: [this.bolt, 0],
      ...(scene.fountain && this.meta.fountain ? { uSnowLies: s.snowCover, uGarden: [scene.fountain, s.wet, s.flow, s.rain], uBasin0: this.meta.fountain.pools[0], uBasin1: this.meta.fountain.pools[1], uBasin2: this.meta.fountain.pools[2] } : {}),
      ...(scene.sea && this.meta.sea ? { ...this.swell(s), uBeam: [this.clock * Math.PI * 2 / 30, s.lamps * 0.10 / s.exposure, Math.min(1, 0.12 + 0.35 * s.haze + 1.2 * s.fog + 0.5 * s.rain + 0.5 * s.snow), 0.004], uLampAt: [this.meta.sea.lamp[0], this.meta.sea.lamp[2] - scene.eyeHeight, this.meta.sea.lamp[1], 0] } : {}),
      ...(scene.boat ? { uGarden: [scene.boat, s.wet, 0, s.rain] } : {}),
      ...(scene.eaves ? { uEaves: [Math.cos(scene.eaves.turn), Math.sin(scene.eaves.turn), scene.eaves.side, scene.eaves.end], uKoiUp: s.koi, ...Object.fromEntries(Array.from({ length: KOI }, (_, i) => [`uKoi[${i}]`, koiAt(i, this.clock)])) } : {}),
    }, { uSky: this.skyTex, uDirect: this.main.tex[0], uAmbientT: this.main.tex[1], uAlpha: T('alpha'), uDepth: T('depth'), uWater: T('water'), uVeg: T('veg'), uMDirect: this.mirror.tex[0], uMAmbient: this.mirror.tex[1], uMDepth: T('mirror_depth'), uCloudA: a.t.tex[0], uCloudB: b.t.tex[0], uGlow: T('glow'), uAurora: this.aurora?.tex[0] ?? this.skyTex, uMoonTex: T('moon'), ...(scene.sea ? { uSwell: T('swell') } : {}) }, this.volume)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (scene.flag && this.meta.flag) this.drawFlag(s, scene.flag, this.meta.flag, crop, dt * (this.calm ? 0.35 : 1))
    if (this.folk && this.meta.walk) this.drawWalkers(s, this.meta.walk, crop, dt)
    if (this.sparks && s.sparkle > 0.01 && this.meta.sparks?.length) this.drawSparks(s, this.meta.sparks, crop, h)
    if (this.prayers && this.meta.flags?.length) this.drawPrayers(s, this.meta.flags, crop, dt * (this.calm ? 0.35 : 1))
    if (s.flow > 0.02 && this.meta.fountain) this.drawFalls(s, this.meta.fountain.falls, crop)
    if (scene.sea && this.meta.sea) this.drawSpray(s, this.meta.sea.strikes, crop, w, h)
    if (s.fireflies > 0.05) this.drawFlies(s, crop, w, h)
    if (s.flames > 0.01 && this.meta.flames?.length) this.drawFlames(s, this.meta.flames, crop, h)
    if (scene.drift) this.drawPetals(s, scene.drift, crop, h)
    this.stats.frames++; this.stats.cpuMs = this.stats.cpuMs * 0.95 + (performance.now() - begin) * 0.05; this.stats.textureMB = this.bytes / 1e6
  }

  /** A few petals let go of the tree; more, and further, when the wind gets up. Rain keeps them down. */
  private drawPetals(s: StageState, [red, green, blue, size, lobes = 0]: NonNullable<StageScene['drift']>, crop: number[], h: number) {
    const { gl } = this, t = this.clock, busy = (0.3 + 0.7 * Math.min(1, s.wind * 1.6)) * (1 - 0.8 * Math.min(1, s.rain * 2)) * (1 - Math.min(1, s.snow * 3))
    for (let i = 0; i < PETALS; i++) {
      const life = 11 + 8 * hash(i, 1), turn = t / life + hash(i, 2), n = Math.floor(turn), f = turn - n, r = (k: number) => hash(i + n * 53, k)
      const near = r(3) ** 2.2, fall = 0.3 + 0.4 * near, sway = Math.sin(t * (0.7 + r(4)) + r(5) * 9) * (0.008 + 0.02 * near)
      const u = 0.02 + 0.36 * r(6) + s.windDir * f * (0.05 + s.wind * 0.75) * (0.6 + near) + sway, v = 0.08 + 0.42 * r(7) + f * fall + sway * 0.35
      const show = Math.min(1, f * 9, (1 - f) * 7) * (r(8) < busy ? 1 : 0)
      const px = (6 + 10 * near) * size
      this.petals.set([(u - crop[0]) / crop[2] * 2 - 1, 1 - (v - crop[1]) / crop[3] * 2, px, show, t * (0.5 + r(9)) + r(10) * 6.3, Math.sin(t * (1.1 + 1.6 * r(11)) + r(12) * 6.3), Math.min(0.3, 1.6 / px + 0.1 * near), 0], i * 8)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.flyBuffer); gl.bufferData(gl.ARRAY_BUFFER, this.petals, gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16)
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    this.programs.petals.use({ uPx: h / 1080, uLobes: lobes, uColor: [red, green, blue], uAmb: s.skyFront.map((x, k) => (x + s.skyBack[k]) * 0.5), uSunlit: s.key.map(x => x * 0.55), uLit: [1, 0.66, 0.36].map(x => x * s.lamps * (this.scene.streetlit ?? 0) / s.exposure), uExposure: s.exposure })
    gl.drawArrays(gl.POINTS, 0, PETALS); gl.disable(gl.BLEND); gl.disableVertexAttribArray(0); gl.disableVertexAttribArray(1)
  }

  /** The flag on the temple: folds that run along the cloth, faster and higher as the wind rises. */
  private drawFlag(s: StageState, color: number[], at: [number, number, number, number], crop: number[], dt: number) {
    const { gl } = this, t = this.clock, breath = 0.5 + 0.28 * Math.sin(t * 0.31) + 0.22 * Math.sin(t * 0.83 + 2), wind = s.wind * (0.78 + 0.4 * breath)
    const { stream, shake, pace } = flagFlight(wind), to = (s.windDir < 0 ? -1 : 1) * Math.max(0.5, Math.sqrt(Math.abs(s.windDir)))
    this.flutter += dt * pace; this.way += (to - this.way) * Math.min(1, dt * 0.8)
    const air = s.fog * s.fog * 0.02 + s.fog * 1.4e-3
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    this.programs.flag.use({ uHoist: at, uCrop: crop, uAspect: this.scene.aspect, uPhase: this.flutter, uStream: stream, uShake: shake, uWay: this.way, uColor: color, uExposure: s.exposure, uKeep: Math.exp(-68 * air), uFogColor: s.fogColor,
      uAmb: s.skyFront.map((x, k) => (x + s.skyBack[k]) * 0.5), uSunlit: s.key.map(x => x * 0.7), uLit: [1, 0.66, 0.34].map(x => x * s.lamps * 0.16 / s.exposure) })
    gl.drawArrays(gl.TRIANGLES, 0, FLAG_VERTS); gl.disable(gl.BLEND)
  }

  private drawSparks(s: StageState, at: [number, number][], crop: number[], h: number) {
    const { gl } = this
    if (!this.sparkBuffer) { this.sparkBuffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.sparkBuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(at.flat()), gl.STATIC_DRAW) }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sparkBuffer); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR)
    this.sparks!.use({ uCrop: crop, uPx: Math.max(5, h / 1080 * 11 / crop[3]), uTime: this.clock * (this.calm ? 0.35 : 1), uPower: s.sparkle * Math.exp(-1100 * (s.fog * s.fog * 0.02 + s.fog * 1.4e-3)) * (1 - 0.5 * s.rain) }); gl.drawArrays(gl.POINTS, 0, at.length)
    gl.disable(gl.BLEND); gl.disableVertexAttribArray(0)
  }

  /** Prayer flags: all of them in one draw, a gust running along each line. */
  /** The far ones first, so that the near ones pass in front. */
  private drawWalkers(s: StageState, plan: WalkPlan, crop: number[], dt: number) {
    const folk = this.tex.get('folk'), shape = this.tex.get('folk_shape'); if (!folk || !shape) return
    const { gl } = this; stroll(this.crowd, plan, dt, Math.round(s.bustle * (this.scene.walkers ?? 0)), s.rain > 0.12)
    const all = this.crowd.filter(w => w.gone >= 0).map(w => ({ w, at: whereabouts(w, plan) })).sort((a, b) => b.at.y - a.at.y); if (!all.length) return
    const cells = plan.people * 3 * plan.frames, data = all.flatMap(({ w, at }) => { // person, view, moment of the stride; the umbrellas come after them
      const cell = (n: number, flip: boolean) => [at.x, at.y, w.size, flip ? 1 : 0, n % plan.cols, Math.floor(n / plan.cols), w.shade, 0]
      const one = cell((w.who * 3 + at.view) * plan.frames + Math.floor(at.step * plan.frames) % plan.frames, at.flip)
      return w.brolly && plan.umbrellas ? [...one, ...cell(cells + w.who % plan.umbrellas, at.flip)] : one
    })
    this.folkBuffer ??= gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.folkBuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW)
    for (const at of [0, 1]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 32, at * 16); gl.vertexAttribDivisor(at, 1) }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    this.folk!.use({ uCrop: crop, uView: this.view(), uCell: plan.cell, uGrid: [plan.cols, plan.rows], uFogColor: s.fogColor, uExposure: s.exposure, uAir: s.fog * s.fog * 0.02 + s.fog * 1.4e-3, uWet: s.wet },
      { uDirect: this.main.tex[0], uAmbientT: this.main.tex[1], uAlbedo: this.tex.get('albedo')!, uFolk: folk, uShape: shape, uDepth: this.tex.get('depth')! })
    for (const pass of s.wet > 0.05 ? [0, 1, 2] : [0, 2]) { this.folk!.int('uPass', pass); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, data.length / 8) }
    gl.disable(gl.BLEND); for (const at of [0, 1]) { gl.vertexAttribDivisor(at, 0); gl.disableVertexAttribArray(at) }
  }
  private drawPrayers(s: StageState, flags: number[][], crop: number[], dt: number) {
    const { gl } = this, t = this.clock, wind = s.wind * (0.8 + 0.2 * Math.sin(t * 0.31) + 0.15 * Math.sin(t * 0.83 + 2)), { stream, shake, pace } = flagFlight(wind), to = (s.windDir < 0 ? -1 : 1) * Math.max(0.5, Math.sqrt(Math.abs(s.windDir)))
    this.flutter += dt * pace; this.way += (to - this.way) * Math.min(1, dt * 0.8)
    if (!this.prayerBuffer) { this.prayerBuffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.prayerBuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(flags.flat()), gl.STATIC_DRAW) }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.prayerBuffer)
    for (const at of [0, 1]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 32, at * 16); gl.vertexAttribDivisor(at, 1) }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    this.prayers!.use({ uCrop: crop, uPx: crop[2] / gl.drawingBufferWidth, uAspect: this.scene.aspect, uPhase: this.flutter, uLift: stream, uShake: shake, uWay: this.way, uTime: t, uExposure: s.exposure, uAir: s.fog * s.fog * 0.02 + s.fog * 1.4e-3, uWet: s.wet, uFogColor: s.fogColor,
      uAmb: s.skyFront.map((x, k) => (x + s.skyBack[k]) * 0.5), uSunlit: s.key.map(x => x * 0.62), uLit: [1, 0.62, 0.3].map(x => x * s.lamps * 0.06 / s.exposure) })
    gl.drawArraysInstanced(gl.TRIANGLES, 0, PRAYER_VERTS, flags.length); gl.disable(gl.BLEND)
    for (const at of [0, 1]) { gl.vertexAttribDivisor(at, 0); gl.disableVertexAttribArray(at) }
  }

  /** The threads of water between the basins of a fountain. */
  private drawFalls(s: StageState, falls: number[][], crop: number[]) {
    const { gl } = this, stride = 36
    if (!this.fallBuffer) { this.fallBuffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.fallBuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(falls.flat()), gl.STATIC_DRAW) }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fallBuffer)
    for (const [at, n] of [[0, 4], [1, 4], [2, 1]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, stride, at * 16); gl.vertexAttribDivisor(at, 1) }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    const air = s.fog * s.fog * 0.02 + s.fog * 1.4e-3
    this.programs.falls.use({ uCrop: crop, uLean: [s.windDir * s.wind * 0.12, 0], uSize: 0.0135, uTime: this.clock, uExposure: s.exposure, uKeep: Math.exp(-15 * air), uFlow: s.flow, uFogColor: s.fogColor,
      uAmb: s.skyFront.map((x, k) => (x + s.skyBack[k]) * 0.42), uSunlit: s.key.map(x => x * 0.5), uLit: [1, 0.62, 0.3].map(x => x * s.lamps * 0.035 / s.exposure) }, {}, this.volume)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, FALL_STEPS * 6, falls.length); gl.disable(gl.BLEND)
    for (const at of [0, 1, 2]) { gl.vertexAttribDivisor(at, 0); gl.disableVertexAttribArray(at) }
  }

  /** A swell always runs here; wind and storm build it up. */
  private swell(s: StageState) { const { box, dir, speed } = this.meta.sea!; return { uSwellDir: [dir[0], dir[1], 1 / speed, 0], uSeaBox: box, uSwellAmp: swellHeight(s.wind) } }

  private drawSpray(s: StageState, strikes: number[][], crop: number[], w: number, h: number) {
    const { gl } = this, stride = 24
    if (!this.sprayBuffer) { this.sprayBuffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.sprayBuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strikes.flat()), gl.STATIC_DRAW) }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sprayBuffer)
    for (const [at, n, off] of [[0, 4, 0], [1, 2, 16]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(at, 1) }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    this.spray!.use({ ...this.swell(s), uView: this.view(), uCrop: crop, uRes: [w, h], uTime: this.clock, uWind: s.wind, uWindDir: s.windDir, uExposure: s.exposure, uFogColor: s.fogColor, uKey: s.key }, { uDepth: this.tex.get('depth')!, uSwell: this.tex.get('swell')! }, this.volume)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 16 * 6, strikes.length); gl.disable(gl.BLEND)
    for (const at of [0, 1]) { gl.vertexAttribDivisor(at, 0); gl.disableVertexAttribArray(at) }
  }

  /** Each open flame, wavering in the air and more so in a breeze, with the light it leaves in the eye. */
  private drawFlames(s: StageState, at: [number, number, number][], crop: number[], h: number) {
    const { gl } = this, t = this.clock, d = new Float32Array(at.length * 4)
    at.forEach(([x, y, size], i) => {
      const n = (k: number, f: number) => Math.sin(t * f * (0.8 + 0.4 * hash(i, k)) + hash(i, k + 1) * 6.3), gust = 0.35 + s.wind * 1.6
      const lit = s.flames > hash(i, 9) * 0.9 ? 1 : 0, waver = 1 + 0.10 * gust * (n(1, 9) + n(3, 14.3) + n(5, 23.7))
      d.set([(x - crop[0]) / crop[2] * 2 - 1, 1 - (y - crop[1]) / crop[3] * 2, size / crop[2] * this.canvas.width * 13, lit * waver], i * 4)
    })
    gl.bindBuffer(gl.ARRAY_BUFFER, this.flyBuffer); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR)
    this.programs.flames.use({ uPx: 1, uTime: t, uLean: s.windDir * s.wind }); gl.drawArrays(gl.POINTS, 0, at.length)
    gl.disable(gl.BLEND); gl.disableVertexAttribArray(0); void h
  }

  private drawFlies(s: StageState, crop: number[], w: number, h: number) {
    const { gl } = this, t = this.clock
    for (let i = 0; i < FLIES; i++) {
      const r = (k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }
      const near = r(1) ** 1.6, sp = 0.05 + r(2) * 0.07
      const u = 0.12 + 0.86 * r(3) + (Math.sin(t * sp + r(4) * 9) * 0.03 + Math.sin(t * sp * 2.7 + r(5) * 9) * 0.011) * (0.5 + near)
      const v = 0.67 + 0.05 * r(6) + 0.2 * near + (u < 0.5 ? 0.09 : 0) + (Math.sin(t * sp * 1.6 + r(7) * 9) * 0.016 + Math.sin(t * sp * 4.1 + r(8) * 9) * 0.006) * (0.5 + near)
      // A slow swell of light, dark most of the time, never in step with its neighbours.
      const ph = (t * (0.16 + r(9) * 0.1) + r(10)) % 1, on = Math.max(0, Math.sin(Math.min(1, ph / 0.42) * Math.PI)) ** 1.6
      this.flies.set([(u - crop[0]) / crop[2] * 2 - 1, 1 - (v - crop[1]) / crop[3] * 2, 7 + 19 * near, on * s.fireflies * (0.45 + 0.55 * near)], i * 4)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.flyBuffer); gl.bufferData(gl.ARRAY_BUFFER, this.flies, gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
    this.programs.flies.use({ uPx: h / 1080 }); gl.drawArrays(gl.POINTS, 0, FLIES)
    gl.disable(gl.BLEND); gl.disableVertexAttribArray(0); void w
  }
}

/** The sliver between the horizon and the foot of the far shore, seen from under the water, holds only sky: reflections must not reach into it. */
export const footOf = (scene: StageScene) => scene.shore ? Math.max(0.0015, 1.25 * scene.eyeHeight / scene.shore * scene.aspect / (2 * Math.tan(scene.hfov * Math.PI / 360))) : 0.0015
/** How strongly each colour is lost to the air, per metre. Clear mountain air keeps far slopes green; it also keeps them from glowing blue at night and under cloud. */
export function airFor(scene: StageScene, s: Pick<StageState, 'night' | 'clouds'>) {
  const k = scene.air ?? 1, grey = Math.min(1, (1 - k) * 1.6 * Math.max(s.night, (s.clouds.low - 0.72) / 0.28, 0)), base = [5.8e-6, 13.5e-6, 33.1e-6]
  return base.map(x => (x + (15e-6 - x) * grey) * 1.15 * k)
}
const hash = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }

/** What a cloud picture depends on: brightness of its two lights as shown, then cover. */
export const cloudLook = (s: Pick<StageState, 'exposure' | 'cloudSun' | 'cloudAmbient' | 'clouds'>) => [luminance(s.cloudSun) * s.exposure, luminance(s.cloudAmbient) * s.exposure, s.exposure, s.clouds.low, s.clouds.high, s.clouds.dark]
/** True when clouds drawn for `a` would look wrong under `b`; the slow drift of a normal day never is. */
export const jumped = (a: number[], b: number[]) => Math.abs(Math.log(b[2] / a[2])) > 0.4 || [0, 1].some(i => Math.abs(a[i] - b[i]) > 0.35) || [3, 4, 5].some(i => Math.abs(a[i] - b[i]) > 0.12)

/** Cover-fit crop [x, y, w, h] in picture space, keeping the scene's subject in view on narrow windows. */
/** The part of the picture that fills the window. A hair is trimmed off each side, where a tree clips the frame. */
export function cropFor(scene: StageScene, aspect: number): [number, number, number, number] {
  const [x, y, w, h] = coverCrop(scene, aspect), k = 0.012
  return [x + w * k / 2, y + h * k / 2, w * (1 - k), h * (1 - k)]
}
function coverCrop(scene: StageScene, aspect: number): [number, number, number, number] {
  if (aspect >= scene.aspect) { const h = scene.aspect / aspect; return [0, (1 - h) * 0.55, 1, h] }
  const w = aspect / scene.aspect
  return [Math.max(0, Math.min(1 - w, scene.focusX - w / 2)), 0, w, 1]
}
