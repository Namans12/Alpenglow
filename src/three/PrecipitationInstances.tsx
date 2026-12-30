import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { clamp } from '../core/palette'
import type { WeatherState } from '../core/weather'
import { toWorld } from './coords'
import { useWindClock } from './useWindClock'
import {
  buildHailField,
  buildRainField,
  buildSnowField,
  lightningFlashOpacity,
  CANVAS_H,
  CANVAS_W,
  type HailStone,
  type RainDrop,
  type SnowFlake,
} from './precipitationFields'

const DEG2RAD = Math.PI / 180

// Spans a real depth range (behind the near trees, in front of the far
// mountains) instead of a single flat plane, so precipitation gets genuine
// depth occlusion for free from the scene's existing geometry — some
// streaks pass behind the cabin/forest, some fall in front, exactly like
// real rain would relative to real objects.
const PRECIP_Z_NEAR = 260
const PRECIP_Z_FAR = -120

function usePrefersReducedMotion(): boolean {
  const [reduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )
  return reduced
}

/** Deterministic per-particle depth/lean so the field reads as one scene,
 *  not a flat card of identical streaks. */
function hashFor(x: number, salt: number): number {
  const s = Math.sin(x * 12.9898 + salt * 37.719) * 43758.5453
  return s - Math.floor(s)
}

function RainField({
  drops,
  fallSpeed,
  slantDeg,
  streakLen,
  color,
  opacity,
  reducedMotion,
}: {
  drops: RainDrop[]
  fallSpeed: number
  slantDeg: number
  streakLen: number
  color: string
  opacity: number
  reducedMotion: boolean
}) {
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 5)
    g.translate(0, 0.5, 0)
    return g
  }, [])
  useEffect(() => () => geo.dispose(), [geo])
  const ref = useRef<THREE.InstancedMesh>(null)
  const frozenY = useRef<number[]>([])
  const clock = useWindClock()
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const elapsed = clock.elapsed
    drops.forEach((d, i) => {
      let screenY: number
      if (reducedMotion) {
        screenY = frozenY.current[i] ?? (frozenY.current[i] = d.phase * CANVAS_H)
      } else {
        const travel = elapsed * fallSpeed * d.speedMul
        screenY = ((d.phase * CANVAS_H + travel) % (CANVAS_H + 120)) - 60
      }
      const depth = hashFor(d.x, 1)
      const z = PRECIP_Z_FAR + depth * (PRECIP_Z_NEAR - PRECIP_Z_FAR)
      // Trajectories follow the wind angle, not just their painted lean.
      const screenX = ((d.x + screenY * Math.tan(slantDeg * DEG2RAD)) % CANVAS_W + CANVAS_W) % CANVAS_W
      const [wx, wy, wz] = toWorld(screenX, screenY, z)
      dummy.position.set(wx, wy, wz)
      dummy.rotation.set(0, 0, slantDeg * DEG2RAD)
      const width = 0.25 + depth * 0.55
      dummy.scale.set(width, streakLen * d.len * (0.35 + depth * 0.65), width)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })

  if (drops.length === 0) return null
  return (
    <instancedMesh ref={ref} args={[geo, undefined, drops.length]} count={drops.length} frustumCulled={false}>
      <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
    </instancedMesh>
  )
}

function SnowField({
  flakes,
  fallSpeed,
  windSpeed,
  reducedMotion,
}: {
  flakes: SnowFlake[]
  fallSpeed: number
  windSpeed: number
  reducedMotion: boolean
}) {
  const geo = useMemo(() => new THREE.SphereGeometry(1, 6, 5), [])
  useEffect(() => () => geo.dispose(), [geo])
  const ref = useRef<THREE.InstancedMesh>(null)
  const frozen = useRef<Array<{ y: number; x: number }>>([])
  const clock = useWindClock()
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const elapsed = clock.elapsed
    flakes.forEach((f, i) => {
      let screenY: number
      let sway: number
      if (reducedMotion) {
        const cached = frozen.current[i] ?? (frozen.current[i] = { y: f.phase * CANVAS_H, x: 0 })
        screenY = cached.y
        sway = cached.x
      } else {
        const travel = elapsed * fallSpeed * f.speedMul
        screenY = ((f.phase * CANVAS_H + travel) % (CANVAS_H + 120)) - 60
        sway = Math.sin(elapsed * f.swayFreq + f.swayPhase) * f.swayAmp * (1 + windSpeed * 2)
      }
      const z = PRECIP_Z_FAR + hashFor(f.x, 2) * (PRECIP_Z_NEAR - PRECIP_Z_FAR)
      const [wx, wy, wz] = toWorld(f.x + sway, screenY, z)
      dummy.position.set(wx, wy, wz)
      dummy.scale.setScalar(f.r)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })

  if (flakes.length === 0) return null
  return (
    <instancedMesh ref={ref} args={[geo, undefined, flakes.length]} count={flakes.length} frustumCulled={false}>
      <meshBasicMaterial color="#f4f8ff" transparent opacity={0.88} depthWrite={false} />
    </instancedMesh>
  )
}

