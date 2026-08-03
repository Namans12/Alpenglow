import { clamp, lerpHex, shadeHex, type ScenePalette } from '../core/palette'
import type { LightingState } from '../core/scene'
import { bankY } from './geometry'

// The cabin's footprint, screen-space: front-left corner at CABIN_X, the
// side plane's far corner reaches CABIN_X + CABIN_RIGHT_EXTENT.
const CABIN_X = 268
const CABIN_RIGHT_EXTENT = 248
// bankY() slopes downward (the shore recedes) across the cabin's ~250px
// width — anchoring the whole building at a single fixed Y, as a flat
// translate(), let its right/side-plane corner sit well past the actual
// shoreline at that X, over open water instead of grass. Deriving the
// anchor from the shore curve at the building's OWN rightmost (worst-case)
// point — plus a margin so it clears the line rather than just touching it
// — keeps the whole footprint on dry land, and stays correct automatically
// if the shoreline curve (BANK_POINTS in geometry.ts) is ever retuned again.
const CABIN_Y = bankY(CABIN_X + CABIN_RIGHT_EXTENT) + 12

/**
 * A crafted log cabin anchoring the left third. It has a visible side
 * plane (one-point perspective), a deep roof overhang, a porch/deck,
 * stacked log courses, and a warm window bloom — reading as a built
 * object rather than a diagram. A key-light rim picks up the sun/moon.
 */
