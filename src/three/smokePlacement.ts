// Pure placement/timing for the cabin's chimney smoke — mirrors the
// convention established by precipitationFields.ts: a seeded field of
// per-puff timing offsets so puffs don't rise in lockstep, consumed by a
// separate R3F component (ChimneySmoke.tsx) that does the actual per-frame
// animation.

import { mulberry32 } from '../core/prng'

export interface SmokePuff {
  /** 0..1 phase offset within the rise cycle, so puffs don't rise in unison. */
  phase: number
  /** Relative rise-speed multiplier — real smoke doesn't drift at one rate. */
  speedMul: number
  swayAmp: number
  swayFreq: number
  swayPhase: number
  /** Relative size multiplier — smoke expands as it rises; puffs starting
   *  bigger/smaller than average keep a single rising column from reading
   *  as one shape copy-pasted upward. */
  sizeMul: number
}

export function buildSmokePuffs(seed: number, count = 5): SmokePuff[] {
  const rng = mulberry32(seed)
  return Array.from({ length: count }, () => ({
    phase: rng(),
    speedMul: 0.8 + rng() * 0.5,
    swayAmp: 4 + rng() * 6,
    swayFreq: 0.3 + rng() * 0.4,
    swayPhase: rng() * Math.PI * 2,
    sizeMul: 0.75 + rng() * 0.6,
  }))
}
