import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { buildSmokePuffs, type SmokePuff } from './smokePlacement'
import { useWindClock } from './useWindClock'

const RISE_HEIGHT = 90
const CYCLE_SEC = 6

/** Same soft radial-alpha disc technique as FogBanks —
 *  generated once, shared by every puff, scaled per-instance. */
function useSoftDiscTexture(): THREE.Texture {
  const texture = useMemo(() => {
    const size = 64
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    gradient.addColorStop(0, 'rgba(255,255,255,0.9)')
    gradient.addColorStop(0.6, 'rgba(255,255,255,0.4)')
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

/**
 * Instancing doesn't give per-instance ALPHA (instanceColor only multiplies
 * RGB, so encoding "opacity" through it just tints fading puffs toward black
 * instead of fading them out) — with only a handful of puffs, a plain mesh
 * per puff with its own animated material.opacity is simpler and correct.
 */
function Puff({ puff, origin, texture }: { puff: SmokePuff; origin: [number, number, number]; texture: THREE.Texture }) {
  const meshRef = useRef<THREE.Mesh>(null)
  const materialRef = useRef<THREE.MeshStandardMaterial>(null)
  const clock = useWindClock()

  useFrame(() => {
    const mesh = meshRef.current
    const material = materialRef.current
    if (!mesh || !material) return
    const elapsed = clock.elapsed
    const cycle = CYCLE_SEC / puff.speedMul
    const localT = (((elapsed + puff.phase * cycle) % cycle) + cycle) % cycle
    const riseT = localT / cycle
    const gust = 0.35 + clock.windSpeed * 1.65
    const crosswind = clock.windDirX * clock.windSpeed * 22 * riseT
    const sway = (Math.sin(elapsed * puff.swayFreq + puff.swayPhase) * puff.swayAmp * gust + crosswind) * riseT
    const scale = (8 + riseT * 28) * puff.sizeMul
    mesh.position.set(origin[0] + sway, origin[1] + riseT * RISE_HEIGHT, origin[2])
    mesh.scale.set(scale, scale * 1.25, 1)
    material.opacity = Math.sin(Math.PI * riseT) * 0.10
  })

  return (
    <mesh ref={meshRef}>
      <planeGeometry args={[1, 1]} />
      <meshStandardMaterial
        ref={materialRef}
        map={texture}
        color="#cfd3d6"
        roughness={1}
        transparent
        opacity={0}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

export interface ChimneySmokeProps {
  /** World-space position of the chimney's top opening. */
  origin: [number, number, number]
  visible: boolean
}

/**
 * A soft, slowly rising and dissipating puff trail from the chimney — only
 * shown when windowsLit (a fire/stove implied to be going), the same signal
 * CabinMesh.tsx already uses for the window glow. Purely decorative, but a
 * lit cabin with a dead-still chimney reads as an abandoned stage prop next
 * to a scene this otherwise alive with weather and light.
 */
export function ChimneySmoke({ origin, visible }: ChimneySmokeProps) {
  // Overlapping, evenly emitted wisps form a continuous plume. Five tiny
  // randomly spaced unlit discs looked like floating lights after dark.
  const puffs = useMemo(() => buildSmokePuffs(6001, 24).map((puff, i) => ({ ...puff, phase: i / 24, speedMul: 1 })), [])
  const texture = useSoftDiscTexture()

  if (!visible) return null

  return (
    <group>
      {puffs.map((puff, i) => (
        <Puff key={i} puff={puff} origin={origin} texture={texture} />
      ))}
    </group>
  )
}
