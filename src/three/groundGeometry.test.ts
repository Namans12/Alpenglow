import { describe, expect, it } from 'vitest'
import { buildGroundGrid, groundColors } from './groundGeometry'

const flatShore = () => 760

describe('buildGroundGrid', () => {
  it('produces columns × rows vertices and matching triangle indices', () => {
    const grid = buildGroundGrid({
      shoreY: flatShore,
      bottomY: 900,
      columns: 8,
      rows: 4,
      farZ: 120,
      nearZ: 250,
      reliefAmplitude: 6,
      seed: 1,
    })
    expect(grid.positions.length).toBe(8 * 4 * 3)
    expect(grid.indices.length).toBe((8 - 1) * (4 - 1) * 6)
  })

  it('has no relief right at the shoreline seam (rowT=0)', () => {
    const grid = buildGroundGrid({
      shoreY: flatShore,
      bottomY: 900,
      columns: 6,
      rows: 5,
      farZ: 120,
      nearZ: 250,
      reliefAmplitude: 40,
      seed: 9,
    })
    for (let c = 0; c < grid.columns; c++) {
      const shoreIndex = c * grid.rows
      expect(grid.positions[shoreIndex * 3 + 2]).toBeCloseTo(120, 5)
    }
  })

  it('tilts toward the camera: near edge sits at a larger Z than the shoreline', () => {
    const grid = buildGroundGrid({
      shoreY: flatShore,
      bottomY: 900,
      columns: 4,
      rows: 6,
      farZ: 100,
      nearZ: 300,
      reliefAmplitude: 0,
      seed: 2,
    })
    const shoreZ = grid.positions[2]
    const nearZ = grid.positions[(grid.rows - 1) * 3 + 2]
    expect(nearZ).toBeGreaterThan(shoreZ)
  })

  it('is deterministic for the same seed', () => {
    const opts = { shoreY: flatShore, bottomY: 900, columns: 10, rows: 4, farZ: 100, nearZ: 300, reliefAmplitude: 20, seed: 42 }
    expect(buildGroundGrid(opts)).toEqual(buildGroundGrid(opts))
  })

  it('produces a UV per vertex, zero at the shoreline row', () => {
    const grid = buildGroundGrid({
      shoreY: flatShore,
      bottomY: 900,
      columns: 6,
      rows: 5,
      farZ: 120,
      nearZ: 250,
      reliefAmplitude: 10,
      seed: 3,
    })
    expect(grid.uvs.length).toBe(6 * 5 * 2)
    for (let c = 0; c < grid.columns; c++) {
      const shoreIndex = c * grid.rows
      expect(grid.uvs[shoreIndex * 2 + 1]).toBeCloseTo(0, 5)
    }
  })
})

describe('groundColors', () => {
  const base = { r: 0.2, g: 0.5, b: 0.2 }
  const patch = { r: 0.3, g: 0.6, b: 0.25 }
  const snow = { r: 1, g: 1, b: 1 }

  it('is pure base/patch blend with zero snow coverage', () => {
    const positions = new Float32Array([0, 0, 0, 100, 0, 50])
    const rowT = new Float32Array([0, 1])
    const colors = groundColors(positions, rowT, { base, patch, snow, snowCoverage: 0 })
    expect(colors[3]).toBeLessThanOrEqual(Math.max(base.r, patch.r))
    expect(colors[3]).toBeGreaterThanOrEqual(Math.min(base.r, patch.r))
  })

  it('whitens toward the near edge (higher rowT) under full snow coverage', () => {
    const positions = new Float32Array([0, 0, 0, 100, 0, 50])
    const rowT = new Float32Array([0, 1])
    const colors = groundColors(positions, rowT, { base, patch, snow, snowCoverage: 1 })
    expect(colors[3]).toBeCloseTo(1, 5)
    expect(colors[4]).toBeCloseTo(1, 5)
    expect(colors[5]).toBeCloseTo(1, 5)
  })
})
