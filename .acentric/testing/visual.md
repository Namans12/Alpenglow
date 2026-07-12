# Visual verification

The scene is judged as an illustration, so the primary check is looking at
deterministic renders across dayparts, weather, and aspect ratios — not just
unit tests.

## Unit + type + build

```bash
npm test          # vitest — 89 tests
npm run build     # tsc --noEmit + vite build
```

## Deterministic screenshots

`scripts/snapshot.mjs` renders the production build with a dev-only query
override (`?t=<minutes>&lat=<lat>&clouds=<0-1>&rain=<0-1>&wind=<0-1>&storm=<0|1>`)
into `docs/snapshots/`. It covers six scenes (noon clear, sunset golden,
dawn, clear night, overcast rain, storm) × four crops (1600×900, 390×844
portrait, 844×390 mobile landscape, 2560×1080 ultrawide).

```bash
npm run shots     # vite build && node scripts/snapshot.mjs
```

Requires Playwright + Chromium (`npx playwright install chromium` if missing).

The `devOverride` prop on `RealTimeLandscape` is what parks the scene at a
fixed minute and hides the scrubber; `App.tsx` only reads the query string,
so production-without-params is unaffected.

## Manual scrubber

In the running app, press `T` to toggle the time scrubber and drag through a
full day to eyeball transitions, directional lighting, and weather.
