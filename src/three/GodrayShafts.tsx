import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { OpticsState } from '../core/optics'
import { lerpHex, type ScenePalette } from '../core/palette'
import { LAKE_Y } from '../layers/geometry'
import { CANVAS_H, CANVAS_W, toWorld } from './coords'
import { buildGodrayShafts, clipPolygonBelowY, type ClipVertex, type GodrayShaft } from './godrayPlacement'

const DEG2RAD = Math.PI / 180

// Farther than every mountain/forest/cabin depth plane (far range sits at
// -260, the cabin at 170 — see TerrainMesh.tsx / CabinMesh.tsx) so real
// terrain occludes the shafts wherever it stands in the light's path. The
// SVG version needed an explicit mask punched out of FAR_RANGE_PATH for
// this (see layers/GodRays.tsx) because its flat paint order only occluded
// against the far range's silhouette, not the mid range/foothills/forest/
// cabin that moved to this separate canvas in scene3D mode — real depth
// buffer occlusion handles all of them at once for free.
const RAY_Z = -270

const RAYS = buildGodrayShafts(4801)

/** Bakes a two-dimensional volumetric falloff. The old 8px strip only faded
 * along the ray, leaving both side edges perfectly hard; in fog that exposed
 * every triangle in the fan. A broad feather across U makes the shafts read
 * as overlapping volumes of illuminated air instead of translucent SVGs. */
function useFadeTexture(): THREE.Texture {
  const texture = useMemo(() => {
    const w = 128
    const h = 256
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    const grad = ctx.createLinearGradient(0, h, 0, 0)
    grad.addColorStop(0, 'rgba(255,255,255,0)')
    grad.addColorStop(0.34, 'rgba(255,255,255,0.13)')
    grad.addColorStop(0.66, 'rgba(255,255,255,0.34)')
    grad.addColorStop(0.93, 'rgba(255,255,255,0.62)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'destination-in'
    const edge = ctx.createLinearGradient(0, 0, w, 0)
    edge.addColorStop(0, 'rgba(255,255,255,0)')
    edge.addColorStop(0.18, 'rgba(255,255,255,0.16)')
    edge.addColorStop(0.43, 'rgba(255,255,255,0.9)')
    edge.addColorStop(0.5, 'rgba(255,255,255,1)')
    edge.addColorStop(0.57, 'rgba(255,255,255,0.9)')
    edge.addColorStop(0.82, 'rgba(255,255,255,0.16)')
    edge.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = edge
    ctx.fillRect(0, 0, w, h)
    const tex = new THREE.CanvasTexture(canvas)
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.generateMipmaps = false
    tex.needsUpdate = true
    return tex
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

function Shaft({
  shaft,
  originX,
  originY,
  texture,
  color,
  groupOpacity,
}: {
  shaft: GodrayShaft
  originX: number
  originY: number
  texture: THREE.Texture
  color: string
  groupOpacity: number
}) {
  const geometry = useMemo(() => {
    const halfW = shaft.length * Math.tan(shaft.halfWidthDeg * DEG2RAD) * 0.62
    const a = shaft.angle * DEG2RAD
    const cosA = Math.cos(a)
    const sinA = Math.sin(a)
    // Same 2D rotation matrix SVG's rotate(angle) applies, in its native
    // y-down local frame (apex at origin, base at local y=+length).
    const rotate = (x: number, y: number): [number, number] => [x * cosA - y * sinA, x * sinA + y * cosA]
    const [apexX, apexY] = rotate(0, 0)
    const [leftX, leftY] = rotate(-halfW, shaft.length)
    const [rightX, rightY] = rotate(halfW, shaft.length)

    const triangle: ClipVertex[] = [
      { x: originX + apexX, y: originY + apexY, u: 0.5, v: 1 },
      { x: originX + leftX, y: originY + leftY, u: 0, v: 0 },
      { x: originX + rightX, y: originY + rightY, u: 1, v: 0 },
    ]
    // The lake is a separate raw-WebGL canvas below this one with no shared
    // depth buffer (see webgl/SkyWaterCanvas.tsx) — real terrain occludes a
    // shaft above the shoreline, but nothing occludes it over the water
    // without this manual cut, same situation RainbowArc.tsx solves for the
    // same reason.
    const clipped = clipPolygonBelowY(triangle, LAKE_Y)
    if (clipped.length < 3) return null

    const positions: number[] = []
    const uvs: number[] = []
    clipped.forEach((v) => {
      positions.push(...toWorld(v.x, v.y, RAY_Z))
      uvs.push(v.u, v.v)
    })
    const indices: number[] = clipped.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(positions), 3))
    geo.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(uvs), 2))
    geo.setIndex(indices)
    return geo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shaft.angle, shaft.halfWidthDeg, shaft.length, originX, originY])

  useEffect(() => () => geometry?.dispose(), [geometry])

  if (!geometry) return null

  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial
        map={texture}
        color={color}
        transparent
        opacity={shaft.opacity * groupOpacity}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

export interface GodrayShaftsProps {
  optics: OpticsState
  palette: ScenePalette
  /** Sun position as a 0..1 fraction — same convention as the sunX prop
   *  already threaded through this scene (see SceneLighting.tsx). */
  sunX: number
  sunY: number
}

/**
 * The 3D replacement for layers/GodRays.tsx: the same ray fan, radiating from
 * the sun's screen position and fading with distance, but occluded by real
 * terrain depth instead of a hand-maintained silhouette mask.
 */
export function GodrayShafts({ optics, palette, sunX, sunY }: GodrayShaftsProps) {
  const texture = useFadeTexture()
  const strength = optics.godray
  if (strength < 0.03) return null

  // Several feathered shafts overlap, so a restrained per-shaft opacity is
  // enough to reveal the beam without bleaching the entire fog bank.
  const groupOpacity = strength * 0.15
  const color = lerpHex(palette.glowCore, palette.glowEdge, 0.3)
  const originX = sunX * CANVAS_W
  const originY = sunY * CANVAS_H

  return (
    <group>
      {RAYS.map((shaft, i) => (
        <Shaft
          key={i}
          shaft={shaft}
          originX={originX}
          originY={originY}
          texture={texture}
          color={color}
          groupOpacity={groupOpacity}
        />
      ))}
    </group>
  )
}
