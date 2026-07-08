import { mulberry32 } from '../core/prng'
import type { WeatherState } from '../core/weather'

const rng = mulberry32(999)
const DROPS = Array.from({ length: 70 }, () => ({
  x: rng() * 1600,
  delay: rng(),
  duration: 0.5 + rng() * 0.4,
}))

export function WeatherLayer({ weather }: { weather: WeatherState }) {
  const count = Math.round(weather.rainIntensity * DROPS.length)
  return (
    <g data-testid="weather">
      {count > 0 && (
        <g stroke="#9fb6d8" strokeWidth="2" opacity="0.55">
          {DROPS.slice(0, count).map((d, i) => (
            <line
              key={i}
              x1={d.x}
              y1="-40"
              x2={d.x - 14}
              y2="0"
              className="rtl-rain"
              style={{ animationDelay: `${d.delay}s`, animationDuration: `${d.duration}s` }}
            />
          ))}
        </g>
      )}
      {weather.storm && (
        <rect width="1600" height="900" fill="#ffffff" className="rtl-lightning" pointerEvents="none" />
      )}
    </g>
  )
}
