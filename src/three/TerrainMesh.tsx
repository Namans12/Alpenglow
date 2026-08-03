import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { clamp, type ScenePalette } from '../core/palette'
import { FAR_RANGE_PATH, FOOTHILLS_PATH, LAKE_Y, MID_RANGE_PATH } from '../layers/geometry'
import { hexToRgb, ridgeVertices } from '../webgl/terrainProfile'
import { buildHeightfieldGrid, heightfieldColors } from './terrainGeometry'

interface RangeOptions {
  columns: number
  rows: number
  baseZ: number
  reliefAmplitude: number
  seed: number
}

/**
 * Builds (and disposes on change/unmount) a real heightfield geometry for one
 * depth plane. Real per-vertex normals mean a single directional light — not
 * a hand-picked facet polygon per sun angle — is what shades this range, so
 * ridgelines catch and lose light correctly at every time of day for free.
 */
function useRangeGeometry(
  ridgePath: string,
  opts: RangeOptions,
  rockHex: string,
  snowHex: string,
  snowCoverage: number,
): THREE.BufferGeometry {
  const geometry = useMemo(() => {
    const ridge = ridgeVertices(ridgePath, LAKE_Y)
    const grid = buildHeightfieldGrid({
      ridge,
      lakeY: LAKE_Y,
      columns: opts.columns,
      rows: opts.rows,
      baseZ: opts.baseZ,
      reliefAmplitude: opts.reliefAmplitude,
      seed: opts.seed,
    })
    const colors = heightfieldColors(grid.rowT, {
      rock: hexToRgb(rockHex),
      snow: hexToRgb(snowHex),
      snowCoverage,
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(grid.positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.setIndex(new THREE.BufferAttribute(grid.indices, 1))
    geo.computeVertexNormals()
    return geo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ridgePath, opts.columns, opts.rows, opts.baseZ, opts.reliefAmplitude, opts.seed, rockHex, snowHex, snowCoverage])

  useEffect(() => () => geometry.dispose(), [geometry])

  return geometry
}

/**
 * The 3D replacement for layers/Mountains.tsx: three real heightfield ranges
 * (far / mid / foothills) instead of flat SVG cutouts with painted facets.
 * Depth ordering (baseZ) matches the old SVG paint order exactly, so the
 * far range still sits behind the mid range behind the foothills.
 */
export function TerrainMesh({
  palette,
  snowLineFrac = 0.3,
}: {
  palette: ScenePalette
  snowLineFrac?: number
}) {
  const snowCoverage = clamp(1 - snowLineFrac, 0, 1)
  // An unusually cold snow line dusts the mid range too, just lighter than
  // the far range's full field — mirrors Mountains.tsx's `midDusting` term.
  const midDusting = clamp((0.22 - snowLineFrac) / 0.22, 0, 1) * 0.6

  const farGeo = useRangeGeometry(
    FAR_RANGE_PATH,
    { columns: 96, rows: 5, baseZ: -260, reliefAmplitude: 22, seed: 101 },
    palette.ramp[0],
    palette.ramp[1],
    snowCoverage,
  )
  const midGeo = useRangeGeometry(
    MID_RANGE_PATH,
    { columns: 96, rows: 6, baseZ: -140, reliefAmplitude: 30, seed: 202 },
    palette.ramp[2],
    palette.ramp[1],
    midDusting,
  )
  const foothillGeo = useRangeGeometry(
    FOOTHILLS_PATH,
    { columns: 64, rows: 4, baseZ: -60, reliefAmplitude: 10, seed: 303 },
    palette.ramp[2],
    palette.ramp[1],
    0,
  )

  return (
    <group>
      {/* DoubleSide: the hand-written grid index winding isn't guaranteed to
          face the camera at every ridge angle once real relief noise tilts
          each quad — cheap insurance against silently culled front faces,
          and there's no back side of a mountain to ever see in this scene
          anyway. */}
      <mesh geometry={farGeo} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.95} metalness={0.02} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={midGeo} receiveShadow castShadow>
        <meshStandardMaterial vertexColors roughness={0.92} metalness={0.02} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={foothillGeo} receiveShadow castShadow>
        <meshStandardMaterial vertexColors roughness={0.9} metalness={0.02} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}
