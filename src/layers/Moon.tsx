import { moonLitPath } from '../core/moonPhase'
import type { SceneState } from '../core/scene'

export function Moon({
  moon,
  daylight,
  dim = 1,
}: {
  moon: SceneState['moon']
  /** 0..1 — palette lightIntensity; fades the moon in bright skies. */
  daylight: number
  /** 0..1 — heavy cloud cover fades the moon out. */
  dim?: number
}) {
  if (!moon.visible || moon.illumination < 0.02) return null
  const cx = moon.x * 1600
  const cy = moon.y * 900
  const r = 34
  // The lit region as a real terminator shape (half-circle limb + elliptical
  // terminator arc) — not two equal-radius circles intersected, which is
  // only correct exactly at half moon. Away from half moon that technique
  // cut a deep circular bite out of the disc instead of the shallow curve a
  // real gibbous/crescent terminator has ("Pac-Man" moon).
  const waxing = moon.phase < 0.5
  const litPath = moonLitPath(cx, cy, r, moon.illumination, waxing)
  const opacity = (1 - daylight * 0.6) * dim
  if (opacity < 0.05) return null
  return (
    <g data-testid="moon" opacity={opacity}>
      <defs>
        <radialGradient id="rtl-moon-halo">
          <stop offset="0%" stopColor="#e8ecf5" stopOpacity="0.28" />
          <stop offset="55%" stopColor="#e8ecf5" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#e8ecf5" stopOpacity="0" />
        </radialGradient>
        {/* Black background (dark by default) with the real lit-region path
            painted white on top — the mask reveals exactly that shape. */}
        <mask id="rtl-moon-mask">
          <rect x={cx - r * 3} y={cy - r * 3} width={r * 6} height={r * 6} fill="#000000" />
          <path d={litPath} fill="#ffffff" />
        </mask>
      </defs>
      <circle
        cx={cx}
        cy={cy}
        r={r * 2.8}
        fill="url(#rtl-moon-halo)"
        opacity={moon.illumination * (1 - daylight)}
      />
      {/* The dark limb still reads faintly (earthshine), then the mask reveals
          the real lit shape on top of it. */}
      <circle cx={cx} cy={cy} r={r} fill="#3a3f52" opacity="0.35" />
      <g mask="url(#rtl-moon-mask)">
        <circle cx={cx} cy={cy} r={r} fill="#e8ecf5" />
        <circle cx={cx - 9} cy={cy - 7} r={6} fill="#c9d2e4" opacity="0.5" />
        <circle cx={cx + 8} cy={cy + 4} r={4} fill="#c9d2e4" opacity="0.45" />
        <circle cx={cx - 1} cy={cy + 12} r={3} fill="#c9d2e4" opacity="0.4" />
      </g>
    </g>
  )
}
