import { clamp } from '../core/palette'
import { mulberry32 } from '../core/prng'
import type { WeatherState } from '../core/weather'

// Precipitation. The particle system is chosen from the decoded WMO kind, not
// from a single intensity scalar, because the phases look nothing alike:
//
//   drizzle  — very fine, very dense, nearly vertical, short streaks
//   rain     — visible slanted streaks, length scaling with rate
//   snow     — slow drifting dots that fall far off-vertical and wander
//   hail     — sparse, fast, large, near-vertical
//
// Rendering snow as rain streaks — which the old severity ladder forced,
// since it classified every snow code as "rain 0.6" — is the single most
// obviously wrong thing a weather scene can do.

const rng = mulberry32(999)

// 140, not the original 70: at a sparse count the short, thin drizzle streaks
// this pool also supplies read as scattered scratches on a dark night sky
// rather than the "very fine, very dense" mist the file's own header comment
// describes — there just weren't enough of them on screen at once.
const DROPS = Array.from({ length: 140 }, () => ({
  x: rng() * 1600,
  delay: rng(),
  duration: 0.5 + rng() * 0.4,
  len: 0.75 + rng() * 0.5,
}))

const FLAKES = Array.from({ length: 80 }, () => ({
  x: rng() * 1600,
  r: 1.3 + rng() * 2.4,
  delay: -rng() * 12,
  // Snow falls slowly and at wildly varying speeds — big flakes tumble.
  duration: 7 + rng() * 9,
  sway: 1.5 + rng() * 3,
  swayDur: 2.5 + rng() * 3,
}))

const HAIL = Array.from({ length: 34 }, () => ({
  x: rng() * 1600,
  r: 2.2 + rng() * 2.2,
  delay: -rng() * 2,
  duration: 0.34 + rng() * 0.16,
}))

// A jagged bolt; two strikes at different spots alternate within the cycle.
const BOLT_PATH = 'M0 0 L-14 88 L4 84 L-20 190 L26 86 L6 90 L22 0 Z'
const BOLTS = [
  { x: 430, y: 110, scale: 1, delay: 0 },
  { x: 1080, y: 90, scale: 1.25, delay: -5.4 },
]

export function WeatherLayer({ weather }: { weather: WeatherState }) {
  const kind = weather.precipKind ?? (weather.rainIntensity > 0 ? 'rain' : 'none')
  const snowIntensity = weather.snowIntensity ?? 0
  const rainIntensity = clamp(weather.rainIntensity, 0, 1)
  const dirX = weather.windDirX ?? -1

  // Meteorological wind slant, signed by drift direction and capped: real
  // rain rarely reads beyond ~42° off vertical.
  const slant = dirX * (10 + weather.windSpeed * 45)

  const isSnow = kind === 'snow' || kind === 'snowGrains'
  const isHail = kind === 'hail'
  const isDrizzle = kind === 'drizzle'

  // Real drizzle is a dense fine mist even when "light" — unlike rain, its
  // on-screen density shouldn't crash toward zero just because the measured
  // rate is low, or it reads as a handful of stray scratches instead of mist.
  const rainCount = isSnow
    ? 0
    : Math.round((isDrizzle ? clamp(0.55 + rainIntensity * 0.45, 0, 1) : rainIntensity) * DROPS.length)
  const snowCount = Math.round(clamp(snowIntensity, 0, 1) * FLAKES.length)
  const hailCount = isHail ? Math.round(rainIntensity * HAIL.length) : 0

  // Drizzle is dense but each streak is tiny; heavy rain is the opposite.
  const streakLen = isDrizzle ? 12 : 34 + rainIntensity * 26
  const streakWidth = isDrizzle ? 1 : 1.8 + rainIntensity * 1.2
  const streakOpacity = isDrizzle ? 0.26 : 0.5 + rainIntensity * 0.22
  // Freezing precipitation reads glassy and cold.
  const streakColor = weather.freezing ? '#cfe4f2' : '#9fb6d8'

  return (
    <g data-testid="weather">
      {rainCount > 0 && !isHail && (
        <g
          data-testid="rain"
          stroke={streakColor}
          strokeWidth={streakWidth}
          strokeLinecap="round"
          opacity={streakOpacity}
        >
          {DROPS.slice(0, rainCount).map((d, i) => (
            <line
              key={i}
              x1={d.x}
              y1={-streakLen * d.len}
              x2={d.x + slant * 0.55}
              y2="0"
              className="rtl-rain"
              style={{
                animationDelay: `${d.delay}s`,
                animationDuration: `${(d.duration * (isDrizzle ? 1.5 : 1)).toFixed(2)}s`,
              }}
            />
          ))}
        </g>
      )}

      {snowCount > 0 && (
        <g data-testid="snow" fill="#f4f8ff" opacity={0.85}>
          {FLAKES.slice(0, snowCount).map((f, i) => (
            <g
              key={i}
              className="rtl-snowfall"
              style={{
                animationDelay: `${f.delay.toFixed(1)}s`,
                animationDuration: `${f.duration.toFixed(1)}s`,
              }}
            >
              {/* Sway is a separate nested animation so flakes wander sideways
                  as they fall instead of dropping on rails. */}
              <g
                className="rtl-snowsway"
                style={{
                  ['--rtl-amp' as string]: `${(f.sway * (1 + weather.windSpeed * 3)).toFixed(1)}px`,
                  animationDuration: `${f.swayDur.toFixed(1)}s`,
                  animationDelay: `${(-f.delay * 0.5).toFixed(1)}s`,
                }}
              >
                <circle cx={f.x} cy={-8} r={f.r} />
              </g>
            </g>
          ))}
        </g>
      )}

      {hailCount > 0 && (
        <g data-testid="hail" fill="#e8f4ff" opacity={0.9}>
          {HAIL.slice(0, hailCount).map((h, i) => (
            <circle
              key={i}
              cx={h.x}
              cy={-10}
              r={h.r}
              className="rtl-hail"
              style={{
                animationDelay: `${h.delay.toFixed(2)}s`,
                animationDuration: `${h.duration.toFixed(2)}s`,
              }}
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
