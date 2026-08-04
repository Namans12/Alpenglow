import { describe, expect, it } from 'vitest'
import {
  buildTerrainProfile,
  forestCanopyTopAt,
  hexToRgb,
  packTerrainProfile,
  parsePolylineVertices,
  ridgeVertices,
  sampleY,
  type ForestTree,
  type TerrainLayer,
} from './terrainProfile'

describe('parsePolylineVertices', () => {
  it('extracts (x, y) pairs regardless of the M/L/Z command letters', () => {
    expect(parsePolylineVertices('M0 10 L20 30 L40 5 Z')).toEqual([
      { x: 0, y: 10 },
      { x: 20, y: 30 },
      { x: 40, y: 5 },
    ])
  })

  it('handles negative and decimal coordinates', () => {
    expect(parsePolylineVertices('M-12.5 3.25 L0 -6')).toEqual([
      { x: -12.5, y: 3.25 },
      { x: 0, y: -6 },
    ])
  })
})

describe('ridgeVertices', () => {
  it('drops the trailing points that close the shape down to the waterline', () => {
    const path = 'M0 100 L50 40 L100 60 L100 700 L0 700 Z'
    expect(ridgeVertices(path, 700)).toEqual([
      { x: 0, y: 100 },
      { x: 50, y: 40 },
      { x: 100, y: 60 },
    ])
  })

  it('falls back to all vertices if fewer than two are above the cutoff', () => {
    const path = 'M0 700 L100 700 Z'
    expect(ridgeVertices(path, 700)).toHaveLength(2)
  })
})

describe('sampleY', () => {
  const verts = [
    { x: 0, y: 100 },
    { x: 100, y: 0 },
    { x: 200, y: 50 },
  ]

  it('interpolates linearly between vertices', () => {
    expect(sampleY(verts, 50)).toBeCloseTo(50, 5)
    expect(sampleY(verts, 150)).toBeCloseTo(25, 5)
  })

  it('clamps outside the vertex range to the nearest edge', () => {
    expect(sampleY(verts, -50)).toBe(100)
    expect(sampleY(verts, 500)).toBe(50)
  })

  it('returns 0 for an empty vertex list rather than throwing', () => {
    expect(sampleY([], 10)).toBe(0)
  })
})

describe('hexToRgb', () => {
  it('converts to 0..1 float channels', () => {
    expect(hexToRgb('#ff0000')).toEqual({ r: 1, g: 0, b: 0 })
    expect(hexToRgb('#000000')).toEqual({ r: 0, g: 0, b: 0 })
    expect(hexToRgb('#808080').r).toBeCloseTo(0.502, 2)
  })
})

