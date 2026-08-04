import { describe, expect, it } from 'vitest'
import type { AlpenglowState } from '../core/optics'
import { computeAlpenglowTint } from './TerrainMesh'

function state(overrides: Partial<AlpenglowState>): AlpenglowState {
  return { direct: 0, indirect: 0, litFraction: 0, color: '#ffffff', ...overrides }
}

describe('computeAlpenglowTint', () => {
  it('is undefined when no alpenglow state is given', () => {
    expect(computeAlpenglowTint(undefined)).toBeUndefined()
  })

  it('mid-day direct phase: uses optics.ts litFraction directly', () => {
    const tint = computeAlpenglowTint(state({ direct: 0.9, indirect: 0, litFraction: 0.5 }))
    expect(tint!.litFraction).toBe(0.5)
    expect(tint!.strength).toBeCloseTo(0.9, 5)
  })

  it('regression: after sunset, indirect glow still gets a nonzero crest band even though litFraction is 0', () => {
    // This is the exact shape optics.ts produces once the sun clears the
    // horizon — direct fades out, indirect ramps up, litFraction collapses.
    const tint = computeAlpenglowTint(state({ direct: 0.07, indirect: 0.57, litFraction: 0 }))
    expect(tint!.litFraction).toBeGreaterThan(0)
    expect(tint!.strength).toBeCloseTo(0.64, 5)
  })

  it('no glow at all (both channels ~0) keeps a zero band, not a phantom tint', () => {
    const tint = computeAlpenglowTint(state({ direct: 0, indirect: 0.01, litFraction: 0 }))
    expect(tint!.litFraction).toBe(0)
  })

  it('combined strength is clamped to 1', () => {
    const tint = computeAlpenglowTint(state({ direct: 0.8, indirect: 0.8, litFraction: 0.4 }))
    expect(tint!.strength).toBe(1)
  })
})
