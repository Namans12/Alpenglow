import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { lerpHex, type ScenePalette } from '../core/palette'
import { toWorld } from './coords'
import { FOG_BANKS, fogDriftX, type FogBankDef } from './fogPlacement'
import { useWindClock } from './useWindClock'

/** A soft radial-alpha disc stretched by plane scale into each bank's ellipse
 *  — the same "generate once, scale per-instance" trick CloudVolume uses,
 *  so a flat plane reads as a hazy drifting mass instead of a hard-edged card. */
function useSoftDiscTexture(): THREE.Texture {
  const texture = useMemo(() => {
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    gradient.addColorStop(0, 'rgba(255,255,255,0.8)')
    gradient.addColorStop(0.55, 'rgba(255,255,255,0.45)')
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

function Bank({
  bank,
  texture,
  color,
  opacity,
}: {
  bank: FogBankDef
  texture: THREE.Texture
  color: string
  opacity: number
}) {
  const ref = useRef<THREE.Mesh>(null)
  const clock = useWindClock()

  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const drift = fogDriftX(bank, clock.elapsed) * clock.windDirX
    const [wx, wy, wz] = toWorld(bank.x + drift, bank.y, bank.z)
    mesh.position.set(wx, wy, wz)
  })

  return (
    <mesh ref={ref}>
      <planeGeometry args={[bank.rx * 2, bank.ry * 2]} />
      <meshBasicMaterial
        map={texture}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

export interface FogBanksProps {
  /** 0..1, same channel as SVG Fog's `amount` (scene.clouds.fog). */
  amount: number
  palette: ScenePalette
}

/**
 * The 3D replacement for layers/Lake.tsx's <Fog>: low mist banks hugging the
 * shoreline, drifting sideways in real time. Positioned at a Z depth between
 * the back/mid treeline and the near trees/cabin (see coords.ts's depth
 * conventions) so it naturally sits in front of the far shore and behind the
 * foreground the way real ground fog would, using the scene's existing
 * depth buffer instead of a fixed SVG paint order.
 */
export function FogBanks({ amount, palette }: FogBanksProps) {
  const texture = useSoftDiscTexture()
  const color = lerpHex('#ffffff', palette.haze, 0.35)

  if (amount < 0.05) return null

  return (
    <group>
      {FOG_BANKS.map((bank, i) => (
        <Bank key={i} bank={bank} texture={texture} color={color} opacity={amount * 0.5} />
      ))}
    </group>
  )
}
