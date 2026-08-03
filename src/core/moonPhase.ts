// The lit region of a moon disc, as an SVG path.
//
// The old technique (two same-radius circles, one offset horizontally,
// combined via a mask) is only geometrically correct at exactly half moon —
// intersecting two EQUAL circles produces a lens/vesica shape, not a lunar
// terminator. Away from half moon it read as a deep circular bite out of the
// disc ("Pac-Man"), instead of the shallow elliptical curve a real gibbous or
// crescent terminator has.
//
// The correct construction (the standard technique for 2D moon-phase
// rendering): the lit region is bounded by one semicircular arc — always a
// true half of the disc's own limb, on whichever side is lit — and one
// elliptical arc for the terminator itself, whose horizontal radius shrinks
// to 0 at exact half moon and grows back to the full radius at new/full
// moon. Which way that ellipse bulges (into the lit hemisphere for a
// crescent, into the dark hemisphere for a gibbous) is what the sweep flags
// below encode.

/**
 * `illumination`: 0 (new moon, fully dark) .. 1 (full moon, fully lit).
 * `waxing`: true = right limb lit (growing toward full), false = left limb
 * lit (shrinking toward new) — matches this codebase's existing
 * `moon.phase < 0.5` convention for "which side is lit".
 */
export function moonLitPath(
  cx: number,
  cy: number,
  r: number,
  illumination: number,
  waxing: boolean,
): string {
  const k = Math.max(0, Math.min(1, illumination))
  const rt = r * Math.abs(2 * k - 1)
  const firstArcSweep = waxing ? 1 : 0
  const secondArcSweep = waxing === k > 0.5 ? 1 : 0
  return [
    `M ${cx} ${cy - r}`,
    `A ${r} ${r} 0 0 ${firstArcSweep} ${cx} ${cy + r}`,
    `A ${rt} ${r} 0 0 ${secondArcSweep} ${cx} ${cy - r}`,
    'Z',
  ].join(' ')
}
