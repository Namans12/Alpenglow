# Day & Night — RealTimeLandscape

A fullscreen, Firewatch-style SVG mountain-lake scene driven by the real
local clock. The sun (layered glare, anamorphic streak, rotating rays) and
the moon (true phase, craters, halo) follow real solar and lunar math for
the given latitude; the whole palette — sky, snow-capped ranges, pine
forest, meadow, and the lake with its mirrored reflection and glitter
path — is keyed off solar elevation. A seeded deterministic weather engine
drives a three-band cloud system (cirrus / cumulus / storm deck), rain that
slants with the wind, lightning, and dawn fog over the water; wind also
sways the meadow grass and bends the cabin's chimney smoke. At night the
cabin windows glow, fireflies rise over the meadow, and the milky way comes
out on clear skies.

## Quick start

```bash
npm install
npm run dev     # start the demo app
npm test        # run the test suite
npm run build   # typecheck + production build
```

## Usage

```tsx
import { RealTimeLandscape } from './RealTimeLandscape'

export default function App() {
  return <RealTimeLandscape latitude={28} />
}
```

The component is self-styling — importing `RealTimeLandscape` pulls in its
own stylesheet (`rtl.css`), so it renders correctly wherever it's mounted.
Give it a sized container (it fills `100%` width/height of its parent).

### Props

| Prop        | Type                                                         | Default | Notes                                              |
| ----------- | ------------------------------------------------------------ | ------- | --------------------------------------------------- |
| `latitude`  | `number`                                                      | `28`    | Clamped to `[-66, 66]`.                              |
| `weather`   | `{ cloudDensity: number; rainIntensity: number; storm: boolean }` | —       | Optional; overrides the seeded ambient weather.      |
| `className` | `string`                                                      | —       | Appended to the root element's class.                |
| `style`     | `CSSProperties`                                               | —       | Applied to the root element.                         |

## Live weather (demo app)

The demo (`src/App.tsx`) uses the `useLiveWeather()` hook
(`src/core/liveWeather.ts`): it asks for the browser's location once, then
polls [Open-Meteo](https://open-meteo.com) (keyless, CORS-enabled) every
15 minutes and feeds real cloud cover, rain, and thunderstorms into the
`weather` prop — plus the viewer's real latitude, so the sun's arc matches
their season. If location is denied or the network fails, the scene simply
keeps its built-in ambient weather. The component itself never touches the
network; live weather is strictly opt-in by the host app.

Weather data by [Open-Meteo.com](https://open-meteo.com) (CC BY 4.0).

## Hidden scrubber

Press `T` (ignored while typing in an input, textarea, select, or
contenteditable element, and while modifier keys are held) to reveal a
dev scrubber overlay with a time-of-day slider and a play-speed control,
useful for previewing the full day/night cycle without waiting. Press `T`
again to hide it and return to the live clock.

## Reduced motion

All ambient animations (twinkling stars, drifting clouds, flickering
firelight, birds, fireflies, rain, lightning, shooting stars) are disabled
when the user's OS has `prefers-reduced-motion: reduce` set.

## Branches

| Branch | Date | Ahead | Contents |
|---|---|---|---|
| `master` *(default)* | 2026-07-12 | — | Current |
| `v2` | 2026-07-12 | +1 | "Cinematic screen-print landscape pass" — 43 files, +1147/−191 |

`v2` is a visual overhaul of the scene with a screen-print aesthetic, and commits rendered snapshots under `docs/snapshots/` (dawn, and other times of day, across desktop / portrait / mobile-landscape / ultrawide) plus `.acentric/testing/visual.md`. Those snapshots make it easy to compare the two looks before choosing.

## Related Repositories

| Repo | Relationship |
|---|---|
| [`resume-hero`](https://github.com/Namans12/resume-hero) | Day/night hero scene driven by a pull-cord lamp — same idea, raster art instead of SVG |
| [`Portfolio_resume`](https://github.com/Namans12/Portfolio_resume) | Portfolio site with an animated sun/moon theme toggle |
| [`projects-library`](https://github.com/Namans12/projects-library) | CSS scroll-driven animation experiment |
