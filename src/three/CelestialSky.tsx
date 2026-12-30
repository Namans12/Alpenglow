import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mulberry32 } from '../core/prng'
import { toWorld } from './coords'

/** Celestial geometry belongs behind clouds and terrain, never in an SVG
 * overlay that can paint stars or the solar disc over opaque mountains. */
export function CelestialSky({ starOpacity, sunX, sunY, sunVisible, transmission }: {
  starOpacity: number; sunX: number; sunY: number; sunVisible: boolean; transmission: number
}) {
  const stars = useMemo(() => {
    const rand = mulberry32(1234), positions: number[] = []
    for (let i = 0; i < 380; i++) positions.push(rand() * 1600, 280 + rand() * 620, -700)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    return geometry
  }, [])
  const glow = useMemo(() => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, 'rgba(255,229,181,0.8)')
    gradient.addColorStop(0.18, 'rgba(255,205,136,0.25)')
    gradient.addColorStop(1, 'rgba(255,190,110,0)')
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    return texture
  }, [])
  useEffect(() => () => { stars.dispose(); glow.dispose() }, [stars, glow])
  return <group>
    <points geometry={stars}><pointsMaterial color="#dbe6ff" size={1.25} sizeAttenuation={false} transparent opacity={starOpacity} depthWrite={false} fog={false} /></points>
    {sunVisible && transmission > 0.01 && <group position={toWorld(sunX * 1600, sunY * 900, -450)}>
      {/* Solar radiance is emissive: attenuation dims its energy, not an
          opaque grey surface painted into the daytime sky. */}
      <mesh><circleGeometry args={[11, 48]} /><meshBasicMaterial color={new THREE.Color(1, 0.92, 0.75).multiplyScalar(transmission * 8)} transparent opacity={Math.min(1, transmission * 20)} blending={THREE.AdditiveBlending} toneMapped fog={false} depthWrite={false} /></mesh>
      <mesh position={[0, 0, 1]}><planeGeometry args={[200, 200]} /><meshBasicMaterial map={glow} transparent opacity={transmission} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} /></mesh>
    </group>}
  </group>
}
