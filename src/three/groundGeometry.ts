// Pure heightfield builder for the 3D ground/shore replacement of
// Meadow.tsx's flat single-fill polygon — the single biggest offender found
// in the post-hoc audit: a flat vector shape with a perfectly smooth curve
// boundary, sitting directly against the WebGL water it's supposed to meet.
//
// Real ground isn't flat either optically or physically: it recedes toward
// the viewer, which (under this scene's orthographic camera) is expressed as
// a Z tilt from the shoreline to the near edge of frame, not a screen-space
// change. That tilt is what gives the grass a real lit/shadowed gradient
// instead of one flat fill, exactly like terrainGeometry.ts did for the
// mountains. Kept GL-free and pure so it's unit-testable the same way.

import { fbm1D, fbm2D } from './noise'
import { toWorld } from './coords'

export interface GroundParams {
  /** Shoreline height (screen-space y, y-down) at a given x — see bankY(). */
  shoreY: (x: number) => number
  /** Bottom edge of the frame, screen-space y-down (typically 900). */
  bottomY: number
  columns: number
  rows: number
  /** Depth at the shoreline (furthest from camera). */
  farZ: number
  /** Depth at the bottom/near edge of frame (closest to camera). */
  nearZ: number
  reliefAmplitude: number
  seed: number
}

export interface GroundGrid {
  /** World-space xyz per vertex, already Y-flipped — see coords.ts. */
  positions: Float32Array
  indices: Uint32Array
  /** Per-vertex 0 (at the shoreline) .. 1 (at the near edge of frame). */
  rowT: Float32Array
  /** Physical-scale UVs (not 0..1 parametric) — see buildGroundGrid. */
  uvs: Float32Array
  columns: number
  rows: number
}

// Tile size in screen-space px a bump texture repeats at — physical, not
// parametric (0..1 across the whole mesh), so the texture reads as a
// consistent grass-blade scale regardless of how many columns/rows the mesh
// happens to have.
const UV_TILE = 70

export function buildGroundGrid(params: GroundParams): GroundGrid {
  const { shoreY, bottomY, columns, rows, farZ, nearZ, reliefAmplitude, seed } = params
  const positions = new Float32Array(columns * rows * 3)
  const rowT = new Float32Array(columns * rows)
  const uvs = new Float32Array(columns * rows * 2)

  let p = 0
  for (let c = 0; c < columns; c++) {
    const x = (c / Math.max(1, columns - 1)) * 1600
    const sy = shoreY(x)
    for (let r = 0; r < rows; r++) {
      const t = r / Math.max(1, rows - 1)
      const y = sy + t * (bottomY - sy)
      const baseZ = farZ + (nearZ - farZ) * t
      // No relief right at the shoreline seam (keeps the grass/water edge
      // clean); texture grows toward the viewer. Same fbm swap as
      // terrainGeometry.ts's ridges — two summed sines repeated identically
      // across the width; layered noise doesn't.
      const raw = fbm1D(seed, x * 0.02 + t * 2.5, 4)
      const noise = Math.sign(raw) * Math.pow(Math.abs(raw), 0.6) * 1.4
      const z = baseZ + reliefAmplitude * t * noise
      const [wx, wy, wz] = toWorld(x, y, z)
      positions[p * 3] = wx
      positions[p * 3 + 1] = wy
      positions[p * 3 + 2] = wz
      rowT[p] = t
      uvs[p * 2] = x / UV_TILE
      uvs[p * 2 + 1] = (y - sy) / UV_TILE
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

  return { positions, indices: Uint32Array.from(indices), rowT, uvs, columns, rows }
}

export interface RGB {
  r: number
  g: number
  b: number
}

/**
 * Patchy grass colour: blends two green tones via a cheap per-vertex hash
 * (not just rowT) so the ground reads as textured turf rather than a flat
 * fill or a smooth gradient — real grass has patch-to-patch variation that
 * has nothing to do with distance from camera. Snow (if any) whitens
 * uniformly over the top, heaviest away from the shoreline.
 */
export function groundColors(
  positions: Float32Array,
  rowT: Float32Array,
  opts: { base: RGB; patch: RGB; snow: RGB; snowCoverage: number; soil?: RGB },
): Float32Array {
  const out = new Float32Array(rowT.length * 3)
  for (let i = 0; i < rowT.length; i++) {
    const x = positions[i * 3]
    const y = positions[i * 3 + 1]
    const patchT = Math.max(0, Math.min(1, 0.5 + fbm2D(929, x * 0.013, y * 0.018, 4)))
    let r = opts.base.r + (opts.patch.r - opts.base.r) * patchT
    let g = opts.base.g + (opts.patch.g - opts.base.g) * patchT
    let b = opts.base.b + (opts.patch.b - opts.base.b) * patchT
    if (opts.soil) {
      const shore = Math.exp(-rowT[i] * 45) * 0.75
      const pathCenter = 265 + Math.sin(y * 0.018) * 10
      const path = y < 102 ? Math.exp(-Math.pow((x - pathCenter) / 14, 2)) * 0.6 : 0
      const soilT = Math.max(shore, path)
      r += (opts.soil.r - r) * soilT
      g += (opts.soil.g - g) * soilT
      b += (opts.soil.b - b) * soilT
    }
    const snowT = (0.75 + rowT[i] * 0.25) * opts.snowCoverage
    r += (opts.snow.r - r) * snowT
    g += (opts.snow.g - g) * snowT
    b += (opts.snow.b - b) * snowT
    out[i * 3] = r
    out[i * 3 + 1] = g
    out[i * 3 + 2] = b
  }
  return out
}
