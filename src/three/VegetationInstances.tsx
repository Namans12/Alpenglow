import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { albedoHex, lerpHex, type ScenePalette } from '../core/palette'
import { unit } from '../core/lightTransport'
import { toWorld } from './coords'
import { buildFlowerField, buildGrassField, type FlowerInstance } from './vegetationPlacement'
import { useWindClock } from './useWindClock'
import { groundDepthAt as groundZAt } from './groundSurface'

// Same shore-to-near-edge tilt GroundMesh.tsx / ShoreProps.tsx use, so grass
// and flowers actually sit on the ground surface instead of floating in
// front of or sinking behind it.
const FLOWER_COLORS = ['#e8b4c8', '#f0d879', '#d9805f', '#c9d2f0']
type WindShader = { uniforms: Record<string, { value: number }> }

/**
 * Wind is applied in the vertex shader so hundreds of instances can move
 * without rebuilding their matrices on the CPU. Roots remain fixed and the
 * bend grows toward the tip, which makes the field ripple instead of sliding
 * as one rigid card.
 */
function WindMaterial({
  color,
  mode,
  transparent = false,
  map,
  windScale = 1,
}: {
  color?: string
  mode: 'grass' | 'stem' | 'flower'
  transparent?: boolean
  map?: THREE.Texture
  windScale?: number
}) {
  const clock = useWindClock()
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: color ?? '#ffffff',
      transparent,
      alphaTest: map ? 0.15 : 0,
      depthWrite: !transparent,
      side: THREE.DoubleSide,
      roughness: mode === 'flower' ? 0.55 : 0.9,
      ...(map ? { map } : {}),
    })
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = { value: 0 }
      shader.uniforms.uWindSpeed = { value: 0 }
      shader.uniforms.uWindDirX = { value: 1 }
      shader.uniforms.uWindScale = { value: 1 }
      shader.vertexShader = `
        uniform float uWindTime;
        uniform float uWindSpeed;
        uniform float uWindDirX;
        uniform float uWindScale;
      ` + shader.vertexShader
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
          vec3 transformed = vec3(position);
          // Root X is shared by a flower's head and stem. Spatial waves
          // travel across adjacent plants; only the fine flutter is hashed.
          float rootX = instanceMatrix[3].x;
          float instancePhase = rootX * 0.018;
          float wind = clamp(uWindSpeed, 0.0, 1.0);
          float heightFactor = ${mode === 'flower' ? '1.0' : 'clamp(position.y, 0.0, 1.0)'};
          float gust = 0.65 + 0.35 * sin(uWindTime * 0.7 - rootX * 0.008);
          float sway = wind * (0.65 + sin(uWindTime * (1.05 + wind * 1.4) - instancePhase) * 1.4) * gust;
          sway += sin(uWindTime * 3.2 + rootX * 0.43) * wind * 0.15;
          float growth = ${mode === 'grass' ? 'clamp(length(instanceMatrix[1].xyz) / 12.0, 0.0, 1.0)' : 'uWindScale'};
          vec3 offset = vec3(sway * uWindDirX, 0.0, sway * 0.12) * heightFactor * heightFactor * growth;
          // Convert WORLD displacement back into each scaled, rotated instance
          // so a rotated petal follows exactly the stem tip underneath it.
          transformed += vec3(
            dot(offset, instanceMatrix[0].xyz) / max(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), 0.0001),
            dot(offset, instanceMatrix[1].xyz) / max(dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), 0.0001),
            dot(offset, instanceMatrix[2].xyz) / max(dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz), 0.0001));
        `,
      )
      m.userData.windShader = shader
    }
    m.customProgramCacheKey = () => `alpenglow-wind-${mode}`
    return m
  }, [color, map, mode, transparent])

  useFrame(() => {
    const shader = material.userData.windShader as WindShader | undefined
    if (!shader) return
    shader.uniforms.uWindTime.value = clock.elapsed
    shader.uniforms.uWindSpeed.value = clock.windSpeed
    shader.uniforms.uWindDirX.value = clock.windDirX
    shader.uniforms.uWindScale.value = windScale
  })

  useEffect(() => () => material.dispose(), [material])
  return <primitive object={material} attach="material" />
}

/**
 * Alpha-cutout petal silhouettes drawn once and shared across every
 * instance of a species, tinted per-instance via FLOWER_COLORS through the
 * material's `color` (white shape × colour = colour, the same neutral-
 * texture trick CabinMesh.tsx's wall/roof textures use). Round-petal blooms
 * get overlapping circles; the second species gets a pointed star outline —
 * replacing plain sphere/octahedron primitives, which read as a coloured
 * blob with no flower silhouette at all once you're close enough to notice.
 */
function usePetalTexture(kind: 'round' | 'star'): THREE.Texture {
  const texture = useMemo(() => {
    const size = 64
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    const cx = size / 2
    const cy = size / 2
    ctx.fillStyle = '#ffffff'
    if (kind === 'round') {
      const petals = 6
      const petalR = size * 0.22
      const dist = size * 0.23
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2
        ctx.beginPath()
        ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, petalR, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.beginPath()
      ctx.arc(cx, cy, size * 0.14, 0, Math.PI * 2)
      ctx.fill()
    } else {
      const spikes = 5
      const outerR = size * 0.46
      const innerR = size * 0.19
      ctx.beginPath()
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR
        const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2
        const x = cx + Math.cos(a) * r
        const y = cy + Math.sin(a) * r
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fill()
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.needsUpdate = true
    return tex
  }, [kind])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

/**
 * A single flat tapered triangle (wide base, pointed tip) rather than a
 * plane — grass blades are billboards facing the camera exactly like the
 * cloud puffs (this scene's orthographic camera never rotates, so a flat
 * shape in the XY plane always faces it), and a real taper reads as a blade
 * silhouette instead of a rectangular card.
 */
function useBladeGeometry(): THREE.BufferGeometry {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const positions: number[] = []
    const indices: number[] = []
    for (let j = 0; j <= 5; j++) {
      const t = j / 5, bend = t * t * 0.9, width = (1 - t) * 0.5
      positions.push(bend - width, t, Math.sin(t * Math.PI) * 0.12, bend + width, t, 0)
      if (j < 5) { const a = j * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }, [])
  useEffect(() => () => geo.dispose(), [geo])
  return geo
}

function GrassField({ palette, snowCover }: { palette: ScenePalette; snowCover: number }) {
  const blades = useMemo(() => buildGrassField(4242, 240), [])
  const bladeGeo = useBladeGeometry()
  const ref = useRef<THREE.InstancedMesh>(null)
  const grassColor = lerpHex(lerpHex(albedoHex(palette.ramp[4]), '#5c9a4a', 0.4), '#938b6b', snowCover * 0.65)

  useEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const base = new THREE.Color(grassColor)
    blades.forEach((b, i) => {
      const [wx, wy, wz] = toWorld(b.x, b.y, groundZAt(b.x, b.y) + 3)
      dummy.position.set(wx, wy, wz)
      // The Y twist takes each blade slightly out of the screen plane it
      // would otherwise share with every other blade — under this scene's
      // fixed orthographic camera that reads as real foreshortening (some
      // blades a touch narrower, catching light differently), not just a
      // 2D bend in the same flat card every blade already was.
      dummy.rotation.set(0, (b.tiltDeg * Math.PI) / 180, (b.bendDeg * Math.PI) / 180)
      const exposed = Math.max(0, b.height * 0.62 - snowCover * 20)
      dummy.scale.set(b.halfWidth * 0.6, Math.max(0.001, exposed), 1)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, base.clone().multiplyScalar(0.85 + b.colorJitter * 0.3))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [blades, grassColor, snowCover])

  if (blades.length === 0) return null
  return (
    <instancedMesh ref={ref} args={[bladeGeo, undefined, blades.length]} count={blades.length} frustumCulled={false}>
      <WindMaterial mode="grass" />
    </instancedMesh>
  )
}

function FlowerField({ palette, snowCover }: { palette: ScenePalette; snowCover: number }) {
  const flowers = useMemo(() => buildFlowerField(7777), [])
  const exposed = Math.max(0.001, 1 - snowCover * 3)
  const roundFlowers = useMemo(() => flowers.filter((f) => f.species === 0), [flowers])
  const starFlowers = useMemo(() => flowers.filter((f) => f.species === 1), [flowers])

  // Flat camera-facing planes (like the grass blades) carrying an
  // alpha-cutout petal silhouette, instead of a 3D primitive with no actual
  // flower shape.
  const petalGeo = useMemo(() => new THREE.PlaneGeometry(1, 1), [])
  const roundTexture = usePetalTexture('round')
  const starTexture = usePetalTexture('star')
  const stemGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.15, 0.15, 1, 4)
    g.translate(0, 0.5, 0)
    return g
  }, [])
  useEffect(
    () => () => {
      petalGeo.dispose()
      stemGeo.dispose()
    },
    [petalGeo, stemGeo],
  )

  const roundRef = useRef<THREE.InstancedMesh>(null)
  const starRef = useRef<THREE.InstancedMesh>(null)
  const stemRef = useRef<THREE.InstancedMesh>(null)
  const stemColor = lerpHex(albedoHex(palette.ramp[4]), '#3d6b32', 0.3)

  useEffect(() => {
    const mesh = stemRef.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    flowers.forEach((f, i) => {
      const [wx, wy, wz] = toWorld(f.x, f.y, groundZAt(f.x, f.y) + 4)
      dummy.position.set(wx, wy, wz)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(exposed, 10 * f.scale * exposed, exposed)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [flowers, exposed])

  const placeHeads = (mesh: THREE.InstancedMesh | null, group: FlowerInstance[]) => {
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    group.forEach((f, i) => {
      const headHeight = 10 * f.scale * exposed
      const [wx, wy, wz] = toWorld(f.x, f.y - headHeight, groundZAt(f.x, f.y) + 4.5)
      dummy.position.set(wx, wy, wz)
      // In-plane (Z axis) rotation, not Y: these are flat camera-facing
      // planes now (see usePetalTexture), not rotation-invariant spheres —
      // a Y-axis spin would turn a flower edge-on and nearly invisible for
      // roughly half of all instances at this field's full 0..360° range.
      dummy.rotation.set(0, 0, (f.rotDeg * Math.PI) / 180)
      const s = 2.4 * f.scale * exposed
      dummy.scale.set(s, s, s)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      color.set(FLOWER_COLORS[f.colorIndex])
      mesh.setColorAt(i, color)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  useEffect(() => placeHeads(roundRef.current, roundFlowers), [roundFlowers, exposed])
  useEffect(() => placeHeads(starRef.current, starFlowers), [starFlowers, exposed])

  if (flowers.length === 0) return null
  return (
    <group>
      <instancedMesh ref={stemRef} args={[stemGeo, undefined, flowers.length]} count={flowers.length} frustumCulled={false}>
        <WindMaterial mode="stem" color={stemColor} windScale={exposed} />
      </instancedMesh>
      {roundFlowers.length > 0 && (
        <instancedMesh ref={roundRef} args={[petalGeo, undefined, roundFlowers.length]} count={roundFlowers.length} frustumCulled={false}>
          <WindMaterial mode="flower" map={roundTexture} transparent windScale={exposed} />
        </instancedMesh>
      )}
      {starFlowers.length > 0 && (
        <instancedMesh ref={starRef} args={[petalGeo, undefined, starFlowers.length]} count={starFlowers.length} frustumCulled={false}>
          <WindMaterial mode="flower" map={starTexture} transparent windScale={exposed} />
        </instancedMesh>
      )}
    </group>
  )
}

/**
 * The 3D replacement for the grass/flower portion of Meadow.tsx: real
 * instanced blades and blooms sitting on the tilted ground mesh, instead of
 * the flat SVG overlay the 3D scene borrowed until now. Grass and flowers
 * are placed independently (see vegetationPlacement.ts) — flowers scattered
 * at random intervals rather than one per grass tuft — so the meadow reads
 * as wild growth, not a planted grid.
 */
export function VegetationInstances({ palette, snowCover = 0 }: { palette: ScenePalette; snowCover?: number }) {
  const snow = unit(snowCover)
  return (
    <group userData={{ excludeFromWaterReflection: true }}>
      <GrassField palette={palette} snowCover={snow} />
      <FlowerField palette={palette} snowCover={snow} />
    </group>
  )
}
