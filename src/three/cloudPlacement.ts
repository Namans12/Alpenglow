// Pure placement generators for the 3D cloud billboards — the real-depth
// replacement for Clouds.tsx's flat painted bezier silhouettes.
//
// The whole point of moving clouds into the Three.js scene is depth: a real
// world-space Z per puff lets the GPU depth-test the moon against them
// automatically (sometimes in front of a cumulus puff, sometimes showing
// through a gap) instead of a fixed SVG paint order that can only ever put
// clouds uniformly in front of or behind the moon. Kept GL-free and pure so
// the placement math is unit-testable, matching every other 3D module here.

import { mulberry32 } from '../core/prng'

export interface CloudPuff {
  /** Screen-space position (0..1600 / 0..900), same convention as geometry.ts. */
  x: number
  y: number
  /** World-space depth offset — see coords.ts. More negative is further away. */
  z: number
  scale: number
  opacity: number
  layer: 'cirrus' | 'cumulus' | 'stratus'
}

const CUMULUS_Y_RANGE: [number, number] = [90, 260]
const CIRRUS_Y_RANGE: [number, number] = [40, 140]
const STRATUS_Y_RANGE: [number, number] = [140, 220]

/** Puffy mid-level clouds: clustered soft lobes, real depth variety within a band. */
export function buildCumulusField(intensity: number, seed: number): CloudPuff[] {
  if (intensity <= 0.02) return []
  const r = mulberry32(seed)
  const clusterCount = Math.round(2 + intensity * 9)
  const puffs: CloudPuff[] = []
  for (let i = 0; i < clusterCount; i++) {
    const cx = r() * 1600
    const cy = CUMULUS_Y_RANGE[0] + r() * (CUMULUS_Y_RANGE[1] - CUMULUS_Y_RANGE[0])
    // -320..-160, plus the ±10 per-puff jitter below: -330..-150 overall —
    // stays clear of stratus's -100..-130 band even at the extremes.
    const cz = -320 + r() * 160
    // One density shaped mass per cluster. Stacking several full cloud
    // billboards here repeated the same round silhouette and produced the
    // conspicuous row of cotton balls visible in the previous renderer.
    puffs.push({
      x: cx,
      y: cy,
      z: cz,
      scale: 155 + r() * 80,
      opacity: 0.68 + r() * 0.20,
      layer: 'cumulus',
    })
  }
  return puffs
}

/** High thin streaks — furthest layer (nearest the moon's own depth), faint. */
export function buildCirrusField(intensity: number, seed: number): CloudPuff[] {
  if (intensity <= 0.02) return []
  const r = mulberry32(seed)
  const count = Math.round(intensity * 8)
  const puffs: CloudPuff[] = []
  for (let i = 0; i < count; i++) {
    puffs.push({
      x: r() * 1600,
      y: CIRRUS_Y_RANGE[0] + r() * (CIRRUS_Y_RANGE[1] - CIRRUS_Y_RANGE[0]),
      z: -360 - r() * 30,
      scale: 140 + r() * 160,
      opacity: 0.12 + r() * 0.18,
      layer: 'cirrus',
    })
  }
  return puffs
}

/** Flat overcast deck — nearest cloud layer, widest coverage. */
export function buildStratusField(intensity: number, seed: number): CloudPuff[] {
  if (intensity <= 0.05) return []
  const r = mulberry32(seed)
  const count = Math.round(4 + intensity * 6)
  const puffs: CloudPuff[] = []
  for (let i = 0; i < count; i++) {
    puffs.push({
      x: (i / count) * 1600 + (r() - 0.5) * 120,
      y: STRATUS_Y_RANGE[0] + r() * (STRATUS_Y_RANGE[1] - STRATUS_Y_RANGE[0]),
      z: -100 - r() * 30,
      scale: 220 + r() * 140,
      opacity: (0.35 + intensity * 0.4) * (0.7 + r() * 0.3),
      layer: 'stratus',
    })
  }
  return puffs
}
