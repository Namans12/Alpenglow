import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { albedoHex, clamp, lerpHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'
import { bankY } from '../layers/geometry'
import { hexToRgb } from '../webgl/terrainProfile'
import { buildGroundGrid, groundColors } from './groundGeometry'
import { groundTexturePixels } from './groundTexture'

const BOTTOM_Y = 900
// Shoreline (farZ=130) sits just behind the cabin (170, see CabinMesh.tsx),
// tilting forward to nearZ=260 at the bottom edge of frame — closer than
// everything else in the scene, since foreground grass is the nearest thing
// to the viewer in the original composition.
const FAR_Z = 130
const NEAR_Z = 260

/**
 * A tileable grayscale bump map (blotchy speckle, standing in for individual
 * grass blades/tufts) applied as `bumpMap` — the ground was pure flat vertex
 * colour with nothing to catch a raking light at the one part of the scene
 * closest to the camera. `bumpMap` only needs a height channel (unlike a true
 * tangent-space normal map), so this is cheap to author procedurally.
 */
function useGrassBumpTexture(): THREE.Texture {
  const texture = useMemo(() => {
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#d0d0d0'
    ctx.fillRect(0, 0, size, size)
    const rand = mulberry32(5150)
    // Short, mostly-vertical strokes at random positions/lengths — reads as
    // a scatter of individual grass tufts rather than a uniform grain.
    for (let i = 0; i < 2500; i++) {
      const x = rand() * size
      const y = rand() * size
      const len = 2 + rand() * 5
      const lean = (rand() - 0.5) * 2
      const shade = 150 + rand() * 100
      ctx.strokeStyle = `rgb(${shade},${shade},${shade})`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + lean, y - len)
      ctx.stroke()
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.needsUpdate = true
    return tex
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

/**
 * The 3D replacement for the ground/shore portion of Meadow.tsx: a real
 * tilted heightfield instead of one flat-filled vector polygon with a smooth
 * curve boundary — the single biggest mismatch found auditing this scene,
 * since it sat directly against the physically-lit WebGL water with nothing
 * of its own to catch light.
 */
export function GroundMesh({
  palette,
  snowCover = 0,
  wetness = 0,
}: {
  palette: ScenePalette
  snowCover?: number
  wetness?: number
}) {
  const snow = clamp(snowCover, 0, 1)
  const bumpTexture = useGrassBumpTexture()
  const colorTexture = useMemo(() => {
    const texture = new THREE.DataTexture(groundTexturePixels(), 128, 128)
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.magFilter = THREE.LinearFilter
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.generateMipmaps = true
    texture.needsUpdate = true
    return texture
  }, [])
  useEffect(() => {
    colorTexture.needsUpdate = true
    return () => colorTexture.dispose()
  }, [colorTexture])

  const geometry = useMemo(() => {
    const grid = buildGroundGrid({
      shoreY: bankY,
      bottomY: BOTTOM_Y,
      columns: 96,
      rows: 32,
      farZ: FAR_Z,
      nearZ: NEAR_Z,
      reliefAmplitude: 12,
      seed: 4242,
    })
    // albedoHex: palette.ramp[4] is a final unlit-pixel color (near-black at
    // night by design) but this ground is a lit meshStandardMaterial — see
    // albedoHex's doc comment for why feeding the raw palette color in here
    // double-darkens it against the material's own real night lighting.
    const groundRamp = albedoHex(palette.ramp[4])
    const colors = groundColors(grid.positions, grid.rowT, {
      base: hexToRgb(lerpHex(groundRamp, '#899168', 0.35)),
      patch: hexToRgb(lerpHex(groundRamp, '#536d43', 0.4)),
      snow: hexToRgb('#f2f4f8'),
      snowCoverage: snow,
      soil: hexToRgb('#6d6651'),
    })
    const geo = new THREE.BufferGeometry()
    const linear = new THREE.Color()
    for (let i = 0; i < colors.length; i += 3) {
      linear.setRGB(colors[i], colors[i + 1], colors[i + 2], THREE.SRGBColorSpace)
      colors[i] = linear.r; colors[i + 1] = linear.g; colors[i + 2] = linear.b
    }
    geo.setAttribute('position', new THREE.BufferAttribute(grid.positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('uv', new THREE.BufferAttribute(grid.uvs, 2))
    geo.setIndex(new THREE.BufferAttribute(grid.indices, 1))
    geo.computeVertexNormals()
    return geo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [palette.ramp[4], snow])

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial
        vertexColors
        // Height strokes are not albedo: multiplying them into surface color
        // made repeated stripes and a brightness pop at 60% snow coverage.
        color={lerpHex('#ffffff', '#b4c0ad', clamp(wetness, 0, 1) * (1 - snow))}
        map={colorTexture}
        bumpMap={bumpTexture}
        bumpScale={0.18 * (1 - snow)}
        roughness={0.95 - clamp(wetness, 0, 1) * 0.28}
        metalness={0}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}
