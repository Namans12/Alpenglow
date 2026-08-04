// Pure heightfield builder for the 3D terrain replacement of Mountains.tsx.
//
// The old SVG mountains were flat single-fill cutouts with painted-on facet
// polygons standing in for shading — the actual complaint that started this
// work. A real heightfield mesh gives every ridge genuine surface relief, so
// a real directional light produces real facets and gullies instead of a
// hand-picked polygon reused at every sun angle.
//
// Kept GL-free and fully pure so the geometry math is unit-testable exactly
// like webgl/terrainProfile.ts already is — only the consuming R3F component
// needs a real context.

import { fbm1D } from './noise'
import { sampleY, type Vec2 } from '../webgl/terrainProfile'
import { toWorld } from './coords'

export interface HeightfieldParams {
  /** Ridge-line vertices in authored screen space (see ridgeVertices()). */
  ridge: Vec2[]
  lakeY: number
  columns: number
  rows: number
  /** Depth placement — larger sits closer to the camera. */
  baseZ: number
  /** How far the crest relief bulges toward/away from baseZ. */
  reliefAmplitude: number
  seed: number
}

export interface HeightfieldGrid {
  /** World-space xyz per vertex, already Y-flipped — see coords.ts. */
  positions: Float32Array
  indices: Uint32Array
  /** Per-vertex 0 (at the ridge crest) .. 1 (at the lake edge). */
  rowT: Float32Array
  columns: number
  rows: number
}

/**
 * Builds a column-major grid of (columns × rows) vertices between a range's
 * ridge line and the lake surface, with pseudo-random rock relief that tapers
 * to a flat plane at the waterline (so adjacent depth planes meet cleanly
 * along a consistent baseZ rather than showing a seam).
 */
export function buildHeightfieldGrid(params: HeightfieldParams): HeightfieldGrid {
  const { ridge, lakeY, columns, rows, baseZ, reliefAmplitude, seed } = params
  const positions = new Float32Array(columns * rows * 3)
  const rowT = new Float32Array(columns * rows)

  let p = 0
  for (let c = 0; c < columns; c++) {
    const x = (c / Math.max(1, columns - 1)) * 1600
    const ridgeY = sampleY(ridge, x)
    for (let r = 0; r < rows; r++) {
      const t = r / Math.max(1, rows - 1)
      const y = ridgeY + t * (lakeY - ridgeY)
      // Relief is strongest right at the crest and tapers to a flat plane at
      // the waterline — real ridgelines carry the deepest facets along their
      // spine, not down at the shore.
      const taper = Math.pow(1 - t, 1.6)
      // 4 octaves of fbm instead of two summed sine waves — a sine (even two
      // summed at fixed frequencies) is perfectly periodic, so every ridge
      // repeated the exact same bump shape at the exact same spacing and
      // read as a machined, corrugated "curtain" rather than real rock. The
      // old version was also a pure function of x alone (only its amplitude
      // varied by row, via taper), so every column was one perfectly
      // straight vertical streak from crest to base; nudging the sample
      // point slightly by t breaks that up without decorrelating adjacent
      // rows enough to look glitchy.
      // Smoothed value noise rarely swings near its theoretical ±1 bound the
      // way a sine wave reliably does every cycle — its typical excursions
      // are much gentler, which read as almost no relief at all next to the
      // old sine version. A contrast boost (push values outward, preserving
      // sign) restores comparable visual roughness without losing the
      // non-periodic shape that fixed the "curtain fold" repeat.
      const raw = fbm1D(seed, x * 0.018 + t * 2.5, 4)
      const ridgedNoise = Math.sign(raw) * Math.pow(Math.abs(raw), 0.6) * 1.4
      const z = baseZ + reliefAmplitude * taper * ridgedNoise
      const [wx, wy, wz] = toWorld(x, y, z)
      positions[p * 3] = wx
      positions[p * 3 + 1] = wy
      positions[p * 3 + 2] = wz
      rowT[p] = t
      p++
    }
  }

  const indices: number[] = []
  for (let c = 0; c < columns - 1; c++) {
    for (let r = 0; r < rows - 1; r++) {
      const a = c * rows + r
      const b = (c + 1) * rows + r
      const c2 = c * rows + r + 1
      const d = (c + 1) * rows + r + 1
      indices.push(a, b, c2, b, d, c2)
    }
  }

  return { positions, indices: Uint32Array.from(indices), rowT, columns, rows }
}

export interface RGB {
  r: number
  g: number
  b: number
}

/**
 * Blends a rock base color toward a snow color near the ridge crest
 * (rowT close to 0), scaled by real snow coverage — snow settles on upper
 * slopes first as the freezing level rises, never uniformly across a face.
 *
 * An optional alpenglow tint layers on top, the same way real last-light does:
 * only the crest band down to `litFraction` catches it, tapering to zero at
 * that line, scaled by `strength` (core/optics.ts's direct+indirect combined).
 * This was previously computed by optics.ts and never actually painted
 * anywhere — layers/Mountains.tsx never consumed it — so this is the first
 * renderer to use it, not a port of an existing SVG effect.
 */
export function heightfieldColors(
  rowT: Float32Array,
  opts: {
    rock: RGB
    snow: RGB
    snowCoverage: number
    alpenglow?: { color: RGB; strength: number; litFraction: number }
  },
): Float32Array {
  const out = new Float32Array(rowT.length * 3)
  const glow = opts.alpenglow
  for (let i = 0; i < rowT.length; i++) {
    const t = rowT[i]
    const snowBand = Math.max(0, Math.min(1, (0.4 - t) / 0.4)) * opts.snowCoverage
    let r = opts.rock.r + (opts.snow.r - opts.rock.r) * snowBand
    let g = opts.rock.g + (opts.snow.g - opts.rock.g) * snowBand
    let b = opts.rock.b + (opts.snow.b - opts.rock.b) * snowBand
    if (glow && glow.litFraction > 0) {
      const glowBand = Math.max(0, Math.min(1, (glow.litFraction - t) / glow.litFraction)) * glow.strength
      r += (glow.color.r - r) * glowBand
      g += (glow.color.g - g) * glowBand
      b += (glow.color.b - b) * glowBand
    }
    out[i * 3] = r
    out[i * 3 + 1] = g
    out[i * 3 + 2] = b
  }
  return out
}
