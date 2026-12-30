import { describe, expect, it } from 'vitest'
import * as shaders from './shaders'

describe('shaders', () => {
  it.each(Object.entries(shaders).filter(([, v]) => typeof v === 'string'))('%s reads at most 16 textures, the least every graphics card allows', (_n, src) => {
    const count = [...(src as string).matchAll(/uniform (?:highp |lowp )?sampler\w+ ([^;]+);/g)].reduce((n, m) => n + m[1].split(',').length, 0)
    expect(count).toBeLessThanOrEqual(16)
  })
})
