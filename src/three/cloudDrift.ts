// Pure drift math for the cloud billboards — the original renderer placed
// puffs once and never moved them again, so a scene left running read as a
// photograph of clouds rather than weather. Real cloud decks at different
// altitudes drift at different rates (higher, thinner cirrus rides faster
// upper-level wind than a low stratus deck), so each layer gets its own
// amplitude/period rather than one drift applied uniformly to every puff.

import type { CloudPuff } from './cloudPlacement'

interface DriftParams {
  ampPx: number
  periodSec: number
}

const DRIFT_BY_LAYER: Record<CloudPuff['layer'], DriftParams> = {
  cirrus: { ampPx: 70, periodSec: 95 },
  cumulus: { ampPx: 45, periodSec: 150 },
  stratus: { ampPx: 25, periodSec: 220 },
}

/** Deterministic per-puff phase so puffs in the same layer don't drift in
 *  lockstep like one rigid painted deck sliding sideways. */
function hashPhase(x: number, y: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return (s - Math.floor(s)) * Math.PI * 2
}

/** Screen-space X offset (px) to add to a puff's authored position at a
 *  given elapsed time — sinusoidal, so it drifts back and forth rather than
 *  scrolling off in one direction (this scene has no concept of "past the
 *  edge of the world" to scroll into). */
export function cloudDriftX(
  puff: Pick<CloudPuff, 'x' | 'y' | 'layer'>,
  elapsedSec: number,
  windSpeed = 0.2,
  windDirX = 1,
): number {
  const { ampPx, periodSec } = DRIFT_BY_LAYER[puff.layer]
  const phase = hashPhase(puff.x, puff.y)
  // Calm air leaves a little thermal wandering; stronger wind both increases
  // the travel and shortens the apparent cycle. Direction is deliberately a
  // signed multiplier so the same seeded field reverses coherently when the
  // observed wind changes direction.
  const speed = 0.55 + Math.max(0, Math.min(1, windSpeed)) * 1.45
  const direction = windDirX < 0 ? -1 : 1
  return ampPx * speed * Math.sin((2 * Math.PI * elapsedSec * speed) / periodSec + phase) * direction
}
