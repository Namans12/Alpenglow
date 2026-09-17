import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { albedoHex, clamp, type ScenePalette } from '../core/palette'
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

  // Relief displaces along Z, straight toward/away from the orthographic
  // camera — so it never disturbs the art-directed ridgeline silhouette,
  // it only tilts surface normals. That tilt is the entire point: it is
  // what lets a real directional light carve facets, gullies and catch-lit
  // spurs out of what would otherwise be a flat plane. Kept well under the
  // ~120-unit gap between ranges so no range can punch through its
  // neighbour. Far range gets less because distance haze eats the detail
  // anyway; the mid range is the scene's hero ridge and carries the most.
  // albedoHex, not the raw palette hex: palette.ramp is authored as a FINAL
  // unlit pixel color (night values are deliberately near-black, since the
  // SVG/WebGL renderers paint it directly with no lighting model). Feeding
  // that straight in as this now-lit material's color multiplied it by
  // SceneLighting's own independent night-dimming — two darkening curves
  // stacked — and crushed the terrain toward black far more than intended.
  // See albedoHex's doc comment.
  const rockHexFar = albedoHex(palette.ramp[0])
  const rockHexMid = albedoHex(palette.ramp[2])
  const snowHex = albedoHex(palette.ramp[1])

  const farGeo = useRangeGeometry(
    FAR_RANGE_PATH,
    { columns: 128, rows: 18, baseZ: -260, reliefAmplitude: 26, seed: 101 },
    rockHexFar,
    snowHex,
    snowCoverage,
    glowTint,
  )
  const midGeo = useRangeGeometry(
    MID_RANGE_PATH,
    { columns: 128, rows: 20, baseZ: -140, reliefAmplitude: 38, seed: 202 },
    rockHexMid,
    snowHex,
    midDusting,
    glowTint,
  )
  const foothillGeo = useRangeGeometry(
    FOOTHILLS_PATH,
    { columns: 96, rows: 14, baseZ: -60, reliefAmplitude: 30, seed: 303 },
    rockHexMid,
    snowHex,
    0,
  )

  return (
    <group>
      {/* DoubleSide: the hand-written grid index winding isn't guaranteed to
          face the camera at every ridge angle once real relief noise tilts
          each quad — cheap insurance against silently culled front faces,
          and there's no back side of a mountain to ever see in this scene
          anyway. */}
      {/* meshSTANDARDMaterial, not basic. These ranges carry real per-vertex
          normals (see useRangeGeometry) and both shadow flags, but a basic
          material is unlit — it ignores every light, normal and shadow in
          the scene and just paints the vertex colors flat. That made all of
          that machinery dead weight and rendered the mountains as literal
          flat cutouts, which is exactly what they looked like. Standard
          material spends the normals: ridges catch the key light and faces
          fall away from it, at every sun and moon angle, for free.
          Rock is fully dielectric and very rough. */}
      <mesh geometry={farGeo} receiveShadow>
        <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.96} metalness={0} />
      </mesh>
      <mesh geometry={midGeo} receiveShadow castShadow>
        <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.94} metalness={0} />
      </mesh>
      <mesh geometry={foothillGeo} receiveShadow castShadow>
        <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.92} metalness={0} />
      </mesh>
    </group>
  )
}
