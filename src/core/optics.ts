// Derived atmospheric optics: everything the sky and sun layers need that is a
// pure function of (sun elevation, screen position, weather).
//
// Kept separate from scene.ts so each effect can be unit-tested against its
// own visibility window — "does a rainbow appear only during a sunlit shower
// with the sun below 42°" is a question with a definite answer.

import { clamp, lerpHex } from './palette'
import type { WeatherState } from './weather'

/**
 * Vertical scale for angular features (halos, twilight bands).
 *
 * The scene's own projection compresses 90° of elevation into 378 px (4.2
 * px/deg) for composition reasons. Drawing a 22° halo at that true scale makes
 * it 92 px — technically consistent but nearly invisible against a 900 px
 * frame. This is a deliberate legibility exaggeration, applied uniformly so
 * halo, rainbow and Belt of Venus stay in correct proportion TO EACH OTHER.
 */
export const OPTICAL_PX_PER_DEG = 8

/** Screen y of the visual horizon — the ridgeline the bodies rise over. */
export const HORIZON_PX = 432

const bell = (x: number, center: number, width: number) =>
  Math.exp(-Math.pow((x - center) / width, 2))

const gauss = (x: number, mu: number, sigma: number) =>
  Math.exp(-0.5 * Math.pow((x - mu) / sigma, 2))

export interface Aureole {
  /** Outer radius in px. */
  r: number
  /** Focal radius — the bright plateau over the disc, 0 once the sun has set. */
  fr: number
  /** Peak opacity at the centre. */
  alpha: number
}

export interface TwilightBands {
  /** Screen y of the top of Earth's shadow. */
  shadowTopY: number
  shadowOpacity: number
  /** Screen y of the top of the Belt of Venus. */
  beltTopY: number
  beltOpacity: number
}

export interface AlpenglowState {
  /**
   * 0..1 direct "last light" on the highest peaks while the valley is already
   * in shadow. Warm orange.
   */
  direct: number
  /** 0..1 indirect pink glow after the sun is fully down — the real alpenglow. */
  indirect: number
  /** Fraction of the peaks still lit, 1 = down to the base, 0 = gone. */
  litFraction: number
  /** Blended colour for whichever component dominates. */
  color: string
}

export interface Rainbow {
  cx: number
  cy: number
  /** Radius of the red (outer) band in px. */
  r: number
  opacity: number
}

export interface OpticsState {
  aureole: Aureole
  /** 0..1 crepuscular ray strength. */
  godray: number
  /** Antisolar point in px — anchors shadow, belt, rainbow, anticrepuscular rays. */
  antiSun: { x: number; y: number }
  twilight: TwilightBands | null
  alpenglow: AlpenglowState
  rainbow: Rainbow | null
  /** 0..1 — 22° halo through cirrostratus. */
  halo22: number
  /** 0..1 horizon smear/flattening of the disc. */
  smear: number
  /** Drawn sun disc radius in px. */
  discRadius: number
}

// Aureole keyframes from the Mie-scatter tables: the halo grows and intensifies
// as the sun approaches the horizon, then collapses through twilight.
const AUREOLE: Array<[number, number, number, number]> = [
  // [elevationDeg, r, fr, alpha]
  [60, 420, 52, 0.34],
  [30, 520, 58, 0.46],
  [15, 650, 64, 0.62],
  [6, 820, 74, 0.82],
  [2, 980, 80, 0.9],
  [0, 1050, 84, 0.92],
  [-2, 1050, 0, 0.8],
  [-4, 980, 0, 0.62],
  [-6, 880, 0, 0.45],
  [-10, 700, 0, 0.22],
  [-18, 430, 0, 0.06],
  // Past astronomical twilight there is no scattered sunlight left to glow.
  [-24, 300, 0, 0],
]

export function aureoleAt(elevationDeg: number): Aureole {
  const e = clamp(elevationDeg, -24, 60)
  // Table is ordered high → low elevation.
  let i = 0
  while (i < AUREOLE.length - 2 && e < AUREOLE[i + 1][0]) i++
  const [e0, r0, fr0, a0] = AUREOLE[i]
  const [e1, r1, fr1, a1] = AUREOLE[i + 1]
  const t = e0 === e1 ? 0 : clamp((e - e0) / (e1 - e0), 0, 1)
  return {
    r: r0 + (r1 - r0) * t,
    fr: fr0 + (fr1 - fr0) * t,
    alpha: a0 + (a1 - a0) * t,
  }
}

