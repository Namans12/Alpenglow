import { useEffect, useLayoutEffect, useMemo } from 'react'
import * as THREE from 'three'
import { albedoHex, clamp, lerpHex, type ScenePalette } from '../core/palette'
import type { AlpenglowState } from '../core/optics'
import { FAR_RANGE_PATH, FOOTHILLS_PATH, LAKE_Y, MID_RANGE_PATH } from '../layers/geometry'
import { hexToRgb, ridgeVertices } from '../webgl/terrainProfile'
import { buildHeightfieldGrid, heightfieldColors, type RGB } from './terrainGeometry'
import { fbm2D } from './noise'
import { RANGE_SPECS, type RangeSurface, type TerrainAssets } from './terrainAssets'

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
export function useRangeGeometry(
  ridgePath: string,
  opts: RangeOptions,
  rockHex: string,
  snowHex: string,
  snowCoverage: number,
  alpenglow?: AlpenglowTint,
  prepared?: RangeSurface,
): THREE.BufferGeometry {
  // Relief, normals and spatial noise do not depend on weather or lighting.
  // Keep their buffers alive when the clock, snow line or alpenglow changes.
  const surface = useMemo(() => {
    if (prepared) {
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position',new THREE.BufferAttribute(prepared.positions,3))
      geometry.setAttribute('normal',new THREE.BufferAttribute(prepared.normals,3))
      geometry.setAttribute('uv',new THREE.BufferAttribute(prepared.uvs,2))
      geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(prepared.positions.length),3).setUsage(THREE.DynamicDrawUsage))
      geometry.setIndex(new THREE.BufferAttribute(prepared.indices,1))
      return { geometry, rowT:prepared.rowT, detail:prepared.detail, snowBoundary:prepared.snowBoundary, slope:prepared.slope }
    }
    const ridge = ridgeVertices(ridgePath, LAKE_Y)
    const grid = buildHeightfieldGrid({
      ridge,
      lakeY: LAKE_Y,
      columns: opts.columns,
      rows: opts.rows,
      baseZ: opts.baseZ,
      reliefAmplitude: opts.reliefAmplitude,
      seed: opts.seed,
      ridgeDetail: 22,
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(grid.positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(grid.positions.length), 3).setUsage(THREE.DynamicDrawUsage))
    const uvs=new Float32Array(grid.rowT.length*2)
    for(let i=0;i<grid.rowT.length;i++){uvs[i*2]=grid.positions[i*3]/150;uvs[i*2+1]=grid.positions[i*3+1]/150}
    geo.setAttribute('uv',new THREE.BufferAttribute(uvs,2))
    geo.setIndex(new THREE.BufferAttribute(grid.indices, 1))
    geo.computeVertexNormals()
    const normals=geo.getAttribute('normal')
    const detail = new Float64Array(grid.rowT.length)
    const snowBoundary = new Float64Array(grid.rowT.length)
    const slope = new Float64Array(grid.rowT.length)
    for(let i=0;i<grid.rowT.length;i++) {
      const x=grid.positions[i*3],y=grid.positions[i*3+1]
      detail[i] = 0.85 + fbm2D(opts.seed, x * 0.065, y * 0.09) * 0.25
      snowBoundary[i] = fbm2D(opts.seed+81,x*0.019,y*0.018,3)*0.07
      slope[i] = clamp(0.5+normals.getY(i)*1.3,0.08,1)
    }
    return { geometry: geo, rowT: grid.rowT, detail, snowBoundary, slope }
  }, [
    ridgePath,
    opts.columns,
    opts.rows,
    opts.baseZ,
    opts.reliefAmplitude,
    opts.seed,
    prepared,
  ])

  const colors = useMemo(() => {
    const colors = heightfieldColors(surface.rowT, {
      rock: hexToRgb(rockHex), snow: hexToRgb(snowHex), snowCoverage, alpenglow,
    })
    const linear = new THREE.Color()
    const snowLinear = new THREE.Color(snowHex).toArray()
    for (let i = 0; i < surface.rowT.length; i++) {
      const p = i * 3
      linear.setRGB(colors[p], colors[p + 1], colors[p + 2], THREE.SRGBColorSpace)
      colors[p] = linear.r * surface.detail[i]
      colors[p + 1] = linear.g * surface.detail[i]
      colors[p + 2] = linear.b * surface.detail[i]
      const boundary = 0.30 * snowCoverage + surface.snowBoundary[i]
      const elevationMask = snowCoverage > 0 ? clamp((boundary - surface.rowT[i]) / 0.055, 0, 1) : 0
      const snow = elevationMask * surface.slope[i]
      for (let channel = 0; channel < 3; channel++) colors[p + channel] += (snowLinear[channel] - colors[p + channel]) * snow * 0.85
    }
    return colors
  }, [
    surface,
    rockHex,
    snowHex,
    snowCoverage,
    alpenglow?.color.r,
    alpenglow?.color.g,
    alpenglow?.color.b,
    alpenglow?.strength,
    alpenglow?.litFraction,
  ])

  const { geometry } = surface
  // Publish only after React commits: an interrupted render must not recolor
  // the currently displayed mesh. Layout effects also precede its next frame.
  useLayoutEffect(() => {
    const attribute = geometry.getAttribute('color') as THREE.BufferAttribute
    attribute.copyArray(colors)
    attribute.needsUpdate = true
  }, [geometry, colors])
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
  assets,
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
  assets?: TerrainAssets
}) {
  const snowCoverage = clamp(1 - snowLineFrac, 0, 1)
  // An unusually cold snow line dusts the mid range too, just lighter than
  // the far range's full field — mirrors Mountains.tsx's `midDusting` term.
  const midDusting = clamp((0.22 - snowLineFrac) / 0.22, 0, 1) * 0.6

  // Only the highest (far) and mid ranges catch last light — real alpenglow
  // lands on summits, not the low foothills right at the shoreline.
  const glowTint = computeAlpenglowTint(alpenglow)
  const rockTexture=useMemo(()=>{
    const size=256,data=assets?.rockPixels ?? new Uint8Array(size*size*4)
    if (!assets) for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const noise=fbm2D(1011,x*0.08,y*0.08,5)
      const vein=Math.abs(fbm2D(224,x*0.019,y*0.08,3))
      const shade=Math.max(35,Math.min(230,148+noise*75-(vein<0.04?28:0)))
      const i=(y*size+x)*4;data[i]=data[i+1]=data[i+2]=shade;data[i+3]=255
    }
    const texture=new THREE.DataTexture(data,size,size)
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping
    texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true
    return texture
  },[assets])
  useEffect(()=>()=>rockTexture.dispose(),[rockTexture])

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
  const rockHexFar = lerpHex('#727a7c', albedoHex(palette.ramp[0]), 0.2)
  const rockHexMid = lerpHex('#575d56', albedoHex(palette.ramp[2]), 0.12)
  const snowHex = '#e8eae5'

  const farGeo = useRangeGeometry(
    FAR_RANGE_PATH,
    RANGE_SPECS[0],
    rockHexFar,
    snowHex,
    snowCoverage,
    glowTint,
    assets?.ranges[0],
  )
  const midGeo = useRangeGeometry(
    MID_RANGE_PATH,
    RANGE_SPECS[1],
    rockHexMid,
    snowHex,
    midDusting,
    glowTint,
    assets?.ranges[1],
  )
  const foothillGeo = useRangeGeometry(
    FOOTHILLS_PATH,
    RANGE_SPECS[2],
    rockHexMid,
    snowHex,
    0,
    undefined,
    assets?.ranges[2],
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
        <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.96} metalness={0} bumpMap={rockTexture} bumpScale={0.75} />
      </mesh>
      <mesh geometry={midGeo} receiveShadow castShadow>
        <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.94} metalness={0} bumpMap={rockTexture} bumpScale={1.5} />
      </mesh>
      <mesh geometry={foothillGeo} receiveShadow castShadow>
        <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.92} metalness={0} bumpMap={rockTexture} bumpScale={1} />
      </mesh>
    </group>
  )
}
