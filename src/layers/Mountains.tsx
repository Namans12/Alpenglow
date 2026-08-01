import { clamp, lerpHex, type ScenePalette } from '../core/palette'
import type { LightingState } from '../core/scene'
import {
  FAR_RANGE_PATH,
  FOOTHILLS_PATH,
  MID_LEFT_FACETS,
  MID_PEAKS,
  MID_RANGE_PATH,
  MID_RIGHT_FACETS,
  SNOW_CAPS,
  SNOW_SHADOW_FACETS,
} from './geometry'

/**
 * Five deliberate depth values, back to front:
 *   far range → haze → mid range → foothills → treeline.
 * Directional facets and snow shadow sides follow the key light, so the
 * same ridge reads differently at sunrise and sunset.
 */
export function Mountains({
  palette,
  lighting,
  snowLineFrac = 0.3,
}: {
  palette: ScenePalette
  lighting: LightingState
  /** 0..1 from freezing_level_height: 0 = snow at lake level, 1 = bare rock. */
  snowLineFrac?: number
}) {
  const { keyX, warmth, shadowStrength, night } = lighting
  // How much snow survives on the far peaks, as the freezing level rises and
  // falls with real temperature. Defaults to a permanent-looking snowcap so
  // the ambient/simulated weather (which has no freezing-level data) keeps
  // the original always-snowy look.
  const snowCoverage = clamp(1 - snowLineFrac, 0, 1)
  // Below this the snow line has retreated far enough to dust the lower,
  // mid-range peaks too — an unusually cold scene.
  const midDusting = clamp((0.22 - snowLineFrac) / 0.22, 0, 1)

  // Facet color: the lit slope picks up the horizon glow, tinted warmer at
  // golden hour. The away side stays in cool ridge shadow.
  const litFace = lerpHex(palette.ramp[2], palette.glow, 0.18 + warmth * 0.4)
  const coolShadow = lerpHex(palette.ramp[2], '#243049', 0.4 + night * 0.3)

  // Snow picks up a touch of key-light warmth on the lit side; the lee
  // facets sit cool and blue.
  const snowLit = lerpHex(palette.ramp[1], palette.glow, 0.1 + warmth * 0.35)
  const snowShadow = lerpHex(palette.ramp[1], '#9fb4d6', 0.35 + night * 0.25)

  // Pick the facet set from the sun's horizontal position. Near noon the
  // key is overhead so both sides read faintly; we bias to the dominant side.
  const sunOnLeft = keyX < 0.08
  const litFacets = sunOnLeft ? MID_LEFT_FACETS : MID_RIGHT_FACETS
  const shadowFacets = sunOnLeft ? MID_RIGHT_FACETS : MID_LEFT_FACETS
  const facetOpacity = 0.22 + shadowStrength * 0.4

  // Foothills sit cooler and lighter than the mid range for atmospheric depth.
  const foothillFill = lerpHex(palette.ramp[2], palette.haze, 0.55 + night * 0.15)

  return (
    <g data-testid="mountains">
      <defs>
        <linearGradient id="rtl-haze-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.haze} stopOpacity="0" />
          <stop offset="45%" stopColor={palette.haze} stopOpacity="0.55" />
          <stop offset="100%" stopColor={palette.haze} stopOpacity="0" />
        </linearGradient>
        <radialGradient id="rtl-valley-mist" cx="0.5" cy="0.7" r="0.7">
          <stop offset="0%" stopColor={palette.haze} stopOpacity="0.5" />
          <stop offset="70%" stopColor={palette.haze} stopOpacity="0.18" />
          <stop offset="100%" stopColor={palette.haze} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* far range */}
      <path d={FAR_RANGE_PATH} fill={palette.ramp[0]} />

      {/* Snow fields with cool lee facets beneath. Coverage tracks the real
          freezing level: as it rises the caps thin and patch rather than
          simply fading — snow melts unevenly, it doesn't dim uniformly — so
          low coverage also pulls the fill toward bare rock. */}
      {snowCoverage > 0.08 && (
        <>
          {SNOW_SHADOW_FACETS.map((d, i) => (
            <path
              key={`snow-shade-${i}`}
              d={d}
              fill={snowShadow}
              opacity={0.55 * snowCoverage}
            />
          ))}
          {SNOW_CAPS.map((d, i) => (
            <path
              key={`snow-${i}`}
              d={d}
              fill={lerpHex(palette.ramp[0], snowLit, 0.35 + 0.65 * snowCoverage)}
              opacity={0.4 + 0.55 * snowCoverage}
              data-testid="snow-cap"
            />
          ))}
        </>
      )}

      {/* An unusually cold snow line reaches down onto the mid-range peaks
          too — a light dusting rather than the far range's full field. */}
      {midDusting > 0.05 && (
        <g data-testid="mid-snow-dusting" opacity={midDusting * 0.85}>
          {MID_PEAKS.map(([px, py], i) => (
            <polygon
              key={i}
              points={`${px},${py} ${px + 20},${py + 16} ${px},${py + 12} ${px - 20},${py + 16}`}
              fill={snowLit}
            />
          ))}
        </g>
      )}

      {/* distance haze settling into the valley between the ranges */}
      <rect x="0" y="430" width="1600" height="270" fill="url(#rtl-haze-grad)" />

      {/* mid range */}
      <path d={MID_RANGE_PATH} fill={palette.ramp[2]} />
      {/* shadow facets on the away side */}
      {shadowFacets.map((points, i) => (
        <polygon
          key={`mid-shade-${i}`}
          points={points}
          fill={coolShadow}
          opacity={0.3 + shadowStrength * 0.3}
        />
      ))}
      {/* lit facets on the key side */}
      {litFacets.map((points, i) => (
        <polygon
          key={`mid-lit-${i}`}
          points={points}
          fill={litFace}
          opacity={facetOpacity}
        />
      ))}

      {/* soft foothill plane — the third depth band */}
      <path d={FOOTHILLS_PATH} fill={foothillFill} opacity="0.96" />

      {/* localized valley mist pooled low, rather than a uniform haze bar */}
      <rect x="0" y="560" width="1600" height="150" fill="url(#rtl-valley-mist)" />
      <rect x="0" y="590" width="1600" height="110" fill="url(#rtl-haze-grad)" opacity="0.6" />
    </g>
  )
}

// Shared key-side convention so other layers (Forest, etc.) pick the same
// lit side as the mountain facets without duplicating the sign logic.
export function keySideIsLeft(keyX: number): boolean {
  return keyX < 0.08
}

