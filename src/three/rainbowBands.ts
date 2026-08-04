// Pure band-geometry math for the 3D rainbow — mirrors layers/Rainbow.tsx's
// inline arithmetic (primary bow shrinking inward from the given radius,
// secondary bow reversed and expanding outward, both scaled off the same
// core/optics.ts Rainbow.r) so it can be unit-tested without a canvas.

export const PRIMARY_BAND_COLORS = [
  '#8a2be2', // violet, innermost
  '#4169e1',
  '#22a6c4',
  '#3fae4a',
  '#e8d92a',
  '#f08c1e',
  '#e0453a', // red, outermost
]

export interface RainbowBand {
  radius: number
  strokeWidth: number
  color: string
}

export interface RainbowBands {
  /** Primary bow: violet innermost, red outermost, shrinking in from `baseRadius`. */
  primary: RainbowBand[]
  /** Secondary bow: fainter, reversed colour order, expanding out past the primary. */
  secondary: RainbowBand[]
  /** Radius of the wash disc inside the primary bow. */
  washRadius: number
  /** Outer edge of the whole feature (secondary bow's outermost band) — sizes the render target. */
  outerRadius: number
}

export function buildRainbowBands(baseRadius: number): RainbowBands {
  const bandWidth = baseRadius * 0.028
  const totalBands = PRIMARY_BAND_COLORS.length

  const primary = PRIMARY_BAND_COLORS.map((color, i) => ({
    radius: baseRadius - i * bandWidth,
    strokeWidth: bandWidth * 1.15,
    color,
  }))

  const secondaryColors = PRIMARY_BAND_COLORS.slice().reverse()
  const secondary = secondaryColors.map((color, i) => ({
    radius: baseRadius * 1.24 + i * bandWidth,
    strokeWidth: bandWidth * 1.1,
    color,
  }))

  const washRadius = baseRadius - totalBands * bandWidth
  const outerRadius = secondary[secondary.length - 1].radius + secondary[secondary.length - 1].strokeWidth / 2

  return { primary, secondary, washRadius, outerRadius }
}
