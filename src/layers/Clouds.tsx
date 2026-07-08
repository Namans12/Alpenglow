import { shadeHex } from '../core/palette'
import { mulberry32 } from '../core/prng'

const rng = mulberry32(77)
const CLOUDS = Array.from({ length: 8 }, () => ({
  y: 60 + rng() * 260,
  scale: 0.7 + rng() * 0.9,
  duration: 70 + rng() * 80,
  delay: -rng() * 120, // negative delay: clouds start scattered mid-sky
}))

function CloudShape() {
  return (
    <g>
      <ellipse cx="0" cy="0" rx="90" ry="28" />
      <ellipse cx="-55" cy="10" rx="55" ry="20" />
      <ellipse cx="60" cy="8" rx="60" ry="22" />
      <ellipse cx="10" cy="-18" rx="50" ry="22" />
    </g>
  )
}

export function Clouds({
  density,
  lightIntensity,
}: {
  density: number
  lightIntensity: number
}) {
  const count = Math.round(density * CLOUDS.length)
  if (count === 0) return null
  const fill = shadeHex('#ffffff', 0.25 + 0.75 * lightIntensity)
  return (
    <g data-testid="clouds" fill={fill} opacity={0.5 + density * 0.4}>
      {CLOUDS.slice(0, count).map((c, i) => (
        <g
          key={i}
          className="rtl-drift"
          style={{ animationDuration: `${c.duration}s`, animationDelay: `${c.delay}s` }}
        >
          <g transform={`translate(0 ${c.y}) scale(${c.scale})`}>
            <CloudShape />
          </g>
        </g>
      ))}
    </g>
  )
}
