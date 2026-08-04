import { clamp, lerpHex, type ScenePalette } from '../core/palette'
import { HORIZON_PX, type OpticsState } from '../core/optics'

// The sky is NOT a vertical gradient. It is brightest and warmest toward the
// sun and deepest opposite it, with a pale band hugging the horizon where the
// sight-line passes through the most air. Four composited full-canvas layers:
//
//   1. vertical zenith→horizon ramp        (Rayleigh: the base colour)
//   2. anti-solar deepening      multiply  (least forward-scatter opposite the sun)
//   3. horizon pale band                   (long slant path = more scattering)
//   4. Mie aureole, centred on the sun  screen
//   5. twilight only: Earth's shadow + Belt of Venus, anti-solar
//
// Layer 4 is what the previous version was missing entirely: without a
// sun-centred brightening the sky is the same blue 20px from the disc as it is
// in the far corner, which is what made the sun read as a sticker.

const CANVAS_W = 1600
const CANVAS_H = 900

export function Sky({
  palette,
  bloomX,
  glare,
  optics,
  sunElevationDeg,
  haze,
  baseLayer = true,
  renderTwilight = true,
}: {
  palette: ScenePalette
  bloomX: number
  glare: number
  optics: OpticsState
  sunElevationDeg: number
  haze: number
  /**
   * False when the WebGL hybrid renderer already owns the base sky colour
   * field and its own (continuous, non-keyframed) aureole — this component
   * then draws only the extras it doesn't model: the anti-solar deepening
   * tint, the horizon haze band, and the twilight bands.
   */
  baseLayer?: boolean
  /**
   * False when three/TwilightSky.tsx already draws Earth's shadow + Belt of
   * Venus as real depth-tested geometry (scene3D mode) — avoids painting the
   * same bands twice.
   */
  renderTwilight?: boolean
}) {
  const { aureole, twilight } = optics
  const sunX = Math.round(bloomX * CANVAS_W)
  // Once the sun is down, sink the aureole centre below the ridge so the glow
  // reads as coming from BEHIND the mountains rather than from a hidden disc.
  const rawSunY = Math.round(
    clamp(0.48 - (sunElevationDeg / 90) * 0.42, 0.04, 1) * CANVAS_H,
  )
  const sunY = sunElevationDeg < 0 ? Math.max(rawSunY, 432 + 26) : rawSunY

  // Sub-horizon glow should be a wide low dome, not a half-disc.
  const belowHorizon = sunElevationDeg < 0
  const aureoleTransform = belowHorizon
    ? `matrix(1 0 0 0.62 0 ${sunY * 0.38})`
    : undefined

  const horizonTint = lerpHex('#e8eef5', palette.glowCore, glare * 0.7)
  const paleTop = 0.62 - haze * 0.16

  return (
    <>
      <defs>
        <linearGradient id="rtl-sky-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.sky[0]} />
          <stop offset="22%" stopColor={palette.sky[1]} />
          <stop offset="42%" stopColor={palette.sky[2]} />
          <stop offset="60%" stopColor={palette.sky[3]} />
          <stop offset="80%" stopColor={palette.sky[4]} />
          <stop offset="100%" stopColor={palette.sky[5]} />
        </linearGradient>

        {/* Multiply by white = identity, so stops run dark→white outward from
            the antisolar point. */}
        <radialGradient
          id="rtl-sky-antisun"
          gradientUnits="userSpaceOnUse"
          cx={Math.round(optics.antiSun.x)}
          cy={sunY}
          r={1150}
        >
          <stop offset="0%" stopColor={lerpHex('#b9c9e6', '#9fa8c4', glare)} />
          <stop offset="50%" stopColor={lerpHex('#dfe8f6', '#d3d6e4', glare)} />
          <stop offset="100%" stopColor="#ffffff" />
        </radialGradient>

        <linearGradient id="rtl-sky-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={horizonTint} stopOpacity="0" />
          <stop offset={`${paleTop * 100}%`} stopColor={horizonTint} stopOpacity="0" />
          <stop offset="78%" stopColor={horizonTint} stopOpacity={0.06 + haze * 0.1} />
          <stop offset="92%" stopColor={horizonTint} stopOpacity={0.14 + haze * 0.16} />
          <stop offset="100%" stopColor={horizonTint} stopOpacity={0.22 + haze * 0.2} />
        </linearGradient>

        {/* userSpaceOnUse is mandatory: the default objectBoundingBox on a 16:9
            rect would stretch this circular aureole 1.78x horizontally. */}
        <radialGradient
          id="rtl-sky-aureole"
          gradientUnits="userSpaceOnUse"
          cx={sunX}
          cy={sunY}
          r={Math.round(aureole.r)}
          fr={Math.round(aureole.fr)}
          gradientTransform={aureoleTransform}
        >
          <stop offset="0%" stopColor={palette.glowCore} stopOpacity={aureole.alpha} />
          <stop offset="11%" stopColor={palette.glowCore} stopOpacity={aureole.alpha * 0.68} />
          <stop offset="27%" stopColor={palette.glowEdge} stopOpacity={aureole.alpha * 0.4} />
          <stop offset="53%" stopColor={palette.glowEdge} stopOpacity={aureole.alpha * 0.17} />
          <stop offset="80%" stopColor={palette.glowEdge} stopOpacity={aureole.alpha * 0.05} />
          <stop offset="100%" stopColor={palette.glowEdge} stopOpacity="0" />
        </radialGradient>

        {twilight && (
          <>
            <linearGradient id="rtl-earth-shadow" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#37456b" stopOpacity={twilight.shadowOpacity} />
              <stop offset="62%" stopColor="#4a5a80" stopOpacity={twilight.shadowOpacity * 0.85} />
              <stop offset="88%" stopColor="#7c6f8e" stopOpacity={twilight.shadowOpacity * 0.35} />
              <stop offset="100%" stopColor="#7c6f8e" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="rtl-belt-venus" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#d99a9a" stopOpacity="0" />
              <stop offset="30%" stopColor="#eaa79f" stopOpacity={twilight.beltOpacity} />
              <stop offset="62%" stopColor="#eaa79f" stopOpacity={twilight.beltOpacity * 0.8} />
              <stop offset="100%" stopColor="#e0b0ac" stopOpacity="0" />
            </linearGradient>
            {/* Keeps both bands anti-solar: they fade out toward the sun's side. */}
            <linearGradient
              id="rtl-antisolar-mask"
              gradientUnits="userSpaceOnUse"
              x1={optics.antiSun.x - 720}
              y1="0"
              x2={optics.antiSun.x + 720}
              y2="0"
            >
              <stop offset="0%" stopColor="#000000" />
              <stop offset="50%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#000000" />
            </linearGradient>
            <mask id="rtl-antisolar">
              <rect width={CANVAS_W} height={CANVAS_H} fill="url(#rtl-antisolar-mask)" />
            </mask>
          </>
        )}
      </defs>

      {baseLayer && <rect width={CANVAS_W} height={CANVAS_H} fill="url(#rtl-sky-grad)" />}
      <rect
        width={CANVAS_W}
        height={CANVAS_H}
        fill="url(#rtl-sky-antisun)"
        style={{ mixBlendMode: 'multiply' as const }}
      />
      <rect width={CANVAS_W} height={CANVAS_H} fill="url(#rtl-sky-haze)" />

      {twilight && renderTwilight && (
        <g data-testid="twilight-bands" mask="url(#rtl-antisolar)">
          {/* Both rects used to extend down to y=702 (near the lake), but the
              opaque Mountains layer (drawn after Sky, silhouette reaching well
              above that) painted over almost the entire band every time —
              the bright base of each gradient (the "0%" stop, meant to sit
              right at the horizon) was hidden behind the ridge, leaving only
              the already-faded upper edge in the open sky. HORIZON_PX is this
              scene's ridgeline convention (see core/optics.ts) — capping the
              bands there instead keeps the bright base above the silhouette,
              where it's actually visible. */}
          <rect
            x="0"
            y={twilight.shadowTopY}
            width={CANVAS_W}
            height={Math.max(0, HORIZON_PX - twilight.shadowTopY)}
            fill="url(#rtl-earth-shadow)"
          />
          <rect
            x="0"
            y={twilight.beltTopY}
            width={CANVAS_W}
            height={Math.max(0, twilight.shadowTopY - twilight.beltTopY)}
            fill="url(#rtl-belt-venus)"
          />
        </g>
      )}

      {baseLayer && aureole.alpha > 0.02 && (
        <rect
          data-testid="horizon-bloom"
          width={CANVAS_W}
          height={CANVAS_H}
          fill="url(#rtl-sky-aureole)"
          style={{ mixBlendMode: 'screen' as const }}
        />
      )}
    </>
  )
}
