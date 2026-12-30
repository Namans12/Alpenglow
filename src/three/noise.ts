// A small deterministic 1D value-noise + fbm implementation, used wherever a
// 3D surface (terrain relief, ground relief) needs natural-looking bumps
// instead of a literal sine wave.
//
// A single sine (or even two summed sines at fixed frequencies, as
// terrainGeometry.ts used before this) is perfectly periodic — every ridge
// repeats the exact same bump shape at the exact same spacing, which reads
// as a machined, corrugated "curtain" rather than real rock relief. Layered
// value noise with a non-power-of-2 lacunarity between octaves has no
// repeating period across the sampled range, so ridgelines vary the way real
// terrain does: no two peaks share a silhouette.

/** Deterministic hash of (seed, integer lattice point) → a value in [-1, 1]. */
function hash1D(seed: number, i: number): number {
  const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453
  return (s - Math.floor(s)) * 2 - 1
}

/** Smoothstep-interpolated value noise between integer lattice points. */
export function valueNoise1D(seed: number, x: number): number {
  const i0 = Math.floor(x)
  const i1 = i0 + 1
  const t = x - i0
  const smooth = t * t * (3 - 2 * t)
  const a = hash1D(seed, i0)
  const b = hash1D(seed, i1)
  return a + (b - a) * smooth
}

/** Two-dimensional field, avoiding vertically correlated curtain folds. */
export function fbm2D(seed: number, x: number, y: number, octaves = 4): number {
  let sum = 0, weight = 1, total = 0
  for (let o = 0; o < octaves; o++) {
    const iy = Math.floor(y), fy = y - iy
    const blend = fy * fy * (3 - 2 * fy)
    const a = valueNoise1D(seed + iy * 157, x)
    const b = valueNoise1D(seed + (iy + 1) * 157, x)
    sum += (a + (b - a) * blend) * weight
    total += weight
    x *= 2.03; y *= 2.03; weight *= 0.48
  }
  return sum / total
}

/**
 * Fractal Brownian motion: several octaves of value noise at increasing
 * frequency and decreasing amplitude, normalised so the result stays in
 * roughly [-1, 1] regardless of octave count. `lacunarity` is deliberately
 * non-integer (2.15, not 2.0) — an exact power-of-two frequency ratio between
 * octaves can still line up into a visible repeat over a short span; an
 * irrational-ish ratio doesn't.
 */
export function fbm1D(
  seed: number,
  x: number,
  octaves = 4,
  lacunarity = 2.15,
  gain = 0.5,
): number {
  let total = 0
  let amplitude = 1
  let frequency = 1
  let maxAmplitude = 0
  for (let o = 0; o < octaves; o++) {
    total += valueNoise1D(seed + o * 101.3, x * frequency) * amplitude
    maxAmplitude += amplitude
    amplitude *= gain
    frequency *= lacunarity
  }
  return maxAmplitude > 0 ? total / maxAmplitude : 0
}
