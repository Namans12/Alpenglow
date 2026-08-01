import { clamp, lerpHex, shadeHex, type ScenePalette } from '../core/palette'
import type { LightingState } from '../core/scene'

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

  const wall = shadeHex(lerpHex('#8a6138', palette.ambient, 0.22), 0.28 + 0.72 * li)
  const wallDark = shadeHex(wall, 0.72)
  const wallLit = lerpHex(wall, palette.glow, 0.1 + warmth * 0.3)
  // The side plane reads as a shaded receding face.
  const sidePlane = shadeHex(wall, 0.62 + (lit ? 0.12 : 0))

  const roof = shadeHex(lerpHex('#4c3a2c', palette.ambient, 0.15), 0.3 + 0.6 * li)
  const roofDark = shadeHex(roof, 0.62)
  const roofLit = lerpHex(roof, palette.glow, 0.12 + warmth * 0.3)
  const stone = shadeHex(lerpHex('#8a8d94', palette.ambient, 0.2), 0.3 + 0.7 * li)
  const trim = shadeHex('#3a2c20', 0.35 + 0.6 * li)
  const rim = lerpHex(palette.glow, '#ffffff', 0.2)
  const windowOpacity = windowsLit ? 0.95 : 0.1
  const smokeDrift = 18 + wind * 70

  return (
    <g data-testid="house" transform="translate(268 763)">
      <defs>
        <radialGradient id="rtl-window-spill">
          <stop offset="0%" stopColor="#ffd27a" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ffd27a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rtl-roof-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={lit ? roofLit : roof} />
          <stop offset="100%" stopColor={roofDark} />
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
      <polygon points="170,-74 248,-58 248,0 170,0" fill={sidePlane} />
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

      {/* log walls with visible courses */}
      <rect x="0" y="-74" width="170" height="74" fill={lit ? wallLit : wall} />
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
          <line x1={wx + 14} y1="-54" x2={wx + 14} y2="-30" stroke={trim} strokeWidth="2" />
          <line x1={wx} y1="-42" x2={wx + 28} y2="-42" stroke={trim} strokeWidth="2" />
        </g>
      ))}

      {/* warm light spilling onto the deck and grass */}
      {windowsLit && (
        <>
          <ellipse cx="98" cy="4" rx="100" ry="16" fill="url(#rtl-window-spill)" opacity="0.6" />
          <ellipse cx="98" cy="-2" rx="70" ry="9" fill="#ffd27a" opacity="0.22" />
        </>
      )}
    </g>
  )
}
