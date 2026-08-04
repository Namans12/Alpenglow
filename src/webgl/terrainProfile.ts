// Builds a per-column "reflection profile" from the SAME ridge geometry the
// SVG mountain layers draw, so the WebGL water reflects the actual mountains
// and cabin instead of a fake procedural sine-wave ridge.
//
// The terrain in this scene is a flat 2D screen-print illustration, not a 3D
// world — there is no real depth for a ray to intersect. So rather than
// ray-tracing terrain in the water shader (which would need the actual SVG
// silhouettes re-expressed as 3D geometry, defeating the point of keeping
// WebGL and SVG cleanly separated), the reflection is done the way the
// original SVG Lake did it: a screen-space MIRROR about the waterline. This
// module supplies what that mirror needs — at each x, where the sky/terrain
// boundary sits (ridgeY) and what color to show below it — computed once
// from the real path data in geometry.ts.
//
// Every function here is pure and needs no GL context, so the geometry math
// is fully unit-testable independent of the shader/canvas plumbing.

export interface Vec2 {
  x: number
  y: number
}

/**
 * Parses an SVG path built only from M/L commands (straight polylines, as
 * used by every ridge path in layers/geometry.ts) into its vertex list.
 * Curve commands are not supported — the ridge paths never use them.
 */
export function parsePolylineVertices(pathD: string): Vec2[] {
  const nums = pathD.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? []
  const verts: Vec2[] = []
  for (let i = 0; i + 1 < nums.length; i += 2) {
    verts.push({ x: nums[i], y: nums[i + 1] })
  }
  return verts
}

/**
 * Keeps only the vertices that form the actual silhouette ridge, dropping the
 * trailing pair that closes the shape down to the waterline (every ridge path
 * ends "... L<x> <lakeY> L0 <lakeY> Z" to fill the polygon below the ridge —
 * those two points are not part of the skyline).
 */
export function ridgeVertices(pathD: string, lakeY: number): Vec2[] {
  const verts = parsePolylineVertices(pathD)
  const ridge = verts.filter((v) => v.y < lakeY)
  return ridge.length >= 2 ? ridge : verts
}

/** Linearly interpolated y at `x` along a polyline; clamps outside its range. */
export function sampleY(vertices: Vec2[], x: number): number {
  if (vertices.length === 0) return 0
  if (x <= vertices[0].x) return vertices[0].y
  const last = vertices[vertices.length - 1]
  if (x >= last.x) return last.y
  for (let i = 1; i < vertices.length; i++) {
    if (x <= vertices[i].x) {
      const a = vertices[i - 1]
      const b = vertices[i]
      const t = b.x === a.x ? 0 : (x - a.x) / (b.x - a.x)
      return a.y + (b.y - a.y) * t
    }
  }
  return last.y
}

export interface RGB {
  r: number
  g: number
  b: number
}

export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16)
  return { r: ((n >> 16) & 0xff) / 255, g: ((n >> 8) & 0xff) / 255, b: (n & 0xff) / 255 }
}

function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t }
}

export interface TerrainLayer {
  /** Ridge vertices, furthest-back layer first. */
  vertices: Vec2[]
  color: RGB
}

export interface CabinPatch {
  x0: number
  x1: number
  wallColor: RGB
  roofColor: RGB
  /** Roof occupies the top fraction of the patch, wall the rest. */
  roofFraction: number
  glowColor: RGB
  /** 0..1 window-light intensity; 0 when unlit. */
  glow: number
}

export interface ForestTree {
  /** Trunk base, screen space (y-down) — matches TreeInstance from
   *  layers/treeShapes.ts. */
  x: number
  y: number
  height: number
  halfWidth: number
  snag: boolean
}

/**
 * The nearest thing to the shoreline that isn't the cabin: at any column a
 * tree canopy covers, its own reflection is what the water directly shows
 * there, regardless of whether a farther mountain silhouette happens to
 * reach higher on screen — the same reasoning CabinPatch already applies,
 * just for the whole scattered treeline instead of one rectangle. Columns
 * with no canopy return null, leaving the mountain-layer boundary computed
 * above untouched so real gaps between stands still show the ridge behind
 * them, instead of a solid green wall with no breaks.
 */