function HailField({
  stones,
  fallSpeed,
  reducedMotion,
}: {
  stones: HailStone[]
  fallSpeed: number
  reducedMotion: boolean
}) {
  const geo = useMemo(() => new THREE.SphereGeometry(1, 6, 5), [])
  useEffect(() => () => geo.dispose(), [geo])
  const ref = useRef<THREE.InstancedMesh>(null)
  const frozenY = useRef<number[]>([])
  const clock = useWindClock()
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const elapsed = clock.elapsed
    stones.forEach((h, i) => {
      const screenY = reducedMotion
        ? (frozenY.current[i] ?? (frozenY.current[i] = h.phase * CANVAS_H))
        : ((h.phase * CANVAS_H + elapsed * fallSpeed * h.speedMul) % (CANVAS_H + 120)) - 60
      const z = PRECIP_Z_FAR + hashFor(h.x, 3) * (PRECIP_Z_NEAR - PRECIP_Z_FAR)
      const [wx, wy, wz] = toWorld(h.x, screenY, z)
      dummy.position.set(wx, wy, wz)
      dummy.scale.setScalar(h.r)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })

  if (stones.length === 0) return null
  return (
    <instancedMesh ref={ref} args={[geo, undefined, stones.length]} count={stones.length} frustumCulled={false}>
      <meshBasicMaterial color="#e8f4ff" transparent opacity={0.92} depthWrite={false} />
    </instancedMesh>
  )
}

/** A near-camera flash plane standing in for the SVG's full-canvas white
 *  lightning wash, plus two staggered bolts (matching WeatherLayer.tsx's two
 *  BOLTS) so a storm doesn't flash in perfect unison every time. */
function LightningFlash() {
  const ref = useRef<THREE.Mesh>(null)
  const clock = useWindClock()
  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const elapsed = clock.elapsed
    const a = lightningFlashOpacity(elapsed, 9, 0)
    const b = lightningFlashOpacity(elapsed, 11, 5.4)
    const material = mesh.material as THREE.MeshBasicMaterial
    material.opacity = Math.max(a * 0.5, b * 0.4)
  })
  const [wx, wy, wz] = toWorld(CANVAS_W / 2, CANVAS_H / 2, PRECIP_Z_NEAR + 5)
  return (
    <mesh ref={ref} position={[wx, wy, wz]} renderOrder={999}>
      <planeGeometry args={[CANVAS_W * 1.4, CANVAS_H * 1.4]} />
      <meshBasicMaterial color="#eaf2ff" transparent opacity={0} depthWrite={false} depthTest={false} />
    </mesh>
  )
}

export interface PrecipitationInstancesProps {
  weather: WeatherState
}

/**
 * The 3D replacement for layers/WeatherLayer.tsx: this was the single
 * biggest weather-accuracy gap in the 3D scene — it could render a
 * beautifully lit forest during an actual thunderstorm with no rain, snow,
 * or lightning at all. Phase-specific like the SVG version (drizzle, rain,
 * snow, and hail all move and look different, not one recoloured system),
 * animated in real time via useFrame, and spread across a real depth range
 * so it gets correct occlusion from the terrain/forest/cabin for free.
 */
export function PrecipitationInstances({ weather }: PrecipitationInstancesProps) {
  const reducedMotion = usePrefersReducedMotion()
  const kind = weather.precipKind ?? (weather.rainIntensity > 0 ? 'rain' : 'none')
  const rainIntensity = clamp(weather.rainIntensity, 0, 1)
  const snowIntensity = clamp(weather.snowIntensity ?? 0, 0, 1)
  const windSpeed = clamp(weather.windSpeed, 0, 1)
  const dirX = weather.windDirX ?? -1

  const isHail = kind === 'hail'
  const isDrizzle = kind === 'drizzle'

  const rainField = useMemo(() => buildRainField(991), [])
  const snowField = useMemo(() => buildSnowField(773), [])
  const hailField = useMemo(() => buildHailField(551), [])

  const rainCount = kind !== 'rain' && !isDrizzle ? 0 : Math.round((isDrizzle ? clamp(0.55 + rainIntensity * 0.45, 0, 1) : rainIntensity) * rainField.length)
  const snowCount = Math.round(snowIntensity * snowField.length)
  const hailCount = isHail ? Math.round(rainIntensity * hailField.length) : 0

  const activeRain = useMemo(() => (isHail ? [] : rainField.slice(0, rainCount)), [rainField, rainCount, isHail])
  const activeSnow = useMemo(() => snowField.slice(0, snowCount), [snowField, snowCount])
  const activeHail = useMemo(() => hailField.slice(0, hailCount), [hailField, hailCount])

  const slantDeg = dirX * (10 + windSpeed * 45)
  const streakLen = isDrizzle ? 12 : 34 + rainIntensity * 26
  const streakColor = weather.freezing ? '#cfe4f2' : '#9fb6d8'
  const streakOpacity = isDrizzle ? 0.3 : 0.55 + rainIntensity * 0.22
  const rainFallSpeed = (isDrizzle ? 900 : 1300) * (1 + windSpeed * 0.3)
  const snowFallSpeed = 75 + windSpeed * 40
  const hailFallSpeed = 2200

  return (
    <group userData={{ excludeFromWaterReflection: true }}>
      <RainField
        drops={activeRain}
        fallSpeed={rainFallSpeed}
        slantDeg={slantDeg}
        streakLen={streakLen}
        color={streakColor}
        opacity={streakOpacity}
        reducedMotion={reducedMotion}
      />
      <SnowField flakes={activeSnow} fallSpeed={snowFallSpeed} windSpeed={windSpeed} reducedMotion={reducedMotion} />
      <HailField stones={activeHail} fallSpeed={hailFallSpeed} reducedMotion={reducedMotion} />
      {weather.storm && <LightningFlash />}
    </group>
  )
}
