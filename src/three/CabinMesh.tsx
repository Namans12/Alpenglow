import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { albedoHex, lerpHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'
import { bankY } from '../layers/geometry'
import { ChimneySmoke } from './ChimneySmoke'
import { toWorld } from './coords'

const DEG2RAD = Math.PI / 180

// Local cabin dimensions (before the whole group's yaw rotation), authored to
// match the footprint House.tsx used: a 170-wide wall, a 64px roof rise.
const WIDTH = 170
const DEPTH = 80
const WALL_H = 74
const ROOF_RISE = 62
const OVERHANG = 14
// The one-point-perspective "receding side plane" the old flat SVG cabin
// faked by hand-drawing a second trapezoid is, in real 3D, just what any box
// looks like when it isn't viewed dead-on — so instead of moving the shared
// orthographic camera (which every other 3D layer depends on staying
// perfectly front-on), we yaw the cabin's own geometry a few degrees. That
// reveals a genuine side face with its own real normal, lit independently
// from the front wall by whatever direction the sun/moon actually is.
const YAW_DEG = 16

// Same footprint House.tsx (the SVG cabin) uses, and the same fix: bankY()
// slopes downward across the cabin's ~250px width, so anchoring at a single
// fixed screen Y left the far/side corner sitting over open water instead
// of the ground mesh. Derived from the shore curve at the building's own
// rightmost point (plus a margin) so it can't drift out of sync with
// House.tsx or the shoreline curve again.
const CABIN_X = 268
const CABIN_RIGHT_EXTENT = 248
const CABIN_Y = bankY(CABIN_X + CABIN_RIGHT_EXTENT) + 12

/** A real hip roof over a rectangular footprint: 4 triangular faces meeting
 *  at a single apex, corners pulled out by `overhang` past the wall footprint. */
function buildHipRoofGeometry(width: number, depth: number, rise: number, overhang: number) {
  const apex: [number, number, number] = [width / 2, rise, depth / 2]
  const corners: Array<[number, number, number]> = [
    [-overhang, 0, -overhang],
    [width + overhang, 0, -overhang],
    [width + overhang, 0, depth + overhang],
    [-overhang, 0, depth + overhang],
  ]
  const positions: number[] = []
  const uvs: number[] = []
  // A cheap top-down planar projection (u = x/width, v = z/depth), not a
  // true per-slope unwrap — the slanted faces get some stretch, but it's
  // enough to carry a shingle-course texture without a visible seam at the
  // hips, which is all a texture this subtle needs.
  for (let i = 0; i < 4; i++) {
    const a = corners[i]
    const b = corners[(i + 1) % 4]
    positions.push(...a, ...b, ...apex)
    uvs.push(a[0] / width, a[2] / depth, b[0] / width, b[2] / depth, apex[0] / width, apex[2] / depth)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.computeVertexNormals()
  return geo
}

/**
 * A tileable, neutral (near-white, pattern-only) log-course texture: a flat
 * `meshStandardMaterial color` reads as painted plastic up close — exactly
 * what made the box-and-roof cabin look "genuinely bad" next to real terrain
 * relief — so a couple of horizontal log seams plus faint vertical grain
 * give the wall an actual surface, cheaply, without a photographic asset.
 * Kept neutral (not baking in the wall's own color) so it only ever
 * MULTIPLIES whatever `color` the material is given — one static texture
 * works at any time of day instead of needing to regenerate as the palette
 * shifts.
 */
function useLogWallTexture(): THREE.Texture {
  const texture = useMemo(() => {
    const size = 64
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size, size)
    const rand = mulberry32(9001)
    // Log-course seam, once per tile — repeated vertically via wrapT.
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(0, size - 2)
    ctx.lineTo(size, size - 2)
    ctx.stroke()
    // Faint vertical grain streaks, seeded so they're stable across renders.
    ctx.strokeStyle = 'rgba(0,0,0,0.1)'
    ctx.lineWidth = 1
    for (let x = 4; x < size; x += 6) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + (rand() - 0.5) * 3, size)
      ctx.stroke()
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(6, 3)
    tex.needsUpdate = true
    return tex
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

/**
 * Same neutral-multiply trick as the wall texture, for the roof: staggered
 * shingle courses (each row offset from the one above, the way real shingles
 * break their seams) instead of one flat painted color — the roof was the
 * last big surface in the cabin still reading as a solid plastic slab.
 */
function useShingleTexture(): THREE.Texture {
  const texture = useMemo(() => {
    const size = 64
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size, size)
    const rand = mulberry32(3117)
    const rows = 6
    const rowH = size / rows
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'
    ctx.lineWidth = 2
    for (let r = 0; r <= rows; r++) {
      const y = r * rowH
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(size, y)
      ctx.stroke()
    }
    // Vertical shingle-tab seams, staggered every other course so they don't
    // line up into a grid — real coursing always breaks joints like this.
    ctx.strokeStyle = 'rgba(0,0,0,0.22)'
    ctx.lineWidth = 1
    for (let r = 0; r < rows; r++) {
      const y0 = r * rowH
      const offset = (r % 2) * 5
      for (let x = offset; x < size + 10; x += 10) {
        ctx.beginPath()
        ctx.moveTo(x, y0)
        ctx.lineTo(x + (rand() - 0.5) * 2, y0 + rowH)
        ctx.stroke()
      }
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(5, 4)
    tex.needsUpdate = true
    return tex
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

/**
 * The 3D replacement for layers/House.tsx's Cabin: real wall/roof/chimney
 * geometry lit by the scene's actual directional lights, and physically
 * modeled glass windows whose specular highlight genuinely tracks the
 * sun/moon direction — the literal ask ("windows getting reflections of
 * sun and moon") rather than a hand-placed diagonal SVG streak.
 */
export function CabinMesh({
  palette,
  windowsLit,
  snowCover = 0,
}: {
  palette: ScenePalette
  windowsLit: boolean
  snowCover?: number
}) {
  // These used to end in `shadeHex(..., 0.35 + 0.65 * palette.lightIntensity)`
  // — manually darkening the wall/roof/stone toward black as lightIntensity
  // fell at night. That was needed back when this cabin was unlit (or a
  // stand-in for one): with no real light in the scene, something had to
  // encode "it's dark now" into the material color itself. Now the cabin
  // sits under real directional + hemisphere lights (SceneLighting.tsx) that
  // already dim correctly at night — the leftover manual darkening was
  // stacking on TOP of that real dimming and crushing the walls to
  // near-total black while the (unlit, emissive) windows kept glowing right
  // next to them, which is exactly the "walls have vanished" bug. albedoHex
  // on the ambient tint for the same reason: palette.ambient is itself a
  // final-pixel color that goes near-black at night, so mixing it in
  // unmodified reintroduced the same problem through a smaller door.
  const ambientTint = albedoHex(palette.ambient)
  const wallColor = lerpHex('#8a6138', ambientTint, 0.22)
  const roofColor = lerpHex('#4c3a2c', ambientTint, 0.15)
  const stoneColor = lerpHex('#8a8d94', ambientTint, 0.2)
  const trimColor = '#3a2c20'
  const snowColor = lerpHex('#ffffff', albedoHex(palette.haze), 0.15)
  const snow = Math.max(0, Math.min(1, snowCover))

  const roofGeo = useMemo(
    () => buildHipRoofGeometry(WIDTH, DEPTH, ROOF_RISE, OVERHANG),
    [],
  )
  useEffect(() => () => roofGeo.dispose(), [roofGeo])
  const wallTexture = useLogWallTexture()
  const roofTexture = useShingleTexture()

  // z=170: closer to the camera than every forest row (the nearest, NEAR_ROW,
  // sits at 110 — see ForestInstances.tsx) so the cabin — the frontmost prop
  // in the original composition — can never have a tree incorrectly render
  // in front of it. Was 0 (behind the mid/near rows) until real depth
  // testing exposed a tree poking in front of the roof.
  const anchor = toWorld(CABIN_X, CABIN_Y, 170)
  const windowEmissive = windowsLit ? '#ffcf7a' : '#000000'
  const windowEmissiveIntensity = windowsLit ? 1.6 : 0

  return (
    <group position={anchor} rotation={[0, YAW_DEG * DEG2RAD, 0]}>
      {/* walls */}
      <mesh position={[WIDTH / 2, WALL_H / 2, DEPTH / 2]} castShadow receiveShadow>
        <boxGeometry args={[WIDTH, WALL_H, DEPTH]} />
        <meshStandardMaterial color={wallColor} map={wallTexture} roughness={0.82} metalness={0.02} />
      </mesh>

      {/* hip roof */}
      <mesh position={[0, WALL_H, 0]} geometry={roofGeo} castShadow receiveShadow>
        <meshStandardMaterial color={roofColor} map={roofTexture} roughness={0.65} side={THREE.DoubleSide} />
      </mesh>
      {snow > 0.15 && (
        <mesh position={[0, WALL_H + 1.5, 0]} geometry={roofGeo} scale={0.55}>
          <meshStandardMaterial
            color={snowColor}
            roughness={0.75}
            transparent
            opacity={0.5 + snow * 0.4}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* chimney */}
      <mesh position={[WIDTH * 0.68, WALL_H + ROOF_RISE * 0.55 + 24, DEPTH * 0.35]} castShadow>
        <boxGeometry args={[18, 60, 18]} />
        <meshStandardMaterial color={stoneColor} roughness={0.9} />
      </mesh>
      {/* smoke, rising from the chimney's open top (center Y + half its 60
          height) — nested in this same rotated/anchored group so it inherits
          the cabin's position and yaw for free, exactly like every other
          part above. */}
      <ChimneySmoke
        origin={[WIDTH * 0.68, WALL_H + ROOF_RISE * 0.55 + 24 + 30, DEPTH * 0.35]}
        visible={windowsLit}
      />

      {/* front windows, embedded just proud of the front wall face (z = DEPTH) */}
      {[38, 96].map((wx) => (
        <mesh key={wx} position={[wx, WALL_H * 0.58, DEPTH + 0.6]}>
          <planeGeometry args={[26, 22]} />
          <meshPhysicalMaterial
            color="#28405a"
            roughness={0.08}
            metalness={0.1}
            clearcoat={1}
            clearcoatRoughness={0.1}
            reflectivity={0.9}
            emissive={windowEmissive}
            emissiveIntensity={windowEmissiveIntensity}
          />
        </mesh>
      ))}
      {/* side window, on the true side face (x = 0) */}
      <mesh position={[-0.6, WALL_H * 0.6, DEPTH * 0.72]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[16, 18]} />
        <meshPhysicalMaterial
          color="#28405a"
          roughness={0.08}
          metalness={0.1}
          clearcoat={1}
          clearcoatRoughness={0.1}
          reflectivity={0.9}
          emissive={windowEmissive}
          emissiveIntensity={windowEmissiveIntensity * 0.8}
        />
      </mesh>

      {/* door */}
      <mesh position={[WIDTH * 0.14, WALL_H * 0.27, DEPTH + 0.6]}>
        <planeGeometry args={[24, 40]} />
        <meshStandardMaterial color={trimColor} roughness={0.85} />
      </mesh>
    </group>
  )
}
