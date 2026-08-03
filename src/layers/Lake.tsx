import { clamp, lerpHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'
import type { Glitter, LightingState } from '../core/scene'
import type { WeatherState } from '../core/weather'
import { FAR_RANGE_PATH, LAKE_Y, MID_RANGE_PATH } from './geometry'

const rng = mulberry32(2718)
const CANVAS_W = 1600
const WATER_H = 900 - LAKE_Y

// Water reads as water because of four cues, in order of importance:
//
//  1. FRESNEL. At grazing angles — the far shore, near the horizon — the
//     surface reflects ~88% and is essentially a mirror of the sky. Looking
//     steeply down at the near shore it reflects ~8% and you see the dark body
//     colour of the water instead. This vertical value ramp is what the
//     previous version lacked, and it is why the lake read as a flat blue
//     rectangle no matter what else was drawn on it.
//  2. A reflection that is BROKEN and DISTORTED, never a clean mirror, with
//     the distortion growing toward the viewer.
//  3. The specular glitter column, whose WIDTH is set by surface roughness.
//  4. Horizontal streak structure everywhere.

/** Fresnel reflectance for water vs. screen depth (0 = far shore, 1 = near). */
export function fresnelAt(depth: number): number {
  // Schlick-ish curve fitted to ~88% at the far shore and ~8% at the near one.
  return 0.08 + 0.8 * Math.pow(1 - depth, 2.4)
}

/**
 * Cox–Munk: mean-square wave-facet slope grows linearly with wind speed, and
 * the glitter path widens with it. Glassy water gives a tight brilliant
 * mirrored sun; a stiff breeze smears it into a long dim shimmering road.
 */
export function glitterWidth(windMs: number): number {
  const sigma = Math.sqrt(0.003 + 0.00512 * windMs)
  return 29 + 2628 * sigma
}

// Reflection slices: bands narrow and gaps widen toward the viewer, so the
// reflection fragments instead of reading as one translucent polygon.
const SLICES = Array.from({ length: 18 }, (_, i) => {
  const t = i / 17
  const h = 10 - t * 5.5
  const gap = 2.5 + t * 7
  return {
    y: LAKE_Y + 3 + i * (h + gap),
    h,
    depth: t,
    // Displacement grows toward the viewer: near waves subtend a bigger angle.
    amplitude: 1.2 + t * 7,
    duration: 5.5 + rng() * 5,
    delay: -rng() * 10,
  }
}).filter((s) => s.y < 900)

const GLITTER_ROWS = Array.from({ length: 14 }, (_, i) => {
  const t = i / 13
  return {
    t,
    y: LAKE_Y + 8 + t * (WATER_H - 30),
    xJitter: (rng() - 0.5) * 0.9,
    widthScale: 0.35 + t * 0.9,
    opacity: 1 - t * 0.5,
    delay: -rng() * 6,
    duration: 2.2 + rng() * 2.6,
  }
})

// Long-period surface streaks — the low-contrast horizontal structure that
// makes a surface read as liquid even with reflection and glitter removed.
const STREAKS = Array.from({ length: 16 }, () => {
  const t = rng()
  return {
    y: LAKE_Y + 10 + t * (WATER_H - 20),
    x: rng() * CANVAS_W,
    w: 90 + rng() * 320,
    depth: t,
    opacity: 0.03 + rng() * 0.05,
    duration: 18 + rng() * 22,
    delay: -rng() * 30,
  }
})

export function Lake({
  palette,
  glitter,
  wind,
  lighting,
  weather,
  windowsLit = false,
  renderWater = true,
}: {
  palette: ScenePalette
  glitter: Glitter | null
  wind: number
  lighting: LightingState
  weather: WeatherState
  /** Cabin windows lay long vertical smears across still water at night. */
  windowsLit?: boolean
  /**
   * False when the WebGL hybrid renderer owns the water's base fill,
   * Fresnel gradient, terrain reflection and sun glitter. This component
   * then draws only the parts WebGL doesn't model: whitecap texture, rain
   * response, the shore-shade/glint seam dressing, and cabin light smears.
   */
  renderWater?: boolean
}) {
  const { warmth, night } = lighting
  const rain = weather.rainIntensity
  const fog = weather.fogDensity ?? 0

  // The wind channel is normalised sqrt(kmh/70); recover m/s for Cox–Munk.
  const windMs = (70 * wind * wind) / 3.6
  const choppy = clamp(windMs / 8, 0, 1)

  // The reflected sky is the LOW sky behind the viewer, not the zenith.
  // Sampling the zenith stop here is the classic error that makes lakes come
  // out too dark at midday and too bright at sunset.
  const reflectedSky = palette.sky[4]
  const bodyColor = palette.ramp[5]

  // Rain turns the surface matte: the reflection collapses toward body colour.
  const reflectionStrength = clamp((1 - rain * 0.85) * (1 - fog * 0.6), 0, 1)

  const glitterX = glitter ? clamp(glitter.x, 0.1, 0.9) * CANVAS_W : 0
  const glitterColor = glitter ? (glitter.warm ? palette.glowCore : '#dfe7f7') : '#ffffff'
  const baseWidth = glitterWidth(windMs)
  // Energy is conserved: a broader path is a dimmer one.
  const glitterBrightness = glitter
    ? clamp(glitter.strength * (180 / baseWidth), 0, 1) * reflectionStrength
    : 0

  const whitecaps = windMs > 3.4 && rain < 0.5

  return (
    <g data-testid="lake">
      <defs>
        {/* Fresnel ramp: mirror at the far shore, dark body colour near. */}
        <linearGradient id="rtl-lake-grad" x1="0" y1="0" x2="0" y2="1">
          {[0, 0.18, 0.4, 0.65, 1].map((d) => (
            <stop
              key={d}
              offset={`${d * 100}%`}
              stopColor={lerpHex(bodyColor, reflectedSky, fresnelAt(d))}
            />
          ))}
        </linearGradient>

        <clipPath id="rtl-lake-clip">
          <rect x="0" y={LAKE_Y} width={CANVAS_W} height={WATER_H} />
        </clipPath>

        {SLICES.map((s, i) => (
          <clipPath key={i} id={`rtl-slice-${i}`}>
            <rect x="-200" y={s.y} width={CANVAS_W + 400} height={s.h} />
          </clipPath>
        ))}

        <linearGradient id="rtl-shore-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={bodyColor} stopOpacity="0.55" />
          <stop offset="100%" stopColor={bodyColor} stopOpacity="0" />
        </linearGradient>

        {glitter && (
          <linearGradient id="rtl-glitter-fade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={glitterColor} stopOpacity="0" />
            <stop offset="50%" stopColor={glitterColor} stopOpacity="1" />
            <stop offset="100%" stopColor={glitterColor} stopOpacity="0" />
          </linearGradient>
        )}
      </defs>

      {/* base water */}
      {renderWater && (
        <rect x="0" y={LAKE_Y} width={CANVAS_W} height={WATER_H} fill="url(#rtl-lake-grad)" />
      )}

      {/* Broken, wobbling terrain reflection. Each slice drifts horizontally on
          its own phase — that independent motion kills the "mirrored polygon"
          look far more effectively than any amount of blur. */}
      {renderWater && reflectionStrength > 0.05 && (
        <g data-testid="reflection" opacity={0.42 * reflectionStrength}>
          {SLICES.map((s, i) => (
            <g key={i} clipPath={`url(#rtl-slice-${i})`}>
              <g
                className="rtl-wobble"
                style={{
                  ['--rtl-amp' as string]: `${(s.amplitude * (0.35 + choppy)).toFixed(1)}px`,
                  animationDuration: `${s.duration.toFixed(1)}s`,
                  animationDelay: `${s.delay.toFixed(1)}s`,
                }}
              >
                {/* Mirror about the waterline, compressed vertically. */}
                <g transform={`translate(0 ${LAKE_Y * 1.62}) scale(1 -0.62)`}>
                  <path
                    d={FAR_RANGE_PATH}
                    fill={lerpHex(palette.ramp[0], bodyColor, 0.45 + s.depth * 0.3)}
                  />
                  <path
                    d={MID_RANGE_PATH}
                    fill={lerpHex(palette.ramp[2], bodyColor, 0.4 + s.depth * 0.3)}
                  />
                </g>
              </g>
            </g>
          ))}
        </g>
      )}

      {/* long-period surface streaks */}
      {renderWater && (
        <g clipPath="url(#rtl-lake-clip)">
          {STREAKS.map((s, i) => (
            <rect
              key={i}
              x={s.x}
              y={s.y}
              width={s.w}
              height={1.5 + s.depth * 2}
              rx={1}
              fill={lerpHex(reflectedSky, '#ffffff', 0.3)}
              opacity={s.opacity * (0.4 + choppy * 0.8)}
              className="rtl-streak"
              style={{
                animationDuration: `${s.duration.toFixed(0)}s`,
                animationDelay: `${s.delay.toFixed(0)}s`,
              }}
            />
          ))}
        </g>
      )}

      {/* Whitecaps have a sharp real-world onset at Beaufort 3 (~3.4 m/s). */}
      {whitecaps && (
        <g data-testid="whitecaps" clipPath="url(#rtl-lake-clip)">
          {STREAKS.slice(0, 9).map((s, i) => (
            <rect
              key={i}
              x={(s.x + 240) % CANVAS_W}
              y={s.y + 6}
              width={10 + s.depth * 26}
              height={2 + s.depth * 2}
              rx={1.5}
              fill="#ffffff"
              opacity={clamp((windMs - 3.4) / 6, 0, 1) * 0.5 * (0.4 + s.depth)}
              className="rtl-shimmer"
              style={{ animationDelay: `${s.delay.toFixed(0)}s` }}
            />
          ))}
        </g>
      )}

      {/* The glitter column. Width comes from surface roughness, so it is a
          tight brilliant point on glassy water and a long dim road in a breeze
          — not a fixed stack of dashes at every wind speed. */}
      {renderWater && glitter && glitterBrightness > 0.02 && (
        <g data-testid="glitter" opacity={glitterBrightness} clipPath="url(#rtl-lake-clip)">
          {GLITTER_ROWS.map((g, i) => {
            const w = baseWidth * g.widthScale
            return (
              <rect
                key={i}
                x={glitterX - w / 2 + g.xJitter * w * 0.25}
                y={g.y}
                width={w}
                height={2 + g.t * 4}
                rx={1.5}
                fill="url(#rtl-glitter-fade)"
                opacity={g.opacity}
                className="rtl-shimmer"
                style={{
                  animationDelay: `${g.delay.toFixed(1)}s`,
                  animationDuration: `${g.duration.toFixed(1)}s`,
                }}
              />
            )
          })}
        </g>
      )}

      {/* Point lights on water are long vertical smears, never dots. */}
      {windowsLit && reflectionStrength > 0.3 && (
        <g data-testid="light-smears" clipPath="url(#rtl-lake-clip)" opacity={0.55 * night}>
          {[352, 404, 468].map((x, i) => (
            <rect
              key={x}
              x={x - 3}
              y={LAKE_Y + 2}
              width={6}
              height={60 + i * 26}
              rx={3}
              fill="#ffcf8a"
              opacity={0.5 - i * 0.1}
              className="rtl-wobble"
              style={{
                ['--rtl-amp' as string]: '2.5px',
                animationDuration: `${4 + i}s`,
                animationDelay: `${-i * 1.7}s`,
              }}
            />
          ))}
        </g>
      )}

      {/* Rain stipples the surface and kills the mirror. */}
      {rain > 0.1 && (
        <g data-testid="rain-dimples" clipPath="url(#rtl-lake-clip)" opacity={rain * 0.5}>
          <rect
            x="0"
            y={LAKE_Y}
            width={CANVAS_W}
            height={WATER_H}
            fill={lerpHex(bodyColor, '#9aa6b4', 0.45)}
            opacity={0.4}
          />
          {STREAKS.slice(0, 12).map((s, i) => (
            <ellipse
              key={i}
              cx={(s.x + 90 * i) % CANVAS_W}
              cy={s.y}
              rx={7 + s.depth * 18}
              ry={1.5 + s.depth * 3}
              fill="none"
              stroke="#ffffff"
              strokeWidth="1"
              opacity={0.25}
            />
          ))}
        </g>
      )}

      {/* dark near-shore reflection beneath the treeline */}
      <rect
        x="0"
        y={LAKE_Y - 6}
        width={CANVAS_W}
        height="34"
        fill="url(#rtl-shore-shade)"
        opacity={0.7 + night * 0.3}
      />

      {/* The dock and its own post reflections live in the Meadow layer, which
          owns the near shore — drawing a second set up here at the waterline
          put stray poles 118px adrift in open water. */}

      {/* shoreline glint catching the sky, warmed at golden hour */}
      <rect
        x="0"
        y={LAKE_Y - 2}
        width={CANVAS_W}
        height="3"
        fill={lerpHex(reflectedSky, palette.glowCore, warmth * 0.5)}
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
