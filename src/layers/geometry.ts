// Shared scene geometry (1600×900 canvas). The lake surface sits at y=700;
// Lake.tsx mirrors the mountain paths about it for the reflection.

export const LAKE_Y = 700

export const FAR_RANGE_PATH =
  'M0 470 L140 356 L260 428 L420 328 L560 438 L700 368 L860 452 ' +
  'L1000 338 L1150 448 L1300 378 L1450 458 L1600 398 L1600 700 L0 700 Z'

/** Snow caps for the far range's four tallest peaks. */
export const SNOW_CAPS = [
  'M108 382 L140 356 L170 380 L158 374 L146 386 L126 376 Z',
  'M386 355 L420 328 L452 353 L438 347 L424 361 L404 351 Z',
  'M968 364 L1000 338 L1032 363 L1018 356 L1004 370 L984 360 Z',
  'M1272 400 L1300 378 L1330 401 L1317 395 L1305 407 L1288 399 Z',
]

export const MID_RANGE_PATH =
  'M0 700 L0 556 L180 468 L340 558 L480 500 L640 588 L820 478 ' +
  'L980 572 L1140 502 L1320 588 L1470 528 L1600 582 L1600 700 Z'

/** Sunlit left faces of three mid-range peaks. */
export const MID_LIT_FACETS = [
  '180,468 258,511 180,556',
  '820,478 900,520 820,562',
  '1470,528 1530,552 1470,580',
]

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
  '980 852 C 1080 852 1180 846 1280 844 C 1400 842 1520 848 1600 852 ' +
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
