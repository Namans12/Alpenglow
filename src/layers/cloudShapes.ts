import { mulberry32 } from '../core/prng'

// Generative cloud silhouettes.
//
// The previous version drew every cumulus from one of three hardcoded `d`
// strings, so a sky full of clouds was visibly the same shape repeated — the
// single biggest reason the clouds read as clip art.
//
// Here each instance gets its own generator and draws EVERY parameter from it:
// lobe count, per-lobe radius, spacing, lift and squash. Bezier control points
// are additionally jittered with two octaves of value noise, which bakes an
// organic edge into the path at module load for zero runtime cost — no
// feTurbulence needed for the common case.
//
// Two physical rules do most of the realism work:
//   * every convective cloud in a region shares ONE flat base altitude (they
//     all condense at the same lifting condensation level), so the bases must
//     line up on screen; and
//   * clouds near the horizon are farther away, so they are smaller, flatter,
//     hazier and more numerous — that is what makes a sky read as a dome
//     rather than a wall.

/** Circle → cubic bezier magic number. */
const K = 0.5523
const GOLDEN = 0.6180339887

export interface CloudInstance {
  /** Silhouette path, drawn around a flat base at local y = 0. */
  d: string
  /** Overall width of the silhouette in local units. */
  width: number
  /** Depth 0..1 — 1 is nearest/overhead. */
  t: number
  x: number
  /** Screen y of the shared flat base for this cloud's deck. */
  y: number
  scale: number
  /** Vertical squash from perspective. */
  squashY: number
  flip: 1 | -1
  shearDeg: number
  lobes: number
  duration: number
  delay: number
  breathe: number
}

/**
 * One cumulus silhouette: a run of overlapping lobes sitting on a flat base.
 * `aspect` > 1 flattens the cloud (used for distant/horizon clouds).
 */
export function cumulusPath(
  r: () => number,
  R: number,
  lobes: number,
  aspect = 1,
): { d: string; width: number } {
  const cx: number[] = []
  const rad: number[] = []
  const lift: number[] = []
  let x = 0
  for (let i = 0; i < lobes; i++) {
    const ri = R * (0.52 + r() * 0.68)
    rad.push(ri)
    cx.push(x)
    lift.push((-R * (0.05 + r() * 0.55)) / aspect)
    // 25-45% overlap keeps the mass connected without visible seams.
    x += ri * (0.85 + r() * 0.55)
  }
  const W = x

  // Two octaves of value noise on control points — an organic edge with no
  // filter cost. Anchors move less than handles so the silhouette stays read-
  // able rather than melting.
  const jit = (v: number, amp: number) =>
    v + (r() - 0.5) * amp + (r() - 0.5) * amp * 0.35
  const ja = (v: number) => jit(v, R * 0.08)
  const jc = (v: number) => jit(v, R * 0.16)

  let d = `M ${(-rad[0] * 0.92).toFixed(1)} 0`
  for (let i = 0; i < lobes; i++) {
    const c = cx[i]
    const ri = rad[i]
    const ly = lift[i]
    const sq = (0.68 + r() * 0.5) / aspect
    const top = ly - ri * sq
    d +=
      ` C ${jc(c - ri).toFixed(1)} ${jc(ly - ri * sq * K * 1.7).toFixed(1)},` +
      ` ${jc(c - ri * K).toFixed(1)} ${jc(top).toFixed(1)},` +
      ` ${ja(c).toFixed(1)} ${ja(top).toFixed(1)}`
    d +=
      ` C ${jc(c + ri * K).toFixed(1)} ${jc(top).toFixed(1)},` +
      ` ${jc(c + ri).toFixed(1)} ${jc(ly - ri * sq * K * 1.7).toFixed(1)},` +
      ` ${ja(c + ri * 0.96).toFixed(1)} ${ja(ly * 0.35).toFixed(1)}`
  }
  d += ` L ${W.toFixed(1)} 0`

  // The base is flat — but not machined. A few px of wobble only.
  const steps = 5
  for (let s = steps - 1; s >= 0; s--) {
    const bx = (W * s) / steps
    d += ` Q ${(bx + W / steps / 2).toFixed(1)} ${(2 + r() * 4).toFixed(1)} ${bx.toFixed(1)} ${(r() * 2.5).toFixed(1)}`
  }
  return { d: d + ' Z', width: W }
}

