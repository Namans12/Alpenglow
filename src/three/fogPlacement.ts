// Pure placement + drift math for the 3D fog banks — the 3D counterpart of
// layers/Lake.tsx's <Fog>, which paints two soft radial-gradient ellipses
// hugging the shoreline and drifting sideways via a CSS keyframe
// (rtl-fog-drift-kf: translateX -70px..70px, 34s ease-in-out alternate).
// Three.js has no stylesheet to hang that off, so drift is computed by hand
// each frame; this is a smooth sine approximation of the same back-and-forth
// motion, not a pixel-exact easing-curve port (same convention already used
// for precipitationFields.ts's lightning flash).

export interface FogBankDef {
  /** Screen-space X center (design canvas, 0..1600). */
  x: number
  /** Screen-space Y center (design canvas, 0..900) — near the shoreline. */
  y: number
  rx: number
  ry: number
  /** World Z depth — see TerrainForestCabinCanvas.tsx's depth conventions. */
  z: number
  /** Max sideways drift in screen-space px, matching the CSS keyframe's ±70px. */
  driftAmp: number
  /** Full back-and-forth period in seconds. */
  driftPeriod: number
  /** Radians — staggers banks so they don't drift in lockstep. */
  phase: number
}

export const FOG_BANKS: FogBankDef[] = [
  { x: 420, y: 706, rx: 620, ry: 42, z: 120, driftAmp: 70, driftPeriod: 34, phase: 0 },
  { x: 1150, y: 722, rx: 740, ry: 52, z: 150, driftAmp: 70, driftPeriod: 34, phase: Math.PI },
]

export function fogDriftX(bank: FogBankDef, elapsedSec: number): number {
  return bank.driftAmp * Math.sin((2 * Math.PI * elapsedSec) / bank.driftPeriod + bank.phase)
}
