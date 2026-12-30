// Physically based clear-sky model (Rayleigh + Mie + ozone, single scattering
// with a multiple-scattering estimate). It runs on the CPU only when the sun has
// moved, writing a 64x48 lookup the shaders sample, so the sky costs nothing per frame.
export type RGB = [number, number, number]

const EARTH = 6_360_000
const TOP = 100_000
const RAYLEIGH: RGB = [5.8e-6, 13.5e-6, 33.1e-6]
const OZONE: RGB = [0.65e-6, 1.881e-6, 0.085e-6]
const MIE = 4e-6
export const SKY_W = 64
export const SKY_H = 48
const LUT_H = 24
const LUT_MU = 96

const shell = (h: number) => Math.max(0, 1 - Math.abs(h - 25_000) / 15_000)
const exitDistance = (r: number, mu: number) => -r * mu + Math.sqrt(Math.max(0, r * r * (mu * mu - 1) + (EARTH + TOP) ** 2))
const hitsGround = (r: number, mu: number) => mu < 0 && r * r * (mu * mu - 1) + EARTH * EARTH > 0

/** Street light of a big city caught by the air above it, and by the underside of cloud, once the sky is dark enough to show it. */
export function cityGlow(sunElDeg: number): RGB {
  const k = Math.max(0, Math.min(1, (-sunElDeg - 4) / 9)); return [0.0018 * k, 0.00125 * k, 0.00095 * k]
}

export class Atmosphere {
  private lut = new Float32Array(LUT_H * LUT_MU * 3)
  readonly sky = new Float32Array(SKY_W * SKY_H * 4)
  private mie: number
  private builtFor = NaN

  constructor(haze = 0) {
    this.mie = MIE * (1 + haze * 9)
    for (let i = 0; i < LUT_H; i++) for (let j = 0; j < LUT_MU; j++) {
      const r = EARTH + TOP * (i / (LUT_H - 1)) ** 2 + 1
      const mu = this.muAt(j)
      const o = (i * LUT_MU + j) * 3
      // A grazing ground hit fades out instead of switching off, for a soft terminator.
      const ds = exitDistance(r, mu) / 40
      let dr = 0, dm = 0, dz = 0, blocked = 0
      for (let k = 0; k < 40; k++) {
        const s = (k + 0.5) * ds
        const h = Math.sqrt(r * r + s * s + 2 * r * s * mu) - EARTH
        if (h < 0) { blocked += -h; continue }
        dr += Math.exp(-h / 8000) * ds; dm += Math.exp(-h / 1200) * ds; dz += shell(h) * ds
      }
      for (let c = 0; c < 3; c++) this.lut[o + c] = blocked > 0 && hitsGround(r, mu) ? 0
        : Math.exp(-(RAYLEIGH[c] * dr + this.mie * 1.1 * dm + OZONE[c] * dz))
    }
  }

  private muAt(j: number) { const t = j / (LUT_MU - 1) * 2 - 1; return Math.sign(t) * t * t }

  /** Fraction of sunlight that reaches altitude `h` when the sun's zenith cosine is `mu`. */
  transmittance(h: number, mu: number, out: RGB = [0, 0, 0]): RGB {
    const y = Math.sqrt(Math.max(0, Math.min(1, h / TOP))) * (LUT_H - 1)
    const x = (Math.sign(mu) * Math.sqrt(Math.abs(mu)) * 0.5 + 0.5) * (LUT_MU - 1)
    const i = Math.min(LUT_H - 2, Math.floor(y)), j = Math.min(LUT_MU - 2, Math.floor(x)), fy = y - i, fx = x - j
    for (let c = 0; c < 3; c++) {
      const at = (a: number, b: number) => this.lut[(a * LUT_MU + b) * 3 + c]
      out[c] = (at(i, j) * (1 - fx) + at(i, j + 1) * fx) * (1 - fy) + (at(i + 1, j) * (1 - fx) + at(i + 1, j + 1) * fx) * fy
    }
    return out
  }

