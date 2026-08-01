import { mulberry32 } from '../core/prng'

// Shared scene geometry (1600×900 canvas). The lake surface sits at y=700;
// Lake.tsx mirrors the mountain paths about it for the reflection.
//
// All contours are authored by hand for an asymmetric, screen-print
// silhouette: peaks have shoulders and saddles, spacing is uneven, and no
// two ranges share the same cadence. Depth planes step from cool/distant
// (far range) through mid range and a soft foothill band to the near-shore
// treeline, giving the atmospheric perspective a clear value ladder.

export const LAKE_Y = 700

/**
 * Far range — the highest, coolest, least-detailed plane. Five peaks of
 * unequal height with secondary shoulders and deep saddles between them.
 */
export const FAR_RANGE_PATH =
  'M0 462 L90 408 L150 372 L205 338 L248 366 L292 392 L360 352 L430 300 ' +
  'L488 344 L540 386 L612 360 L688 330 L746 354 L802 396 L872 346 L942 312 ' +
  'L1010 348 L1062 386 L1132 344 L1204 322 L1270 360 L1330 394 L1402 348 ' +
  'L1472 326 L1540 360 L1600 372 L1600 700 L0 700 Z'

/**
 * Snow fields on the four tallest far-range peaks. Each follows the ridge
 * over the summit and breaks into a jagged lower edge rather than reading
 * as a flat white cap.
 */
export const SNOW_CAPS = [
  'M150 372 L178 348 L205 338 L232 350 L256 372 L242 367 L228 375 L214 368 ' +
    'L200 377 L186 370 Z',
  'M372 344 L398 318 L430 300 L460 320 L486 344 L470 338 L454 347 L438 339 ' +
    'L422 348 L406 340 L388 347 Z',
  'M884 350 L912 326 L942 312 L972 328 L998 350 L982 344 L966 353 L950 345 ' +
    'L934 354 L918 346 L900 353 Z',
  'M1148 352 L1178 332 L1204 322 L1232 334 L1258 354 L1242 348 L1226 357 ' +
    'L1210 349 L1194 358 L1178 350 L1162 357 Z',
]

/**
 * Cool shadow facets laid on the lee side of each snow field, so snow
 * reads as form rather than a flat patch. Paired with SNOW_CAPS by index.
 */
export const SNOW_SHADOW_FACETS = [
  'M205 338 L232 350 L256 372 L248 366 L228 375 L214 368 Z',
  'M430 300 L460 320 L486 344 L470 338 L454 347 L438 339 Z',
  'M942 312 L972 328 L998 350 L982 344 L966 353 L950 345 Z',
  'M1204 322 L1232 334 L1258 354 L1242 348 L1226 357 L1210 349 Z',
]

/**
 * Mid range — moderate contrast, the plane that carries directional facets.
 * Five peaks of genuinely unequal height: the previous profile varied only
 * 24px across the whole frame, which read as a row of matched tents.
 */
export const MID_RANGE_PATH =
  'M0 700 L0 566 L130 516 L210 478 L286 528 L360 500 L450 432 L524 476 ' +
  'L600 548 L690 512 L790 470 L864 500 L940 552 L1030 514 L1110 505 ' +
  'L1186 528 L1260 556 L1340 520 L1430 455 L1504 498 L1600 566 L1600 700 Z'

/** Mid-range peak summits, with the saddle on each side of every peak. */
const MID_RIDGE: Array<{
  peak: [number, number]
  left: [number, number]
  right: [number, number]
}> = [
  { peak: [210, 478], left: [130, 516], right: [286, 528] },
  { peak: [450, 432], left: [360, 500], right: [524, 476] },
  { peak: [790, 470], left: [690, 512], right: [864, 500] },
  { peak: [1110, 505], left: [1030, 514], right: [1186, 528] },
  { peak: [1430, 455], left: [1340, 520], right: [1504, 498] },
]

