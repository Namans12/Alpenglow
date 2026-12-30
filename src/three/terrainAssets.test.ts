import { expect, it } from 'vitest'
import * as THREE from 'three'
import { surfaceNormals, prepareTerrainAssets } from './terrainAssets'

it('worker normals match Three indexed normals without changing the surface', () => {
  const geo=new THREE.PlaneGeometry(12,8,9,6)
  const positions=geo.getAttribute('position').array as Float32Array
  for(let i=0;i<positions.length;i+=3)positions[i+2]=Math.sin(positions[i])*Math.cos(positions[i+1])
  geo.computeVertexNormals()
  expect(surfaceNormals(positions,Uint32Array.from(geo.index!.array))).toEqual(geo.getAttribute('normal').array)
  geo.dispose()
})

it('prepares all ranges and textures in yieldable, finite batches', () => {
  const steps=prepareTerrainAssets()
  let step=steps.next(), yields=0
  while(!step.done){yields++;step=steps.next()}
  expect(yields).toBeGreaterThan(300)
  expect(step.value.ranges).toHaveLength(3)
  for(const range of step.value.ranges){
    expect(range.normals.length).toBe(range.positions.length)
    expect(range.detail.length).toBe(range.rowT.length)
    expect(Array.from(range.normals).every(Number.isFinite)).toBe(true)
  }
  expect(step.value.rockPixels.length).toBe(256*256*4)
})