describe('buildTerrainProfile', () => {
  const far: TerrainLayer = {
    vertices: [
      { x: 0, y: 200 },
      { x: 800, y: 100 },
      { x: 1600, y: 200 },
    ],
    color: { r: 0.5, g: 0.5, b: 0.6 },
  }
  const mid: TerrainLayer = {
    vertices: [
      { x: 0, y: 400 },
      { x: 800, y: 350 },
      { x: 1600, y: 400 },
    ],
    color: { r: 0.3, g: 0.3, b: 0.35 },
  }

  it('picks the highest (smallest-y) layer as the ridge boundary — painter\'s algorithm', () => {
    const profile = buildTerrainProfile([mid, far], {
      canvasWidth: 1600,
      canvasHeight: 900,
      lakeY: 700,
      samples: 3,
    })
    // At x=800 the far range peaks at y=100, well above mid's y=350 — the far
    // range's colour must win the boundary there.
    const mid800 = profile[1]
    expect(mid800.color).toEqual(far.color)
  })

  it('produces samples spanning the full width with ridgeV in 0..1', () => {
    const profile = buildTerrainProfile([far, mid], {
      canvasWidth: 1600,
      canvasHeight: 900,
      lakeY: 700,
      samples: 5,
    })
    expect(profile).toHaveLength(5)
    expect(profile[0].u).toBeCloseTo(0, 5)
    expect(profile[profile.length - 1].u).toBeCloseTo(1, 5)
    for (const s of profile) {
      expect(s.ridgeV).toBeGreaterThanOrEqual(0)
      expect(s.ridgeV).toBeLessThanOrEqual(1)
    }
  })

  it("gives the cabin its own boundary within its x-range, overriding the terrain behind it", () => {
    const profile = buildTerrainProfile([far, mid], {
      canvasWidth: 1600,
      canvasHeight: 900,
      lakeY: 700,
      samples: 200,
      cabin: {
        x0: 244,
        x1: 520,
        wallColor: { r: 0.6, g: 0.4, b: 0.2 },
        roofColor: { r: 0.2, g: 0.15, b: 0.1 },
        roofFraction: 0.4,
        glowColor: { r: 1, g: 0.8, b: 0.4 },
        glow: 0,
      },
    })
    const withinCabin = profile.filter((s) => s.u * 1600 >= 244 && s.u * 1600 <= 520)
    expect(withinCabin.length).toBeGreaterThan(0)
    // The cabin sits at a fixed height above the waterline, much lower than
    // the distant mountain ridges — its ridgeV must be closer to 1 (near the
    // water) than the mountains' own boundary would be.
    for (const s of withinCabin) {
      expect(s.ridgeV).toBeGreaterThan(0.6)
    }
  })

  it('warms the cabin patch color when the windows are lit', () => {
    const base = {
      canvasWidth: 1600,
      canvasHeight: 900,
      lakeY: 700,
      samples: 50,
    }
    const cabinDark = {
      x0: 244,
      x1: 520,
      wallColor: { r: 0.6, g: 0.4, b: 0.2 },
      roofColor: { r: 0.2, g: 0.15, b: 0.1 },
      roofFraction: 0.4,
      glowColor: { r: 1, g: 0.8, b: 0.4 },
      glow: 0,
    }
    const unlit = buildTerrainProfile([far], { ...base, cabin: cabinDark })
    const lit = buildTerrainProfile([far], { ...base, cabin: { ...cabinDark, glow: 1 } })
    const sample = (p: typeof unlit) => p.find((s) => s.u * 1600 > 300 && s.u * 1600 < 480)!
    expect(sample(lit).color.r).toBeGreaterThan(sample(unlit).color.r)
  })

  it('is deterministic for the same inputs', () => {
    const opts = { canvasWidth: 1600, canvasHeight: 900, lakeY: 700, samples: 32 }
    expect(buildTerrainProfile([far, mid], opts)).toEqual(buildTerrainProfile([far, mid], opts))
  })
})

describe('forestCanopyTopAt', () => {
  const trees: ForestTree[] = [
    { x: 100, y: 674, height: 40, halfWidth: 10, snag: false },
    { x: 300, y: 674, height: 60, halfWidth: 8, snag: false },
    { x: 500, y: 674, height: 40, halfWidth: 10, snag: true },
  ]

  it('returns null in a gap between trees', () => {
    expect(forestCanopyTopAt(trees, 200)).toBeNull()
  })

  it('returns the canopy top (y - height) within a tree\'s footprint', () => {
    expect(forestCanopyTopAt(trees, 100)).toBeCloseTo(674 - 40, 5)
  })

  it('ignores snags (no foliage silhouette)', () => {
    expect(forestCanopyTopAt(trees, 500)).toBeNull()
  })

  it('picks the tallest (smallest-y) canopy when footprints overlap', () => {
    const overlapping: ForestTree[] = [
      { x: 100, y: 674, height: 30, halfWidth: 20, snag: false },
      { x: 105, y: 674, height: 80, halfWidth: 20, snag: false },
    ]
    expect(forestCanopyTopAt(overlapping, 100)).toBeCloseTo(674 - 80, 5)
  })
})

