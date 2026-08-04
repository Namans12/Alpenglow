import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { clamp, type ScenePalette } from '../core/palette'
import type { AlpenglowState } from '../core/optics'
import { FAR_RANGE_PATH, FOOTHILLS_PATH, LAKE_Y, MID_RANGE_PATH } from '../layers/geometry'
import { hexToRgb, ridgeVertices } from '../webgl/terrainProfile'
import { buildHeightfieldGrid, heightfieldColors, type RGB } from './terrainGeometry'

interface RangeOptions {
  columns: number
  rows: number
  baseZ: number
  reliefAmplitude: number
  seed: number
}

interface AlpenglowTint {
  color: RGB
  strength: number
  litFraction: number
}

/**
 * Turns core/optics.ts's AlpenglowState into the crest-tint band TerrainMesh
 * paints. Exported and kept pure (no GL) so this specific piece of math is
 * unit-testable without a real Three.js context — see TerrainMesh.test.ts.
 *
 * optics.ts's litFraction only tracks the DIRECT phase's shrinking sunlit
 * patch (1 = light reaches the base, 0 = gone even at the tip) — it drops to
 * 0 the moment the sun clears the horizon, which is exactly when the
 * INDIRECT phase (real alpenglow: sun already down, peaks still lit pink by
 * backscatter) is at its strongest. Using litFraction alone would zero out
 * the crest band right when it should be brightest, so once indirect is
 * meaningfully present it gets its own fixed summit-only band instead.
 */
export function computeAlpenglowTint(alpenglow: AlpenglowState | undefined): AlpenglowTint | undefined {
  if (!alpenglow) return undefined
  return {
    color: hexToRgb(alpenglow.color),
    strength: clamp(alpenglow.direct + alpenglow.indirect, 0, 1),
    litFraction: Math.max(alpenglow.litFraction, alpenglow.indirect > 0.02 ? 0.3 : 0),
  }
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
  alpenglow?: AlpenglowTint,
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
      alpenglow,
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(grid.positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.setIndex(new THREE.BufferAttribute(grid.indices, 1))
    geo.computeVertexNormals()
    return geo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    ridgePath,
    opts.columns,
    opts.rows,
    opts.baseZ,
    opts.reliefAmplitude,
    opts.seed,
    rockHex,
    snowHex,
    snowCoverage,
    alpenglow?.color.r,
    alpenglow?.color.g,
    alpenglow?.color.b,
    alpenglow?.strength,
    alpenglow?.litFraction,
  ])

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
  alpenglow,
}: {
  palette: ScenePalette
  snowLineFrac?: number
  /**
   * core/optics.ts's direct/indirect last-light state. Optional: never
   * rendered by any layer before this (layers/Mountains.tsx never consumed
   * it either), so a caller that doesn't pass it just gets the pre-existing
   * rock/snow shading.
   */
  alpenglow?: AlpenglowState
}) {
  const snowCoverage = clamp(1 - snowLineFrac, 0, 1)
  // An unusually cold snow line dusts the mid range too, just lighter than
  // the far range's full field — mirrors Mountains.tsx's `midDusting` term.
  const midDusting = clamp((0.22 - snowLineFrac) / 0.22, 0, 1) * 0.6

  // Only the highest (far) and mid ranges catch last light — real alpenglow
  // lands on summits, not the low foothills right at the shoreline.
  const glowTint = computeAlpenglowTint(alpenglow)

  const farGeo = useRangeGeometry(
    FAR_RANGE_PATH,
    { columns: 96, rows: 5, baseZ: -260, reliefAmplitude: 22, seed: 101 },
    palette.ramp[0],
    palette.ramp[1],
    snowCoverage,
    glowTint,
  )
  const midGeo = useRangeGeometry(
    MID_RANGE_PATH,
    { columns: 96, rows: 6, baseZ: -140, reliefAmplitude: 30, seed: 202 },
    palette.ramp[2],
    palette.ramp[1],
    midDusting,
    glowTint,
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
