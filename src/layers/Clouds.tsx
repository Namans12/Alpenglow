import { lerpHex, shadeHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'
import type { CloudMix } from '../core/scene'

const rng = mulberry32(77)

const CIRRUS = Array.from({ length: 4 }, () => ({
  y: 60 + rng() * 170,
  w: 380 + rng() * 260,
  h: 5 + rng() * 4,
  duration: 170 + rng() * 60,
  delay: -rng() * 200,
}))

const CUMULUS = Array.from({ length: 6 }, () => ({
  y: 120 + rng() * 220,
  scale: 0.7 + rng() * 0.9,
  duration: 105 + rng() * 70,
  delay: -rng() * 160,
}))

const STRATUS = Array.from({ length: 3 }, () => ({
  y: 30 + rng() * 170,
  w: 950 + rng() * 400,
  h: 75 + rng() * 45,
  duration: 240 + rng() * 80,
  delay: -rng() * 280,
}))

function CumulusShape() {
  return (
    <g>
      <ellipse cx="0" cy="0" rx="95" ry="30" />
      <ellipse cx="-60" cy="10" rx="55" ry="22" />
      <ellipse cx="62" cy="8" rx="62" ry="24" />
      <ellipse cx="8" cy="-22" rx="52" ry="26" />
      <ellipse cx="-28" cy="-12" rx="40" ry="22" />
    </g>
  )
}

export function CloudSystem({
  clouds,
  wind,
  palette,
  glare = 0,
}: {
  clouds: CloudMix
  wind: number
  palette: ScenePalette
  /** Sun-near-horizon glare: lights cloud undersides gold at dawn/dusk. */
  glare?: number
}) {
  const { cirrus, cumulus, stratus } = clouds
  if (cirrus < 0.05 && cumulus < 0.05 && stratus < 0.05) return null
  // Wind compresses every drift duration: dead calm ≈ base, storm ≈ 1/2.3×.
  const speed = 0.45 + wind * 1.85
  const cumulusCount = Math.round(cumulus * CUMULUS.length)
  const stratusCount = Math.round(stratus * STRATUS.length)
  const topLight = shadeHex(
    lerpHex('#ffffff', palette.glow, 0.2),
    0.35 + 0.65 * palette.lightIntensity,
  )
  // At dawn/dusk the low sun lights cloud bellies gold — the poster moment.
  const baseShade = lerpHex(
    shadeHex(lerpHex(palette.haze, '#5a6478', 0.3), 0.3 + 0.7 * palette.lightIntensity),
    palette.glow,
    glare * 0.55,
  )
  return (
    <g data-testid="clouds">
      <defs>
        <linearGradient id="rtl-cumulus-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={topLight} />
          <stop offset="100%" stopColor={baseShade} />
        </linearGradient>
      </defs>

      {cirrus >= 0.05 && (
        <g fill={topLight} opacity={cirrus * 0.22}>
          {CIRRUS.map((c, i) => (
            <g
              key={i}
              className="rtl-drift"
              style={{
                animationDuration: `${c.duration / speed}s`,
                animationDelay: `${c.delay}s`,
              }}
            >
              <rect x="0" y={c.y} width={c.w} height={c.h} rx={c.h / 2} />
              <rect x={c.w * 0.3} y={c.y + c.h + 4} width={c.w * 0.55} height={c.h * 0.7} rx={c.h / 2} />
            </g>
          ))}
        </g>
      )}

      {cumulusCount > 0 && (
        <g fill="url(#rtl-cumulus-grad)" opacity={0.55 + cumulus * 0.35}>
          {CUMULUS.slice(0, cumulusCount).map((c, i) => (
            <g
              key={i}
              className="rtl-drift"
              style={{
                animationDuration: `${c.duration / speed}s`,
                animationDelay: `${c.delay}s`,
              }}
            >
              <g transform={`translate(0 ${c.y}) scale(${c.scale})`}>
                <CumulusShape />
              </g>
            </g>
          ))}
        </g>
      )}

      {stratus >= 0.05 && (
        <g data-testid="stratus">
          <defs>
            <linearGradient id="rtl-stratus-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={shadeHex(baseShade, 0.6)} stopOpacity="0.98" />
              <stop offset="65%" stopColor={shadeHex(baseShade, 0.7)} stopOpacity="0.75" />
              <stop offset="100%" stopColor={shadeHex(baseShade, 0.8)} stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* full-width deck pressing down on the scene */}
          <rect
            x="0"
            y="0"
            width="1600"
            height={140 + stratus * 130}
            fill="url(#rtl-stratus-grad)"
            opacity={stratus}
          />
          {/* ragged slabs drifting under the deck */}
          <g fill={shadeHex(baseShade, 0.72)} opacity={stratus * 0.85}>
            {STRATUS.slice(0, stratusCount).map((c, i) => (
              <g
                key={i}
                className="rtl-drift"
                style={{
                  animationDuration: `${c.duration / speed}s`,
                  animationDelay: `${c.delay}s`,
                }}
              >
                <rect x="0" y={c.y} width={c.w} height={c.h} rx={c.h / 2} />
                <rect x={c.w * 0.25} y={c.y + c.h * 0.7} width={c.w * 0.6} height={c.h * 0.6} rx={c.h * 0.3} />
              </g>
            ))}
          </g>
        </g>
      )}
    </g>
  )
}