export function forestCanopyTopAt(trees: ForestTree[], x: number): number | null {
  let top: number | null = null
  for (const t of trees) {
    if (t.snag) continue
    if (x < t.x - t.halfWidth || x > t.x + t.halfWidth) continue
    const canopyTop = t.y - t.height
    if (top === null || canopyTop < top) top = canopyTop
  }
  return top
}

export interface ForestPatch {
  trees: ForestTree[]
  color: RGB
}

export interface TerrainProfileSample {
  /** 0..1 across the canvas width. */
  u: number
  /** 0..1, sky/terrain boundary — screen y (also 0..1, 0 at top) above this is open sky. */
  ridgeV: number
  color: RGB
}

/**
 * Builds N evenly spaced samples of the combined terrain silhouette and its
 * approximate reflected color. Layers are supplied back-to-front (matching
 * SVG paint order); at each x, the boundary is whichever layer reaches
 * highest (painter's algorithm), and the fill color blends toward the
 * frontmost layer that actually covers that point.
 */
export function buildTerrainProfile(
  layers: TerrainLayer[],
  opts: {
    canvasWidth: number
    canvasHeight: number
    lakeY: number
    samples: number
    cabin?: CabinPatch
    forest?: ForestPatch
  },
): TerrainProfileSample[] {
  const { canvasWidth, canvasHeight, lakeY, samples, cabin, forest } = opts
  const out: TerrainProfileSample[] = []

  for (let i = 0; i < samples; i++) {
    const x = (i / Math.max(1, samples - 1)) * canvasWidth
    let ridgeY = lakeY
    let color: RGB = layers.length ? layers[0].color : { r: 0.1, g: 0.12, b: 0.16 }

    // Front-to-back so the frontmost (last) layer that reaches above the
    // current best boundary wins both the boundary and the fill color —
    // exactly mirroring SVG paint order (later layers occlude earlier ones).
    for (const layer of layers) {
      const y = sampleY(layer.vertices, x)
      if (y <= ridgeY) {
        ridgeY = y
        color = layer.color
      }
    }

    if (forest) {
      const canopyTop = forestCanopyTopAt(forest.trees, x)
      if (canopyTop !== null) {
        ridgeY = canopyTop
        color = forest.color
      }
    }

    if (cabin && x >= cabin.x0 && x <= cabin.x1) {
      // The cabin is a near-shore prop standing in front of whatever terrain
      // is behind it — it OWNS its reflection column outright rather than
      // competing on height with a mountain that happens to be taller. (A
      // conditional "only if taller" check here would let a tall distant
      // peak win over the much lower, much closer cabin, which is backwards:
      // the cabin is what actually occludes that sightline in the real scene.)
      const cabinHeight = 90
      const cabinRidge = lakeY - cabinHeight
      ridgeY = cabinRidge
      // Sampled once per column at the cabin's silhouette line: close enough
      // for a wave-blurred reflection without rasterizing the actual
      // roof/wall geometry.
      color = lerpRgb(cabin.roofColor, cabin.wallColor, 1 - cabin.roofFraction)
      color = lerpRgb(color, cabin.glowColor, cabin.glow * 0.6)
    }

    out.push({ u: x / canvasWidth, ridgeV: ridgeY / canvasHeight, color })
  }

  return out
}

/**
 * Packs samples into an RGBA Float32 buffer (r,g,b,ridgeV per texel) for
 * upload as a 1D texture.
 *
 * `TerrainProfileSample.ridgeV` is a plain y-down screen fraction (0 = top),
 * matching every other geometry value in this module and in geometry.ts —
 * deliberately kept shader-convention-agnostic so this file stays pure,
 * ordinary coordinate math. The shader's fullscreen-triangle vertex trick
 * produces a y-UP UV space (1 = top of frame) and compares this value
 * directly against its own y-up `mirroredV`, so the flip has to happen
 * somewhere; doing it right here, at the GPU-upload boundary, is the only
 * place that should know about it.
 */
export function packTerrainProfile(samples: TerrainProfileSample[]): Float32Array {
  const buf = new Float32Array(samples.length * 4)
  samples.forEach((s, i) => {
    buf[i * 4 + 0] = s.color.r
    buf[i * 4 + 1] = s.color.g
    buf[i * 4 + 2] = s.color.b
    buf[i * 4 + 3] = 1 - s.ridgeV
  })
  return buf
}
