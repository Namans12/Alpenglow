import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { clamp, lerpHex, type ScenePalette } from '../core/palette'
import { bankY } from '../layers/geometry'
import { hexToRgb } from '../webgl/terrainProfile'
import { buildGroundGrid, groundColors } from './groundGeometry'

const BOTTOM_Y = 900
// Shoreline (farZ=130) sits just behind the cabin (170, see CabinMesh.tsx),
// tilting forward to nearZ=260 at the bottom edge of frame — closer than
// everything else in the scene, since foreground grass is the nearest thing
// to the viewer in the original composition.
const FAR_Z = 130
const NEAR_Z = 260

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
}: {
  palette: ScenePalette
  snowCover?: number
}) {
  const snow = clamp(snowCover, 0, 1)

  const geometry = useMemo(() => {
    const grid = buildGroundGrid({
      shoreY: bankY,
      bottomY: BOTTOM_Y,
      columns: 96,
      rows: 8,
      farZ: FAR_Z,
      nearZ: NEAR_Z,
      reliefAmplitude: 5,
      seed: 4242,
    })
    const colors = groundColors(grid.positions, grid.rowT, {
      base: hexToRgb(lerpHex(palette.ramp[4], '#7fae52', 0.35)),
      patch: hexToRgb(lerpHex(palette.ramp[4], '#4f8a3d', 0.4)),
      snow: hexToRgb('#f2f4f8'),
      snowCoverage: snow,
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(grid.positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.setIndex(new THREE.BufferAttribute(grid.indices, 1))
    geo.computeVertexNormals()
    return geo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [palette.ramp[4], snow])

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.95} metalness={0} side={THREE.DoubleSide} />
    </mesh>
  )
}
