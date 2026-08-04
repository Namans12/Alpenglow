import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Rainbow as RainbowState } from '../core/optics'
import { LAKE_Y } from '../layers/geometry'
import { toWorld } from './coords'
import { buildRainbowBands } from './rainbowBands'

// Farther than every mountain range (far range sits at -260, see
// TerrainMesh.tsx) so real terrain occludes the bow's lower half for free —
// the SVG version relied on paint order for this ("placed after clouds but
// before Mountains"); here it's genuine depth-testing against actual
// heightfield geometry instead.
const RAINBOW_Z = -280

const TEX_SIZE = 512

function buildRainbowTexture(baseRadius: number): THREE.Texture {
  const bands = buildRainbowBands(baseRadius)
  const scale = TEX_SIZE / 2 / bands.outerRadius
  const cx = TEX_SIZE / 2
  const cy = TEX_SIZE / 2

  const canvas = document.createElement('canvas')
  canvas.width = TEX_SIZE
  canvas.height = TEX_SIZE
  const ctx = canvas.getContext('2d')!

  // Faint secondary bow first, so the brighter primary bow paints over any
  // overlap at the seam.
  ctx.globalAlpha = 0.4
  for (const band of bands.secondary) {
    ctx.beginPath()
    ctx.arc(cx, cy, band.radius * scale, 0, Math.PI * 2)
    ctx.strokeStyle = band.color
    ctx.lineWidth = band.strokeWidth * scale
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  for (const band of bands.primary) {
    ctx.beginPath()
    ctx.arc(cx, cy, band.radius * scale, 0, Math.PI * 2)
    ctx.strokeStyle = band.color
    ctx.lineWidth = band.strokeWidth * scale
    ctx.stroke()
  }

  // Soft inner wash — the sky reads slightly brighter inside the primary bow.
  ctx.globalAlpha = 0.05
  ctx.beginPath()
  ctx.arc(cx, cy, bands.washRadius * scale, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.globalAlpha = 1

  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

export interface RainbowArcProps {
  rainbow: RainbowState | null
}

/**
 * The 3D replacement for layers/Rainbow.tsx: same geometric bow (primary +
 * secondary, centred on the antisolar point, radius from core/optics.ts's
 * strict sunlit-shower gating), rendered as real depth-tested geometry so
 * the terrain occludes its lower half instead of relying on SVG paint order.
 */
export function RainbowArc({ rainbow }: RainbowArcProps) {
  const skip = !rainbow || rainbow.opacity < 0.02

  const bands = useMemo(() => (rainbow ? buildRainbowBands(rainbow.r) : null), [rainbow?.r])
  const texture = useMemo(() => (bands ? buildRainbowTexture(rainbow!.r) : null), [bands, rainbow?.r])
  useEffect(() => () => texture?.dispose(), [texture])

  if (skip || !bands || !texture) return null

  const size = bands.outerRadius * 2
  // The lake is a separate raw-WebGL canvas underneath this one (see
  // webgl/SkyWaterCanvas.tsx) with no shared depth buffer, so real mountain
  // geometry can occlude this arc but the water surface never can. Without
  // this cap the bow's lower reaches would show through onto the water
  // instead of stopping at the shoreline, the one thing depth-testing here
  // can't fix for free — same manual-cap situation the old SVG twilight
  // bands were in before real terrain occlusion existed for them.
  const topY = rainbow.cy - bands.outerRadius
  const bottomY = Math.min(rainbow.cy + bands.outerRadius, LAKE_Y)
  if (bottomY <= topY) return null
  const cropFraction = (bottomY - topY) / size
  texture.repeat.set(1, cropFraction)
  texture.offset.set(0, 1 - cropFraction)

  const [wx, wy, wz] = toWorld(rainbow.cx, (topY + bottomY) / 2, RAINBOW_Z)

  return (
    <mesh position={[wx, wy, wz]}>
      <planeGeometry args={[size, bottomY - topY]} />
      <meshBasicMaterial
        map={texture}
        transparent
        opacity={rainbow.opacity}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}
