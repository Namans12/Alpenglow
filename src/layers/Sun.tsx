import { clamp, lerpHex } from '../core/palette'
import type { SceneState } from '../core/scene'

const RAY_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315]

export function Sun({
  sun,
  glare,
  dim = 1,
}: {
  sun: SceneState['sun']
  glare: number
  /** 0..1 — heavy cloud cover fades the whole sun group. */
  dim?: number
}) {
  if (!sun.visible || dim < 0.05) return null
  const cx = sun.x * 1600
  const cy = sun.y * 900
  const warmth = clamp(1 - sun.elevationDeg / 25, 0, 1)
  const core = lerpHex('#fff7d9', '#ff9d4d', warmth)
  const r = 40 + glare * 18

  // Lens ghosts along the sun→canvas-center axis, only when the sun is high
  // (they read as camera artifacts, which needs a bright small sun).
  const ghosts =
    sun.elevationDeg > 20
      ? [0.4, 0.7].map((t, i) => ({
          x: cx + (800 - cx) * (1 + t),
          y: cy + (450 - cy) * (1 + t),
          r: i === 0 ? 15 : 9,
          o: i === 0 ? 0.07 : 0.05,
        }))
      : []

  return (
    <g data-testid="sun" opacity={dim}>
      <defs>
        <radialGradient id="rtl-sun-glow">
          <stop offset="0%" stopColor={core} stopOpacity="0.6" />
          <stop offset="35%" stopColor={core} stopOpacity="0.22" />
          <stop offset="100%" stopColor={core} stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* wide bloom */}
      <circle cx={cx} cy={cy} r={r * 5.5} fill="url(#rtl-sun-glow)" opacity={0.5 + glare * 0.4} />
      {/* anamorphic streak — grows dramatically at the horizon */}
      <ellipse
        cx={cx}
        cy={cy}
        rx={r * (4.5 + glare * 6)}
        ry={r * 0.22}
        fill="url(#rtl-sun-glow)"
        opacity={0.25 + glare * 0.5}
      />
      {/* slow-turning rays */}
      <g transform={`translate(${cx} ${cy})`} opacity={0.1 + (1 - glare) * 0.08}>
        <g className="rtl-rays">
          {RAY_ANGLES.map((a) => (
            <polygon
              key={a}
              points={`0,${-r * 3.4} 6,0 -6,0`}
              transform={`rotate(${a})`}
              fill={core}
            />
          ))}
        </g>
      </g>
      {/* inner glow + core */}
      <circle cx={cx} cy={cy} r={r * 2.1} fill="url(#rtl-sun-glow)" />
      <circle cx={cx} cy={cy} r={r} fill={core} />
      {ghosts.map((g, i) => (
        <circle key={i} cx={g.x} cy={g.y} r={g.r} fill={core} opacity={g.o} />
      ))}
    </g>
  )
}
