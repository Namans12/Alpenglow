import { mulberry32 } from '../core/prng'
import type { OpticsState } from '../core/optics'
import type { ScenePalette } from '../core/palette'
import { FAR_RANGE_PATH } from './geometry'

// Crepuscular rays. Physically these are parallel shafts of sunlit haze seen in
// perspective, so on screen they radiate from the sun and WIDEN with distance
// from it — the triangle geometry gives that for free.
//
// They need three things at once, which is why the trigger is a bell curve
// rather than a threshold: a light source low enough, a scattering medium
// (haze/humidity), and something to cast the shadows. A clear sky has no
// blockers and an overcast sky has no gaps; both produce nothing.
//
// This group sits between Sun and Mountains so the terrain occludes the rays
// naturally, and the far range is also punched out of the mask so nothing
// glows through a peak.

const RAYS = (() => {
  const rng = mulberry32(4801)
  const out: Array<{ angle: number; halfWidthDeg: number; length: number; opacity: number }> = []
  let angle = -100
  while (angle < 100) {
    const halfWidthDeg = 0.9 + rng() * 3.4
    out.push({
      angle,
      halfWidthDeg,
      length: 900 + rng() * 700,
      opacity: 0.3 + rng() * 0.7,
    })
    // Uneven gaps, and occasionally a close pair — real cloud gaps do this.
    angle += rng() < 0.22 ? 1.5 + rng() * 1.5 : 9 + rng() * 16
  }
  return out
})()

export function GodRays({
  optics,
  palette,
  sunX,
  sunY,
}: {
  optics: OpticsState
  palette: ScenePalette
  /** Sun position in canvas px. */
  sunX: number
  sunY: number
}) {
  const strength = optics.godray
  if (strength < 0.03) return null

  // Peak group opacity of 0.28 — anything above ~0.35 reads as a filter.
  const groupOpacity = strength * 0.28
  const maxLength = 1600

  return (
    <g data-testid="godrays" pointerEvents="none" aria-hidden="true">
      <defs>
        <radialGradient
          id="rtl-godray-fade"
          gradientUnits="userSpaceOnUse"
          cx={sunX}
          cy={sunY}
          r={maxLength}
        >
          <stop offset="0%" stopColor={palette.glowCore} stopOpacity="0" />
          <stop offset="7%" stopColor={palette.glowCore} stopOpacity="0.62" />
          <stop offset="34%" stopColor={palette.glowCore} stopOpacity="0.34" />
          <stop offset="66%" stopColor={palette.glowEdge} stopOpacity="0.13" />
          <stop offset="100%" stopColor={palette.glowEdge} stopOpacity="0" />
        </radialGradient>

        <mask id="rtl-godray-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="900">
          <rect width="1600" height="900" fill="#ffffff" />
          {/* Rays must not survive below the ridgeline. */}
          <path d={FAR_RANGE_PATH} fill="#000000" />
        </mask>
      </defs>

      <g
        mask="url(#rtl-godray-mask)"
        opacity={groupOpacity}
        style={{ mixBlendMode: 'screen' as const }}
      >
        <g transform={`translate(${sunX.toFixed(1)} ${sunY.toFixed(1)})`}>
          <g className="rtl-godrays">
            {RAYS.map((ray, i) => {
              const halfW = ray.length * Math.tan((ray.halfWidthDeg * Math.PI) / 180)
              // Angles are measured from straight down, so rays fan downward
              // across the scene the way real shafts do.
              return (
                <polygon
                  key={i}
                  points={`0,0 ${(-halfW).toFixed(1)},${ray.length.toFixed(0)} ${halfW.toFixed(1)},${ray.length.toFixed(0)}`}
                  transform={`rotate(${ray.angle.toFixed(1)})`}
                  fill="url(#rtl-godray-fade)"
                  opacity={ray.opacity}
                />
              )
            })}
          </g>
        </g>
      </g>
    </g>
  )
}
