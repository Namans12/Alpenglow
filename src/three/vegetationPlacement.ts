// Pure seeded placement for the 3D ground cover — real grass blades and
// flowers, replacing the flat SVG overlay the 3D scene borrowed until now.
// "At random intervals" is the actual ask: clusters at uneven spacing, an
// uneven count within each cluster, and flowers scattered independently of
// the grass rather than one-per-tuft, so the meadow doesn't read as a grid.

import { mulberry32 } from '../core/prng'
import { bankY } from '../layers/geometry'

const CANVAS_W = 1600
const CANVAS_H = 900

// Matches CabinMesh.tsx/House.tsx's footprint with a margin, so grass and
// flowers never sprout through the cabin's walls or its ground shadow.
const CABIN_EXCLUDE = { x0: 220, x1: 570, y0: 680, y1: 900 }
function insideCabin(x: number, y: number): boolean {
  return x >= CABIN_EXCLUDE.x0 && x <= CABIN_EXCLUDE.x1 && y >= CABIN_EXCLUDE.y0 && y <= CABIN_EXCLUDE.y1
}

export interface GrassBlade {
  x: number
  y: number
  height: number
  halfWidth: number
  bendDeg: number
  colorJitter: number
  /** Small out-of-screen-plane twist (degrees) — every blade was otherwise
   *  perfectly coplanar with the camera, like a deck of flat cards facing
   *  the viewer dead-on; a slight twist foreshortens some blades narrower
   *  than others and catches light differently, at zero extra draw cost. */
  tiltDeg: number
}

// Uneven spacing on purpose — real growth clumps and gaps, not a grid.
const GRASS_CLUSTER_XS = [70, 180, 300, 430, 600, 700, 830, 980, 1080, 1220, 1360, 1480, 1560]

export function buildGrassField(seed: number, perCluster = 6): GrassBlade[] {
  const rng = mulberry32(seed)
  const out: GrassBlade[] = []
  for (const cx of GRASS_CLUSTER_XS) {
    const count = Math.max(2, Math.round(perCluster * (0.4 + rng() * 1.2)))
    for (let i = 0; i < count; i++) {
      const x = cx + (rng() - 0.5) * 170
      if (x < 4 || x > CANVAS_W - 4) continue
      const shoreY = bankY(x)
      const span = CANVAS_H - shoreY - 18
      if (span <= 0) continue
      const y = shoreY + 6 + rng() * span
      if (insideCabin(x, y)) continue
      out.push({
        x,
        y,
        height: 11 + rng() * 20,
        halfWidth: 0.8 + rng() * 1.3,
        bendDeg: (rng() - 0.5) * 34,
        colorJitter: rng(),
        tiltDeg: (rng() - 0.5) * 50,
      })
    }
  }
  return out
}

export interface FlowerInstance {
  x: number
  y: number
  species: 0 | 1
  colorIndex: number
  scale: number
  rotDeg: number
}

/**
 * Independent of the grass placement above — flowers scattered sparsely
 * across the same ground band rather than attached one-per-tuft, so they
 * read as growing wild at random intervals instead of planted in rows.
 */
export function buildFlowerField(seed: number, count = 34, colorCount = 4): FlowerInstance[] {
  const rng = mulberry32(seed)
  const out: FlowerInstance[] = []
  let guard = 0
  while (out.length < count && guard < count * 6) {
    guard++
    const x = 10 + rng() * (CANVAS_W - 20)
    const shoreY = bankY(x)
    const span = CANVAS_H - shoreY - 40
    if (span <= 0) continue
    const y = shoreY + 22 + rng() * span
    if (insideCabin(x, y)) continue
    out.push({
      x,
      y,
      species: rng() < 0.5 ? 0 : 1,
      colorIndex: Math.floor(rng() * colorCount),
      scale: 0.75 + rng() * 0.65,
      rotDeg: rng() * 360,
    })
  }
  return out
}
