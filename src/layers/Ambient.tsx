import { mulberry32 } from '../core/prng'

export function Birds({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <g data-testid="birds" stroke="#22262e" strokeWidth="3" fill="none" strokeLinecap="round">
      {[0, 1, 2].map((i) => (
        <g
          key={i}
          className="rtl-fly"
          style={{ animationDelay: `${i * 7}s`, animationDuration: `${34 + i * 6}s` }}
        >
          <g transform={`translate(0 ${140 + i * 55})`}>
            <path d="M0 0 Q7 -8 14 0 Q21 -8 28 0" />
          </g>
        </g>
      ))}
    </g>
  )
}

const rng = mulberry32(555)
// Fireflies hover over the meadow bank and the near shore.
const FLIES = Array.from({ length: 15 }, () => ({
  x: 120 + rng() * 1380,
  y: 770 + rng() * 110,
  delay: rng() * 6,
  duration: 4 + rng() * 5,
}))

export function Fireflies({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <g data-testid="fireflies">
      {FLIES.map((f, i) => (
        <circle
          key={i}
          cx={f.x}
          cy={f.y}
          r="2.4"
          fill="#d9f76c"
          className="rtl-firefly"
          style={{ animationDelay: `${f.delay}s`, animationDuration: `${f.duration}s` }}
        />
      ))}
    </g>
  )
}
