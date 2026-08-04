import { describe, expect, it } from 'vitest'
import { buildHeightfieldGrid, heightfieldColors } from './terrainGeometry'

const ridge = [
  { x: 0, y: 300 },
  { x: 800, y: 200 },
  { x: 1600, y: 320 },
]

describe('buildHeightfieldGrid', () => {
  it('produces columns × rows vertices and a matching triangle index count', () => {
    const grid = buildHeightfieldGrid({
      ridge,
      lakeY: 700,
      columns: 8,
      rows: 4,
      baseZ: 100,
      reliefAmplitude: 20,
      seed: 1,
    })
    expect(grid.positions.length).toBe(8 * 4 * 3)
    expect(grid.rowT.length).toBe(8 * 4)
    // (columns-1) * (rows-1) quads, 2 triangles of 3 indices each.
    expect(grid.indices.length).toBe((8 - 1) * (4 - 1) * 6)
  })

  it('flattens to a consistent baseZ plane at the lake edge (no seam between ranges)', () => {
    const grid = buildHeightfieldGrid({
      ridge,
      lakeY: 700,
      columns: 6,
      rows: 5,
      baseZ: 150,
      reliefAmplitude: 40,
      seed: 7,
    })
    for (let c = 0; c < grid.columns; c++) {
      const lastRowIndex = c * grid.rows + (grid.rows - 1)
      expect(grid.positions[lastRowIndex * 3 + 2]).toBeCloseTo(150, 5)
    }
  })

  it('the ridge row (rowT=0) sits at the sampled ridge height, Y-flipped', () => {
    const grid = buildHeightfieldGrid({
      ridge,
      lakeY: 700,
      columns: 3,
      rows: 3,
      baseZ: 0,
      reliefAmplitude: 0,
      seed: 3,
    })
    // Column 0 is x=0, where the ridge sits at y=300 (authored, y-down).
    // World Y is flipped (900 - y), so the ridge row should land at 600.
    expect(grid.positions[1]).toBeCloseTo(900 - 300, 5)
    expect(grid.rowT[0]).toBe(0)
  })

  it('is deterministic for the same seed', () => {
    const opts = { ridge, lakeY: 700, columns: 10, rows: 4, baseZ: 50, reliefAmplitude: 30, seed: 42 }
    expect(buildHeightfieldGrid(opts)).toEqual(buildHeightfieldGrid(opts))
  })
})

describe('heightfieldColors', () => {
  const rock = { r: 0.4, g: 0.4, b: 0.45 }
  const snow = { r: 1, g: 1, b: 1 }

  it('is pure rock with zero snow coverage', () => {
    const rowT = new Float32Array([0, 0.2, 0.5, 1])
    const colors = heightfieldColors(rowT, { rock, snow, snowCoverage: 0 })
    expect(colors[0]).toBeCloseTo(rock.r, 5)
  })

  it('whitens near the crest (low rowT) but not down at the lake edge', () => {
    const rowT = new Float32Array([0, 1])
    const colors = heightfieldColors(rowT, { rock, snow, snowCoverage: 1 })
    const crestR = colors[0]
    const baseR = colors[3]
    expect(crestR).toBeGreaterThan(baseR)
    expect(crestR).toBeCloseTo(snow.r, 5)
    expect(baseR).toBeCloseTo(rock.r, 5)
  })

  it('with no alpenglow option, colors are unaffected', () => {
    const rowT = new Float32Array([0, 0.5, 1])
    const withOpt = heightfieldColors(rowT, { rock, snow, snowCoverage: 0.3 })
    const without = heightfieldColors(rowT, { rock, snow, snowCoverage: 0.3, alpenglow: undefined })
    expect(withOpt).toEqual(without)
  })

  it('alpenglow tints only the crest band down to litFraction, tapering to zero there', () => {
    const glowColor = { r: 1, g: 0.5, b: 0.3 }
    const rowT = new Float32Array([0, 0.3, 0.6, 1])
    const colors = heightfieldColors(rowT, {
      rock,
      snow,
      snowCoverage: 0,
      alpenglow: { color: glowColor, strength: 1, litFraction: 0.6 },
    })
    // rowT=0 (crest): full glow band → color pulled all the way to glowColor.
    expect(colors[0]).toBeCloseTo(glowColor.r, 5)
    // rowT=0.6 (exactly at litFraction): band is zero → still plain rock.
    expect(colors[2 * 3]).toBeCloseTo(rock.r, 5)
    // rowT=1 (well past litFraction): untouched rock.
    expect(colors[3 * 3]).toBeCloseTo(rock.r, 5)
  })

  it('alpenglow strength scales the tint linearly', () => {
    const glowColor = { r: 1, g: 0, b: 0 }
    const rowT = new Float32Array([0])
    const half = heightfieldColors(rowT, {
      rock,
      snow,
      snowCoverage: 0,
      alpenglow: { color: glowColor, strength: 0.5, litFraction: 1 },
    })
    const full = heightfieldColors(rowT, {
      rock,
      snow,
      snowCoverage: 0,
      alpenglow: { color: glowColor, strength: 1, litFraction: 1 },
    })
    expect(full[0]).toBeGreaterThan(half[0])
    expect(full[0]).toBeCloseTo(glowColor.r, 5)
  })
})
