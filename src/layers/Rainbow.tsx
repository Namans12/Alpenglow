import type { Rainbow as RainbowState } from '../core/optics'

// A rainbow is strictly geometric: a circle centred on the antisolar point,
// radius fixed by the refractive index of water (~42° for the primary bow,
// reversed order at ~51° for the much fainter secondary). optics.ts already
// gates existence on the physical precondition — sunlit shower, sun below
// 42° — so this component only has to draw the arc.
//
// It is deliberately placed in the layer stack AFTER clouds but BEFORE
// Mountains: the terrain then occludes the lower portion for free, which is
// exactly the real geometry (the bow's centre sits below the horizon).

const PRIMARY_BANDS = [
  { color: '#8a2be2', width: 1 }, // violet, innermost
  { color: '#4169e1', width: 1 },
  { color: '#22a6c4', width: 1 },
  { color: '#3fae4a', width: 1 },
  { color: '#e8d92a', width: 1 },
  { color: '#f08c1e', width: 1 },
  { color: '#e0453a', width: 1 }, // red, outermost
]

export function Rainbow({ rainbow }: { rainbow: RainbowState | null }) {
  if (!rainbow || rainbow.opacity < 0.02) return null
  const bandWidth = rainbow.r * 0.028
  const totalBands = PRIMARY_BANDS.length

  return (
    <g
      data-testid="rainbow"
      opacity={rainbow.opacity}
      style={{ mixBlendMode: 'screen' as const }}
      pointerEvents="none"
      aria-hidden="true"
    >
      {/* Faint secondary bow: larger radius, reversed colour order, roughly
          half as bright — Alexander's dark band sits in the gap between. */}
      <g opacity={0.4}>
        {PRIMARY_BANDS.slice()
          .reverse()
          .map((b, i) => (
            <circle
              key={`s-${i}`}
              cx={rainbow.cx}
              cy={rainbow.cy}
              r={rainbow.r * 1.24 + i * bandWidth}
              fill="none"
              stroke={b.color}
              strokeWidth={bandWidth * 1.1}
            />
          ))}
      </g>

      {PRIMARY_BANDS.map((b, i) => (
        <circle
          key={i}
          cx={rainbow.cx}
          cy={rainbow.cy}
          r={rainbow.r - i * bandWidth}
          fill="none"
          stroke={b.color}
          strokeWidth={bandWidth * 1.15}
        />
      ))}
      {/* Soft inner wash — the sky is always slightly brighter inside the
          primary bow than outside it. */}
      <circle cx={rainbow.cx} cy={rainbow.cy} r={rainbow.r - totalBands * bandWidth} fill="#ffffff" opacity={0.05} />
    </g>
  )
}
