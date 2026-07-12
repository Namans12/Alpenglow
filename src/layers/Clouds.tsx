import { lerpHex, shadeHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'
import type { CloudMix, LightingState } from '../core/scene'

const rng = mulberry32(77)

/**
 * Cloud lanes drift at different heights and travel extents so the sky
 * breathes instead of marching in lockstep. Shapes are drawn as smooth
 * bezier masses (no exposed overlapping ellipses) with a lit top and a
 * softer, golden-hour-warmed underside.
 */

const CIRRUS = Array.from({ length: 4 }, (_, i) => ({
  y: 70 + rng() * 170,
  w: 360 + rng() * 280,
  duration: 180 + rng() * 70 + i * 20,
  delay: -rng() * 220,
  drift: 0.7 + rng() * 0.5,
}))

const CUMULUS = Array.from({ length: 6 }, (_, i) => ({
  y: 130 + rng() * 210,
  scale: 0.75 + rng() * 0.9,
  duration: 110 + rng() * 70 + i * 14,
  delay: -rng() * 170,
  // separate lanes: each cloud travels its own slice of sky
  lane: i,
}))

const STRATUS = Array.from({ length: 3 }, () => ({
  y: 30 + rng() * 170,
  w: 950 + rng() * 400,
  h: 75 + rng() * 45,
  duration: 240 + rng() * 80,
  delay: -rng() * 280,
}))

// A smooth, varied cumulus mass drawn as one bezier silhouette with a broad
// soft underside and an uneven top — fewer lobes, more variation.
function CumulusShape({ variant }: { variant: number }) {
  const paths = [
    'M-96 18 Q-128 22 -120 -2 Q-124 -28 -86 -22 Q-70 -44 -40 -30 Q-18 -52 6 -36 ' +
      'Q34 -50 52 -28 Q82 -34 80 -8 Q104 -4 92 20 Q40 30 0 26 Q-50 30 -96 18 Z',
    'M-90 20 Q-116 16 -104 -6 Q-110 -30 -76 -24 Q-56 -46 -30 -34 Q-6 -50 16 -34 ' +
      'Q44 -44 60 -20 Q86 -22 84 4 Q96 18 78 22 Q24 28 -8 26 Q-50 28 -90 20 Z',
    'M-100 14 Q-132 18 -118 -8 Q-120 -32 -82 -26 Q-66 -48 -36 -34 Q-12 -52 14 -38 ' +
      'Q40 -46 58 -24 Q88 -26 80 0 Q100 14 84 22 Q30 28 -4 26 Q-56 28 -100 14 Z',
  ]
  return <path d={paths[variant % paths.length]} />
}

// A tapered, feathery cirrus streak rather than a rounded bar.
function CirrusShape({ w }: { w: number }) {
  return (
    <path
      d={`M0 0 Q${w * 0.3} -4 ${w * 0.55} 0 Q${w * 0.8} 5 ${w} 0 Q${w * 0.82} 6 ${w * 0.5} 3 Q${w * 0.2} 6 0 0 Z`}
    />
  )
}

export function CloudSystem({
  clouds,
  wind,
  palette,
  glare = 0,
  lighting,
}: {
  clouds: CloudMix
  wind: number
  palette: ScenePalette
  /** Sun-near-horizon glare: lights cloud undersides gold at dawn/dusk. */
  glare?: number
  lighting: LightingState
}) {
  const { cirrus, cumulus, stratus } = clouds
  if (cirrus < 0.05 && cumulus < 0.05 && stratus < 0.05) return null
  const speed = 0.45 + wind * 1.85
  const cumulusCount = Math.round(cumulus * CUMULUS.length)
  const stratusCount = Math.round(stratus * STRATUS.length)

  const topLight = shadeHex(
    lerpHex('#ffffff', palette.glow, 0.18),
    0.35 + 0.65 * palette.lightIntensity,
  )
  // The low sun lights cloud bellies gold — the poster moment.
  const baseShade = lerpHex(
    shadeHex(lerpHex(palette.haze, '#5a6478', 0.3), 0.3 + 0.7 * palette.lightIntensity),
    palette.glow,
    glare * 0.55,
  )
  const { warmth } = lighting
  return (
    <g data-testid="clouds">
      <defs>
        <linearGradient id="rtl-cumulus-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={lerpHex(topLight, palette.glow, warmth * 0.25)} />
          <stop offset="62%" stopColor={topLight} />
          <stop offset="100%" stopColor={baseShade} />
        </linearGradient>
        <linearGradient id="rtl-stratus-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={shadeHex(baseShade, 0.6)} stopOpacity="0.98" />
          <stop offset="65%" stopColor={shadeHex(baseShade, 0.7)} stopOpacity="0.75" />
          <stop offset="100%" stopColor={shadeHex(baseShade, 0.8)} stopOpacity="0" />
        </linearGradient>
      </defs>

      {cirrus >= 0.05 && (
        <g fill={topLight} opacity={cirrus * 0.24}>
          {CIRRUS.map((c, i) => (
            <g
              key={i}
              className="rtl-drift"
              style={{
                animationDuration: `${c.duration / speed}s`,
                animationDelay: `${c.delay}s`,
              }}
            >
              <g transform={`translate(0 ${c.y})`}>
                <CirrusShape w={c.w} />
                <g transform={`translate(${c.w * 0.28} 10)`}>
                  <CirrusShape w={c.w * 0.6} />
                </g>
              </g>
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
                <CumulusShape variant={c.lane} />
              </g>
            </g>
          ))}
        </g>
      )}

      {stratus >= 0.05 && (
        <g data-testid="stratus">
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
                <path
                  d={`M0 ${c.y} Q${c.w * 0.25} ${c.y - 6} ${c.w * 0.5} ${c.y} Q${c.w * 0.75} ${c.y + 6} ${c.w} ${c.y} L${c.w} ${c.y + c.h} Q${c.w * 0.6} ${c.y + c.h + 8} ${c.w * 0.3} ${c.y + c.h} Z`}
                />
              </g>
            ))}
          </g>
        </g>
      )}
    </g>
  )
}
