import { mulberry32 } from '../core/prng'

// Generative conifer silhouettes.
//
// The previous forest repeated ONE three-polygon symbol for every tree, so a
// whole treeline was the same shape at different scales — the reason the
// forest read as a repeating tile rather than a wood.
//
// Real stands vary along axes that are all cheap to encode: height spans ~3x
// within one stand, crown width/taper varies independently of height, tiers
// are asymmetric left-to-right, lower branches die off, some trees lean, and
// a few are dead snags. Trees also compete for light, so they CLUSTER with
// genuine gaps rather than spacing themselves evenly.

export interface TreeInstance {
  /** Silhouette path in local units, trunk base at (0, 0). */
  d: string
  x: number
  y: number
  scale: number
  /** Degrees; conifers lean slightly, usually away from prevailing wind. */
  lean: number
  /** Depth 0..1 — 1 is nearest. Drives colour and detail. */
  t: number
  /** Dead standing trunk: no foliage, breaks up the canopy line. */
  snag: boolean
  /** This tree's actual height/crown radius — kept alongside the flattened
   *  2D `d` silhouette so a 3D consumer (three/ForestInstances.tsx) can build
   *  real cone geometry from the same placement without re-deriving it. */
  height: number
  halfWidth: number
}

/**
 * One conifer, built tier by tier down each side independently so the left and
 * right profiles never match. Returns a polygon point list.
 */
export function coniferPath(
  r: () => number,
  height: number,
  halfWidth: number,
): string {
  const tiers = 4 + Math.floor(r() * 4)
  const pts: Array<[number, number]> = []

  // Slight apex offset — a perfectly centred tip reads as a symbol.
  const apexX = (r() - 0.5) * halfWidth * 0.18
  pts.push([apexX, -height])

  // How fast the crown widens toward the base. Low values give a narrow spire,
  // high values a squat fir; this is independent of height, which is what
  // makes a stand look mixed.
  const taper = 0.7 + r() * 0.75

  const side = (dir: 1 | -1): Array<[number, number]> => {
    const out: Array<[number, number]> = []
    // Lower branches die off in shade — start the crown partway down.
    const skipLow = r() < 0.28 ? 1 : 0
    for (let i = skipLow; i < tiers; i++) {
      const f = (i + 1) / tiers
      const y = -height * (1 - f) - height * 0.04
      const w = halfWidth * Math.pow(f, taper) * (0.78 + r() * 0.5)
      // A missing branch on one side only — very common, very effective.
      const missing = r() < 0.12
      const reach = missing ? w * 0.45 : w
      out.push([dir * reach, y + (r() - 0.5) * height * 0.03])
      // The notch back toward the trunk that makes a conifer read as tiered.
      out.push([dir * reach * (0.32 + r() * 0.24), y + height * (0.03 + r() * 0.04)])
    }
    return out
  }

  const left = side(-1)
  const right = side(1)

  // Down the left, across the base, back up the right.
  pts.push(...left)
  const trunkW = halfWidth * (0.05 + r() * 0.05)
  pts.push([-trunkW, 0], [trunkW, 0])
  pts.push(...right.reverse())

  return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
}

/** A bare dead trunk with a few stubs — punctuation in the canopy line. */
export function snagPath(r: () => number, height: number): string {
  const w = 1.4 + r() * 1.2
  const pts: Array<[number, number]> = [[-w * 0.5, -height]]
  const stubs = 2 + Math.floor(r() * 3)
  for (let i = 0; i < stubs; i++) {
    const f = (i + 1) / (stubs + 1)
    const y = -height * (1 - f)
    const dir = r() < 0.5 ? -1 : 1
    const reach = height * (0.05 + r() * 0.09)
    pts.push([dir * reach, y - height * 0.02], [dir * w, y])
  }
  pts.push([-w, 0], [w, 0], [w * 0.5, -height])
  return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
}

/**
 * Build one depth row of trees.
 *
 * Placement is clustered: trees compete for light and water, so they gather in
 * groups with real gaps between. Even spacing is the clearest tell of a
 * generated forest.
 */
export function buildTreeRow(
  seed: number,
  opts: {
    clusters: number[]
    perCluster: number
    baseY: number
    ySpread: number
    height: number
    heightVar: number
    widthRatio: number
    depth: number
    snagChance?: number
    jitter?: number
  },
): TreeInstance[] {
  const {
    clusters,
    perCluster,
    baseY,
    ySpread,
    height,
    heightVar,
    widthRatio,
    depth,
    snagChance = 0.05,
    jitter = 150,
  } = opts
  const out: TreeInstance[] = []
  let n = 0

  for (const cx of clusters) {
    // Cluster density varies too — some groves are thick, some sparse.
    const rc = mulberry32((Math.imul(seed, 40503) + Math.imul(cx, 7919)) | 0)
    const count = Math.max(1, Math.round(perCluster * (0.5 + rc() * 1.1)))
    for (let k = 0; k < count; k++) {
      const r = mulberry32((Math.imul(seed, 2654435761) + Math.imul(n++, 0x9e3779b1)) | 0)
      // ~3x height range inside one stand.
      const h = height * (1 - heightVar / 2 + r() * heightVar)
      const hw = h * widthRatio * (0.7 + r() * 0.7)
      const snag = r() < snagChance
      out.push({
        d: snag ? snagPath(r, h * 0.8) : coniferPath(r, h, hw),
        x: cx + (r() - 0.5) * jitter,
        y: baseY + r() * ySpread,
        scale: 1,
        lean: (r() - 0.5) * 7,
        t: depth,
        snag,
        height: h,
        halfWidth: hw,
      })
    }
  }
  // Painter's order: further-back trees drawn first.
  return out.sort((a, b) => a.y - b.y)
}
