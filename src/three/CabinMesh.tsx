import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { albedoHex, lerpHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'
import { bankY } from '../layers/geometry'
import { ChimneySmoke } from './ChimneySmoke'
import { toWorld } from './coords'
import { CabinWindow } from './CabinWindow'
import type { WeatherState } from '../core/weather'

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
const YAW_DEG = -22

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
  const ridgeL = [-overhang, rise, depth / 2]
  const ridgeR = [width + overhang, rise, depth / 2]
  const positions: number[] = []
  const uvs: number[] = []
  // A cheap top-down planar projection (u = x/width, v = z/depth), not a
  // true per-slope unwrap — the slanted faces get some stretch, but it's
  // enough to carry a shingle-course texture without a visible seam at the
  // hips, which is all a texture this subtle needs.
  for (const z of [-overhang, depth + overhang]) {
    const a = [-overhang, 0, z], b = [width + overhang, 0, z]
    positions.push(...a, ...b, ...ridgeL, ...b, ...ridgeR, ...ridgeL)
    uvs.push(0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1)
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
    const size = 256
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
    // Grain follows the length of the horizontal timber courses.
    ctx.strokeStyle = 'rgba(0,0,0,0.1)'
    ctx.lineWidth = 1
    for (let y = 2; y < size; y += 3) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.bezierCurveTo(size * 0.3, y + rand() * 12, size * 0.7, y - rand() * 12, size, y)
      ctx.stroke()
    }
    for (let i=0;i<7;i++) {
      const x=rand()*size,y=rand()*size
      ctx.strokeStyle='rgba(60,35,15,0.22)'
      for(let ring=1;ring<4;ring++){ctx.beginPath();ctx.ellipse(x,y,ring*7,ring*1.8,0,0,Math.PI*2);ctx.stroke()}
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(2, 9)
    tex.needsUpdate = true
    return tex
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

function useMasonryTexture(): THREE.Texture {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')!
    const random = mulberry32(5107)
    ctx.fillStyle = '#606060'; ctx.fillRect(0, 0, 128, 128)
    for (let row = 0; row < 8; row++) {
      for (let column = -1; column < 5; column++) {
        const x = column * 32 + (row % 2) * 16
        const shade = 158 + Math.floor(random() * 68)
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`
        ctx.fillRect(x + 1, row * 16 + 1, 30, 14)
        for (let grain = 0; grain < 35; grain++) {
          ctx.fillStyle = random() > 0.5 ? '#888888' : '#e0e0e0'
          ctx.fillRect(x + 2 + random() * 28, row * 16 + 2 + random() * 12, 1, 1)
        }
      }
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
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
  wetness = 0,
  weather = { cloudDensity: 0, rainIntensity: wetness, windSpeed: 0, storm: false },
}: {
  palette: ScenePalette
  windowsLit: boolean
  snowCover?: number
  wetness?: number
  weather?: WeatherState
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
  const gableGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0, 0, 0, DEPTH, 0, ROOF_RISE, DEPTH / 2,
      WIDTH, 0, 0, WIDTH, ROOF_RISE, DEPTH / 2, WIDTH, 0, DEPTH,
    ], 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0,0,1,0,0.5,1,0,0,0.5,1,1,0], 2))
    geo.computeVertexNormals()
    return geo
  }, [])
  useEffect(() => () => gableGeo.dispose(), [gableGeo])
  useEffect(() => () => roofGeo.dispose(), [roofGeo])
  const wallTexture = useLogWallTexture()
  const roofTexture = useShingleTexture()
  const masonryTexture = useMasonryTexture()
  const frontWall = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(0,0); shape.lineTo(WIDTH,0); shape.lineTo(WIDTH,WALL_H); shape.lineTo(0,WALL_H); shape.closePath()
    for (const x of [70,128]) {
      const hole = new THREE.Path()
      const y = WALL_H * 0.58
      hole.moveTo(x-13,y-11); hole.lineTo(x-13,y+11); hole.lineTo(x+13,y+11); hole.lineTo(x+13,y-11); hole.closePath()
      shape.holes.push(hole)
    }
    const geo=new THREE.ExtrudeGeometry(shape,{depth:4,bevelEnabled:false})
    const uv=geo.getAttribute('uv'); for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/WIDTH,uv.getY(i)/WALL_H)
    return geo
  }, [])
  const sideWall = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(0,0); shape.lineTo(DEPTH,0); shape.lineTo(DEPTH,WALL_H); shape.lineTo(0,WALL_H); shape.closePath()
    const x=DEPTH*0.28,y=WALL_H*0.6,hole=new THREE.Path()
    hole.moveTo(x-8,y-9);hole.lineTo(x-8,y+9);hole.lineTo(x+8,y+9);hole.lineTo(x+8,y-9);hole.closePath();shape.holes.push(hole)
    const geo=new THREE.ExtrudeGeometry(shape,{depth:4,bevelEnabled:false})
    const uv=geo.getAttribute('uv'); for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/DEPTH,uv.getY(i)/WALL_H)
    return geo
  }, [])
  useEffect(() => () => { frontWall.dispose(); sideWall.dispose() }, [frontWall,sideWall])

  // z=170: closer to the camera than every forest row (the nearest, NEAR_ROW,
  // sits at 110 — see ForestInstances.tsx) so the cabin — the frontmost prop
  // in the original composition — can never have a tree incorrectly render
  // in front of it. Was 0 (behind the mid/near rows) until real depth
  // testing exposed a tree poking in front of the roof.
  const anchor = toWorld(CABIN_X, CABIN_Y, 170)

  return (
    <group position={anchor} rotation={[0, YAW_DEG * DEG2RAD, 0]}>
      {/* walls */}
      <mesh geometry={frontWall} position={[0,0,DEPTH-4]} castShadow receiveShadow>
        <meshStandardMaterial color={lerpHex(wallColor, '#30251c', wetness * 0.25)} map={wallTexture} bumpMap={wallTexture} bumpScale={0.65} roughness={0.82 - wetness * 0.25} />
      </mesh>

      {/* hip roof */}
      <mesh position={[0, WALL_H, 0]} geometry={gableGeo} castShadow receiveShadow><meshStandardMaterial color={wallColor} map={wallTexture} bumpMap={wallTexture} bumpScale={0.5} roughness={0.9} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, WALL_H, 0]} geometry={roofGeo} castShadow receiveShadow>
        <meshStandardMaterial color={roofColor} map={roofTexture} bumpMap={roofTexture} bumpScale={0.9} roughness={0.85 - wetness * 0.55} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={sideWall} position={[WIDTH-4,0,DEPTH]} rotation={[0,Math.PI/2,0]} castShadow receiveShadow><meshStandardMaterial color={wallColor} map={wallTexture} bumpMap={wallTexture} bumpScale={0.65} roughness={0.82-wetness*0.25} /></mesh>
      <mesh position={[2,WALL_H/2,DEPTH/2]} castShadow receiveShadow><boxGeometry args={[4,WALL_H,DEPTH]} /><meshStandardMaterial color={wallColor} map={wallTexture} roughness={0.85} /></mesh>
      <mesh position={[WIDTH/2,WALL_H/2,2]} castShadow><boxGeometry args={[WIDTH,WALL_H,4]} /><meshStandardMaterial color={wallColor} map={wallTexture} roughness={0.85} /></mesh>
      <mesh position={[WIDTH / 2, WALL_H - 1, DEPTH + OVERHANG]} castShadow><boxGeometry args={[WIDTH + OVERHANG * 2, 5, 4]} /><meshStandardMaterial color={trimColor} /></mesh>
      <mesh position={[WIDTH / 2, WALL_H + ROOF_RISE, DEPTH / 2]} castShadow><boxGeometry args={[WIDTH + OVERHANG * 2 + 3, 3, 5]} /><meshStandardMaterial color={roofColor} /></mesh>
      {snow > 0 && (
        <mesh position={[0, WALL_H + 1.5, 0]} geometry={roofGeo}>
          <meshStandardMaterial
            color={snowColor}
            roughness={0.75}
            transparent
            opacity={snow * 0.9}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* chimney */}
      <mesh position={[WIDTH * 0.68, WALL_H + ROOF_RISE * 0.55 + 24, DEPTH * 0.35]} castShadow>
        <boxGeometry args={[18, 60, 18]} />
        <meshStandardMaterial color={stoneColor} map={masonryTexture} bumpMap={masonryTexture} bumpScale={0.45} roughness={0.94 - wetness * 0.2} />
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
      {[70, 128].map((wx) => (
        <group key={wx} position={[wx, WALL_H * 0.58, DEPTH + 0.6]}><CabinWindow width={26} height={22} lit={windowsLit} weather={weather} /></group>
      ))}
      {/* Side glazing faces outward from the visible right wall. */}
      <group position={[WIDTH+0.6,WALL_H*0.6,DEPTH*0.72]} rotation={[0,Math.PI/2,0]}>
        <CabinWindow width={16} height={18} lit={windowsLit} weather={weather} />
        {[-10,10].map(x=><mesh key={x} position={[x,0,1]} castShadow><boxGeometry args={[3,24,3]}/><meshStandardMaterial color={trimColor}/></mesh>)}
        {[-11,11].map(y=><mesh key={y} position={[0,y,1]} castShadow><boxGeometry args={[23,3,3]}/><meshStandardMaterial color={trimColor}/></mesh>)}
        <mesh position={[0,0,1]}><boxGeometry args={[1.2,18,2]}/><meshStandardMaterial color={trimColor}/></mesh>
      </group>

      {/* Frames and sills project from the wall and cast actual shadows. */}
      {[70, 128].map((wx) => (
        <group key={`frame-${wx}`} position={[wx, WALL_H * 0.58, DEPTH + 2]}>
          {[-15, 15].map((x) => <mesh key={x} position={[x, 0, 0]} castShadow><boxGeometry args={[3, 28, 4]} /><meshStandardMaterial color={trimColor} /></mesh>)}
          {[-13, 13].map((y) => <mesh key={y} position={[0, y, 0]} castShadow><boxGeometry args={[33, 3, 4]} /><meshStandardMaterial color={trimColor} /></mesh>)}
          <mesh><boxGeometry args={[1.5, 23, 2]} /><meshStandardMaterial color={trimColor} /></mesh>
          <mesh><boxGeometry args={[27, 1.5, 2]} /><meshStandardMaterial color={trimColor} /></mesh>
          <mesh position={[0, -15, 2]} castShadow><boxGeometry args={[37, 3, 9]} /><meshStandardMaterial color={snow > 0.3 ? snowColor : trimColor} /></mesh>
        </group>
      ))}
      <mesh position={[WIDTH / 2, 2, DEPTH / 2]} receiveShadow castShadow><boxGeometry args={[WIDTH + 10, 8, DEPTH + 10]} /><meshStandardMaterial color={stoneColor} map={masonryTexture} bumpMap={masonryTexture} bumpScale={0.35} roughness={0.95} /></mesh>
      <mesh position={[WIDTH * 0.14, 2, DEPTH + 10]} receiveShadow><boxGeometry args={[36, 4, 20]} /><meshStandardMaterial color={stoneColor} /></mesh>
      <mesh position={[WIDTH * 0.14 + 7, 20, DEPTH + 2]}><sphereGeometry args={[1.4, 8, 8]} /><meshStandardMaterial color="#bba177" metalness={0.7} roughness={0.3} /></mesh>
      {/* Four cap rails leave a visible flue instead of sealing the chimney. */}
      <group position={[WIDTH * 0.68, WALL_H + ROOF_RISE * 0.55 + 56, DEPTH * 0.35]}>
        {[-10,10].map(x => <mesh key={`cap-x-${x}`} position={[x,0,0]} castShadow><boxGeometry args={[4,5,24]} /><meshStandardMaterial color={stoneColor} map={masonryTexture} /></mesh>)}
        {[-10,10].map(z => <mesh key={`cap-z-${z}`} position={[0,0,z]} castShadow><boxGeometry args={[16,5,4]} /><meshStandardMaterial color={stoneColor} map={masonryTexture} /></mesh>)}
        <mesh position={[0,-3,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[16,16]} /><meshStandardMaterial color="#181712" roughness={1} /></mesh>
      </group>
      {Array.from({length: 9}, (_, i) => {
        const y=8+i*7.5
        const left=y<40?36:0
        const segments = y>WALL_H*0.58-12 && y<WALL_H*0.58+12 ? [[left,56],[84,114],[142,WIDTH]] : [[left,WIDTH]]
        return segments.map(([a,b]) => <mesh key={`course-${i}-${a}`} position={[(a+b)/2,y,DEPTH+0.25]} castShadow><boxGeometry args={[b-a,1.2,1]} /><meshStandardMaterial color={wallColor} roughness={0.9} /></mesh>)
      })}
      {/* door */}
      <group position={[WIDTH * 0.14, 20, DEPTH + 1]}>
        <mesh receiveShadow><boxGeometry args={[24,40,2]} /><meshStandardMaterial color="#503921" map={wallTexture} bumpMap={wallTexture} bumpScale={0.35} roughness={0.8-wetness*0.2} /></mesh>
        {[-13,13].map(x=><mesh key={x} position={[x,1,1]} castShadow><boxGeometry args={[3,43,3]} /><meshStandardMaterial color={trimColor} /></mesh>)}
        <mesh position={[0,22,1]} castShadow><boxGeometry args={[29,3,3]} /><meshStandardMaterial color={trimColor} /></mesh>
        {[-10,10].map(y=><mesh key={y} position={[0,y,1.2]} receiveShadow><boxGeometry args={[17,14,0.8]} /><meshStandardMaterial color="#6e4b2c" map={wallTexture} bumpMap={wallTexture} bumpScale={0.25} roughness={0.85} /></mesh>)}
      </group>
      {/* End rafters follow the roof pitch and give its thin edge thickness. */}
      {[-OVERHANG,WIDTH+OVERHANG].map(x => [-1,1].map(side => <mesh key={`rafter-${x}-${side}`} position={[x,WALL_H+ROOF_RISE/2,DEPTH/2+side*(DEPTH/2+OVERHANG)/2]} rotation={[side*Math.atan2(ROOF_RISE,DEPTH/2+OVERHANG),0,0]} castShadow><boxGeometry args={[3,3,Math.hypot(ROOF_RISE,DEPTH/2+OVERHANG)]} /><meshStandardMaterial color={trimColor} map={wallTexture} /></mesh>))}
    </group>
  )
}
