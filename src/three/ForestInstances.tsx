import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { albedoHex, clamp, lerpHex, type ScenePalette } from '../core/palette'
import { BACK_ROW, MID_ROW, NEAR_ROW } from '../layers/Forest'
import type { TreeInstance } from '../layers/treeShapes'
import { hexToRgb } from '../webgl/terrainProfile'
import { toWorld } from './coords'

const DEG2RAD = Math.PI / 180

/** Cheap deterministic per-instance jitter — a fixed hash of the tree's own
 *  placement, not Math.random(), so a massed stand still reads as a single
 *  scene rather than one cone geometry copy-pasted with zero variation. */
function jitterFor(x: number, y: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return s - Math.floor(s)
}

/**
 * A conifer silhouette as a lathe profile (radius, height pairs from base to
 * tip) instead of a plain cone. A cone's taper is a single straight line —
 * revolved, every tree in the forest was an identical smooth traffic cone
 * with no sense of tiered branches. A profile that bulges out and pinches in
 * as it rises (real conifers gain and shed branch tiers going up) revolves
 * into a genuinely tree-shaped silhouette instead, at zero extra draw calls
 * since it's still one shared geometry reused across every instance.
 */
function buildConiferLathe(profile: Array<[number, number]>, segments = 8): THREE.LatheGeometry {
  const points = profile.map(([r, y]) => new THREE.Vector2(r, y))
  const geo = new THREE.LatheGeometry(points, segments)
  geo.computeVertexNormals()
  return geo
}

// Two distinct silhouettes — a narrow many-tiered "spire" and a wider
// fewer-tiered "bushy" profile — split across each row by a per-tree hash
// (see variantFor) so a stand isn't visibly one geometry at every scale.
//
// The lowest tier starts at y=0.055, not y=0 — real conifers show a bare
// trunk below their lowest branches; starting the canopy right at the ground
// left nothing for TRUNK_GEO below to ever show, so every tree looked like a
// solid cone with no stem.
const SPIRE_PROFILE: Array<[number, number]> = [
  [0.5, 0.055], [0.18, 0.09], [0.42, 0.13], [0.15, 0.21], [0.38, 0.27],
  [0.13, 0.37], [0.34, 0.43], [0.11, 0.53], [0.29, 0.59], [0.09, 0.69],
  [0.22, 0.75], [0.06, 0.85], [0.14, 0.9], [0, 1],
]
const BUSHY_PROFILE: Array<[number, number]> = [
  [0.62, 0.055], [0.4, 0.11], [0.85, 0.19], [0.55, 0.29], [0.8, 0.37],
  [0.48, 0.51], [0.68, 0.59], [0.35, 0.73], [0.5, 0.79], [0.15, 0.9],
  [0.22, 0.94], [0, 1],
]

function variantFor(t: TreeInstance): boolean {
  return jitterFor(t.x + 500, t.y + 500) < 0.5
}

/**
 * One depth row of real conifer geometry: lathe-profile silhouettes (split
 * across two variants) for live crowns, thin cylinders for dead snags, and a
 * smaller pale cone layered near the tip for lying snow — instanced so
 * hundreds of trees cost a small, fixed number of draw calls.
 */
