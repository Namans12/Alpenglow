import type { SceneState } from '../core/scene'

export function Moon({
  moon,
  skyTop,
}: {
  moon: SceneState['moon']
  skyTop: string
}) {
  if (!moon.visible || moon.illumination < 0.02) return null
  const cx = moon.x * 1600
  const cy = moon.y * 900
  const r = 34
  // A sky-colored shadow disc slides off the moon as illumination grows:
  // covering it at new moon, fully clear of it at full moon. Waxing and
  // waning shadows retreat to opposite sides.
  const direction = moon.phase < 0.5 ? -1 : 1
  const offset = direction * moon.illumination * 2.2 * r
  return (
    <g data-testid="moon">
      <circle cx={cx} cy={cy} r={r * 2.2} fill="#dfe7f7" opacity={0.1} />
      <circle cx={cx} cy={cy} r={r} fill="#e8ecf5" />
      <circle cx={cx + offset} cy={cy} r={r} fill={skyTop} opacity={0.94} />
    </g>
  )
}