/** A tapered, fibrous cirrus streak with fallstreak hooks. */
export function cirrusPath(r: () => number, w: number): string {
  const sag = 3 + r() * 6
  let d = `M 0 0`
  const segs = 5
  for (let i = 1; i <= segs; i++) {
    const px = (w * i) / segs
    const cxp = px - w / segs / 2
    d += ` Q ${cxp.toFixed(1)} ${(-sag * (0.4 + r())).toFixed(1)} ${px.toFixed(1)} ${((r() - 0.5) * 4).toFixed(1)}`
  }
  for (let i = segs - 1; i >= 0; i--) {
    const px = (w * i) / segs
    const cxp = px + w / segs / 2
    d += ` Q ${cxp.toFixed(1)} ${(sag * (0.5 + r() * 0.8) + 3).toFixed(1)} ${px.toFixed(1)} ${(2 + r() * 3).toFixed(1)}`
  }
  return d + ' Z'
}

/**
 * Build a field of clouds for one deck.
 *
 * Placement uses a golden-ratio low-discrepancy sequence rather than uniform
 * random: that guarantees even COVERAGE with irregular SPACING, which is what
 * a real sky looks like. Uniform random clumps and leaves gaps.
 */
export function buildCloudField(
  seed: number,
  count: number,
  opts: {
    baseY: number
    /** Vertical spread of the shared base, in px. Small: bases nearly align. */
    baseSpread?: number
    minR?: number
    maxR?: number
    minLobes?: number
    maxLobes?: number
  },
): CloudInstance[] {
  const {
    baseY,
    baseSpread = 46,
    minR = 26,
    maxR = 54,
    minLobes = 3,
    maxLobes = 7,
  } = opts
  const out: CloudInstance[] = []
  const used = new Set<string>()

  for (let i = 0; i < count; i++) {
    const r = mulberry32((Math.imul(seed, 2654435761) + Math.imul(i, 0x9e3779b1)) | 0)
    // Bias depth toward the horizon, but only mildly: with fewer than a dozen
    // clouds in a deck a strong bias makes every one of them a distant speck.
    const u = r()
    const t = 0.15 + 0.85 * Math.pow(u, 1.35)

    // No two visible clouds may share the same (lobes, flip) pair — that
    // repetition is what the eye reads as "the same cloud again". Search the
    // whole combination space, not just the lobe axis, or a field that happens
    // to draw one flip more often than the other runs out of slots.
    const span = maxLobes - minLobes + 1
    const wantLobes = Math.floor(r() * span)
    const wantFlip = r() < 0.5 ? 0 : 1
    let lobes = minLobes + wantLobes
    let flip: 1 | -1 = wantFlip === 0 ? -1 : 1
    for (let k = 0; k < span * 2; k++) {
      const li = (wantLobes + k) % span
      const fi = (wantFlip + Math.floor((wantLobes + k) / span)) % 2
      const candidate = `${minLobes + li}:${fi}`
      if (!used.has(candidate)) {
        lobes = minLobes + li
        flip = fi === 0 ? -1 : 1
        break
      }
    }
    used.add(`${lobes}:${flip === -1 ? 0 : 1}`)

    // Distant clouds are flattened toward the horizon.
    const aspect = 1 / (0.35 + 0.65 * t)
    const R = minR + r() * (maxR - minR)
    const { d, width } = cumulusPath(r, R, lobes, aspect)

    out.push({
      d,
      width,
      t,
      // Even coverage, irregular spacing.
      x: ((i * GOLDEN + seed * 0.37) % 1) * 1900 - 150 + (r() - 0.5) * 90,
      y: baseY + (r() - 0.5) * baseSpread,
      // ~3.5x size spread across the field.
      scale: (0.42 + 0.78 * t) * (0.82 + r() * 0.42),
      // Horizon clouds flatten, but never to a hairline.
      squashY: 0.38 + 0.62 * Math.pow(t, 0.7),
      flip,
      shearDeg: (r() - 0.5) * 10,
      lobes,
      duration: 110 + r() * 90,
      delay: -r() * 200,
      breathe: 38 + r() * 54,
    })
  }

  // A real cloud field spans 3-4x in size. Small fields can draw a narrow
  // sample by chance, so widen the range geometrically when that happens —
  // order is preserved, only the spacing between sizes stretches.
  const scales = out.map((c) => c.scale)
  const lo = Math.min(...scales)
  const hi = Math.max(...scales)
  const TARGET = 3.2
  if (out.length > 1 && hi / lo < TARGET) {
    for (const c of out) {
      c.scale = lo * Math.pow(TARGET, (c.scale - lo) / (hi - lo))
    }
  }
  return out
}
