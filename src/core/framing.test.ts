import { expect, it } from 'vitest'
import { sceneFrame } from './framing'

it('keeps every crop inside authored geometry across extreme aspects', () => {
  for (const [w, h] of [[390,844], [1600,900], [2560,720], [900,900], [1,1]]) {
    const f = sceneFrame(w, h)
    expect(f.x).toBeGreaterThanOrEqual(0)
    expect(f.y).toBeGreaterThanOrEqual(0)
    expect(f.x + f.width).toBeLessThanOrEqual(1600)
    expect(f.y + f.height).toBeLessThanOrEqual(900)
    expect(f.width / f.height).toBeCloseTo(w / h)
  }
})
it('retains the hut on portrait and the lake on ultrawide screens', () => {
  const portrait = sceneFrame(390,844), wide = sceneFrame(2560,720)
  expect(portrait.x).toBeLessThan(235)
  expect(portrait.x + portrait.width).toBeGreaterThan(450)
  expect(wide.y + wide.height).toBeGreaterThan(805)
})
