import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { useRangeGeometry } from './TerrainMesh'
import * as terrain from './terrainGeometry'
import { FAR_RANGE_PATH, LAKE_Y } from '../layers/geometry'
import { hexToRgb, ridgeVertices } from '../webgl/terrainProfile'
import { fbm2D } from './noise'
import { clamp } from '../core/palette'

const options = { columns: 32, rows: 12, baseZ: -260, reliefAmplitude: 32, seed: 101 }
const glow = { color: { r: 1, g: 0.4, b: 0.2 }, strength: 0.6, litFraction: 0.3 }

// Reference to the original single-pass coloring, including Float32 rounding.
function originalColors(coverage: number) {
  const grid = terrain.buildHeightfieldGrid({ ...options, ridge: ridgeVertices(FAR_RANGE_PATH, LAKE_Y), lakeY: LAKE_Y, ridgeDetail: 22 })
  const colors = terrain.heightfieldColors(grid.rowT, { rock: hexToRgb('#727a7c'), snow: hexToRgb('#e8eae5'), snowCoverage: coverage, alpenglow: glow })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(grid.positions, 3))
  geo.setIndex(new THREE.BufferAttribute(grid.indices, 1))
  geo.computeVertexNormals()
  const linear = new THREE.Color()
  const snow = new THREE.Color('#e8eae5').toArray()
  for (let i = 0; i < grid.rowT.length; i++) {
    const p = i * 3, x = grid.positions[p], y = grid.positions[p + 1]
    linear.setRGB(colors[p], colors[p + 1], colors[p + 2], THREE.SRGBColorSpace)
    const detail = 0.85 + fbm2D(options.seed, x * 0.065, y * 0.09) * 0.25
    colors[p] = linear.r * detail; colors[p + 1] = linear.g * detail; colors[p + 2] = linear.b * detail
    const boundary = 0.30 * coverage + fbm2D(options.seed + 81, x * 0.019, y * 0.018, 3) * 0.07
    const mask = (coverage > 0 ? clamp((boundary - grid.rowT[i]) / 0.055, 0, 1) : 0) * clamp(0.5 + geo.getAttribute('normal').getY(i) * 1.3, 0.08, 1)
    for (let c = 0; c < 3; c++) colors[p + c] += (snow[c] - colors[p + c]) * mask * 0.85
  }
  geo.dispose()
  return colors
}

it.each([0, 0.7, 1])('preserves every vertex color at snow coverage %s', coverage => {
  const { result, unmount } = renderHook(() => useRangeGeometry(FAR_RANGE_PATH, options, '#727a7c', '#e8eae5', coverage, glow))
  expect(result.current.getAttribute('color').array).toEqual(originalColors(coverage))
  unmount()
})

it('reuses geometry and noise on lighting/snow updates and disposes on replacement/unmount', () => {
  const build = vi.spyOn(terrain, 'buildHeightfieldGrid')
  const { result, rerender, unmount } = renderHook(({ coverage, seed }) => useRangeGeometry(FAR_RANGE_PATH, { ...options, seed }, '#727a7c', '#e8eae5', coverage, glow), { initialProps: { coverage: 0, seed: 101 } })
  const geometry = result.current
  const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal')
  const color = geometry.getAttribute('color') as THREE.BufferAttribute
  const before = color.array.slice(), version = color.version
  const dispose = vi.spyOn(geometry, 'dispose')
  rerender({ coverage: 1, seed: 101 })
  expect(build).toHaveBeenCalledTimes(1)
  expect(result.current).toBe(geometry)
  expect(geometry.getAttribute('position')).toBe(position)
  expect(geometry.getAttribute('normal')).toBe(normal)
  expect(geometry.getAttribute('color')).toBe(color)
  expect(color.array).not.toEqual(before)
  expect(color.version).toBeGreaterThan(version)
  expect(dispose).not.toHaveBeenCalled()
  rerender({ coverage: 1, seed: 102 })
  expect(build).toHaveBeenCalledTimes(2)
  expect(dispose).toHaveBeenCalledTimes(1)
  const finalDispose = vi.spyOn(result.current, 'dispose')
  unmount()
  expect(finalDispose).toHaveBeenCalledTimes(1)
  build.mockRestore()
})
