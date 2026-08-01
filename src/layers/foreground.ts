import { mulberry32 } from '../core/prng'

// A cropped foreground pine bough for corner framing — shot from beneath, as
// if the camera were looking up past a branch into the scene.
//
// The previous version drew a thick uniform band with evenly-spaced identical
// triangles standing straight up off it, which reads as a comb or a row of
// shark teeth rather than foliage. Real conifer needles grow in radiating
// TUFTS at intervals along a branch that tapers from thick (near the trunk)
// to thin (at the tip), and each tuft fans several unequal needles in a
// bundle rather than one wide triangle.

export interface Bough {
  /** Tapered branch silhouette, one filled path. */
  branch: string
  /** One fan of needles per tuft, each its own filled path. */
  tufts: string[]
}

/**
 * Build one bough along a gentle downward curve from `(0, 0)` (the woody base,
 * nearest the unseen trunk) to `(length, drop)` (the tip). `mirror` flips the
 * whole thing horizontally, so the same generator serves either corner.
 */
export function buildBough(
  seed: number,
  length: number,
  drop: number,
  mirror: 1 | -1 = 1,
): Bough {
  const r = mulberry32(seed)

  // Centerline: a shallow curve, sagging slightly under its own weight.
  const midDrop = drop * (0.42 + r() * 0.16)
  const cx1 = length * 0.32,
    cy1 = midDrop * 0.7
  const cx2 = length * 0.7,
    cy2 = midDrop * 1.08

  const at = (t: number): [number, number] => {
    const u = 1 - t
    const x = u * u * u * 0 + 3 * u * u * t * cx1 + 3 * u * t * t * cx2 + t * t * t * length
    const y = u * u * u * 0 + 3 * u * u * t * cy1 + 3 * u * t * t * cy2 + t * t * t * drop
    return [x, y]
  }
  const tangentAngle = (t: number): number => {
    const [x0, y0] = at(Math.max(0, t - 0.02))
    const [x1, y1] = at(Math.min(1, t + 0.02))
    return Math.atan2(y1 - y0, x1 - x0)
  }

  // Tapered branch: thick at the base, thin at the tip, built as a ribbon
  // offset perpendicular to the centerline rather than a fixed-width band.
  const steps = 10
  const top: Array<[number, number]> = []
  const bottom: Array<[number, number]> = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const [x, y] = at(t)
    const angle = tangentAngle(t)
    const half = (length * 0.028) * (1 - t) ** 1.4 + length * 0.006
    const nx = Math.sin(angle) * half
    const ny = -Math.cos(angle) * half
    top.push([x + nx, y + ny])
    bottom.push([x - nx, y - ny])
  }
  const branch =
    `M ${top.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ')} ` +
    `L ${bottom
      .slice()
      .reverse()
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' L ')} Z`

  // Needle tufts at irregular intervals — denser near the tip, as real
  // boughs are, with a gap near the (unseen) trunk end.
  const tuftCount = 5 + Math.floor(r() * 3)
  const tufts: string[] = []
  for (let i = 0; i < tuftCount; i++) {
    const t = 0.28 + (i / (tuftCount - 1)) * 0.68 + (r() - 0.5) * 0.05
    const [px, py] = at(t)
    const angle = tangentAngle(t)
    const scale = 0.55 + t * 0.75

    // Each tuft is a fan of unequal needles, biased outward/forward from the
    // branch rather than standing perpendicular to it — a fanned bundle,
    // not a single wide triangle.
    const needleCount = 5 + Math.floor(r() * 4)
    const spread = 1.05 + r() * 0.6
    const baseR = length * 0.018 * scale
    let d = ''
    for (let n = 0; n < needleCount; n++) {
      const nt = needleCount === 1 ? 0.5 : n / (needleCount - 1)
      const needleAngle = angle + (nt - 0.5) * spread + Math.PI * 0.08
      const needleLen = length * (0.075 + r() * 0.05) * scale
      const needleHalf = length * 0.006 * scale
      const tipX = px + Math.cos(needleAngle) * needleLen
      const tipY = py + Math.sin(needleAngle) * needleLen
      const baseAngle = needleAngle + Math.PI / 2
      const b1x = px + Math.cos(baseAngle) * needleHalf
      const b1y = py + Math.sin(baseAngle) * needleHalf
      const b2x = px - Math.cos(baseAngle) * needleHalf
      const b2y = py - Math.sin(baseAngle) * needleHalf
      d += `M ${b1x.toFixed(1)},${b1y.toFixed(1)} L ${tipX.toFixed(1)},${tipY.toFixed(1)} L ${b2x.toFixed(1)},${b2y.toFixed(1)} Z `
    }
    // A small woody knuckle where the tuft meets the branch.
    d += `M ${px.toFixed(1)},${py.toFixed(1)} m ${-baseR.toFixed(1)},0 ` +
      `a ${baseR.toFixed(1)},${baseR.toFixed(1)} 0 1,0 ${(baseR * 2).toFixed(1)},0 ` +
      `a ${baseR.toFixed(1)},${baseR.toFixed(1)} 0 1,0 ${(-baseR * 2).toFixed(1)},0 Z`
    tufts.push(d)
  }

  if (mirror === -1) {
    const flip = (d: string) =>
      d.replace(/(-?\d+\.?\d*),(-?\d+\.?\d*)/g, (_, x, y) => `${(-Number(x)).toFixed(1)},${y}`)
    return { branch: flip(branch), tufts: tufts.map(flip) }
  }
  return { branch, tufts }
}
