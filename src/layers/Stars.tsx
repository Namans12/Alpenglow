import { mulberry32 } from '../core/prng'

const rng = mulberry32(1234)
const STARS = Array.from({ length: 120 }, () => ({
  x: rng() * 1600,
  y: rng() * 520,
  r: 0.4 + rng() * 1.2,
  delay: rng() * 4,
}))

export function Stars({ opacity }: { opacity: number }) {
  if (opacity <= 0.01) return null
  return (
    <g opacity={opacity} data-testid="stars">
      {STARS.map((s, i) => (
        <circle
          key={i}
          cx={s.x}
          cy={s.y}
          r={s.r}
          fill="#ffffff"
          className="rtl-twinkle"
          style={{ animationDelay: `${s.delay}s` }}
        />
      ))}
    </g>
  )
}

export function ShootingStar({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <g className="rtl-shooting-star" data-testid="shooting-star">
      <line
        x1="0"
        y1="0"
        x2="90"
        y2="30"
        stroke="#ffffff"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </g>
  )
}
