import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { moonLitPath } from '../core/moonPhase'
import { clamp, lerpHex } from '../core/palette'
import { toWorld } from './coords'

// Placed further away than every terrain range (the farthest, -260 to -360,
// is the far mountain range and cirrus deck) — the moon is the single most
// distant object in the scene, so cloud puffs and mountain ridges can both
// legitimately occlude it via ordinary GPU depth-testing.
const MOON_Z = -400
const TEXTURE_SIZE = 128

/**
 * A canvas-drawn phase texture, reusing the exact same terminator geometry
 * (`moonLitPath`) the SVG moon (`layers/Moon.tsx`) draws with — via
 * `Path2D`, which parses SVG path syntax (including elliptical arcs)
 * directly, so there's no separate canvas-specific reimplementation to drift
 * out of sync. Without this the 3D moon was always a flat, uniform disc —
 * no phase at all — which wouldn't match the SVG moon at the same date/time.
 */
function useMoonPhaseTexture(illumination: number, waxing: boolean): THREE.Texture {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = TEXTURE_SIZE
    canvas.height = TEXTURE_SIZE
    const ctx = canvas.getContext('2d')!
    const cx = TEXTURE_SIZE / 2
    const cy = TEXTURE_SIZE / 2
    const r = TEXTURE_SIZE / 2 - 2
    // Faint dark-limb base (earthshine), then the real lit shape on top.
    ctx.fillStyle = '#3a3f52'
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e8ecf5'
    ctx.fill(new Path2D(moonLitPath(cx, cy, r, illumination, waxing)))
    const tex = new THREE.CanvasTexture(canvas)
    tex.needsUpdate = true
    return tex
  }, [illumination, waxing])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

export interface MoonMeshProps {
  x: number
  y: number
  illumination: number
  /** 0..1 lunar cycle position — <0.5 waxing (right limb lit), >=0.5 waning. */
  phase: number
  visible: boolean
}

/**
 * The 3D replacement for layers/Moon.tsx: a real depth-placed disc instead
 * of a flat SVG element fixed at the top of the paint order. Sitting in the
 * same scene as the terrain and cloud billboards means it can now genuinely
 * sit "between the hills" (occluded by a mountain ridge in front of it) or
 * behind a passing cloud, purely from where it happens to fall in world
 * space — not a hand-authored z-index.
 */
export function MoonMesh({ x, y, illumination, phase, visible }: MoonMeshProps) {
  const lit = clamp(illumination, 0, 1)
  const waxing = phase < 0.5
  const texture = useMoonPhaseTexture(lit, waxing)
  if (!visible) return null
  const [wx, wy, wz] = toWorld(x * 1600, y * 900, MOON_Z)
  const tint = lerpHex('#7b84a0', '#f4f1e8', lit)

  return (
    <mesh position={[wx, wy, wz]}>
      <circleGeometry args={[26, 40]} />
      <meshStandardMaterial
        map={texture}
        emissiveMap={texture}
        emissive={tint}
        roughness={0.9}
        emissiveIntensity={0.25 + lit * 0.35}
      />
    </mesh>
  )
}
