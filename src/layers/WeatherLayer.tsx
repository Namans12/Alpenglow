import { mulberry32 } from '../core/prng'
import type { WeatherState } from '../core/weather'

const rng = mulberry32(999)
const DROPS = Array.from({ length: 70 }, () => ({
  x: rng() * 1600,
  delay: rng(),
  duration: 0.5 + rng() * 0.4,
}))

// A jagged bolt; two strikes at different spots alternate within the cycle.
const BOLT_PATH = 'M0 0 L-14 88 L4 84 L-20 190 L26 86 L6 90 L22 0 Z'
const BOLTS = [
  { x: 430, y: 110, scale: 1, delay: 0 },
  { x: 1080, y: 90, scale: 1.25, delay: -5.4 },
]

export function WeatherLayer({ weather }: { weather: WeatherState }) {
  const count = Math.round(Math.max(0, Math.min(1, weather.rainIntensity)) * DROPS.length)
  const slant = 10 + weather.windSpeed * 45
  return (
    <g data-testid="weather">
      {count > 0 && (
        <g stroke="#9fb6d8" strokeWidth="2.2" opacity="0.62">
          {DROPS.slice(0, count).map((d, i) => (
            <line
              key={i}
              x1={d.x}
              y1="-46"
              x2={d.x - slant}
              y2="0"
              className="rtl-rain"
              style={{ animationDelay: `${d.delay}s`, animationDuration: `${d.duration}s` }}
            />
          ))}
        </g>
      )}
      {weather.storm && (
        <>
          {BOLTS.map((b, i) => (
            <path
              key={i}
              d={BOLT_PATH}
              transform={`translate(${b.x} ${b.y}) scale(${b.scale})`}
              fill="#eaf2ff"
              className="rtl-bolt"
              style={{ animationDelay: `${b.delay}s` }}
              data-testid="bolt"
            />
          ))}
          <rect width="1600" height="900" fill="#ffffff" className="rtl-lightning" pointerEvents="none" />
        </>
      )}
    </g>
  )
}
