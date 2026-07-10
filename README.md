# Day & Night — RealTimeLandscape

A fullscreen SVG landscape driven by the real local clock. The sun and moon
follow real solar and lunar position math for the given latitude, the sky
palette is keyed off solar elevation, ambient weather (clouds, rain, storms)
evolves from a seeded deterministic generator, and birds, fireflies, and lit
house windows animate in as day turns to night.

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