function TreeRow3D({
  trees,
  baseZ,
  colorHex,
  snowColorHex,
  snowCoverage,
}: {
  trees: TreeInstance[]
  baseZ: number
  colorHex: string
  snowColorHex: string
  snowCoverage: number
}) {
  const foliage = useMemo(() => trees.filter((t) => !t.snag), [trees])
  const spireFoliage = useMemo(() => foliage.filter((t) => variantFor(t)), [foliage])
  const bushyFoliage = useMemo(() => foliage.filter((t) => !variantFor(t)), [foliage])
  const snags = useMemo(() => trees.filter((t) => t.snag), [trees])
  const showSnow = snowCoverage > 0.15

  const spireGeo = useMemo(() => buildConiferLathe(SPIRE_PROFILE), [])
  const bushyGeo = useMemo(() => buildConiferLathe(BUSHY_PROFILE), [])
  const snowCapGeo = useMemo(() => {
    const geo = new THREE.ConeGeometry(1, 1, 7)
    geo.translate(0, 0.5, 0)
    return geo
  }, [])
  const snagGeo = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.5, 0.7, 1, 5)
    geo.translate(0, 0.5, 0)
    return geo
  }, [])
  // Fills exactly the bare-trunk gap the raised canopy profiles above leave
  // (local y 0..0.07) — thin and slightly tapered, the way a real trunk
  // narrows going up.
  const trunkGeo = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.09, 0.13, 1, 6)
    geo.translate(0, 0.5, 0)
    return geo
  }, [])
  useEffect(
    () => () => {
      spireGeo.dispose()
      bushyGeo.dispose()
      snowCapGeo.dispose()
      snagGeo.dispose()
      trunkGeo.dispose()
    },
    [spireGeo, bushyGeo, snowCapGeo, snagGeo, trunkGeo],
  )

  const spireRef = useRef<THREE.InstancedMesh>(null)
  const bushyRef = useRef<THREE.InstancedMesh>(null)
  const snagRef = useRef<THREE.InstancedMesh>(null)
  const snowRef = useRef<THREE.InstancedMesh>(null)
  const trunkRef = useRef<THREE.InstancedMesh>(null)

  const placeFoliage = (mesh: THREE.InstancedMesh | null, group: TreeInstance[], color: THREE.Color) => {
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const hsl = { h: 0, s: 0, l: 0 }
    color.getHSL(hsl)
    group.forEach((t, i) => {
      const [wx, wy, wz] = toWorld(t.x, t.y, baseZ)
      dummy.position.set(wx, wy, wz)
      // A shared geometry reused for every instance means every tree shows
      // the exact same facet pattern under the same light — spinning each
      // one a random amount around its own trunk varies which facet catches
      // the key light per tree, at zero extra geometry cost.
      dummy.rotation.set(0, jitterFor(t.x, t.y) * Math.PI * 2, -t.lean * DEG2RAD)
      dummy.scale.set(t.halfWidth, t.height, t.halfWidth)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      // Brightness-only jitter (the old behaviour) made every tree the same
      // hue at a different value — real stands vary in actual greenness too,
      // not just how lit each one looks.
      const hueJitter = (jitterFor(t.x + 900, t.y + 900) - 0.5) * 0.05
      const satJitter = 0.9 + jitterFor(t.x + 300, t.y + 300) * 0.2
      const tinted = new THREE.Color().setHSL(
        (hsl.h + hueJitter + 1) % 1,
        Math.min(1, hsl.s * satJitter),
        hsl.l,
      )
      mesh.setColorAt(i, tinted.multiplyScalar(0.92 + jitterFor(t.x, t.y) * 0.16))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  useEffect(() => {
    const base = hexToRgb(colorHex)
    const baseColor = new THREE.Color(base.r, base.g, base.b)
    placeFoliage(spireRef.current, spireFoliage, baseColor)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spireFoliage, baseZ, colorHex])

  useEffect(() => {
    const base = hexToRgb(colorHex)
    const baseColor = new THREE.Color(base.r, base.g, base.b)
    placeFoliage(bushyRef.current, bushyFoliage, baseColor)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bushyFoliage, baseZ, colorHex])

  useEffect(() => {
    const mesh = trunkRef.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    foliage.forEach((t, i) => {
      const [wx, wy, wz] = toWorld(t.x, t.y, baseZ + 0.5)
      dummy.position.set(wx, wy, wz)
      dummy.rotation.set(0, jitterFor(t.x, t.y) * Math.PI * 2, -t.lean * DEG2RAD)
      // Height matches the canopy's raised base (0.07 of the tree's own
      // height) so the trunk meets the lowest branch tier with no gap and no
      // overlap; width scales off halfWidth so bigger trees get thicker
      // trunks, not just taller ones.
      dummy.scale.set(t.halfWidth * 0.55, t.height * 0.07, t.halfWidth * 0.55)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [foliage, baseZ])

  useEffect(() => {
    const mesh = snagRef.current
    if (!mesh || snags.length === 0) return
    const dummy = new THREE.Object3D()
    snags.forEach((t, i) => {
      const [wx, wy, wz] = toWorld(t.x, t.y, baseZ + 1)
      dummy.position.set(wx, wy, wz)
      dummy.rotation.z = -t.lean * DEG2RAD
      dummy.scale.set(t.halfWidth * 0.3, t.height * 0.75, t.halfWidth * 0.3)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [snags, baseZ])

  useEffect(() => {
    const mesh = snowRef.current
    if (!mesh || !showSnow) return
    const dummy = new THREE.Object3D()
    foliage.forEach((t, i) => {
      const [wx, wy, wz] = toWorld(t.x, t.y - t.height * 0.62, baseZ + 1)
      dummy.position.set(wx, wy, wz)
      dummy.rotation.set(0, jitterFor(t.x, t.y) * Math.PI * 2, -t.lean * DEG2RAD)
      dummy.scale.set(t.halfWidth * 0.55, t.height * 0.4, t.halfWidth * 0.55)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [foliage, baseZ, showSnow])

  return (
    <group>
      {spireFoliage.length > 0 && (
        <instancedMesh
          ref={spireRef}
          args={[spireGeo, undefined, spireFoliage.length]}
          count={spireFoliage.length}
          castShadow
          receiveShadow
          frustumCulled={false}
        >
          <meshStandardMaterial roughness={0.85} metalness={0.02} />
        </instancedMesh>
      )}
      {bushyFoliage.length > 0 && (
        <instancedMesh
          ref={bushyRef}
          args={[bushyGeo, undefined, bushyFoliage.length]}
          count={bushyFoliage.length}
          castShadow
          receiveShadow
          frustumCulled={false}
        >
          <meshStandardMaterial roughness={0.85} metalness={0.02} />
        </instancedMesh>
      )}
      {snags.length > 0 && (
        <instancedMesh ref={snagRef} args={[snagGeo, undefined, snags.length]} count={snags.length} castShadow frustumCulled={false}>
          <meshStandardMaterial color={colorHex} roughness={0.95} />
        </instancedMesh>
      )}
      {showSnow && (
        <instancedMesh ref={snowRef} args={[snowCapGeo, undefined, Math.max(1, foliage.length)]} count={foliage.length} frustumCulled={false}>
          <meshStandardMaterial color={snowColorHex} roughness={0.8} transparent opacity={clamp(snowCoverage, 0, 1) * 0.85} />
        </instancedMesh>
      )}
      {foliage.length > 0 && (
        <instancedMesh ref={trunkRef} args={[trunkGeo, undefined, foliage.length]} count={foliage.length} castShadow frustumCulled={false}>
          <meshStandardMaterial color="#4a3527" roughness={0.95} />
        </instancedMesh>
      )}
    </group>
  )
}

/**
 * The 3D replacement for layers/Forest.tsx: real instanced conifer geometry
 * per depth row instead of flat painted-silhouette polygons, so every tree
 * actually catches the sun/moon direction instead of a single flat fill (or,
 * after the SVG art pass, one gradient shared identically by every tree).
 */
export function ForestInstances({
  palette,
  snowCover = 0,
}: {
  palette: ScenePalette
  snowCover?: number
}) {
  // albedoHex both operands: palette.ramp and palette.haze are both final
  // unlit-pixel colors (near-black by design at night). This material is
  // lit, and its own real light already goes dim at night — mixing in the
  // raw palette hexes stacked a second, redundant darkening curve on top,
  // which is why the whole treeline nearly disappeared at night. The old
  // `+ night * 0.1/0.2` terms were the same manual night-compensation this
  // now-real lighting makes unnecessary, so they're dropped rather than
  // fighting the light for how dark "night" should be.
  const rampHex = albedoHex(palette.ramp[3])
  const hazeHex = albedoHex(palette.haze)
  const back = lerpHex(rampHex, hazeHex, 0.5)
  const mid = lerpHex(rampHex, hazeHex, 0.22)
  const near = lerpHex(rampHex, '#1a2a14', 0.12)
  const snowTint = lerpHex('#ffffff', hazeHex, 0.25)
  const coverage = clamp(snowCover, 0, 1)

  return (
    <group>
      <TreeRow3D trees={BACK_ROW} baseZ={-20} colorHex={back} snowColorHex={snowTint} snowCoverage={0} />
      <TreeRow3D trees={MID_ROW} baseZ={40} colorHex={mid} snowColorHex={snowTint} snowCoverage={0} />
      <TreeRow3D trees={NEAR_ROW} baseZ={110} colorHex={near} snowColorHex={snowTint} snowCoverage={coverage} />
    </group>
  )
}
