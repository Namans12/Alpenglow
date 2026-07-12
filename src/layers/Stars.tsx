import { mulberry32 } from '../core/prng'

const rng = mulberry32(1234)
const TINTS = ['#ffffff', '#ffffff', '#ffffff', '#ffe9c4', '#cfe0ff', '#e8ecff']

/**
 * A layered starfield: a few bright "hero" stars with strong slow twinkle,
 * a larger population of faint fast twinklers, and a soft Milky Way band.
 * Brightness, radius, tint, and twinkle duration all vary so the field
 * never reads as a uniform dotted grid.
 */
const STARS = Array.from({ length: 150 }, () => {
  const r = rng()
  const hero = r > 0.93
  return {
    x: rng() * 1600,
    y: rng() * 640,
    r: hero ? 1.4 + rng() * 1.2 : 0.3 + rng() * 0.9,
    tint: TINTS[Math.floor(rng() * TINTS.length)],
    delay: rng() * 5,
    duration: hero ? 5.5 + rng() * 3 : 2.2 + rng() * 2.5,
    base: hero ? 0.7 : 0.3 + rng() * 0.4,
    hero,
  }
})

export function Stars({ opacity }: { opacity: number }) {
  if (opacity <= 0.01) return null
  return (
    <g opacity={opacity} data-testid="stars">
      {opacity > 0.5 && (
        <>
          <defs>
            <radialGradient id="rtl-milkyway">
              <stop offset="0%" stopColor="#dfe8ff" stopOpacity="0.12" />
              <stop offset="55%" stopColor="#dfe8ff" stopOpacity="0.04" />
              <stop offset="100%" stopColor="#dfe8ff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse
            data-testid="milky-way"
            cx="900"
            cy="230"
            rx="740"
            ry="135"
            fill="url(#rtl-milkyway)"
            transform="rotate(-16 900 230)"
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
          style={
            {
              animationDelay: `${s.delay}s`,
              animationDuration: `${s.duration}s`,
              '--rtl-star-base': `${s.base}`,
            } as React.CSSProperties
          }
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
