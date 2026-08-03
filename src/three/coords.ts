// The 2D scene (geometry.ts, treeShapes.ts, House.tsx) is authored entirely in
// SVG's y-down pixel space over a fixed 1600×900 canvas. Three.js's default
// camera/world convention is y-up. Rather than re-author any of that data,
// every 3D module flips Y exactly once at this single boundary function —
// the same "flip once at the JS→GPU boundary" discipline established for the
// WebGL sky/water hybrid (see webgl/sceneUniforms.ts) — so the pure geometry
// data everywhere else stays in ordinary, shared screen-space terms.

export const CANVAS_W = 1600
export const CANVAS_H = 900

/**
 * Converts an authored screen-space (x, y) — same convention as
 * layers/geometry.ts — into Three.js world space. `z` is an out-of-plane
 * depth: larger values sit closer to an orthographic camera looking down -Z,
 * used both for parallax ordering between depth planes (far range behind mid
 * range behind the cabin, exactly matching the old SVG paint order) and, on
 * the terrain mesh, for real rock relief that catches directional light.
 */
export function toWorld(screenX: number, screenY: number, z = 0): [number, number, number] {
  return [screenX, CANVAS_H - screenY, z]
}