/**
 * A slope facet that follows the ACTUAL ridgeline down from the summit to the
 * adjacent saddle, then returns via a spur running toward the viewer with a
 * seeded gully notch.
 *
 * Deriving the shape from the real silhouette is what gives each peak its own
 * facet: a matched pair of right triangles per summit is what made this range
 * read as five identical pyramids with a hard crease down the middle.
 */
function slopeFacet(
  peak: [number, number],
  saddle: [number, number],
  seed: number,
): string {
  const r = mulberry32(seed)
  const [px, py] = peak
  const [sx, sy] = saddle
  const dir = Math.sign(sx - px) || 1
  const run = Math.abs(sx - px)

  // The spur descends past the saddle and swings back toward the summit line.
  const drop = (sy - py) * (1.25 + r() * 0.5)
  const spurX = px + dir * run * (0.42 + r() * 0.3)
  const spurY = py + drop
  // A gully notch partway down breaks the facet's straight lower edge.
  const gullyX = px + dir * run * (0.72 + r() * 0.2)
  const gullyY = py + drop * (0.55 + r() * 0.25)

  return [
    `${px},${py}`,
    `${sx.toFixed(0)},${sy.toFixed(0)}`,
    `${gullyX.toFixed(0)},${gullyY.toFixed(0)}`,
    `${spurX.toFixed(0)},${spurY.toFixed(0)}`,
    `${(px + dir * run * 0.12).toFixed(0)},${(py + drop * 0.86).toFixed(0)}`,
  ].join(' ')
}

/**
 * Left-facing slope facets (lit when the key light comes from the left,
 * i.e. morning).
 */
export const MID_LEFT_FACETS = MID_RIDGE.map((m, i) =>
  slopeFacet(m.peak, m.left, 8100 + i * 37),
)

/** Right-facing slope facets (lit in the afternoon / sunset). */
export const MID_RIGHT_FACETS = MID_RIDGE.map((m, i) =>
  slopeFacet(m.peak, m.right, 4400 + i * 53),
)

/** Kept for consumers that only need the summits. */
export const MID_PEAKS: Array<[number, number]> = MID_RIDGE.map((m) => m.peak)

/**
 * Foothills — a soft, low third depth plane wedged between the mid range
 * and the treeline. Lightest and coolest of the terrestrial planes after
 * the far range, it sells the valley's depth without competing for focus.
 */
export const FOOTHILLS_PATH =
  'M0 700 L0 648 L140 620 L280 642 L420 612 L560 640 L700 618 L840 644 ' +
  'L980 616 L1120 642 L1260 614 L1400 640 L1540 618 L1600 640 L1600 700 Z'

/**
 * Meadow bank profile: raised on the left where the cabin sits, easing down
 * to a low open shore on the right — sunsets lay their glitter on open
 * water. Interpolate for placing grass and flowers.
 */
export const BANK_POINTS: Array<[number, number]> = [
  [0, 768],
  [180, 760],
  [380, 770],
  [560, 800],
  [740, 840],
  [980, 852],
  [1280, 844],
  [1600, 852],
]

// A "C" command needs three coordinate pairs (two control points + an
// endpoint); the fifth curve below shipped with only two, which is invalid
// path data. Browsers silently truncate rendering at the parse error rather
// than throwing, so every page has been drawing a MEADOW_PATH shorter than
// intended (up through the aborted "C 800 850 900 852" segment) without any
// visible symptom — until something (a pageerror listener, DevTools) surfaces
// the console warning. Closed the curve to (900, 852) to match the following
// "L980 852" flat stretch.
export const MEADOW_PATH =
  'M0 900 L0 768 C 60 764 120 760 180 760 C 240 760 320 764 380 770 ' +
  'C 440 776 500 788 560 800 C 620 812 680 830 740 840 C 800 850 860 852 900 852 ' +
  'L980 852 C 1080 852 1180 846 1280 844 C 1400 842 1520 848 1600 852 ' +
  'L1600 900 Z'

export function bankY(x: number): number {
  const pts = BANK_POINTS
  if (x <= pts[0][0]) return pts[0][1]
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1]
      const [x1, y1] = pts[i]
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
    }
  }
  return pts[pts.length - 1][1]
}
