import { describe, expect, it } from 'vitest'
import { buildCirrusField, buildCumulusField, buildStratusField } from './cloudPlacement'

describe('buildCumulusField', () => {
  it('returns nothing for a clear sky', () => {
    expect(buildCumulusField(0, 1)).toHaveLength(0)
  })

  it('grows with intensity', () => {
    expect(buildCumulusField(1, 1).length).toBeGreaterThan(buildCumulusField(0.2, 1).length)
  })

  it('is deterministic for the same seed', () => {
    expect(buildCumulusField(0.6, 42)).toEqual(buildCumulusField(0.6, 42))
  })

  it('every puff sits further from the camera than the cabin/forest depth band', () => {
    for (const p of buildCumulusField(1, 7)) {
      expect(p.z).toBeLessThan(-100)
    }
  })
})

describe('buildCirrusField', () => {
  it('returns nothing when absent', () => {
    expect(buildCirrusField(0, 1)).toHaveLength(0)
  })

  it('sits further away than cumulus (the furthest cloud layer)', () => {
    const cirrus = buildCirrusField(1, 3)
    const cumulus = buildCumulusField(1, 3)
    const maxCirrusZ = Math.max(...cirrus.map((p) => p.z))
    const minCumulusZ = Math.min(...cumulus.map((p) => p.z))
    expect(maxCirrusZ).toBeLessThan(minCumulusZ)
  })
})

describe('buildStratusField', () => {
  it('returns nothing below the threshold', () => {
    expect(buildStratusField(0.04, 1)).toHaveLength(0)
  })

  it('sits nearer than cumulus (the nearest cloud layer)', () => {
    const stratus = buildStratusField(1, 5)
    const cumulus = buildCumulusField(1, 5)
    const minStratusZ = Math.min(...stratus.map((p) => p.z))
    const maxCumulusZ = Math.max(...cumulus.map((p) => p.z))
    expect(minStratusZ).toBeGreaterThan(maxCumulusZ)
  })

  it('spans most of the width', () => {
    const puffs = buildStratusField(1, 9)
    const xs = puffs.map((p) => p.x)
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(1200)
  })
})