describe('buildTerrainProfile with a forest patch', () => {
  const far: TerrainLayer = {
    vertices: [
      { x: 0, y: 200 },
      { x: 1600, y: 200 },
    ],
    color: { r: 0.5, g: 0.5, b: 0.6 },
  }
  const forestColor = { r: 0.1, g: 0.3, b: 0.1 }

  it("gives a tree's own column its canopy boundary, even though the mountain reaches higher", () => {
    const profile = buildTerrainProfile([far], {
      canvasWidth: 1600,
      canvasHeight: 900,
      lakeY: 700,
      samples: 1600,
      forest: {
        trees: [{ x: 800, y: 674, height: 40, halfWidth: 10, snag: false }],
        color: forestColor,
      },
    })
    const atTree = profile.find((s) => Math.abs(s.u * 1600 - 800) < 1)!
    expect(atTree.color).toEqual(forestColor)
    expect(atTree.ridgeV).toBeCloseTo((674 - 40) / 900, 2)
  })

  it('leaves the mountain boundary untouched in gaps between trees', () => {
    const profile = buildTerrainProfile([far], {
      canvasWidth: 1600,
      canvasHeight: 900,
      lakeY: 700,
      samples: 1600,
      forest: {
        trees: [{ x: 800, y: 674, height: 40, halfWidth: 10, snag: false }],
        color: forestColor,
      },
    })
    const inGap = profile.find((s) => Math.abs(s.u * 1600 - 100) < 1)!
    expect(inGap.color).toEqual(far.color)
  })

  it('lets the cabin patch still win over the forest where their columns overlap', () => {
    const cabin = {
      x0: 790,
      x1: 810,
      wallColor: { r: 0.6, g: 0.4, b: 0.2 },
      roofColor: { r: 0.2, g: 0.15, b: 0.1 },
      roofFraction: 0.4,
      glowColor: { r: 1, g: 0.8, b: 0.4 },
      glow: 0,
    }
    const profile = buildTerrainProfile([far], {
      canvasWidth: 1600,
      canvasHeight: 900,
      lakeY: 700,
      samples: 1600,
      forest: { trees: [{ x: 800, y: 674, height: 40, halfWidth: 20, snag: false }], color: forestColor },
      cabin,
    })
    const atCabin = profile.find((s) => Math.abs(s.u * 1600 - 800) < 1)!
    expect(atCabin.color).not.toEqual(forestColor)
  })
})

describe('packTerrainProfile', () => {
  it('packs rgb + ridgeV into a flat RGBA float buffer, 4 floats per sample', () => {
    const profile = buildTerrainProfile(
      [{ vertices: [{ x: 0, y: 100 }, { x: 1600, y: 100 }], color: { r: 1, g: 0.5, b: 0.25 } }],
      { canvasWidth: 1600, canvasHeight: 900, lakeY: 700, samples: 4 },
    )
    const packed = packTerrainProfile(profile)
    expect(packed).toBeInstanceOf(Float32Array)
    expect(packed.length).toBe(4 * 4)
    expect(packed[0]).toBeCloseTo(1, 5)
    expect(packed[1]).toBeCloseTo(0.5, 5)
    expect(packed[2]).toBeCloseTo(0.25, 5)
    // Flipped to the shader's y-up UV convention (1 = top), not passed
    // through as the plain y-down fraction ridgeV itself is.
    expect(packed[3]).toBeCloseTo(1 - profile[0].ridgeV, 5)
  })

  it('flips ridgeV to y-up convention: a near-top ridge (small y-down ridgeV) packs close to 1', () => {
    const profile = buildTerrainProfile(
      [{ vertices: [{ x: 0, y: 90 }, { x: 1600, y: 90 }], color: { r: 0, g: 0, b: 0 } }],
      { canvasWidth: 1600, canvasHeight: 900, lakeY: 700, samples: 2 },
    )
    const packed = packTerrainProfile(profile)
    // y-down ridgeV = 90/900 = 0.1 (near the top); packed value should be
    // near 1 (top, in the shader's y-up convention), not near 0.
    expect(packed[3]).toBeGreaterThan(0.85)
  })
})
