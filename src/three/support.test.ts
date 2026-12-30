import { describe, expect, it } from 'vitest'
import { detectThreeCapability } from './support'

describe('detectThreeCapability', () => {
  it('rejects environments without a canvas', () => {
    expect(detectThreeCapability(() => null)).toEqual({
      supported: false,
      reason: 'no document/canvas available',
    })
  })

  it('rejects when WebGL2 cannot be created', () => {
    const canvas = { getContext: () => null } as unknown as HTMLCanvasElement
    expect(detectThreeCapability(() => canvas).supported).toBe(false)
  })

  it('accepts a WebGL2 context', () => {
    const canvas = { getContext: () => ({}) } as unknown as HTMLCanvasElement
    expect(detectThreeCapability(() => canvas)).toEqual({ supported: true })
  })
})
