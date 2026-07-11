import { lerpHex, shadeHex, type ScenePalette } from '../core/palette'

// A proper log cabin on the meadow rise (local origin = ground at the
// cabin's left-front corner; placed by the root component).
export function Cabin({
  palette,
  windowsLit,
  wind,
}: {
  palette: ScenePalette
  windowsLit: boolean
  wind: number
}) {
  const li = palette.lightIntensity
  const wall = shadeHex(lerpHex('#8a6138', palette.ambient, 0.22), 0.28 + 0.72 * li)
  const wallDark = shadeHex(wall, 0.75)
  const roof = shadeHex(lerpHex('#4c3a2c', palette.ambient, 0.15), 0.3 + 0.6 * li)
  const stone = shadeHex(lerpHex('#8a8d94', palette.ambient, 0.2), 0.3 + 0.7 * li)
  const trim = shadeHex('#3a2c20', 0.35 + 0.6 * li)
  const windowOpacity = windowsLit ? 0.95 : 0.1
  const smokeDrift = 18 + wind * 70

  return (
    <g data-testid="house" transform="translate(150 766)">
      <defs>
        <radialGradient id="rtl-window-spill">
          <stop offset="0%" stopColor="#ffd27a" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#ffd27a" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* ground shadow */}
      <ellipse cx="85" cy="4" rx="120" ry="12" fill="#000000" opacity={0.18 * (0.4 + li)} />

      {/* chimney behind the roof */}
      <rect x="122" y="-158" width="20" height="62" fill={stone} />
      <rect x="118" y="-164" width="28" height="8" rx="2" fill={shadeHex(stone, 0.8)} />
      {windowsLit && (
        <g data-testid="smoke" opacity="0.65">
          {[0, 1, 2].map((i) => (
            <circle
              key={i}
              cx={130 + i * 3}
              cy="-168"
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

      {/* log walls */}
      <rect x="0" y="-74" width="170" height="74" fill={wall} />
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
      {/* corner posts */}
      <rect x="-4" y="-74" width="7" height="74" fill={wallDark} />
      <rect x="167" y="-74" width="7" height="74" fill={wallDark} />

      {/* gabled roof with overhang */}
      <polygon points="-18,-74 85,-136 188,-74" fill={roof} />
      <rect x="-20" y="-78" width="210" height="7" rx="3" fill={shadeHex(roof, 0.8)} />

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

      {/* warm light spilling onto the grass */}
      {windowsLit && (
        <ellipse cx="98" cy="2" rx="95" ry="15" fill="url(#rtl-window-spill)" opacity="0.6" />
      )}
    </g>
  )
}
