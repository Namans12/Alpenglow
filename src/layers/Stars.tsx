import { mulberry32 } from '../core/prng'

const rng = mulberry32(1234)
const TINTS = ['#ffffff', '#ffffff', '#ffe9c4', '#cfe0ff']
const STARS = Array.from({ length: 150 }, () => ({
  x: rng() * 1600,
  y: rng() * 640,
  r: 0.3 + rng() * 1.4,
  tint: TINTS[Math.floor(rng() * TINTS.length)],
  delay: rng() * 4,
}))

export function Stars({ opacity }: { opacity: number }) {
  if (opacity <= 0.01) return null
  return (
    <g opacity={opacity} data-testid="stars">
      {opacity > 0.5 && (
        <>
          <defs>
            <radialGradient id="rtl-milkyway">
              <stop offset="0%" stopColor="#dfe8ff" stopOpacity="0.14" />
              <stop offset="60%" stopColor="#dfe8ff" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#dfe8ff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse
            data-testid="milky-way"
            cx="900"
            cy="240"
            rx="720"
            ry="150"
            fill="url(#rtl-milkyway)"
            transform="rotate(-16 900 240)"
            opacity={(opacity - 0.5) * 2}
          />
        </>
      )}
      {STARS.map((s, i) => (
        <circle
          key={i}
          cx={s.x}
          cy={s.y}
          r={s.r}
          fill={s.tint}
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
