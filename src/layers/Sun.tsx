import { clamp, lerpHex } from '../core/palette'
import type { SceneState } from '../core/scene'

export function Sun({ sun }: { sun: SceneState['sun'] }) {
  if (!sun.visible) return null
  const cx = sun.x * 1600
  const cy = sun.y * 900
  // Lower sun = warmer and slightly larger.
  const warmth = clamp(1 - sun.elevationDeg / 25, 0, 1)
  const core = lerpHex('#fff3b0', '#ffb347', warmth)
  const r = 38 + warmth * 14
  return (
    <g data-testid="sun">
      <defs>
        <radialGradient id="rtl-sun-glow">
          <stop offset="0%" stopColor={core} stopOpacity="0.85" />
          <stop offset="100%" stopColor={core} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r * 3.2} fill="url(#rtl-sun-glow)" />
      <circle cx={cx} cy={cy} r={r} fill={core} />
    </g>
  )
}
