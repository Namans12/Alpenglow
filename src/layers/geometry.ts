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
 * Mid range — moderate contrast, the plane that carries directional
 * facets. Five peaks, again unevenly spaced and unevenly pitched.
 */
export const MID_RANGE_PATH =
  'M0 700 L0 560 L130 510 L210 478 L286 520 L360 496 L450 460 L524 492 ' +
  'L600 540 L690 506 L790 468 L864 496 L940 542 L1030 506 L1110 472 ' +
  'L1186 500 L1260 548 L1340 512 L1430 484 L1504 506 L1600 560 L1600 700 Z'

/** Mid-range peak summits, used to build left/right directional facets. */
export const MID_PEAKS: Array<[number, number]> = [
  [210, 478],
  [450, 460],
  [790, 468],
  [1110, 472],
  [1430, 484],
]

/**
 * Left-facing slope facets (lit when the key light comes from the left,
 * i.e. morning). Each is a right triangle hugging the peak's left shoulder.
 */
export const MID_LEFT_FACETS = MID_PEAKS.map(([px, py]) =>
  `${px},${py} ${px - 82},${py + 74} ${px},${py + 74}`,
)

/** Right-facing slope facets (lit in the afternoon / sunset). */
export const MID_RIGHT_FACETS = MID_PEAKS.map(([px, py]) =>
  `${px},${py} ${px + 82},${py + 74} ${px},${py + 74}`,
)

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

export const MEADOW_PATH =
  'M0 900 L0 768 C 60 764 120 760 180 760 C 240 760 320 764 380 770 ' +
  'C 440 776 500 788 560 800 C 620 812 680 830 740 840 C 800 850 900 852 ' +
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