export function Cabin({
  palette,
  windowsLit,
  wind,
  lighting,
  snowCover = 0,
}: {
  palette: ScenePalette
  windowsLit: boolean
  wind: number
  lighting: LightingState
  /** 0..1 lying snow — caps the roof ridge and chimney. */
  snowCover?: number
}) {
  const li = palette.lightIntensity
  const { keyX, warmth, rimStrength } = lighting
  const lit = keyX < 0.08 // key light from the left
  const snow = clamp(snowCover, 0, 1)
  const snowTint = lerpHex('#ffffff', palette.haze, 0.15)

  // Floors raised (0.28→0.38, 0.3→0.4, 0.35→0.42 below) so the cabin still
  // reads as a shaped, materially-differentiated object under moonlight —
  // the original factors crushed toward black at night's very low
  // lightIntensity (~0.06-0.14), leaving only the window cutouts legible
  // and the rest a near-flat silhouette. Coefficients rebalanced so daylight
  // (li=1) still lands at essentially the same value as before.
  const wall = shadeHex(lerpHex('#8a6138', palette.ambient, 0.22), 0.38 + 0.62 * li)
  const wallDark = shadeHex(wall, 0.72)
  const wallLit = lerpHex(wall, palette.glow, 0.1 + warmth * 0.3)
  // The side plane reads as a shaded receding face.
  const sidePlane = shadeHex(wall, 0.62 + (lit ? 0.12 : 0))

  const roof = shadeHex(lerpHex('#4c3a2c', palette.ambient, 0.15), 0.4 + 0.5 * li)
  const roofDark = shadeHex(roof, 0.62)
  const roofLit = lerpHex(roof, palette.glow, 0.12 + warmth * 0.3)
  const stone = shadeHex(lerpHex('#8a8d94', palette.ambient, 0.2), 0.4 + 0.6 * li)
  const trim = shadeHex('#3a2c20', 0.42 + 0.5 * li)
  const rim = lerpHex(palette.glow, '#ffffff', 0.2)
  const windowOpacity = windowsLit ? 0.95 : 0.1
  const smokeDrift = 18 + wind * 70

  // A single flat wall fill reads as a cutout, not a log surface catching
  // light from above — the eave-to-ground gradient plus a glass reflection on
  // every pane (tinted by the actual sky colour, brightening at grazing sun/
  // moon angles via rimStrength) is what makes the cabin feel like it is
  // sitting in this specific light rather than a stock house sprite.
  const glassTint = lerpHex(palette.sky[0], '#ffffff', 0.4)
  const glassReflectOpacity = (0.12 + rimStrength * 0.4) * (1 - windowOpacity * 0.7)

  return (
    <g data-testid="house" transform={`translate(${CABIN_X} ${CABIN_Y})`}>
      <defs>
        <radialGradient id="rtl-window-spill">
          <stop offset="0%" stopColor="#ffd27a" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ffd27a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rtl-roof-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={lit ? roofLit : roof} />
          <stop offset="100%" stopColor={roofDark} />
        </linearGradient>
        <linearGradient id="rtl-wall-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={lit ? wallLit : wall} />
          <stop offset="100%" stopColor={wallDark} />
        </linearGradient>
        <linearGradient id="rtl-side-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={sidePlane} />
          <stop offset="100%" stopColor={shadeHex(sidePlane, 0.7)} />
        </linearGradient>
        <linearGradient id="rtl-glass-reflect" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={glassTint} stopOpacity="0" />
          <stop offset="42%" stopColor={glassTint} stopOpacity="0.9" />
          <stop offset="58%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="100%" stopColor={glassTint} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* ground shadow */}
      <ellipse cx="92" cy="6" rx="132" ry="13" fill="#000000" opacity={0.2 * (0.4 + li)} />

      {/* chimney behind the roof */}
      <rect x="124" y="-162" width="20" height="66" fill={stone} />
      <rect x="120" y="-168" width="28" height="8" rx="2" fill={shadeHex(stone, 0.8)} />
      {snow > 0.15 && (
        <rect x="120" y="-171" width="28" height="3" rx="1.5" fill={snowTint} opacity={0.6 + snow * 0.4} />
      )}
      {windowsLit && (
        <g data-testid="smoke" opacity="0.65">
          {[0, 1, 2].map((i) => (
            <circle
              key={i}
              cx={132 + i * 3}
              cy="-172"
              r={4.5 + i * 1.5}
              fill={lerpHex('#aab2c2', palette.ambient, 0.55)}
              className="rtl-smoke"
              style={
                {
                  animationDelay: `${i * 1.9}s`,
                  '--rtl-smoke-drift': `${smokeDrift}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </g>
      )}

      {/* receding side plane (right side, in perspective) */}
      <polygon points="170,-74 248,-58 248,0 170,0" fill="url(#rtl-side-grad)" />
      <polygon points="170,-74 248,-58 248,-50 170,-66" fill={shadeHex(sidePlane, 0.8)} />
      {/* side window */}
      <rect x="190" y="-52" width="18" height="20" rx="2" fill={trim} />
      <rect
        x="192"
        y="-50"
        width="14"
        height="16"
        fill="#ffd27a"
        className="rtl-window"
        opacity={windowOpacity}
      />
      <rect x="192" y="-50" width="14" height="16" fill="url(#rtl-glass-reflect)" opacity={glassReflectOpacity} />

      {/* log walls with visible courses */}
      <rect x="0" y="-74" width="170" height="74" fill="url(#rtl-wall-grad)" />
      {/* contact shadow where the logs meet the ground — without it the wall
          looks like it's floating on the grass rather than resting on it */}
      <rect x="0" y="-10" width="170" height="10" fill="#000000" opacity="0.22" />
      {[0, 1, 2, 3].map((i) => (
        <line
          key={i}
          x1="0"
          y1={-60 + i * 15}
          x2="170"
          y2={-60 + i * 15}
          stroke={wallDark}
          strokeWidth="2.5"
          opacity="0.55"
        />
      ))}
      {/* corner notches where logs interlock */}
      <rect x="-4" y="-74" width="7" height="74" fill={wallDark} />
      <rect x="167" y="-74" width="7" height="74" fill={wallDark} />

      {/* gabled roof with deep overhang and fascia */}
      <polygon points="-22,-74 85,-138 192,-74" fill="url(#rtl-roof-grad)" />
      <polygon points="-22,-74 85,-138 85,-74" fill={lit ? roofLit : roofDark} opacity="0.9" />
      {/* shingle courses — a flat gradient triangle reads as painted glass,
          not a roof; a few rows breaking up the slope is what sells material */}
      {[0.32, 0.52, 0.72, 0.88].map((t, i) => {
        const y = -138 + 64 * t
        const xL = 85 + (-22 - 85) * t
        const xR = 85 + (192 - 85) * t
        return (
          <line
            key={i}
            x1={xL}
            y1={y}
            x2={xR}
            y2={y}
            stroke={roofDark}
            strokeWidth="1.5"
            opacity="0.32"
          />
        )
      })}
      <rect x="-24" y="-78" width="220" height="7" rx="3" fill={shadeHex(roof, 0.78)} />
      {snow > 0.15 && (
        <polygon
          points="85,-138 117.1,-118.8 52.9,-118.8"
          fill={snowTint}
          opacity={0.5 + snow * 0.45}
        />
      )}
      {/* ridge highlight catching the key light */}
      <line
        x1={lit ? -22 : 192}
        y1={-74}
        x2="85"
        y2="-138"
        stroke={rim}
        strokeWidth="2"
        opacity={0.3 + rimStrength * 0.45}
      />

      {/* porch deck and posts */}
      <rect x="-10" y="-4" width="120" height="6" fill={shadeHex(roof, 0.55)} />
      <rect x="-8" y="-4" width="4" height="12" fill={trim} />
      <rect x="104" y="-4" width="4" height="12" fill={trim} />
      <rect x="48" y="-22" width="4" height="20" fill={trim} />

      {/* door with awning */}
      <rect x="22" y="-40" width="26" height="40" rx="2" fill={trim} />
      <circle cx="43" cy="-20" r="1.8" fill="#c9a25a" />
      <polygon points="14,-42 35,-54 56,-42" fill={shadeHex(roof, 0.9)} />

      {/* mullioned windows */}
      {[70, 122].map((wx) => (
        <g key={wx}>
          <rect x={wx - 2} y="-56" width="32" height="28" rx="2" fill={trim} />
          <rect
            x={wx}
            y="-54"
            width="28"
            height="24"
            fill="#ffd27a"
            className="rtl-window"
            opacity={windowOpacity}
          />
          <rect
            x={wx}
            y="-54"
            width="28"
            height="24"
            fill="url(#rtl-glass-reflect)"
            opacity={glassReflectOpacity}
          />
          <line x1={wx + 14} y1="-54" x2={wx + 14} y2="-30" stroke={trim} strokeWidth="2" />
          <line x1={wx} y1="-42" x2={wx + 28} y2="-42" stroke={trim} strokeWidth="2" />
        </g>
      ))}

      {/* warm light spilling onto the deck and grass — sized to the two
          mullioned windows it's actually falling from, not the whole
          building; the original rx=100 spanned almost the entire house
          width and read as an oversized glowing pancake rather than a light
          pool. */}
      {windowsLit && (
        <>
          <ellipse cx="98" cy="3" rx="62" ry="10" fill="url(#rtl-window-spill)" opacity="0.55" />
          <ellipse cx="98" cy="-2" rx="42" ry="6" fill="#ffd27a" opacity="0.2" />
        </>
      )}
    </g>
  )
}
