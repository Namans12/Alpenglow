// Pure seed generation + timing helpers for the 3D precipitation system —
// the biggest weather-accuracy gap the 3D scene had: it could show a
// beautifully lit forest during a real thunderstorm with no rain, snow, or
// lightning at all, while the SVG path (layers/WeatherLayer.tsx) had all of
// it. Mirrors that file's phase-specific design (rain/drizzle/snow/hail all
// look and move differently — this is not one particle system reused with a
// different colour).

import { mulberry32 } from '../core/prng'

export const CANVAS_W = 1600
export const CANVAS_H = 900

export interface RainDrop {
  x: number
  /** 0..1 phase offset within the fall cycle, so drops don't fall in lockstep. */
  phase: number
  /** Relative fall-speed multiplier — real rain doesn't fall in unison. */
  speedMul: number
  len: number
}

export function buildRainField(seed: number, count = 160): RainDrop[] {
  const rng = mulberry32(seed)
  return Array.from({ length: count }, () => ({
    x: rng() * CANVAS_W,
    phase: rng(),
    speedMul: 0.75 + rng() * 0.5,
    len: 0.7 + rng() * 0.6,
  }))
}

export interface SnowFlake {
  x: number
  phase: number
  speedMul: number
  r: number
  swayAmp: number
  swayFreq: number
  swayPhase: number
}

export function buildSnowField(seed: number, count = 90): SnowFlake[] {
  const rng = mulberry32(seed)
  return Array.from({ length: count }, () => ({
    x: rng() * CANVAS_W,
    phase: rng(),
    // Big flakes tumble slowly, small ones drift faster relative to size —
    // real snow falls at wildly varying speeds, not a uniform rate.
    speedMul: 0.35 + rng() * 1.3,
    r: 1.3 + rng() * 2.6,
    swayAmp: 10 + rng() * 26,
    swayFreq: 0.4 + rng() * 0.5,
    swayPhase: rng() * Math.PI * 2,
  }))
}

export interface HailStone {
  x: number
  phase: number
  speedMul: number
  r: number
}

export function buildHailField(seed: number, count = 40): HailStone[] {
  const rng = mulberry32(seed)
  return Array.from({ length: count }, () => ({
    x: rng() * CANVAS_W,
    phase: rng(),
    speedMul: 0.85 + rng() * 0.3,
    r: 2 + rng() * 2,
  }))
}

/**
 * A single flash-then-decay pulse near the end of each cycle, evaluated from
 * elapsed time rather than a CSS keyframe — Three.js has no stylesheet to
 * hang an animation off, so storm flicker has to be computed by hand. Not a
 * pixel-exact port of rtl.css's rtl-lightning-kf, just the same shape (long
 * dark stretch, a sharp bright spike, a dimmer second flicker, back to dark).
 * `phaseOffset` staggers multiple bolts within the same storm so they don't
 * all flash in unison.
 */
export function lightningFlashOpacity(elapsedSec: number, cycleSec: number, phaseOffset = 0): number {
  const t = (((elapsedSec + phaseOffset) % cycleSec) + cycleSec) % cycleSec
  const flashStart = cycleSec * 0.94
  if (t < flashStart) return 0
  const u = (t - flashStart) / (cycleSec - flashStart) // 0..1 across the flash window
  if (u < 0.12) return (u / 0.12) * 0.9
  if (u < 0.3) return 0.9 - ((u - 0.12) / 0.18) * 0.75
  if (u < 0.42) return 0.15 + ((u - 0.3) / 0.12) * 0.5
  if (u < 0.6) return 0.65 * (1 - (u - 0.42) / 0.18)
  return 0
}
