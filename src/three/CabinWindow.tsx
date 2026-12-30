import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mulberry32 } from '../core/prng'
import type { WeatherState } from '../core/weather'
import { unit } from '../core/lightTransport'

/** Exterior droplets and interior condensation are different surface effects.
 * With no humidity/dew-point observation, fog/cold/rain give a bounded visual
 * estimate of condensation rather than pretending to calculate dew point. */
export function windowMoisture(weather: WeatherState) {
  const rain = unit(weather.rainIntensity)
  const cold = Number.isFinite(weather.temperatureC) ? unit((8 - weather.temperatureC!) / 16) : unit(weather.coldTint)
  return { rain, condensation: unit(unit(weather.fogDensity) * 0.65 + rain * 0.38 + cold * 0.25) }
}

export function CabinWindow({ width, height, lit, weather }: {
  width: number; height: number; lit: boolean; weather: WeatherState
}) {
  const moisture = windowMoisture(weather)
  const textures = useMemo(() => {
    const drops = document.createElement('canvas'); drops.width = drops.height = 256
    const ctx = drops.getContext('2d')!
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 256, 256)
    const rand = mulberry32(1838)
    for (let i = 0; i < 160; i++) {
      const x = rand() * 256, y = rand() * 256, radius = 1 + rand() * 4
      const gradient = ctx.createRadialGradient(x - radius * 0.25, y - radius * 0.3, 0, x, y, radius)
      gradient.addColorStop(0, '#ededed'); gradient.addColorStop(0.65, '#aaaaaa'); gradient.addColorStop(1, '#808080')
      ctx.fillStyle = gradient; ctx.beginPath(); ctx.ellipse(x, y, radius, radius * 1.35, 0, 0, Math.PI * 2); ctx.fill()
      if (i % 9 === 0) { ctx.strokeStyle = '#999999'; ctx.lineWidth = radius * 0.65; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x + rand()*2,y+10+rand()*25); ctx.stroke() }
    }
    const interior = document.createElement('canvas'); interior.width = interior.height = 128
    const room = interior.getContext('2d')!
    const glow = room.createRadialGradient(86, 40, 3, 64, 64, 100)
    glow.addColorStop(0, '#e0b16d'); glow.addColorStop(0.45, '#766048'); glow.addColorStop(1, '#19232b')
    room.fillStyle = glow; room.fillRect(0,0,128,128)
    room.fillStyle = '#29271f'; room.fillRect(0,93,128,7); room.fillRect(90,66,8,31)
    room.fillStyle = '#b59c7d'; room.beginPath(); room.moveTo(79,66); room.lineTo(108,66); room.lineTo(102,48); room.lineTo(85,48); room.fill()
    for (const x of [0,112]) {
      room.fillStyle = '#93877a'; room.fillRect(x,0,16,128)
      for (let j=0;j<4;j++) { room.fillStyle = j%2 ? '#615d57' : '#aaa092'; room.fillRect(x+j*4,0,2,128) }
    }
    const bump = new THREE.CanvasTexture(drops)
    const roomMap = new THREE.CanvasTexture(interior); roomMap.colorSpace = THREE.SRGBColorSpace
    return { bump, roomMap }
  }, [])
  useEffect(() => () => { textures.bump.dispose(); textures.roomMap.dispose() }, [textures])
  return <group>
    {/* This backing sits inside an actual opening, clear of the wall surface. */}
    <mesh position={[0,0,-6]}>
      <planeGeometry args={[width + 2,height + 2]} />
      <meshStandardMaterial map={textures.roomMap} color={lit ? '#e5cba2' : '#435365'} emissive={lit ? '#f4bd72' : '#000000'} emissiveMap={textures.roomMap} emissiveIntensity={lit ? 0.65 : 0} roughness={1} />
    </mesh>
    {/* Thin glazing over the recessed room: alpha transmission keeps the
        interior visible without re-rendering the entire landscape into a
        full-screen refraction buffer for three tiny panes. Specular, IOR,
        clearcoat and moisture roughness still use the physical material. */}
    <mesh userData={{ excludeFromWaterReflection: true }}>
      <planeGeometry args={[width,height]} />
      <meshPhysicalMaterial color="#dcecf0" metalness={0} transparent opacity={0.13 + moisture.condensation * 0.32} depthWrite={false}
        ior={1.5} thickness={0.35} attenuationColor="#b5d1cf" attenuationDistance={40}
        roughness={0.035 + moisture.condensation * 0.4} envMapIntensity={2.5}
        bumpMap={textures.bump} bumpScale={moisture.rain * 0.32}
        clearcoat={1} clearcoatRoughness={0.025 + moisture.condensation * 0.18} side={THREE.DoubleSide} />
    </mesh>
  </group>
}
