import { lerpHex, shadeHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'
import { bankY, MEADOW_PATH } from './geometry'

const rng = mulberry32(424)

// Grass clusters: detail gathers in bands rather than spreading evenly,
// leaving calm stretches that let the cabin and water breathe.
const TUFT_CLUSTERS = [120, 260, 460, 720, 940, 1200, 1380, 1520]
const TUFTS = TUFT_CLUSTERS.flatMap((cx) =>
  Array.from({ length: 4 }, () => {
    const x = cx + (rng() - 0.5) * 130
    return {
      x,
      y: bankY(x) + 4 + rng() * 30,
      s: 0.85 + rng() * 0.7,
      delay: rng() * 3,
      gust: rng() < 0.4,
    }
  }),
).filter((t) => t.y < 896)

const FLOWER_COLORS = ['#e8b4c8', '#f0d879', '#d9805f', '#c9d2f0']
const FLOWERS = TUFT_CLUSTERS.slice(0, 5).flatMap((cx) =>
  Array.from({ length: 2 }, () => {
    const x = cx + (rng() - 0.5) * 100
    return {
      x,
      y: bankY(x) + 10 + rng() * 22,
      color: FLOWER_COLORS[Math.floor(rng() * FLOWER_COLORS.length)],
      delay: rng() * 3,
    }
  }),
).filter((f) => f.y < 890)

const ROCKS = [
  { x: 420, y: 792, rx: 22, ry: 10 },
  { x: 990, y: 866, rx: 18, ry: 9 },
  { x: 1470, y: 862, rx: 26, ry: 12 },
]

export function Meadow({ palette, wind }: { palette: ScenePalette; wind: number }) {
  const grass = lerpHex(palette.ramp[4], '#ffffff', 0.16)
  const swayDuration = 3.6 - wind * 2.2
  const dockWood = shadeHex('#5b4230', 0.25 + 0.65 * palette.lightIntensity)
  return (
    <g data-testid="meadow">
      <path d={MEADOW_PATH} fill={palette.ramp[4]} />
      {/* bank edge highlight, warmed at golden hour */}
      <path
        d={MEADOW_PATH}
        fill="none"
        stroke={lerpHex(palette.ramp[4], palette.glow, 0.3)}
        strokeWidth="2.5"
        opacity="0.35"
      />

      {/* dock in perspective reaching out over the water */}
      <g data-testid="dock" fill={dockWood}>
        <polygon points="620 812 830 812 860 820 600 820" />
        {/* plank breaks */}
        {[660, 700, 740, 780, 820].map((px, i) => (
          <rect key={i} x={px} y={812 + i * 1.4} width="2.5" height="8" fill={shadeHex(dockWood, 0.7)} />
        ))}
        {/* reflected posts in the water */}
        <rect x="644" y="820" width="5" height="26" />
        <rect x="728" y="820" width="5" height="30" />
        <rect x="812" y="820" width="5" height="34" />
      </g>

      {ROCKS.map((r, i) => (
        <ellipse key={i} cx={r.x} cy={r.y} rx={r.rx} ry={r.ry} fill={shadeHex(palette.ramp[4], 0.55)} />
      ))}

      {/* clustered swaying grass */}
      <g stroke={grass} strokeWidth="2.4" strokeLinecap="round" fill="none">
        {TUFTS.map((t, i) => (
          <g key={i} transform={`translate(${t.x} ${t.y}) scale(${t.s})`}>
            <g
              className={t.gust ? 'rtl-sway rtl-gust' : 'rtl-sway'}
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

      {/* foreground framing: a cropped pine bough dipping into the top-left
          corner, and grass heads at the bottom-right — near-camera silhouettes
          that sell scale without competing with the focal path. */}
      <g fill={shadeHex(palette.ramp[4], 0.3)} opacity="0.96">
        {/* main branch sweeping down from the top-left corner */}
        <path d="M-24 -10 Q 56 22 156 8 L 162 22 Q 60 42 -22 10 Z" />
        {/* long thin needle sprays fanning down from the branch */}
        <path d="M8 4 L 20 -16 L 24 14 Z" />
        <path d="M30 12 L 46 -10 L 44 22 Z" />
        <path d="M58 16 L 78 -6 L 70 26 Z" />
        <path d="M88 16 L 110 -8 L 98 26 Z" />
        <path d="M118 14 L 142 -6 L 128 26 Z" />
        {/* a second, smaller bough lower-left for layered framing */}
        <path d="M-18 70 Q 40 86 96 76 L 100 86 Q 42 98 -20 82 Z" opacity="0.85" />
        <path d="M6 76 L 16 60 L 22 84 Z" opacity="0.85" />
        <path d="M34 82 L 48 64 L 50 90 Z" opacity="0.85" />
        <path d="M62 82 L 80 66 L 74 92 Z" opacity="0.85" />
      </g>
      <g stroke={shadeHex(grass, 0.5)} strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.9">
        <path d="M1600 880 Q 1572 842 1540 822" />
        <path d="M1600 866 Q 1560 838 1518 824" />
        <path d="M1600 852 Q 1548 832 1500 826" />
      </g>
    </g>
  )
}
