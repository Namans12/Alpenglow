import { shadeHex } from '../core/palette'

const TREES = [
  { x: 120, y: 820, s: 1 },
  { x: 200, y: 840, s: 1.3 },
  { x: 320, y: 830, s: 0.9 },
  { x: 420, y: 855, s: 1.1 },
  { x: 1180, y: 835, s: 1.2 },
  { x: 1290, y: 850, s: 1 },
  { x: 1420, y: 830, s: 1.4 },
  { x: 1520, y: 855, s: 0.95 },
]

function Pine({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <polygon points="0,-46 14,0 -14,0" />
      <polygon points="0,-60 11,-24 -11,-24" />
      <rect x="-2.5" y="0" width="5" height="10" />
    </g>
  )
}

export function Trees({ lightIntensity }: { lightIntensity: number }) {
  const fill = shadeHex('#1d3a2a', 0.15 + 0.7 * lightIntensity)
  return (
    <g data-testid="trees" fill={fill}>
      {TREES.map((t, i) => (
        <Pine key={i} {...t} />
      ))}
    </g>
  )
}