  /** Radiance toward view elevation `el` and azimuth `az` from the sun (radians). */
  radiance(el: number, az: number, sunEl: number): RGB {
    const r0 = EARTH + 300, sv = Math.sin(el), cv = Math.cos(el), ss = Math.sin(sunEl), cs = Math.cos(sunEl)
    const nu = sv * ss + cv * cs * Math.cos(az), len = Math.min(exitDistance(r0, sv), 900_000)
    const pr = 0.0597 * (1 + nu * nu), g = 0.76
    const pm = 0.1194 * ((1 - g * g) * (1 + nu * nu)) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * nu, 1.5))
    const L: RGB = [0, 0, 0], T: RGB = [0, 0, 0], M: RGB = [0, 0, 0]
    let dr = 0, dm = 0, dz = 0, last = 0
    for (let k = 0; k < 24; k++) {
      const next = len * ((k + 1) / 24) ** 2, ds = next - last, s = last + ds / 2; last = next
      const r = Math.sqrt(r0 * r0 + s * s + 2 * r0 * s * sv), h = Math.max(0, r - EARTH)
      const a = Math.exp(-h / 8000) * ds, b = Math.exp(-h / 1200) * ds, z = shell(h) * ds
      const muS = (r0 * ss + s * nu) / r
      this.transmittance(h, muS, T)
      this.transmittance(h + 9000, Math.max(muS + 0.1, muS * 0.6 + 0.12), M)
      const dusk = Math.max(0, Math.min(1, (muS + 0.14) / 0.24))
      for (let c = 0; c < 3; c++) {
        const od = RAYLEIGH[c] * (dr + a / 2) + this.mie * 1.1 * (dm + b / 2) + OZONE[c] * (dz + z / 2)
        const sr = RAYLEIGH[c] * a, sm = this.mie * b
        L[c] += Math.exp(-od) * (T[c] * (sr * pr + sm * pm) + (sr + sm) * M[c] * 0.034 * dusk * dusk)
      }
      dr += a; dm += b; dz += z
    }
    return [L[0] * Math.PI, L[1] * Math.PI, L[2] * Math.PI]
  }

  /** Fills the lookup: u = sqrt(azimuth from sun / 180), v = sqrt(elevation / 90). */
  build(sunEl: number) {
    if (sunEl === this.builtFor) return this.sky
    this.builtFor = sunEl
    for (let j = 0; j < SKY_H; j++) for (let i = 0; i < SKY_W; i++) {
      const c = this.radiance((j / (SKY_H - 1)) ** 2 * Math.PI / 2, (i / (SKY_W - 1)) ** 2 * Math.PI, sunEl)
      const o = (j * SKY_W + i) * 4
      this.sky[o] = c[0]; this.sky[o + 1] = c[1]; this.sky[o + 2] = c[2]; this.sky[o + 3] = 1
    }
    return this.sky
  }

  /** The sky as a camera set for the evening records it: deep blue overhead, warm along the horizon under the sun. */
  evening(sunEl: number): Float32Array {
    const deg = sunEl * 180 / Math.PI, k = Math.max(0, 1 - Math.abs(deg + 3.5) / 8.5), g = k * k * (3 - 2 * k), lamps = cityGlow(deg), out = new Float32Array(this.sky)
    if (g <= 0 && lamps[0] <= 0) return out
    for (let j = 0; j < SKY_H; j++) for (let i = 0; i < SKY_W; i++) {
      const el = (j / (SKY_H - 1)) ** 2 * 90, side = 1 - (i / (SKY_W - 1)) ** 2, o = (j * SKY_W + i) * 4, u = Math.min(1, el / 14), up = u * u * (3 - 2 * u)
      const l = out[o] * 0.2126 + out[o + 1] * 0.7152 + out[o + 2] * 0.0722, low = 0.62 * g * side * (1 - up), high = 0.9 * g * up, dim = 1 - 0.5 * g * up
      const warm = [1.62, 0.87, 0.46], blue = [0.44, 1.02, 2.35]
      for (let c = 0; c < 3; c++) out[o + c] = (out[o + c] * (1 - low - high) + l * (warm[c] * low + blue[c] * high)) * dim + lamps[c] * Math.exp(-el / 6) // street light caught in the air
    }
    return out
  }

  /** Cosine-weighted mean sky radiance over the half of the dome in front of / behind the camera. */
  ambient(sunAz: number): { front: RGB; back: RGB } {
    const f: RGB = [0, 0, 0], b: RGB = [0, 0, 0]; let wf = 0, wb = 0
    for (let j = 1; j < 9; j++) for (let k = 0; k < 16; k++) {
      const el = j / 9 * Math.PI / 2, az = k / 16 * 2 * Math.PI, w = Math.cos(el) * (0.35 + Math.sin(el)), side = 0.5 + 0.5 * Math.cos(az) * Math.cos(el)
      let d = Math.abs(az - sunAz) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d
      const x = Math.round(Math.sqrt(d / Math.PI) * (SKY_W - 1)), y = Math.round(Math.sqrt(el / (Math.PI / 2)) * (SKY_H - 1)), o = (y * SKY_W + x) * 4
      for (let c = 0; c < 3; c++) { f[c] += this.sky[o + c] * w * side; b[c] += this.sky[o + c] * w * (1 - side) }
      wf += w * side; wb += w * (1 - side)
    }
    return { front: f.map(v => v / wf) as RGB, back: b.map(v => v / wb) as RGB }
  }
}
