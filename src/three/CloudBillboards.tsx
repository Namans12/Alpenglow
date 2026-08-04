import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { lerpHex, type ScenePalette } from '../core/palette'
import type { CloudMix } from '../core/scene'
import { cloudDriftX } from './cloudDrift'
import { buildCirrusField, buildCumulusField, buildStratusField, type CloudPuff } from './cloudPlacement'
import { toWorld } from './coords'

// Same guard PrecipitationInstances.tsx uses — this scene had no
// continuously-animated content in this component until cloud drift, so it
// never needed to check this before.
function usePrefersReducedMotion(): boolean {
  const [reduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )
  return reduced
}

/**
 * A soft radial-alpha disc, generated once and shared by every puff — this
 * is what keeps a billboard plane from reading as a hard-edged geometric
 * shape. Built lazily (not at module scope) since it needs a real <canvas>,
 * which only exists once this component actually mounts inside a browser.
 */
function useSoftDiscTexture(): THREE.Texture {
  const texture = useMemo(() => {
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.55, 'rgba(255,255,255,0.65)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
    const tex = new THREE.CanvasTexture(canvas)
    tex.needsUpdate = true
    return tex
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

function Puff({ puff, texture, tint }: { puff: CloudPuff; texture: THREE.Texture; tint: string }) {
  const ref = useRef<THREE.Mesh>(null)
  const reducedMotion = usePrefersReducedMotion()
  const [wx, wy, wz] = toWorld(puff.x, puff.y, puff.z)

  // A cloud deck that never moves once placed reads as a photograph, not
  // weather — real clouds drift, and different altitudes drift at different
  // rates (see cloudDrift.ts). Purely a screen-space X nudge each frame;
  // world Y/Z stay fixed since this scene has no wind-driven vertical motion
  // to model.
  useFrame((state) => {
    const mesh = ref.current
    if (!mesh || reducedMotion) return
    const drift = cloudDriftX(puff, state.clock.getElapsedTime())
    const [dwx] = toWorld(puff.x + drift, puff.y, puff.z)
    mesh.position.x = dwx
  })

  return (
    <mesh ref={ref} position={[wx, wy, wz]}>
      <planeGeometry args={[puff.scale, puff.scale]} />
      {/* depthWrite=false: these are soft, overlapping, translucent billboards
          — they should blend over whatever's behind them, not carve a hard
          hole in the depth buffer. depthTest stays on (the default), which is
          what lets an opaque moon or mountain ridge already drawn in front
          correctly hide a puff behind it — real GPU depth-sorting instead of
          a fixed SVG paint order that could only ever put clouds uniformly in
          front of or behind the moon. */}
      <meshBasicMaterial
        map={texture}
        color={tint}
        transparent
        opacity={puff.opacity}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

export interface CloudBillboardsProps {
  clouds: CloudMix
  palette: ScenePalette
}

/**
 * The 3D replacement for Clouds.tsx: real depth-placed billboards instead of
 * flat painted bezier silhouettes, so the moon (also in this same scene, see
 * MoonMesh.tsx) can be genuinely occluded by — or show through gaps in —
 * whichever cloud deck is actually in front of it at its current depth.
 */
export function CloudBillboards({ clouds, palette }: CloudBillboardsProps) {
  const texture = useSoftDiscTexture()

  const puffs = useMemo(
    () => [
      ...buildStratusField(clouds.stratus, 701),
      ...buildCumulusField(clouds.cumulus, 802),
      ...buildCirrusField(clouds.cirrus, 903),
    ],
    [clouds.stratus, clouds.cumulus, clouds.cirrus],
  )

  // A gentle warm tint at golden hour/sunset (palette.glowEdge), otherwise
  // the palette's own pale ramp tone — matches the SVG clouds' underlighting.
  const tint = lerpHex(palette.ramp[1], palette.glowEdge, 0.12)

  if (puffs.length === 0) return null

  return (
    <group>
      {puffs.map((p, i) => (
        <Puff key={i} puff={p} texture={texture} tint={tint} />
      ))}
    </group>
  )
}
