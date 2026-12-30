import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { albedoHex, lerpHex, shadeHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'
import { groundDepthAt as groundZAt } from './groundSurface'
import { fbm2D } from './noise'
import { toWorld } from './coords'

// Matches Meadow.tsx's DOCK/ROCKS screen-space placement, so the 3D versions
// sit exactly where the SVG ones used to.
const DOCK_X = 620
const DOCK_Y = 815
const DOCK_WIDTH = 240
const DOCK_THICK = 6
const DOCK_PLANK_DEPTH = 18
const DOCK_POST_XS = [30, 110, 190]

const ROCKS = [
  { x: 420, y: 792, r: 20 },
  { x: 990, y: 866, r: 16 },
  { x: 1470, y: 862, r: 22 },
]

// Same shore-to-near-edge tilt GroundMesh.tsx uses, so props resting on the
// ground sit at a consistent depth instead of floating in front of/behind
// the surface they're supposed to be standing on.
/**
 * Same neutral-multiply trick CabinMesh.tsx uses for its walls/roof: plank
 * seams running across the deck's width, so the dock reads as individual
 * boards instead of one solid slab.
 */
function usePlankTexture(): THREE.Texture {
  const texture = useMemo(() => {
    const size = 64
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size, size)
    const rand = mulberry32(7331)
    // Plank seams run ACROSS the deck (perpendicular to its length), unlike
    // the cabin's horizontal log courses — repeated along wrapS.
    const planks = 5
    const plankW = size / planks
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'
    ctx.lineWidth = 2
    for (let i = 0; i <= planks; i++) {
      const x = i * plankW
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, size)
      ctx.stroke()
    }
    // Faint wood-grain streaks along each plank's length.
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'
    ctx.lineWidth = 1
    for (let i = 0; i < planks; i++) {
      const x0 = i * plankW + plankW * 0.5
      for (let y = 2; y < size; y += 5) {
        ctx.beginPath()
        ctx.moveTo(x0 - plankW * 0.3, y)
        ctx.lineTo(x0 + plankW * 0.3 + (rand() - 0.5) * 4, y)
        ctx.stroke()
      }
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(8, 1)
    tex.needsUpdate = true
    return tex
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

/**
 * The 3D replacement for Meadow.tsx's flat dock silhouette: a real plank
 * platform with posts descending toward the water, instead of a 2D trapezoid
 * faking perspective with a slightly wider near edge.
 */
export function DockMesh() {
  // See CabinMesh.tsx / albedoHex's doc comment: this used to darken toward
  // black as lightIntensity fell, stacking on top of the real dimming this
  // now-lit dock material already gets from SceneLighting, and would have
  // crushed the planks to black at night the same way the cabin walls did.
  const wood = '#5b4230'
  const postWood = shadeHex(wood, 0.7)
  const anchor = toWorld(DOCK_X, DOCK_Y, groundZAt(DOCK_X, DOCK_Y) + 12)
  const plankTexture = usePlankTexture()

  return (
    <group position={anchor}>
      <mesh position={[DOCK_WIDTH / 2, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[DOCK_WIDTH, DOCK_THICK, DOCK_PLANK_DEPTH]} />
        <meshStandardMaterial color={wood} map={plankTexture} roughness={0.85} />
      </mesh>
      {DOCK_POST_XS.map((px, i) => (
        <mesh key={i} position={[px, -22, 0]} castShadow>
          <cylinderGeometry args={[2.5, 2.5, 44, 8]} />
          <meshStandardMaterial color={postWood} roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}

/**
 * `DodecahedronGeometry(r, 0)` is the exact same 20-vertex shape at every
 * size — the three rocks read as one primitive scaled three ways rather than
 * three actual stones. Nudging each vertex radially by a seeded random
 * amount keeps the low-poly faceted style (no extra subdivision) but gives
 * each rock a genuinely different silhouette.
 */
function useDisplacedRockGeometry(radius: number, seed: number): THREE.BufferGeometry {
  const geometry = useMemo(() => {
    const geo = new THREE.IcosahedronGeometry(radius, 2)
    const pos = geo.attributes.position
    const colors = new Float32Array(pos.count * 3)
    const v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      // Non-indexed primitives duplicate shared vertices: hash coordinates,
      // not array indices, so neighbouring triangles cannot tear apart.
      const jitter = 0.9 + fbm2D(seed, v.x * 0.1 + v.z * 0.07, v.y * 0.1, 3) * 0.22
      const flecks = fbm2D(seed+21, v.x*0.55+v.z*0.3, v.y*0.6, 3)
      const moss = Math.max(0, fbm2D(seed+81,v.x*0.13,v.z*0.15,3)) * Math.max(0,v.y/radius) * 0.6
      const shade = 0.86 + flecks * 0.24
      colors.set([shade*(1-moss*0.35),shade,shade*(1-moss*0.45)],i*3)
      v.multiplyScalar(jitter)
      pos.setXYZ(i, v.x * 1.12, v.y * 0.72, v.z * 0.85)
    }
    pos.needsUpdate = true
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    return geo
  }, [radius, seed])
  useEffect(() => () => geometry.dispose(), [geometry])
  return geometry
}

function Rock({ rock, index, stone }: { rock: (typeof ROCKS)[number]; index: number; stone: string }) {
  const geometry = useDisplacedRockGeometry(rock.r, 8100 + index * 37)
  const [wx, wy, wz] = toWorld(rock.x, rock.y, groundZAt(rock.x, rock.y) + 6)
  return (
    <mesh
      position={[wx, wy, wz]}
      geometry={geometry}
      rotation={[index * 0.5, index * 0.8, index * 0.3]}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial color={stone} vertexColors roughness={0.92} />
    </mesh>
  )
}

/**
 * The 3D replacement for Meadow.tsx's flat rock ellipses: real low-poly stone
 * meshes so they pick up an actual cast shadow and directional shading
 * instead of a painted highlight ellipse standing in for both.
 */
export function RockMeshes({ palette }: { palette: ScenePalette }) {
  // See CabinMesh.tsx / albedoHex's doc comment.
  const stone = lerpHex('#9a9a92', albedoHex(palette.ambient), 0.2)

  return (
    <group>
      {ROCKS.map((rock, i) => (
        <Rock key={i} rock={rock} index={i} stone={stone} />
      ))}
    </group>
  )
}
