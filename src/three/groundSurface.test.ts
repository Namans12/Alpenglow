import { expect, it } from 'vitest'
import { bankY } from '../layers/geometry'
import { buildGroundGrid } from './groundGeometry'
import { groundDepthAt } from './groundSurface'

it('prop and vegetation depth matches every authored ground vertex', () => {
  const grid = buildGroundGrid({ shoreY: bankY, bottomY: 900, columns: 16, rows: 8, farZ: 130, nearZ: 260, reliefAmplitude: 12, seed: 4242 })
  for (let i = 0; i < grid.rowT.length; i++) {
    expect(groundDepthAt(grid.positions[i * 3], 900 - grid.positions[i * 3 + 1])).toBeCloseTo(grid.positions[i * 3 + 2], 3)
  }
})