export function computeOptics(
  sunElevationDeg: number,
  sunScreen: { x: number; y: number },
  weather: WeatherState,
  opts: { snowFraction?: number } = {},
): OpticsState {
  const cloud = weather.cloudDensity
  const stratus = weather.stratus ?? clamp((cloud - 0.6) / 0.4, 0, 1)
  const haze = weather.hazeAmount ?? 0.15
  const rain = weather.rainIntensity
  const visibilityM = weather.visibilityM ?? 30_000
  const fog = weather.fogDensity ?? 0

  const sunX = sunScreen.x * 1600

  // Antisolar point: opposite azimuth, mirrored elevation. With the camera
  // fixed, mirroring x about the frame centre is the correct screen analogue.
  const antiSun = {
    x: 1600 - sunX,
    y: HORIZON_PX + sunElevationDeg * OPTICAL_PX_PER_DEG,
  }

  // --- Crepuscular rays. Need BOTH gaps and blockers, so the cloud term is a
  // bell: dead at clear sky and dead under a solid overcast.
  const godray = clamp(
    bell(cloud, 0.5, 0.26) *
      bell(sunElevationDeg, 7, 13) *
      (0.35 + 0.65 * haze) *
      (1 - stratus * 0.8) *
      (1 - clamp(rain * 2, 0, 1)),
    0,
    1,
  )

  // --- Earth's shadow + Belt of Venus. Anti-solar, brief, and suppressed by
  // low cloud, poor visibility or rain.
  const clearEnough =
    stratus < 0.35 && visibilityM > 15_000 && rain < 0.05 && fog < 0.4
  const shadowOpacity = clearEnough
    ? clamp(0.85 * gauss(sunElevationDeg, -3.5, 2.4), 0, 0.85)
    : 0
  const beltOpacity = clearEnough
    ? clamp(0.78 * gauss(sunElevationDeg, -2.6, 1.9), 0, 0.78)
    : 0
  const shadowTopY = HORIZON_PX - Math.max(0, -sunElevationDeg) * OPTICAL_PX_PER_DEG
  const twilight =
    shadowOpacity > 0.02 || beltOpacity > 0.02
      ? {
          shadowTopY,
          shadowOpacity,
          beltTopY:
            shadowTopY -
            (7 + 3 * clamp(-sunElevationDeg / 6, 0, 1)) * OPTICAL_PX_PER_DEG,
          beltOpacity,
        }
      : null

  // --- Alpenglow. Two consecutive phenomena that share the name:
  //   direct   — the sun still reaches the summits, valley already in shadow.
  //   indirect — the sun is gone; peaks lit pink by backscatter off high air.
  const snowFraction = opts.snowFraction ?? weather.snowCover ?? 0
  const cleanAir = clamp(1 - haze * 0.5, 0, 1) * (visibilityM > 20_000 ? 1 : 0.5)
  const direct = clamp(
    gauss(sunElevationDeg, 1.5, 2.6) * clamp(1 - cloud * 1.1, 0, 1),
    0,
    1,
  )
  const indirect = clamp(
    0.62 *
      gauss(sunElevationDeg, -4.2, 2) *
      cleanAir *
      clamp(1 - (weather.cirrus ?? 0) * 1.2, 0, 1) *
      (1 + 0.8 * snowFraction),
    0,
    1,
  )
  const litFraction = clamp((sunElevationDeg + 0.833) / 5, 0, 1)
  // Direct light is orange, indirect is pink — the transition between them is
  // the whole point, so blend rather than switching.
  const directColor = lerpHex('#f4794e', '#ffd9a0', clamp((sunElevationDeg + 0.833) / 4.8, 0, 1))
  const indirectColor = lerpHex('#8f5570', '#e88f8a', clamp((sunElevationDeg + 8) / 6, 0, 1))
  const alpenglow: AlpenglowState = {
    direct,
    indirect,
    litFraction,
    color:
      direct + indirect > 0.001
        ? lerpHex(indirectColor, directColor, direct / (direct + indirect))
        : directColor,
  }

  // --- Rainbow. Geometrically strict: it can only exist opposite the sun,
  // during a shower, with the sun low enough that the bow clears the horizon.
  const sunlitShower =
    (weather.showery ?? false) &&
    rain > 0.05 &&
    (weather.directFrac ?? 0) > 0.2 &&
    sunElevationDeg > 0 &&
    sunElevationDeg < 42
  const rainbow: Rainbow | null = sunlitShower
    ? {
        cx: antiSun.x,
        cy: antiSun.y,
        r: 42 * OPTICAL_PX_PER_DEG,
        // Brightest when the sun is low and the shower is moderate.
        opacity: clamp(
          0.5 * (1 - sunElevationDeg / 42) * clamp(rain * 3, 0, 1) * (weather.directFrac ?? 0),
          0,
          0.5,
        ),
      }
    : null

  // --- 22° halo: ice-crystal refraction through cirrostratus, killed by
  // thicker cloud beneath it. This is independent of which body is up — a
  // bright moon through cirrus makes its own halo just as the sun does — so
  // it is NOT gated to daytime here; the renderer draws it around whichever
  // body is actually visible and bright enough to cast one.
  //
  // Was `bell(cirrus, 0.5, 0.34)` — a curve centred at cirrus=0.5 that only
  // ever DECAYS away from that peak, so it never reached zero: even
  // cirrus=0 (a genuinely clear sky, no ice crystals anywhere) evaluated to
  // ~0.12, comfortably above the render threshold below, producing a full
  // halo ring with no cirrus on screen to justify it. A halo needs cirrus to
  // exist at all — the strength should ramp UP from zero as cirrus appears,
  // not sit on a curve that's already substantial at zero.
  const cirrus = weather.cirrus ?? 0
  const halo22 = clamp((cirrus - 0.15) / 0.35, 0, 1) * clamp(1 - stratus * 2, 0, 1)

  const smear = clamp((6 - sunElevationDeg) / 8, 0, 1)
  const glare = clamp(1 - Math.abs(sunElevationDeg) / 20, 0, 1)

  return {
    aureole: aureoleAt(sunElevationDeg),
    godray,
    antiSun,
    twilight,
    alpenglow,
    rainbow,
    halo22,
    smear,
    discRadius: 26 + 20 * glare,
  }
}
