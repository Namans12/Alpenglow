import { lerpHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'
import type { LightingState } from '../core/scene'
import { keySideIsLeft } from './Mountains'

/**
 * A treeline massed along the far shore. Pines are clustered into canopy
 * groups with deliberate gaps, plus a few hero pines that break the
 * silhouette. Each pine uses three asymmetric tier polygons so the
 * construction stays graphic without repeating one rigid symbol.
 */

interface Pine {
  x: number
  y: number
  s: number
  lean: number
}

const rng = mulberry32(313)

// Cluster centers across the far shore; pines gather densely around each
// center with empty stretches between, breaking the even cadence.
const CLUSTERS = [120, 330, 470, 640, 820, 1010, 1180, 1360, 1500]
function clusteredRow(
  baseY: number,
  spread: number,
  perCluster: number,
  scaleMin: number,
  scaleRange: number,
): Pine[] {
  const out: Pine[] = []
  for (const cx of CLUSTERS) {
    for (let k = 0; k < perCluster; k++) {
      const x = cx + (rng() - 0.5) * 150
      out.push({
        x,
        y: baseY + rng() * spread,
        s: scaleMin + rng() * scaleRange,
        lean: (rng() - 0.5) * 0.12,
      })
    }
  }
  return out.sort((a, b) => a.y - b.y)
}

const BACK_ROW = clusteredRow(660, 12, 2, 0.7, 0.4)
const MID_ROW = clusteredRow(678, 14, 2, 0.9, 0.5)
// A handful of hero pines that punctuate the treeline.
const HERO_ROW: Pine[] = [
  { x: 250, y: 692, s: 1.5, lean: 0.04 },
  { x: 740, y: 696, s: 1.7, lean: -0.03 },
  { x: 1180, y: 694, s: 1.45, lean: 0.05 },
  { x: 1420, y: 698, s: 1.35, lean: -0.04 },
]

function Pine({ x, y, s, lean }: Pine) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s}) rotate(${lean * 60})`}>
      {/* asymmetric tiers — slightly off-center so no two read identically */}
      <polygon points="0,-68 9,-44 -11,-42" />
      <polygon points="0,-52 14,-20 -16,-18" />
      <polygon points="0,-30 19,6 -21,4" />
      <rect x="-2" y="4" width="4" height="9" />
    </g>
  )
}

export function Forest({
  palette,
  lighting,
}: {
  palette: ScenePalette
  lighting: LightingState
}) {
  const { keyX, shadowStrength, night } = lighting
  const lit = keySideIsLeft(keyX)
  // Three depth values: distant canopy (cooler, lifted toward haze), the
  // main treeline, and the lit edge that catches the key light.
  const back = lerpHex(palette.ramp[3], palette.haze, 0.5 + night * 0.1)
  const main = lerpHex(palette.ramp[3], '#0a1208', 0.12 + night * 0.2)
  const rim = lerpHex(palette.ramp[3], palette.glow, 0.12 + shadowStrength * 0.22)
  return (
    <g data-testid="forest">
      <g fill={back}>
        {BACK_ROW.map((t, i) => (
          <Pine key={`b-${i}`} {...t} />
        ))}
      </g>
      <g fill={main}>
        {MID_ROW.map((t, i) => (
          <Pine key={`m-${i}`} {...t} />
        ))}
      </g>
      {/* hero pines with a key-light rim on their lit side */}
      {HERO_ROW.map((t, i) => (
        <g key={`h-${i}`}>
          <g fill={main}>
            <Pine {...t} />
          </g>
          <g
            fill={rim}
            opacity={0.35 + shadowStrength * 0.3}
            transform={lit ? 'translate(-2 0)' : 'translate(2 0)'}
            style={{ mixBlendMode: 'screen' as const }}
          >
            <Pine {...t} />
          </g>
        </g>
      ))}
    </g>
  )
}
