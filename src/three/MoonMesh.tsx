import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { moonLitPath } from '../core/moonPhase'
import { clamp, lerpHex } from '../core/palette'
import { toWorld } from './coords'
import { mulberry32 } from '../core/prng'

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
function useMoonPhaseTexture(illumination: number, waxing: boolean, night: number): THREE.Texture {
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
    ctx.globalAlpha = 0.18 * night
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.fillStyle = '#e8ecf5'
    ctx.fill(new Path2D(moonLitPath(cx, cy, r, illumination, waxing)))
    ctx.save()
    ctx.clip(new Path2D(moonLitPath(cx, cy, r, illumination, waxing)))
    const rand = mulberry32(2141)
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = `rgba(62,68,83,${0.04 + rand() * 0.13})`
      ctx.beginPath(); ctx.ellipse(rand() * TEXTURE_SIZE, rand() * TEXTURE_SIZE, 1 + rand() * 10, 1 + rand() * 7, rand() * Math.PI, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }, [illumination, waxing, night])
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
  /** Atmospheric transmission along the light path. Dense cloud and fog
   * extinguish the disc instead of leaving it pasted over the weather. */
  transmission?: number
  night?: number
}

/**
 * The 3D replacement for layers/Moon.tsx: a real depth-placed disc instead
 * of a flat SVG element fixed at the top of the paint order. Sitting in the
 * same scene as the terrain and cloud billboards means it can now genuinely
 * sit "between the hills" (occluded by a mountain ridge in front of it) or
 * behind a passing cloud, purely from where it happens to fall in world
 * space — not a hand-authored z-index.
 */
export function MoonMesh({ x, y, illumination, phase, visible, transmission = 1, night = 1 }: MoonMeshProps) {
  const lit = clamp(illumination, 0, 1)
  const atmospheric = clamp(transmission, 0, 1)
  const waxing = phase < 0.5
  const texture = useMoonPhaseTexture(lit, waxing, clamp(night, 0, 1))
  if (!visible || atmospheric < 0.015) return null
  const [wx, wy, wz] = toWorld(x * 1600, y * 900, MOON_Z)
  const tint = lerpHex('#7b84a0', '#f4f1e8', lit)

  return (
    <mesh position={[wx, wy, wz]}>
      <circleGeometry args={[14, 48]} />
      <meshBasicMaterial
        map={texture}
        color={tint}
        transparent
        opacity={atmospheric * (0.35 + clamp(night, 0, 1) * 0.65)}
        depthWrite={false}
      />
    </mesh>
  )
}
