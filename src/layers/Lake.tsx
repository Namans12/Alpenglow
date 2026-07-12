import { clamp, lerpHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'
import type { Glitter, LightingState } from '../core/scene'
import { FAR_RANGE_PATH, LAKE_Y, MID_RANGE_PATH } from './geometry'

const rng = mulberry32(2718)

/**
 * Broken reflection: the mirrored ranges are clipped into horizontal bands
 * whose gaps widen toward the viewer, so the reflection fragments instead
 * of reading as one translucent polygon. Bands are rects (the mirrored
 * ranges themselves stay as two paths).
 */
const REFLECTION_BANDS = Array.from({ length: 14 }, (_, i) => {
  const t = i / 13
  // Bands narrow and gaps widen as we approach the near shore.
  const h = 9 - t * 5
  const gap = 3 + t * 6
  return { y: LAKE_Y + 4 + i * (h + gap), h }
})

// Drifting surface ripples — kept as low-contrast ellipses.
const RIPPLES = Array.from({ length: 6 }, () => ({
  x: 120 + rng() * 1300,
  y: 728 + rng() * 150,
  rx: 110 + rng() * 180,
  delay: -rng() * 20,
}))

// Glitter dashes: irregular seeded widths and a perspective spread that
// widens toward the viewer. Ten shimmer elements (kept stable for tests).
const GLITTER_ROWS = Array.from({ length: 10 }, (_, i) => {
  const t = i / 9
  return {
    y: 712 + i * 17,
    halfWidth: 13 + i * 4.2 + rng() * 4,
    xJitter: (rng() - 0.5) * (6 + t * 18),
    opacity: 1 - i * 0.07,
    delay: (i % 5) * 0.45,
  }
})

export function Lake({
  palette,
  glitter,
  wind,
  lighting,
}: {
  palette: ScenePalette
  glitter: Glitter | null
  wind: number
  lighting: LightingState
}) {
  const glitterX = glitter ? clamp(glitter.x, 0.12, 0.88) * 1600 : 0
  const glitterColor = glitter ? (glitter.warm ? palette.glow : '#dfe7f7') : '#ffffff'
  const rippleDuration = 26 - wind * 14
  const { warmth, night } = lighting

  // Sky-color horizontal bands sampled from the gradient, giving the surface
  // tonal variation independent of the reflection.
  const skyBand = (stop: string, y: number, h: number, o: number) => (
    <rect x="0" y={y} width="1600" height={h} fill={stop} opacity={o} />
  )

  return (
    <g data-testid="lake">
      <defs>
        <linearGradient id="rtl-lake-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={lerpHex(palette.sky[3], palette.ramp[5], 0.3)} />
          <stop offset="45%" stopColor={lerpHex(palette.sky[1], palette.ramp[5], 0.55)} />
          <stop offset="100%" stopColor={palette.ramp[5]} />
        </linearGradient>
        <clipPath id="rtl-lake-clip">
          <rect x="0" y={LAKE_Y} width="1600" height={900 - LAKE_Y} />
        </clipPath>
        <clipPath id="rtl-reflection-bands">
          {REFLECTION_BANDS.map((b, i) => (
            <rect key={i} x="0" y={b.y} width="1600" height={b.h} />
          ))}
        </clipPath>
        <filter id="rtl-reflection-blur" x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <linearGradient id="rtl-shore-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.ramp[5]} stopOpacity="0.55" />
          <stop offset="100%" stopColor={palette.ramp[5]} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* base water */}
      <rect x="0" y={LAKE_Y} width="1600" height={900 - LAKE_Y} fill="url(#rtl-lake-grad)" />

      {/* mirrored, fragmented mountain reflection */}
      <g clipPath="url(#rtl-lake-clip)">
        <g clipPath="url(#rtl-reflection-bands)">
          <g
            transform={`translate(0 ${LAKE_Y * 1.6}) scale(1 -0.6)`}
            filter="url(#rtl-reflection-blur)"
            opacity="0.32"
          >
            <path d={FAR_RANGE_PATH} fill={palette.ramp[0]} />
            <path d={MID_RANGE_PATH} fill={palette.ramp[2]} />
          </g>
        </g>

        {/* sky-color surface bands layered over the reflection */}
        {skyBand(lerpHex(palette.sky[2], palette.ramp[5], 0.4), LAKE_Y + 6, 14, 0.18)}
        {skyBand(lerpHex(palette.sky[3], palette.ramp[5], 0.3), LAKE_Y + 40, 18, 0.12)}
        {skyBand(palette.ramp[5], LAKE_Y + 96, 26, 0.22)}
      </g>

      {/* dark near-shore reflection beneath the treeline */}
      <rect
        x="0"
        y={LAKE_Y - 6}
        width="1600"
        height="34"
        fill="url(#rtl-shore-shade)"
        opacity={0.7 + night * 0.3}
      />

      {/* light column from the sun/moon */}
      {glitter && (
        <g data-testid="glitter" opacity={glitter.strength}>
          {GLITTER_ROWS.map((g, i) => (
            <rect
              key={i}
              x={glitterX - g.halfWidth + g.xJitter}
              y={g.y}
              width={g.halfWidth * 2}
              height="3"
              rx="1.5"
              fill={glitterColor}
              className="rtl-shimmer"
              style={{ animationDelay: `${g.delay}s` }}
              opacity={g.opacity}
            />
          ))}
        </g>
      )}

      {/* dock reflection — faint posts echoing the dock above */}
      <g opacity="0.28" clipPath="url(#rtl-lake-clip)">
        {[648, 726, 804].map((px, i) => (
          <rect
            key={i}
            x={px}
            y={LAKE_Y + 2}
            width={4}
            height={26 + i * 4}
            fill={lerpHex(palette.ramp[5], '#000000', 0.4)}
          />
        ))}
      </g>

      {/* drifting ripples */}
      <g fill="#ffffff">
        {RIPPLES.map((r, i) => (
          <ellipse
            key={i}
            cx={r.x}
            cy={r.y}
            rx={r.rx}
            ry="2"
            opacity={0.05 + (i % 3) * 0.02}
            className="rtl-ripple"
            style={{
              animationDuration: `${rippleDuration + (i % 3) * 4}s`,
              animationDelay: `${r.delay}s`,
            }}
          />
        ))}
      </g>

      {/* shoreline glint catching the sky, warmed at golden hour */}
      <rect
        x="0"
        y={LAKE_Y - 2}
        width="1600"
        height="3"
        fill={lerpHex(palette.sky[3], palette.glow, warmth * 0.5)}
        opacity="0.32"
      />
    </g>
  )
}

export function Fog({ amount, palette }: { amount: number; palette: ScenePalette }) {
  if (amount < 0.05) return null
  return (
    <g data-testid="fog" opacity={amount * 0.5}>
      <defs>
        <radialGradient id="rtl-fog-grad">
          <stop offset="0%" stopColor={lerpHex('#ffffff', palette.haze, 0.35)} stopOpacity="0.8" />
          <stop offset="100%" stopColor={lerpHex('#ffffff', palette.haze, 0.35)} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="420" cy={LAKE_Y + 6} rx="620" ry="42" fill="url(#rtl-fog-grad)" className="rtl-fog-drift" />
      <ellipse
        cx="1150"
        cy={LAKE_Y + 22}
        rx="740"
        ry="52"
        fill="url(#rtl-fog-grad)"
        className="rtl-fog-drift"
        style={{ animationDelay: '-14s', animationDirection: 'reverse' }}
      />
    </g>
  )
}
