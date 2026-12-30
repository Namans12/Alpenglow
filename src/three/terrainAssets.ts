import { FAR_RANGE_PATH, MID_RANGE_PATH, FOOTHILLS_PATH, LAKE_Y } from '../layers/geometry'
import { ridgeVertices } from '../webgl/terrainProfile'
import { buildHeightfieldGridSteps, type HeightfieldGrid } from './terrainGeometry'
import { fbm2D } from './noise'

export interface RangeSurface extends HeightfieldGrid {
  normals: Float32Array; uvs: Float32Array
  detail: Float64Array; snowBoundary: Float64Array; slope: Float64Array
}
export interface TerrainAssets { ranges: RangeSurface[]; rockPixels: Uint8Array }
export const RANGE_SPECS = [
  { path: FAR_RANGE_PATH, columns: 320, rows: 72, baseZ: -260, reliefAmplitude: 32, seed: 101 },
  { path: MID_RANGE_PATH, columns: 320, rows: 72, baseZ: -140, reliefAmplitude: 42, seed: 202 },
  { path: FOOTHILLS_PATH, columns: 240, rows: 48, baseZ: -60, reliefAmplitude: 24, seed: 303 },
]

/** Same indexed area-weighted normals as Three, without importing its renderer. */
export function surfaceNormals(positions: Float32Array, indices: Uint32Array) {
  const normals = new Float32Array(positions.length)
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]*3, b = indices[i+1]*3, c = indices[i+2]*3
    const cx=positions[c]-positions[b], cy=positions[c+1]-positions[b+1], cz=positions[c+2]-positions[b+2]
    const ax=positions[a]-positions[b], ay=positions[a+1]-positions[b+1], az=positions[a+2]-positions[b+2]
    const nx=cy*az-cz*ay, ny=cz*ax-cx*az, nz=cx*ay-cy*ax
    for (const v of [a,b,c]) { normals[v]+=nx;normals[v+1]+=ny;normals[v+2]+=nz }
  }
  for (let i=0;i<normals.length;i+=3) {
    const length = Math.sqrt(normals[i]**2+normals[i+1]**2+normals[i+2]**2) || 1
    for (let k=0;k<3;k++) normals[i+k] /= length
  }
  return normals
}

export function* prepareTerrainAssets(): Generator<void, TerrainAssets> {
  const ranges: RangeSurface[] = []
  for (const spec of RANGE_SPECS) {
    const grid = yield* buildHeightfieldGridSteps({ ...spec, ridge: ridgeVertices(spec.path, LAKE_Y), lakeY: LAKE_Y, ridgeDetail: 22 })
    const normals = surfaceNormals(grid.positions, grid.indices)
    const uvs = new Float32Array(grid.rowT.length*2)
    const detail = new Float64Array(grid.rowT.length), snowBoundary = new Float64Array(grid.rowT.length), slope = new Float64Array(grid.rowT.length)
    for (let i=0;i<grid.rowT.length;i++) {
      const x=grid.positions[i*3], y=grid.positions[i*3+1]
      uvs[i*2]=x/150; uvs[i*2+1]=y/150
      detail[i]=0.85+fbm2D(spec.seed,x*0.065,y*0.09)*0.25
      snowBoundary[i]=fbm2D(spec.seed+81,x*0.019,y*0.018,3)*0.07
      slope[i]=Math.max(0.08,Math.min(1,0.5+normals[i*3+1]*1.3))
      if (i%256===255) yield
    }
    ranges.push({ ...grid, normals, uvs, detail, snowBoundary, slope })
  }
  const rockPixels = new Uint8Array(256*256*4)
  for(let y=0;y<256;y++) {
    for(let x=0;x<256;x++) {
      const noise=fbm2D(1011,x*0.08,y*0.08,5), vein=Math.abs(fbm2D(224,x*0.019,y*0.08,3))
      const shade=Math.max(35,Math.min(230,148+noise*75-(vein<0.04?28:0)))
      const i=(y*256+x)*4
      rockPixels[i]=rockPixels[i+1]=rockPixels[i+2]=shade;rockPixels[i+3]=255
    }
    if (y%8===7) yield
  }
  return { ranges, rockPixels }
}
