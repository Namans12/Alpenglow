import { expect, it } from 'vitest'
import { groundTexturePixels } from './groundTexture'

it('generates deterministic opaque neutral ground detail', () => {
  const data = groundTexturePixels(32)
  expect(data).toEqual(groundTexturePixels(32))
  expect(data.length).toBe(32 * 32 * 4)
  const shades = new Set<number>()
  for (let i = 0; i < data.length; i += 4) {
    expect(data[i]).toBeGreaterThanOrEqual(90)
    expect(data[i]).toBeLessThanOrEqual(250)
    expect(data[i + 1]).toBe(data[i])
    expect(data[i + 2]).toBe(data[i])
    expect(data[i + 3]).toBe(255)
    shades.add(data[i])
  }
  expect(shades.size).toBeGreaterThan(20)
})
