// The carp of a garden pond. Each swims its own slow, uneven loop; places are metres on the
// water, x to the right of the eye and z away from it.
export const KOI = 7
const hash = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }
const LOOPS = [{ x: -3.5, z: 10.9, rx: 1.75, rz: 0.95 }, { x: -3.1, z: 14.6, rx: 1.6, rz: 0.7 }]

function at(i: number, t: number): [number, number] {
  const loop = LOOPS[i % 7 < 4 ? 0 : 1], way = hash(i, 1) < 0.35 ? -1 : 1, size = 0.55 + 0.45 * hash(i, 2)
  // The angle never runs backwards, but the fish loiters in places and hurries through others.
  const a = way * (t * (0.028 + 0.022 * hash(i, 3)) + 0.55 * Math.sin(t * 0.023 + i)) + hash(i, 4) * 6.283
  return [loop.x + loop.rx * size * Math.cos(a) + 0.28 * Math.sin(a * 2.7 + i * 2), loop.z + loop.rz * size * Math.sin(a) + 0.16 * Math.sin(a * 3.3 + i)]
}
/** Where a fish is after `t` seconds: x, z, the way it points in radians, and how hard its tail beats, 0..1. */
export function koiAt(i: number, t: number): [x: number, z: number, heading: number, effort: number] {
  const [x, z] = at(i, t), [x1, z1] = at(i, t + 0.4)
  return [x, z, Math.atan2(z1 - z, x1 - x), Math.min(1, Math.hypot(x1 - x, z1 - z) / 0.4 / 0.12)]
}
