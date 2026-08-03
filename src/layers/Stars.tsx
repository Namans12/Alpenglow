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

/**
 * A meteor streak, not a plain uniform-width segment — a flat line with no
 * taper reads as an ambiguous stray mark (a user mistook it for a rendering
 * glitch) rather than an obvious shooting star. A gradient tail fading away
 * from a bright head fixes that; the tail also points opposite the group's
 * own travel direction (rtl.css's rtl-shoot-kf goes from (1250,70) toward
 * (350,380), i.e. down-and-left), so the streak visually trails behind the
 * head instead of pointing off at an unrelated angle.
 */
export function ShootingStar({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <g className="rtl-shooting-star" data-testid="shooting-star">
      <defs>
        <linearGradient id="rtl-shootgrad" x1="90" y1="-31" x2="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#eaf2ff" stopOpacity="0" />
          <stop offset="70%" stopColor="#eaf2ff" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <line x1="90" y1="-31" x2="0" y2="0" stroke="url(#rtl-shootgrad)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="0" cy="0" r="2.4" fill="#ffffff" />
    </g>
  )
}
