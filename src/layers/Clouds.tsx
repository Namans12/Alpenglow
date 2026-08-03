import { clamp, lerpHex, shadeHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'
import type { CloudMix, LightingState } from '../core/scene'
import { buildCloudField, cirrusPath } from './cloudShapes'

// Three real decks, driven by the measured cloud_cover_low / _mid / _high
// fields rather than synthesised from one density. They are lit differently
// because they are made of different things at different altitudes:
//
//   HIGH  (cirrus, ice)      thin, translucent, GLOWS — light passes through.
//                            Still gold well after the low cloud has gone grey.
//   MID   (altocumulus)      rounded masses that genuinely shade themselves.
//   LOW   (stratus/Sc)       big, close, high contrast, occludes the ridge.
//
// The single most beautiful effect here, and the one that was missing, is the
// UNDERLIT BASE: when the sun is below the cloud base, it lights the bellies
// from beneath and they go orange, pink and magenta while the tops stay dull.

const CANVAS_W = 1600

// Built once at module load — deterministic, and free at render time.
const MID_FIELD = buildCloudField(4211, 10, {
  baseY: 210,
  baseSpread: 34,
  minR: 38,
  maxR: 76,
  minLobes: 3,
  maxLobes: 7,
})

const LOW_FIELD = buildCloudField(881, 8, {
  baseY: 300,
  baseSpread: 26,
  minR: 58,
  maxR: 120,
  minLobes: 4,
  maxLobes: 8,
})

const CIRRUS = (() => {
  const r = mulberry32(1601)
  return Array.from({ length: 7 }, (_, i) => {
    const w = 240 + r() * 380
    return {
      d: cirrusPath(r, w),
      w,
      // High cloud crowds the top of the frame and thins toward the horizon.
      y: 60 + r() * 200,
      scale: 0.6 + r() * 0.75,
      opacity: 0.4 + r() * 0.6,
      // Upper winds are faster, but distance makes them look slower.
      duration: 200 + r() * 120 + i * 18,
      delay: -r() * 260,
    }
  })
})()

export function CloudSystem({
  clouds,
  wind,
  palette,
  glare = 0,
  lighting,
  sunElevationDeg = 20,
  windDirX = 1,
}: {
  clouds: CloudMix
  wind: number
  palette: ScenePalette
  /** Sun-near-horizon glare: lights cloud undersides gold at dawn/dusk. */
  glare?: number
  lighting: LightingState
  sunElevationDeg?: number
  /** -1..1 drift direction; +1 drifts toward screen-right. */
  windDirX?: number
}) {
  const { cirrus, cumulus, stratus } = clouds
  if (cirrus < 0.05 && cumulus < 0.05 && stratus < 0.05) return null

  const speed = 0.45 + wind * 1.85
  const { warmth, night, keyX } = lighting
  const dir = windDirX >= 0 ? 1 : -1

  // Sunlit top. Thin cloud transmits light, thick cloud blocks it, so the top
  // colour tracks overall scene light.
  const topLight = shadeHex(
    lerpHex('#ffffff', palette.glowCore, 0.18),
    0.35 + 0.65 * palette.lightIntensity,
  )

  // Shadowed base: cool grey by day, and increasingly warm as the sun drops
  // below the cloud base and starts lighting the bellies.
  const underlit = clamp(1 - Math.abs(sunElevationDeg + 1) / 9, 0, 1)
  const baseShade = lerpHex(
    shadeHex(lerpHex(palette.haze, '#5a6478', 0.3), 0.3 + 0.7 * palette.lightIntensity),
    palette.glowEdge,
    clamp(glare * 0.5 + underlit * 0.75, 0, 0.9),
  )
  // The rim on the sun side of each mass.
  const rimColor = lerpHex(topLight, palette.glowCore, 0.35 + warmth * 0.5)

  const midCount = Math.round(cumulus * MID_FIELD.length)
  const lowCount = Math.round(stratus * LOW_FIELD.length)
  const cirrusCount = Math.round(cirrus * CIRRUS.length)

  // Far clouds go the colour of the sky — aerial perspective, applied per cloud.
  const hazeMix = (t: number) => 0.72 * Math.pow(1 - t, 1.15)

  const renderField = (
    field: typeof MID_FIELD,
    count: number,
    gradientId: string,
    laneSpeed: number,
    testId: string,
  ) => (
    <g data-testid={testId}>
      {field.slice(0, count).map((c, i) => (
        <g
          key={i}
          className="rtl-drift"
          style={{
            animationDuration: `${(c.duration / (speed * laneSpeed)).toFixed(0)}s`,
            animationDelay: `${c.delay.toFixed(0)}s`,
            animationDirection: dir > 0 ? 'normal' : 'reverse',
          }}
        >
          <g
            transform={
              `translate(${c.x.toFixed(0)} ${c.y.toFixed(0)}) ` +
              `scale(${(c.scale * c.flip).toFixed(3)} ${(c.scale * c.squashY).toFixed(3)}) ` +
              `skewX(${c.shearDeg.toFixed(1)})`
            }
            opacity={0.35 + 0.65 * c.t}
          >
            <path
              d={c.d}
              fill={`url(#${gradientId})`}
              // Far clouds dissolve toward the sky colour.
              opacity={1 - hazeMix(c.t) * 0.55}
            />
            {/* Rim light on the sun side — skipped for distant silhouettes.
                Blurred (see rtl-cloud-rim-blur) so it reads as a soft
                backlit glow instead of tracing every crease in the outline. */}
            {c.t > 0.35 && (
              <path
                d={c.d}
                fill="none"
                stroke={rimColor}
                strokeWidth={2.4}
                opacity={0.28 + warmth * 0.5}
                filter="url(#rtl-cloud-rim-blur)"
                transform={`translate(${(keyX * -4).toFixed(1)} -2)`}
              />
            )}
          </g>
        </g>
      ))}
    </g>
  )

  return (
    <g data-testid="clouds">
      <defs>
        {/* Softens the rim-light stroke below into a diffuse backlit glow.
            Stroking a cumulus path's full outline at a crisp 1.6px width
            traces every little lobe/crease in its bumpy silhouette — at
            partial cloud cover that read as scratchy line-art hatching
            across the puffs instead of a soft sunward highlight, breaking
            from the clean flat-gradient style every other shape here uses. */}
        <filter id="rtl-cloud-rim-blur" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        {/* Mid deck: lit top, shadowed base, underlit belly at low sun. */}
        <linearGradient id="rtl-cumulus-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={lerpHex(topLight, palette.glowCore, warmth * 0.3)} />
          <stop offset="55%" stopColor={topLight} />
          <stop offset="82%" stopColor={lerpHex(topLight, baseShade, 0.75)} />
          <stop offset="100%" stopColor={baseShade} />
        </linearGradient>

        {/* Low deck is closer, so darker and higher contrast. */}
        <linearGradient id="rtl-low-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={shadeHex(topLight, 0.82)} />
          <stop offset="48%" stopColor={shadeHex(topLight, 0.68)} />
          <stop offset="100%" stopColor={shadeHex(baseShade, 0.78)} />
        </linearGradient>

        <linearGradient id="rtl-stratus-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={shadeHex(baseShade, 0.6)} stopOpacity="0.98" />
          <stop offset="65%" stopColor={shadeHex(baseShade, 0.7)} stopOpacity="0.75" />
          <stop offset="100%" stopColor={shadeHex(baseShade, 0.8)} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* HIGH — ice cloud transmits light, so it glows rather than shading. */}
      {cirrusCount > 0 && (
        <g
          data-testid="cirrus"
          fill={lerpHex(topLight, palette.glowCore, warmth * 0.65)}
          opacity={cirrus * 0.3 * (1 - night * 0.5)}
        >
          {CIRRUS.slice(0, cirrusCount).map((c, i) => (
            <g
              key={i}
              className="rtl-drift"
              style={{
                animationDuration: `${(c.duration / speed).toFixed(0)}s`,
                animationDelay: `${c.delay.toFixed(0)}s`,
                animationDirection: dir > 0 ? 'normal' : 'reverse',
              }}
            >
              <g
                transform={`translate(0 ${c.y}) scale(${c.scale.toFixed(2)} 1)`}
                opacity={c.opacity}
              >
                <path d={c.d} />
              </g>
            </g>
          ))}
        </g>
      )}

      {/* Overcast deck pressing down on the scene. */}
      {stratus >= 0.45 && (
        <rect
          data-testid="stratus"
          x="0"
          y="0"
          width={CANVAS_W}
          height={140 + stratus * 130}
          fill="url(#rtl-stratus-grad)"
          opacity={stratus}
        />
      )}

      {/* MID — the workhorse layer. Drifts slower than the low deck: parallax. */}
      {midCount > 0 && renderField(MID_FIELD, midCount, 'rtl-cumulus-grad', 0.7, 'cumulus')}

      {/* LOW — closest, largest, fastest across the frame. */}
      {lowCount > 0 && renderField(LOW_FIELD, lowCount, 'rtl-low-grad', 1.35, 'lowcloud')}
    </g>
  )
}
