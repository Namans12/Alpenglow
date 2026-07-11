# Scenic Overhaul — Firewatch-Style Mountain Lake

**Date:** 2026-07-10
**Status:** Approved (art direction: Firewatch-poster; water: lake with reflections)

## Goal

Replace the minimal flat visuals with a spectacular layered scene: jagged
snow-capped ranges over a forested valley, an alpine lake reflecting the sky
with a sun/moon glitter path, a foreground meadow with swaying grass and a
proper log cabin (chimney smoke, porch, window light-spill), a three-band
cloud system driven by time + weather, sun glare/lens flare, and a wind
system that animates grass, smoke, clouds, and rain slant.

## Art direction

Firewatch / WPA-poster style: each landscape band takes one step of a
time-of-day color ramp (light warm horizon → dark saturated foreground),
with translucent haze between ranges for atmospheric depth. Reference
sunset ramp: `#ffd6bf → #ef473a → #cb2d3e → #870734 → #30122d`; analogous
ramps defined per daypart keyframe (deep night, astronomical dawn, golden
hour, morning, noon) and interpolated by sun elevation, exactly like the
existing palette engine.

## Core changes (all TDD)

- **palette.ts → ScenePalette.** Keyframes gain: 4-stop sky gradient,
  `glow` (horizon bloom color), `haze` (distance-fog color), and a 6-step
  `ramp` (far peaks → snow tint → mid range → forest → meadow → water base).
  Same elevation-keyed interpolation and continuity guarantees. `SkyPalette`
  fields (top/mid/horizon/ambient/lightIntensity) remain for compatibility.
- **weather.ts → windSpeed.** `WeatherState` gains `windSpeed` (0..1),
  per-condition (clear 0.15, partly 0.3, overcast 0.4, rain 0.6, storm 1),
  cross-faded like the other fields.
- **scene.ts additions.** `wind` (from weather), `glare` (0..1, sun near
  horizon), `clouds: { cirrus, cumulus, stratus, fog }` mix derived from
  weather condition + dawn/dusk fog window, glitter x-position (whichever
  of sun/moon is up), all existing fields kept.
- **liveWeather.ts.** Fetch `wind_speed_10m` too; normalize (~/40 km/h,
  clamped) into `windSpeed`.

## Visual layers (1600×900; lake surface at y=700)

1. **Sky** — 4-stop gradient + a radial horizon bloom that tracks the sun's
   x when |elevation| < 15° (sunrise/sunset glow).
2. **Stars** — varied sizes/warmths, subtle milky-way band at deep night;
   shooting star kept.
3. **Sun** — layered glare: core, inner glow, wide bloom, anamorphic
   horizontal streak, faint rotating rays; grows/warms near the horizon.
   Subtle lens ghosts when high.
4. **Moon** — soft halo, three craters, real phase shadow (kept).
5. **Cloud system** — three altitude bands, densities from the cloud mix:
   cirrus (thin fast streaks, clear/partly), cumulus (shaded puffs —
   lighter tops, darker bases), stratus deck (wide dark slabs, overcast/
   storm). Drift speed scaled by wind. Fog band hugs the lake at dawn/dusk
   in calm weather.
6. **Mountains** — far range: jagged peaks with snow caps; mid range:
   two-tone lit/shadow facets; translucent haze bands between ranges.
7. **Forest** — two overlapping treeline rows of varied pines on the mid
   slopes, colors from the ramp.
8. **Lake** — inverted-sky gradient, blurred mirrored mountain reflection,
   sun/moon glitter column (shimmering dashes under the body's x), drifting
   ripple lines, shore banks.
9. **Meadow** — foreground grass band, ~20 swaying grass tufts (sway rate/
   amplitude from wind), wildflowers, rocks.
10. **Cabin** — log walls, gabled roof, porch, door, mullioned windows with
    warm glow + ground light-spill after dark, stone chimney with wind-bent
    smoke puffs, small dock into the lake.
11. **Weather** — rain slants with wind; lightning is an actual bolt path +
    sky flash; storm dims via stratus deck.
12. **Ambient kept** — birds at sunrise, fireflies over the meadow at night,
    campfire retired (cabin chimney + windows carry the night warmth).

## Wind system

`scene.wind` (0..1) maps to per-element CSS: grass sway class (calm/breezy/
windy), smoke drift transform, cloud animation durations, rain slant angle.
Computed inline per render — no JS animation loops; everything stays CSS.

## Constraints

- No animated SVG turbulence/displacement filters (GPU cost); blur only on
  static groups (lake reflection). Animations remain transform/opacity CSS.
- Existing public API unchanged; testids stable (stars, sun, moon, clouds,
  mountains, house, weather, birds, fireflies, scrubber). Zero runtime deps.
- `prefers-reduced-motion` continues to disable all decorative animation.

## Testing

Core module tests updated/extended for the new fields (ramp continuity,
windSpeed bounds/crossfade, cloud-mix invariants, live wind mapping).
Layer smoke tests keep passing with stable testids. Visual verification at
dawn / noon / golden hour / dusk / night / storm via the scrubber.
