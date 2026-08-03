import { clamp, lerpHex, shadeHex, type ScenePalette } from '../core/palette'
import type { LightingState } from '../core/scene'
import { keySideIsLeft } from './Mountains'
import { buildTreeRow } from './treeShapes'

/**
 * A treeline massed along the far shore, in three depth planes.
 *
 * How much detail each plane gets is the whole trick of drawing a forest: at
 * distance a wood is a textured EDGE with no individual trees readable, at mid
 * distance you see clumps and value variation, and only in front do you see
 * individual crowns. Drawing every plane at the same detail — as the previous
 * version did, with one repeated symbol — flattens all three into a strip.
 */

// Cluster centres, unevenly spaced so the stand has real groves and gaps.
const BACK_CLUSTERS = [90, 300, 455, 620, 800, 1000, 1180, 1355, 1520]
const MID_CLUSTERS = [150, 360, 520, 700, 880, 1080, 1250, 1430]
const NEAR_CLUSTERS = [250, 740, 1180, 1420]

// Exported so the 3D forest (three/ForestInstances.tsx) can place real
// conifer meshes using the exact same clustering/placement as the SVG rows.
export const BACK_ROW = buildTreeRow(313, {
  clusters: BACK_CLUSTERS,
  perCluster: 3,
  baseY: 660,
  ySpread: 12,
  height: 46,
  heightVar: 0.9,
  widthRatio: 0.3,
  depth: 0.25,
  snagChance: 0.02,
})

export const MID_ROW = buildTreeRow(977, {
  clusters: MID_CLUSTERS,
  perCluster: 3,
  baseY: 678,
  ySpread: 14,
  height: 62,
  heightVar: 1,
  widthRatio: 0.32,
  depth: 0.6,
  snagChance: 0.06,
})

// baseY 694 + ySpread 8 used to give some trees a base y of up to 702 —
// past LAKE_Y (700, geometry.ts) — so the nearest, tallest trees looked like
// they were growing directly out of the lake instead of standing on a
// visible strip of shore. The foothill terrain they actually stand on
// (FOOTHILLS_PATH) is a hazy, low-contrast distance colour, not green
// foreground grass, so even clearing the waterline by a few px still read
// as "no visible shore" — pulled back further (674..682, an 18-26px margin)
// for an unambiguous sliver of ground beneath every trunk.
export const NEAR_ROW = buildTreeRow(5501, {
  clusters: NEAR_CLUSTERS,
  perCluster: 2,
  baseY: 674,
  ySpread: 8,
  height: 96,
  heightVar: 0.7,
  widthRatio: 0.34,
  depth: 1,
  snagChance: 0.1,
  jitter: 90,
})

export function Forest({
  palette,
  lighting,
  snowCover = 0,
}: {
  palette: ScenePalette
  lighting: LightingState
  /** 0..1 lying snow frosts the crowns. */
  snowCover?: number
}) {
  const { keyX, shadowStrength, night } = lighting
  const lit = keySideIsLeft(keyX)

  // Aerial perspective: each plane back is lighter, cooler and lower contrast.
  const back = lerpHex(palette.ramp[3], palette.haze, 0.5 + night * 0.1)
  const mid = lerpHex(palette.ramp[3], palette.haze, 0.22)
  const near = lerpHex(palette.ramp[3], '#0a1208', 0.12 + night * 0.2)
  const rim = lerpHex(palette.ramp[3], palette.glowCore, 0.12 + shadowStrength * 0.22)
  const snowTint = lerpHex('#ffffff', palette.haze, 0.25)

  // A flat single-color fill per row is what made the whole stand read as a
  // cut-paper silhouette rather than trees — each conifer's own crown-to-base
  // gradient (default objectBoundingBox, so every polygon gets its OWN local
  // top-lit/base-shadow ramp for free) gives every tree a sense of catching
  // light at the tip and sinking into its own shade lower down. The back row
  // stays a flat fill on purpose — at that distance a wood is a value edge,
  // not individual lit crowns (see the file-level design note above).
  const midTop = lerpHex(mid, palette.haze, 0.22)
  const midBase = shadeHex(mid, 0.62)
  const nearTop = lerpHex(near, palette.glowEdge, 0.1 + shadowStrength * 0.18)
  const nearBase = shadeHex(near, 0.5)

  const row = (
    trees: typeof BACK_ROW,
    fill: string,
    keyPrefix: string,
    detail: boolean,
  ) => (
    <g fill={fill}>
      {trees.map((t, i) => (
        <g
          key={`${keyPrefix}-${i}`}
          transform={`translate(${t.x.toFixed(0)} ${t.y.toFixed(0)}) rotate(${t.lean.toFixed(1)})`}
        >
          <polygon points={t.d} />
          {/* Snow settles on the crown, not the whole silhouette. */}
          {detail && snowCover > 0.15 && !t.snag && (
            <polygon
              points={t.d}
              fill={snowTint}
              opacity={clamp(snowCover, 0, 1) * 0.55}
              transform="translate(0 -3) scale(0.94)"
            />
          )}
        </g>
      ))}
    </g>
  )

  return (
    <g data-testid="forest">
      <defs>
        <linearGradient id="rtl-tree-mid-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={midTop} />
          <stop offset="100%" stopColor={midBase} />
        </linearGradient>
        <linearGradient id="rtl-tree-near-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={nearTop} />
          <stop offset="100%" stopColor={nearBase} />
        </linearGradient>
      </defs>
      {row(BACK_ROW, back, 'b', false)}
      {row(MID_ROW, 'url(#rtl-tree-mid-grad)', 'm', false)}
      {/* Near trees carry a key-light rim on their sunward side. */}
      <g>
        {row(NEAR_ROW, 'url(#rtl-tree-near-grad)', 'n', true)}
        <g
          fill={rim}
          opacity={0.35 + shadowStrength * 0.3}
          transform={lit ? 'translate(-2 0)' : 'translate(2 0)'}
          style={{ mixBlendMode: 'screen' as const }}
        >
          {NEAR_ROW.map((t, i) => (
            <g
              key={`r-${i}`}
              transform={`translate(${t.x.toFixed(0)} ${t.y.toFixed(0)}) rotate(${t.lean.toFixed(1)})`}
            >
              <polygon points={t.d} />
            </g>
          ))}
        </g>
      </g>
    </g>
  )
}
