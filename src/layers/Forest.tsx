import { lerpHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'

const rng = mulberry32(313)
const BACK_ROW = Array.from({ length: 16 }, (_, i) => ({
  x: 30 + i * 100 + rng() * 55,
  y: 648 + rng() * 14,
  s: 0.75 + rng() * 0.45,
}))
const FRONT_ROW = Array.from({ length: 12 }, (_, i) => ({
  x: 10 + i * 135 + rng() * 70,
  y: 676 + rng() * 16,
  s: 1 + rng() * 0.55,
}))

function Pine({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <polygon points="0,-66 11,-38 -11,-38" />
      <polygon points="0,-50 15,-18 -15,-18" />
      <polygon points="0,-30 19,4 -19,4" />
      <rect x="-2" y="4" width="4" height="8" />
    </g>
  )
}

export function Forest({ palette }: { palette: ScenePalette }) {
  const back = lerpHex(palette.ramp[3], palette.haze, 0.4)
  return (
    <g data-testid="forest">
      <g fill={back}>
        {BACK_ROW.map((t, i) => (
          <Pine key={i} {...t} />
        ))}
      </g>
      <g fill={palette.ramp[3]}>
        {FRONT_ROW.map((t, i) => (
          <Pine key={i} {...t} />
        ))}
      </g>
    </g>
  )
}
