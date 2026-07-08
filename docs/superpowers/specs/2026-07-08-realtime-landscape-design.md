# Real-Time Day/Night Landscape — Design

**Date:** 2026-07-08
**Status:** Approved

## Purpose

A fullscreen, embeddable React component `<RealTimeLandscape />` that renders a living
landscape scene — sky, sun, moon, stars, clouds, mountains, and ambient life — driven
entirely by the user's real local clock. Over a real day the sun rises and arcs across
the sky, sets into sunset colors, the moon rises with its true phase, stars come out,
fireflies appear, house windows light up, and the cycle repeats. Intended as a
portfolio showcase piece that can be dropped into any app or dashboard.

## Decisions (confirmed with user)

- **Rendering:** React + Vite + TypeScript, layered SVG + CSS animations. Zero runtime dependencies.
- **Scope:** Full extras set — ambient life pack (shooting stars, birds, fireflies,
  house/campfire lights), real lunar phase, ambient weather layer (no API), seasonal variation.
- **Time control:** Real-time by default; hidden dev scrubber toggled with the `T` key
  (24h slider + play-speed control) for demos.

## Architecture

The system splits into **pure computation** and **dumb rendering**:

```
TimeController (real clock or scrubbed time)
        │  Date
        ▼
computeScene(date, config) ──► SceneState (pure, deterministic)
        │
        ▼
<RealTimeLandscape/>  → sets CSS variables (lighting) + renders layers
   ├── Sky            (gradient)
   ├── Stars          (twinkle, shooting stars)
   ├── Moon           (real phase mask)
   ├── Sun            (glow)
   ├── Clouds         (drift, density from weather)
   ├── Mountains      (3 parallax silhouette layers)
   ├── Trees
   ├── House          (windows glow after dark) + Campfire (night flicker)
   ├── Birds          (sunrise) / Fireflies (dusk+night)
   └── WeatherLayer   (rain streaks, storm dimming, lightning flash)
```

### Core modules (`src/core/`, pure TypeScript, unit-tested)

- **`time.ts` — TimeController hook.** `useSceneTime()` returns the current `Date`.
  Real mode ticks every 30 s. Scrub mode (toggled by `T`) substitutes a synthetic
  time from the slider, with optional accelerated playback (e.g. 1 real second =
  10 scene minutes). Scrubbing only overrides time-of-day; the calendar date stays real.

- **`sun.ts` — solar position.** Simplified NOAA solar-position formula:
  declination + hour angle → elevation and azimuth for a configurable latitude
  (default 28° N). This yields seasonal variation intrinsically: low winter arcs,
  long summer days, true sunrise/sunset times. Screen mapping: azimuth → x
  (east-left to west-right), elevation → y.

- **`moon.ts` — lunar phase + position.** Phase from the synodic month
  (29.530588 days) counted from a known new-moon epoch (2000-01-06 18:14 UTC),
  giving a phase fraction 0–1. Rendered as a crescent/gibbous via an SVG mask of
  two overlapping circles. Moon position approximated as opposite the sun's arc,
  offset by the phase (full moon truly opposite; new moon near the sun and
  effectively invisible).

- **`palette.ts` — sky colors.** Keyframed gradient stops (top + horizon colors,
  plus ambient light color/intensity) keyed to **sun elevation**, not clock time:
  deep night (< −18°), astronomical/nautical dawn, golden hour (±6°), day, and the
  mirrored dusk side. Linear interpolation between keyframes in RGB. Keying to
  elevation means colors always match the sun's actual position in every season.

- **`weather.ts` — ambient weather.** A seeded PRNG (mulberry32) keyed on
  `dateKey + 3-hour block` picks a condition — clear / partly cloudy / overcast /
  rain / storm — with smooth cross-fades between blocks. Deterministic: reloading
  shows the same weather; it evolves naturally over the day. `WeatherState`
  exposes `cloudDensity`, `rainIntensity`, `lightning` (boolean pulses).
  A `weather` prop on the component can override this with real API data later.

- **`scene.ts` — `computeScene(date, config): SceneState`.** Composes all of the
  above into one plain object: sun/moon screen positions and visibility, phase
  fraction, sky gradient colors, star opacity, ambient light color and intensity,
  weather state, and derived flags (`isGoldenHour`, `windowsLit`, `firefliesActive`,
  `birdsActive`).

### Rendering (`src/layers/`)

Each layer is a small React component receiving only the slice of `SceneState` it
needs. The root component writes global CSS variables — `--ambient-color`,
`--light-intensity`, `--horizon-glow` — and every layer tints itself with them
(mountains darken at night, clouds glow orange at sunset) so one knob keeps the
whole scene coherent. Continuous motion (twinkle, cloud drift, rain, fireflies,
campfire flicker) is CSS animation; time-driven change (positions, colors,
opacities) comes from React state updates.

**Ambient life details:**
- Stars: ~120 seeded-random points, opacity from sun elevation, staggered CSS twinkle;
  a shooting star streaks at random intervals (~1–3 min) at night.
- Birds: small animated V-silhouettes crossing the sky within ~1 h after sunrise.
- Fireflies: ~15 glowing dots drifting near the foreground from dusk until late night.
- House: silhouette with windows that fade to warm yellow when sun elevation < 0;
  campfire with flickering glow at night.

### Public API

```tsx
<RealTimeLandscape
  latitude={28}        // optional, drives seasons + sunrise/sunset
  weather={undefined}  // optional external override of ambient weather
  className / style    // sizing; defaults to 100% of its container
/>
```

The demo app (`src/App.tsx`) renders it fullscreen.

## Error handling

- No network, no APIs — the only inputs are the system clock and props.
- Invalid latitude is clamped to [−66, 66] (keeps sunrise/sunset well-defined).
- All math is total (no exceptions); components never conditionally crash on state.
- `prefers-reduced-motion` disables decorative CSS animations (twinkle, drift,
  fireflies) while keeping the static time-of-day rendering.

## Testing

Vitest unit tests for the core modules:
- **sun:** elevation ≈ expected at solstices/equinoxes for known latitudes;
  sunrise/sunset monotonicity; summer arc higher than winter arc.
- **moon:** phase fraction matches known full/new moon dates within tolerance.
- **palette:** continuity — adjacent sun elevations never produce large color jumps;
  all outputs are valid colors.
- **weather:** deterministic for a fixed seed/date; values within bounds.
- **scene:** flags consistent (stars invisible at noon, windows lit at night).

Visual verification via the `T` scrubber sweeping the full 24 h cycle.

## Out of scope (deliberate)

- Weather API integration (prop hook exists; not wired).
- WebGL/Three.js effects (volumetric clouds, shaders).
- Sound, geolocation lookup, hourly train easter egg.
