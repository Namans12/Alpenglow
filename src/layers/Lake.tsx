import { clamp, lerpHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'
import type { Glitter } from '../core/scene'
import { FAR_RANGE_PATH, LAKE_Y, MID_RANGE_PATH } from './geometry'

const rng = mulberry32(2718)
const RIPPLES = Array.from({ length: 5 }, () => ({
  x: 120 + rng() * 1300,
  y: 725 + rng() * 140,
  rx: 90 + rng() * 160,
  delay: -rng() * 20,
}))

const GLITTER_ROWS = Array.from({ length: 10 }, (_, i) => i)

export function Lake({
  palette,
  glitter,
  wind,
}: {
  palette: ScenePalette
  glitter: Glitter | null
  wind: number
}) {
  const glitterX = glitter ? clamp(glitter.x, 0.12, 0.88) * 1600 : 0
  const glitterColor = glitter ? (glitter.warm ? palette.glow : '#dfe7f7') : '#ffffff'
  const rippleDuration = 26 - wind * 14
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
        <filter id="rtl-reflection-blur">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>

      <rect x="0" y={LAKE_Y} width="1600" height={900 - LAKE_Y} fill="url(#rtl-lake-grad)" />

      {/* mirrored, squashed mountain reflection */}
      <g clipPath="url(#rtl-lake-clip)">
        <g
          transform={`translate(0 ${LAKE_Y * 1.6}) scale(1 -0.6)`}
          filter="url(#rtl-reflection-blur)"
          opacity="0.3"
        >
          <path d={FAR_RANGE_PATH} fill={palette.ramp[0]} />
          <path d={MID_RANGE_PATH} fill={palette.ramp[2]} />
        </g>
      </g>

      {/* light column from the sun/moon */}
      {glitter && (
        <g data-testid="glitter" opacity={glitter.strength}>
          {GLITTER_ROWS.map((i) => (
            <rect
              key={i}
              x={glitterX - (13 + i * 3.5)}
              y={714 + i * 16}
              width={26 + i * 7}
              height="3"
              rx="1.5"
              fill={glitterColor}
              className="rtl-shimmer"
              style={{ animationDelay: `${(i % 5) * 0.4}s` }}
              opacity={1 - i * 0.06}
            />
          ))}
        </g>
      )}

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

      {/* shoreline glint */}
      <rect x="0" y={LAKE_Y - 2} width="1600" height="3" fill={palette.sky[3]} opacity="0.3" />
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
