import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { clamp, lerpHex, type ScenePalette } from '../core/palette'
import type { LightingState } from '../core/scene'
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
 * One depth row of real conifer geometry: cones for live crowns, thin
 * cylinders for dead snags, and a smaller pale cone layered near the tip for
 * lying snow — instanced so hundreds of trees cost one draw call each.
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
  const snags = useMemo(() => trees.filter((t) => t.snag), [trees])
  const showSnow = snowCoverage > 0.15

  const coneGeo = useMemo(() => {
    const geo = new THREE.ConeGeometry(1, 1, 7)
    geo.translate(0, 0.5, 0)
    return geo
  }, [])
  const snagGeo = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.5, 0.7, 1, 5)
    geo.translate(0, 0.5, 0)
    return geo
  }, [])
  useEffect(
    () => () => {
      coneGeo.dispose()
      snagGeo.dispose()
    },
    [coneGeo, snagGeo],
  )

  const foliageRef = useRef<THREE.InstancedMesh>(null)
  const snagRef = useRef<THREE.InstancedMesh>(null)
  const snowRef = useRef<THREE.InstancedMesh>(null)

  useEffect(() => {
    const mesh = foliageRef.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const base = hexToRgb(colorHex)
    const baseColor = new THREE.Color(base.r, base.g, base.b)
    foliage.forEach((t, i) => {
      const [wx, wy, wz] = toWorld(t.x, t.y, baseZ)
      dummy.position.set(wx, wy, wz)
      // A shared low radial-segment cone reused at scale for every tree means
      // every instance shows the exact same facet pattern under the same
      // light — a dead giveaway of one geometry copy-pasted hundreds of
      // times. Spinning each instance a random amount around its own trunk
      // varies which facet catches the key light per tree, at zero extra
      // geometry cost.
      dummy.rotation.set(0, jitterFor(t.x, t.y) * Math.PI * 2, -t.lean * DEG2RAD)
      dummy.scale.set(t.halfWidth, t.height, t.halfWidth)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, baseColor.clone().multiplyScalar(0.92 + jitterFor(t.x, t.y) * 0.16))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [foliage, baseZ, colorHex])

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
      <instancedMesh ref={foliageRef} args={[coneGeo, undefined, Math.max(1, foliage.length)]} count={foliage.length} castShadow receiveShadow>
        <meshStandardMaterial roughness={0.85} metalness={0.02} />
      </instancedMesh>
      {snags.length > 0 && (
        <instancedMesh ref={snagRef} args={[snagGeo, undefined, snags.length]} count={snags.length} castShadow>
          <meshStandardMaterial color={colorHex} roughness={0.95} />
        </instancedMesh>
      )}
      {showSnow && (
        <instancedMesh ref={snowRef} args={[coneGeo, undefined, Math.max(1, foliage.length)]} count={foliage.length}>
          <meshStandardMaterial color={snowColorHex} roughness={0.8} transparent opacity={clamp(snowCoverage, 0, 1) * 0.85} />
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
  lighting,
  snowCover = 0,
}: {
  palette: ScenePalette
  lighting: LightingState
  snowCover?: number
}) {
  const { night } = lighting
  const back = lerpHex(palette.ramp[3], palette.haze, 0.5 + night * 0.1)
  const mid = lerpHex(palette.ramp[3], palette.haze, 0.22)
  const near = lerpHex(palette.ramp[3], '#0a1208', 0.12 + night * 0.2)
  const snowTint = lerpHex('#ffffff', palette.haze, 0.25)
  const coverage = clamp(snowCover, 0, 1)

  return (
    <group>
      <TreeRow3D trees={BACK_ROW} baseZ={-20} colorHex={back} snowColorHex={snowTint} snowCoverage={0} />
      <TreeRow3D trees={MID_ROW} baseZ={40} colorHex={mid} snowColorHex={snowTint} snowCoverage={0} />
      <TreeRow3D trees={NEAR_ROW} baseZ={110} colorHex={near} snowColorHex={snowTint} snowCoverage={coverage} />
    </group>
  )
}
