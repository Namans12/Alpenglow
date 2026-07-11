import { lerpHex, shadeHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'
import { bankY, MEADOW_PATH } from './geometry'

const rng = mulberry32(424)

const TUFTS = Array.from({ length: 20 }, () => {
  const x = 30 + rng() * 1540
  return { x, y: bankY(x) + 4 + rng() * 30, s: 0.8 + rng() * 0.7, delay: rng() * 3 }
}).filter((t) => t.y < 896)

const FLOWER_COLORS = ['#e8b4c8', '#f0d879', '#d9805f', '#c9d2f0']
const FLOWERS = Array.from({ length: 8 }, () => {
  const x = 80 + rng() * 1440
  return {
    x,
    y: bankY(x) + 10 + rng() * 22,
    color: FLOWER_COLORS[Math.floor(rng() * FLOWER_COLORS.length)],
    delay: rng() * 3,
  }
}).filter((f) => f.y < 890)

const ROCKS = [
  { x: 420, y: 792, rx: 22, ry: 10 },
  { x: 990, y: 866, rx: 18, ry: 9 },
  { x: 1470, y: 862, rx: 26, ry: 12 },
]

export function Meadow({ palette, wind }: { palette: ScenePalette; wind: number }) {
  const grass = lerpHex(palette.ramp[4], '#ffffff', 0.16)
  const swayDuration = 3.6 - wind * 2.2
  return (
    <g data-testid="meadow">
      <path d={MEADOW_PATH} fill={palette.ramp[4]} />
      {/* bank edge highlight */}
      <path
        d={MEADOW_PATH}
        fill="none"
        stroke={lerpHex(palette.ramp[4], palette.glow, 0.3)}
        strokeWidth="2.5"
        opacity="0.35"
      />

      {/* dock reaching from the shore out over the water */}
      <g data-testid="dock" fill={shadeHex('#5b4230', 0.25 + 0.65 * palette.lightIntensity)}>
        <rect x="620" y="812" width="210" height="8" rx="2" />
        <rect x="648" y="818" width="5" height="24" />
        <rect x="726" y="818" width="5" height="28" />
        <rect x="804" y="818" width="5" height="32" />
      </g>

      {ROCKS.map((r, i) => (
        <ellipse key={i} cx={r.x} cy={r.y} rx={r.rx} ry={r.ry} fill={shadeHex(palette.ramp[4], 0.55)} />
      ))}

      {/* swaying grass */}
      <g stroke={grass} strokeWidth="2.4" strokeLinecap="round" fill="none">
        {TUFTS.map((t, i) => (
          <g key={i} transform={`translate(${t.x} ${t.y}) scale(${t.s})`}>
            <g
              className="rtl-sway"
              style={{ animationDuration: `${swayDuration}s`, animationDelay: `-${t.delay}s` }}
            >
              <path d="M0 0 Q -4 -12 -2 -22" />
              <path d="M1 0 Q 2 -14 6 -20" />
              <path d="M-1 0 Q -1 -16 1 -26" />
            </g>
          </g>
        ))}
      </g>

      {/* wildflowers */}
      <g>
        {FLOWERS.map((f, i) => (
          <g key={i} transform={`translate(${f.x} ${f.y})`}>
            <g
              className="rtl-sway"
              style={{ animationDuration: `${swayDuration + 0.6}s`, animationDelay: `-${f.delay}s` }}
            >
              <line x1="0" y1="0" x2="0" y2="-14" stroke={grass} strokeWidth="1.5" />
              <circle
                cx="0"
                cy="-16"
                r="3.2"
                fill={shadeHex(f.color, 0.3 + 0.7 * palette.lightIntensity)}
              />
            </g>
          </g>
        ))}
      </g>
    </g>
  )
}
