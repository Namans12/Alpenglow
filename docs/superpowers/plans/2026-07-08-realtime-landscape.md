# Real-Time Day/Night Landscape Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fullscreen, embeddable `<RealTimeLandscape />` React component whose landscape (sky, sun, moon, stars, clouds, mountains, ambient life, weather) is derived entirely from the user's real local clock, with a hidden dev scrubber on the `T` key.

**Architecture:** Pure computation is separated from rendering. `computeScene(date, config)` (pure TS, `src/core/`) derives every visual parameter — sun/moon positions from real solar math, sky palette keyed to sun elevation, real lunar phase, seeded deterministic ambient weather. React layer components (`src/layers/`) are dumb SVG renderers of that state; continuous motion (twinkle, drift, rain) is CSS animation.

**Tech Stack:** Vite, React 19, TypeScript (strict), Vitest + jsdom + @testing-library/react. Zero runtime dependencies beyond react/react-dom.

**Spec:** `docs/superpowers/specs/2026-07-08-realtime-landscape-design.md`

## Global Constraints

- Runtime dependencies: `react` and `react-dom` ONLY. Everything else is a devDependency.
- TypeScript `strict: true`; no `any`.
- All core modules (`src/core/*.ts` except `time.ts`) are pure: no globals, no `Date.now()` inside computation functions — time always arrives as a `Date` parameter.
- The SVG scene canvas is `viewBox="0 0 1600 900"` with `preserveAspectRatio="xMidYMid slice"`. Screen fractions from core map as `x * 1600`, `y * 900`.
- Default latitude: `28` (clamped to ±66).
- Continuous motion = CSS animations (class names prefixed `rtl-`); time-driven change = React state. `prefers-reduced-motion: reduce` disables all decorative animations.
- Run a single test file with: `npx vitest run <path>`. Full suite: `npm test`.
- Commit after every task with the trailer: `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`

---

### Task 1: Project scaffold (Vite + React + TS + Vitest)

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `.gitignore`
- Create: `src/main.tsx`, `src/App.tsx`, `src/index.css`
- Test: `src/sanity.test.ts` (temporary; removed in Task 11)

**Interfaces:**
- Consumes: nothing.
- Produces: a working `npm run dev`, `npm run build`, `npm test` toolchain that all later tasks rely on. `src/index.css` exists (Task 11 fills in scene CSS).

- [ ] **Step 1: Write project config files**

`package.json`:

```json
{
  "name": "daynight",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "react": "^19.1.0",
    "react-dom": "^19.1.0"
  },
  "devDependencies": {
    "@testing-library/react": "^16.3.0",
    "@types/react": "^19.1.0",
    "@types/react-dom": "^19.1.0",
    "@vitejs/plugin-react": "^4.5.0",
    "jsdom": "^26.1.0",
    "typescript": "~5.8.3",
    "vite": "^6.3.0",
    "vitest": "^3.1.0"
  }
}
```

`vite.config.ts`:

```ts
/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true, // Testing Library auto-cleanup needs a global afterEach
  },
})
```

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "noEmit": true,
    "types": ["vite/client"]
  },
  "include": ["src", "vite.config.ts"]
}
```

`index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Day &amp; Night</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`.gitignore`:

```
node_modules
dist
```

- [ ] **Step 2: Write minimal app entry files**

`src/index.css`:

```css
html,
body,
#root {
  height: 100%;
  margin: 0;
}
```

`src/main.tsx`:

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

`src/App.tsx` (placeholder until Task 11):

```tsx
export default function App() {
  return <div>daynight</div>
}
```

`src/sanity.test.ts`:

```ts
import { expect, it } from 'vitest'

it('test toolchain runs', () => {
  expect(1 + 1).toBe(2)
})
```

- [ ] **Step 3: Install and verify test runner**

Run: `npm install`
Then: `npm test`
Expected: 1 test file, 1 passed.

- [ ] **Step 4: Verify production build**

Run: `npm run build`
Expected: tsc passes, Vite writes `dist/` without errors.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: scaffold Vite + React + TS + Vitest project"
```

---

### Task 2: Solar position module

**Files:**
- Create: `src/core/sun.ts`
- Test: `src/core/sun.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces (used by Tasks 3, 6):
  - `solarPosition(date: Date, latitudeDeg: number): SolarPosition` where `SolarPosition = { elevationDeg: number; hourAngleDeg: number; declinationDeg: number }`
  - `clampLat(latitudeDeg: number): number` (clamps to ±66)
  - `hourAngleDeg` is `15 * (localHours - 12)`: 0 at local noon, negative morning, positive afternoon.

- [ ] **Step 1: Write the failing test**

`src/core/sun.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { clampLat, solarPosition } from './sun'

const at = (month: number, day: number, hour: number) =>
  new Date(2026, month, day, hour, 0, 0)

describe('solarPosition', () => {
  it('peaks near 85° at local noon on the summer solstice at 28°N', () => {
    const { elevationDeg } = solarPosition(at(5, 21, 12), 28)
    expect(elevationDeg).toBeGreaterThan(82)
    expect(elevationDeg).toBeLessThan(88)
  })

  it('is low (~38°) at local noon on the winter solstice at 28°N', () => {
    const { elevationDeg } = solarPosition(at(11, 21, 12), 28)
    expect(elevationDeg).toBeGreaterThan(35)
    expect(elevationDeg).toBeLessThan(42)
  })

  it('is below the horizon at local midnight in every season', () => {
    expect(solarPosition(at(5, 21, 0), 28).elevationDeg).toBeLessThan(0)
    expect(solarPosition(at(11, 21, 0), 28).elevationDeg).toBeLessThan(0)
  })

  it('rises through the morning', () => {
    const e8 = solarPosition(at(3, 10, 8), 28).elevationDeg
    const e11 = solarPosition(at(3, 10, 11), 28).elevationDeg
    expect(e11).toBeGreaterThan(e8)
  })

  it('reports hour angle 0 at local noon, negative in the morning', () => {
    expect(solarPosition(at(3, 10, 12), 28).hourAngleDeg).toBe(0)
    expect(solarPosition(at(3, 10, 9), 28).hourAngleDeg).toBe(-45)
  })

  it('clamps latitude to ±66', () => {
    expect(clampLat(89)).toBe(66)
    expect(clampLat(-89)).toBe(-66)
    expect(clampLat(28)).toBe(28)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/core/sun.test.ts`
Expected: FAIL — cannot resolve `./sun`.

- [ ] **Step 3: Write the implementation**

`src/core/sun.ts`:

```ts
// Simplified NOAA-style solar position. Local clock time is treated as solar
// time (no equation-of-time / longitude correction) — accurate enough for a
// visual scene, and it makes local noon the arc's peak by construction.

const DEG = Math.PI / 180

export interface SolarPosition {
  elevationDeg: number
  hourAngleDeg: number
  declinationDeg: number
}

export function clampLat(latitudeDeg: number): number {
  return Math.max(-66, Math.min(66, latitudeDeg))
}

export function dayOfYear(date: Date): number {
  const startOfYear = new Date(date.getFullYear(), 0, 1)
  return Math.floor((date.getTime() - startOfYear.getTime()) / 86_400_000)
}

export function hoursOfDay(date: Date): number {
  return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600
}

export function solarPosition(date: Date, latitudeDeg: number): SolarPosition {
  const lat = clampLat(latitudeDeg) * DEG
  const declinationDeg =
    -23.44 * Math.cos(((2 * Math.PI) / 365) * (dayOfYear(date) + 10))
  const decl = declinationDeg * DEG
  const hourAngleDeg = 15 * (hoursOfDay(date) - 12)
  const h = hourAngleDeg * DEG
  const sinElevation =
    Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(h)
  return {
    elevationDeg: Math.asin(sinElevation) / DEG,
    hourAngleDeg,
    declinationDeg,
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/core/sun.test.ts`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add src/core/sun.ts src/core/sun.test.ts
git commit -m "feat: solar position with seasonal declination"
```

---

### Task 3: Lunar phase and position module

**Files:**
- Create: `src/core/moon.ts`
- Test: `src/core/moon.test.ts`

**Interfaces:**
- Consumes: `solarPosition`, `clampLat` from `./sun`.
- Produces (used by Task 6):
  - `moonPhase(date: Date): number` — 0 = new, 0.5 = full, wraps at 1.
  - `moonState(date: Date, latitudeDeg: number): MoonState` where `MoonState = { phase: number; illumination: number; elevationDeg: number; hourAngleDeg: number }`

- [ ] **Step 1: Write the failing test**

`src/core/moon.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { moonPhase, moonState } from './moon'

describe('moonPhase', () => {
  it('is ~new on 2024-01-11 (documented new moon)', () => {
    const p = moonPhase(new Date(Date.UTC(2024, 0, 11, 12, 0)))
    expect(Math.min(p, 1 - p)).toBeLessThan(0.05)
  })

  it('is ~full on 2024-01-25 (documented full moon)', () => {
    const p = moonPhase(new Date(Date.UTC(2024, 0, 25, 18, 0)))
    expect(Math.abs(p - 0.5)).toBeLessThan(0.05)
  })

  it('stays in [0, 1)', () => {
    for (let d = 0; d < 60; d++) {
      const p = moonPhase(new Date(2026, 0, 1 + d, 21, 0))
      expect(p).toBeGreaterThanOrEqual(0)
      expect(p).toBeLessThan(1)
    }
  })
})

describe('moonState', () => {
  it('full moon is nearly fully illuminated, new moon nearly dark', () => {
    const full = moonState(new Date(Date.UTC(2024, 0, 25, 18, 0)), 28)
    const nw = moonState(new Date(Date.UTC(2024, 0, 11, 12, 0)), 28)
    expect(full.illumination).toBeGreaterThan(0.95)
    expect(nw.illumination).toBeLessThan(0.05)
  })

  it('a winter full moon is high in the sky around local midnight', () => {
    // 2024-01-25 was a full moon; check near local midnight the following night
    const { elevationDeg } = moonState(new Date(2024, 0, 26, 0, 30), 28)
    expect(elevationDeg).toBeGreaterThan(30)
  })

  it('the new moon tracks the sun (up at noon, down at midnight)', () => {
    const noon = moonState(new Date(2024, 0, 11, 12, 0), 28)
    const midnight = moonState(new Date(2024, 0, 11, 0, 0), 28)
    expect(noon.elevationDeg).toBeGreaterThan(0)
    expect(midnight.elevationDeg).toBeLessThan(0)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/core/moon.test.ts`
Expected: FAIL — cannot resolve `./moon`.

- [ ] **Step 3: Write the implementation**

`src/core/moon.ts`:

```ts
import { clampLat, solarPosition } from './sun'

const DEG = Math.PI / 180
export const SYNODIC_DAYS = 29.530588853
// Reference new moon: 2000-01-06 18:14 UTC
const NEW_MOON_EPOCH_MS = Date.UTC(2000, 0, 6, 18, 14)

export interface MoonState {
  phase: number
  illumination: number
  elevationDeg: number
  hourAngleDeg: number
}

export function moonPhase(date: Date): number {
  const days = (date.getTime() - NEW_MOON_EPOCH_MS) / 86_400_000
  const phase = (days / SYNODIC_DAYS) % 1
  return phase < 0 ? phase + 1 : phase
}

export function moonState(date: Date, latitudeDeg: number): MoonState {
  const phase = moonPhase(date)
  const illumination = (1 - Math.cos(2 * Math.PI * phase)) / 2
  const sun = solarPosition(date, latitudeDeg)

  // The moon lags the sun by ~phase of a day: at new moon it rides with the
  // sun, at full moon it is opposite. Normalize hour angle to [-180, 180).
  let hourAngleDeg = sun.hourAngleDeg - phase * 360
  hourAngleDeg = ((((hourAngleDeg + 180) % 360) + 360) % 360) - 180

  // Approximate lunar declination as the mirror of the sun's — this makes
  // winter full moons ride high and summer full moons low, as in reality.
  const lat = clampLat(latitudeDeg) * DEG
  const decl = -sun.declinationDeg * DEG
  const h = hourAngleDeg * DEG
  const sinElevation =
    Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(h)

  return {
    phase,
    illumination,
    elevationDeg: Math.asin(sinElevation) / DEG,
    hourAngleDeg,
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/core/moon.test.ts`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add src/core/moon.ts src/core/moon.test.ts
git commit -m "feat: real lunar phase and approximate moon position"
```

---

### Task 4: Sky palette module

**Files:**
- Create: `src/core/palette.ts`
- Test: `src/core/palette.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces (used by Tasks 6, 8, 9):
  - `interface SkyPalette { top: string; mid: string; horizon: string; ambient: string; lightIntensity: number }` (all colors 6-digit lowercase hex)
  - `skyPalette(elevationDeg: number): SkyPalette` — keyed to sun elevation.
  - `lerpHex(a: string, b: string, t: number): string`
  - `shadeHex(hex: string, factor: number): string` — multiply toward black, factor clamped 0..1.
  - `clamp(value: number, min: number, max: number): number`

- [ ] **Step 1: Write the failing test**

`src/core/palette.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { clamp, lerpHex, shadeHex, skyPalette } from './palette'

const HEX = /^#[0-9a-f]{6}$/

const channels = (hex: string): number[] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

describe('color helpers', () => {
  it('lerpHex interpolates midway', () => {
    expect(lerpHex('#000000', '#ffffff', 0.5)).toBe('#808080')
    expect(lerpHex('#ff0000', '#ff0000', 0.3)).toBe('#ff0000')
  })

  it('shadeHex darkens toward black', () => {
    expect(shadeHex('#ffffff', 0.5)).toBe('#808080')
    expect(shadeHex('#ffffff', 0)).toBe('#000000')
    expect(shadeHex('#ffffff', 2)).toBe('#ffffff')
  })

  it('clamp bounds values', () => {
    expect(clamp(5, 0, 1)).toBe(1)
    expect(clamp(-5, 0, 1)).toBe(0)
    expect(clamp(0.5, 0, 1)).toBe(0.5)
  })
})

describe('skyPalette', () => {
  it('returns valid hex colors at all elevations', () => {
    for (let e = -90; e <= 90; e += 5) {
      const p = skyPalette(e)
      expect(p.top).toMatch(HEX)
      expect(p.mid).toMatch(HEX)
      expect(p.horizon).toMatch(HEX)
      expect(p.ambient).toMatch(HEX)
      expect(p.lightIntensity).toBeGreaterThanOrEqual(0)
      expect(p.lightIntensity).toBeLessThanOrEqual(1)
    }
  })

  it('is continuous — no color jumps between adjacent elevations', () => {
    let prev = skyPalette(-90)
    for (let e = -89.5; e <= 90; e += 0.5) {
      const cur = skyPalette(e)
      for (const key of ['top', 'mid', 'horizon', 'ambient'] as const) {
        const a = channels(prev[key])
        const b = channels(cur[key])
        for (let c = 0; c < 3; c++) {
          expect(Math.abs(a[c] - b[c])).toBeLessThan(14)
        }
      }
      prev = cur
    }
  })

  it('gets brighter from night to noon', () => {
    expect(skyPalette(-90).lightIntensity).toBeLessThan(skyPalette(0).lightIntensity)
    expect(skyPalette(0).lightIntensity).toBeLessThan(skyPalette(90).lightIntensity)
  })

  it('golden hour horizon is warm (red > blue)', () => {
    const [r, , b] = channels(skyPalette(1).horizon)
    expect(r).toBeGreaterThan(b)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/core/palette.test.ts`
Expected: FAIL — cannot resolve `./palette`.

- [ ] **Step 3: Write the implementation**

`src/core/palette.ts`:

```ts
export interface SkyPalette {
  top: string
  mid: string
  horizon: string
  ambient: string
  lightIntensity: number
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function lerpHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const channel = (shift: number) => {
    const ca = (pa >> shift) & 0xff
    const cb = (pb >> shift) & 0xff
    return Math.round(ca + (cb - ca) * t)
  }
  return (
    '#' +
    [channel(16), channel(8), channel(0)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  )
}

export function shadeHex(hex: string, factor: number): string {
  return lerpHex('#000000', hex, clamp(factor, 0, 1))
}

// Keyed to SUN ELEVATION (degrees), not clock time, so colors always match
// the sun's actual position in every season. Symmetric dawn/dusk.
const KEYFRAMES: Array<[number, SkyPalette]> = [
  [-90, { top: '#02030a', mid: '#070d1f', horizon: '#0d1428', ambient: '#1b2440', lightIntensity: 0.05 }],
  [-18, { top: '#030712', mid: '#0f1b33', horizon: '#16223d', ambient: '#233052', lightIntensity: 0.08 }],
  [-9,  { top: '#0b1a3a', mid: '#1e3c72', horizon: '#614385', ambient: '#3b4a75', lightIntensity: 0.2 }],
  [-3,  { top: '#16305e', mid: '#7f5a83', horizon: '#f3904f', ambient: '#8a6a5a', lightIntensity: 0.4 }],
  [0,   { top: '#2a4d86', mid: '#c97b63', horizon: '#ffb347', ambient: '#c98d5f', lightIntensity: 0.55 }],
  [6,   { top: '#3f74b8', mid: '#f5b271', horizon: '#ffd194', ambient: '#e6b980', lightIntensity: 0.75 }],
  [15,  { top: '#4facfe', mid: '#7cc4f8', horizon: '#cfe9ff', ambient: '#f2ede8', lightIntensity: 0.95 }],
  [90,  { top: '#2f80ed', mid: '#56ccf2', horizon: '#b3e0ff', ambient: '#ffffff', lightIntensity: 1 }],
]

export function skyPalette(elevationDeg: number): SkyPalette {
  const e = clamp(elevationDeg, -90, 90)
  let i = 0
  while (i < KEYFRAMES.length - 2 && e > KEYFRAMES[i + 1][0]) i++
  const [e0, a] = KEYFRAMES[i]
  const [e1, b] = KEYFRAMES[i + 1]
  const t = clamp((e - e0) / (e1 - e0), 0, 1)
  return {
    top: lerpHex(a.top, b.top, t),
    mid: lerpHex(a.mid, b.mid, t),
    horizon: lerpHex(a.horizon, b.horizon, t),
    ambient: lerpHex(a.ambient, b.ambient, t),
    lightIntensity: a.lightIntensity + (b.lightIntensity - a.lightIntensity) * t,
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/core/palette.test.ts`
Expected: 7 passed.

- [ ] **Step 5: Commit**

```bash
git add src/core/palette.ts src/core/palette.test.ts
git commit -m "feat: elevation-keyed sky palette with color interpolation"
```

---

### Task 5: Seeded PRNG and ambient weather module

**Files:**
- Create: `src/core/prng.ts`, `src/core/weather.ts`
- Test: `src/core/weather.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `mulberry32(seed: number): () => number` from `./prng` — deterministic PRNG returning floats in [0, 1) (also used by Tasks 8, 9, 10 for star/cloud/firefly placement).
  - `interface WeatherState { cloudDensity: number; rainIntensity: number; storm: boolean }` from `./weather`
  - `weatherAt(date: Date): WeatherState` — deterministic per 3-hour block, cross-faded between blocks.

- [ ] **Step 1: Write the failing test**

`src/core/weather.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { mulberry32 } from './prng'
import { weatherAt } from './weather'

describe('mulberry32', () => {
  it('is deterministic for a given seed and varies across seeds', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    const seq1 = [a(), a(), a()]
    const seq2 = [b(), b(), b()]
    expect(seq1).toEqual(seq2)
    const c = mulberry32(43)
    expect([c(), c(), c()]).not.toEqual(seq1)
  })

  it('outputs floats in [0, 1)', () => {
    const rng = mulberry32(7)
    for (let i = 0; i < 1000; i++) {
      const v = rng()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
})

describe('weatherAt', () => {
  it('is deterministic — same instant, same weather', () => {
    const d = new Date(2026, 6, 8, 14, 30)
    expect(weatherAt(d)).toEqual(weatherAt(new Date(2026, 6, 8, 14, 30)))
  })

  it('stays in bounds across a month of samples', () => {
    for (let day = 1; day <= 30; day++) {
      for (let hour = 0; hour < 24; hour += 3) {
        const w = weatherAt(new Date(2026, 6, day, hour, 17))
        expect(w.cloudDensity).toBeGreaterThanOrEqual(0)
        expect(w.cloudDensity).toBeLessThanOrEqual(1)
        expect(w.rainIntensity).toBeGreaterThanOrEqual(0)
        expect(w.rainIntensity).toBeLessThanOrEqual(1)
      }
    }
  })

  it('varies across days (not stuck on one condition)', () => {
    const densities = new Set<string>()
    for (let day = 1; day <= 30; day++) {
      densities.add(weatherAt(new Date(2026, 6, day, 12, 0)).cloudDensity.toFixed(3))
    }
    expect(densities.size).toBeGreaterThan(3)
  })

  it('heavy rain implies clouds', () => {
    // Guard at 0.5 (not lower): during a cross-fade out of a storm into a
    // clear block, moderate rain can coexist with thinning clouds.
    for (let day = 1; day <= 60; day++) {
      const w = weatherAt(new Date(2026, 3, day, 9, 0))
      if (w.rainIntensity > 0.5) expect(w.cloudDensity).toBeGreaterThan(0.5)
    }
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/core/weather.test.ts`
Expected: FAIL — cannot resolve `./prng` / `./weather`.

- [ ] **Step 3: Write the implementation**

`src/core/prng.ts`:

```ts
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return function next() {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
```

`src/core/weather.ts`:

```ts
import { mulberry32 } from './prng'

export interface WeatherState {
  cloudDensity: number
  rainIntensity: number
  storm: boolean
}

interface Condition {
  weight: number
  cloud: number
  rain: number
  storm: boolean
}

const CONDITIONS: Condition[] = [
  { weight: 0.45, cloud: 0.12, rain: 0, storm: false }, // clear
  { weight: 0.25, cloud: 0.45, rain: 0, storm: false }, // partly cloudy
  { weight: 0.15, cloud: 0.8, rain: 0, storm: false },  // overcast
  { weight: 0.1,  cloud: 0.9, rain: 0.6, storm: false },// rain
  { weight: 0.05, cloud: 1, rain: 1, storm: true },     // storm
]

const BLOCK_MS = 3 * 3_600_000

function blockCondition(blockIndex: number): Condition {
  const rng = mulberry32(Math.imul(blockIndex, 2654435761))
  let r = rng()
  for (const c of CONDITIONS) {
    if (r < c.weight) return c
    r -= c.weight
  }
  return CONDITIONS[0]
}

// Deterministic ambient weather: each 3-hour block draws a condition from a
// seeded PRNG, and values cross-fade linearly from one block to the next, so
// weather evolves smoothly and reloading the page shows the same sky.
export function weatherAt(date: Date): WeatherState {
  const blockIndex = Math.floor(date.getTime() / BLOCK_MS)
  const f = (date.getTime() - blockIndex * BLOCK_MS) / BLOCK_MS
  const cur = blockCondition(blockIndex)
  const next = blockCondition(blockIndex + 1)
  return {
    cloudDensity: cur.cloud + (next.cloud - cur.cloud) * f,
    rainIntensity: cur.rain + (next.rain - cur.rain) * f,
    storm: f < 0.5 ? cur.storm : next.storm,
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/core/weather.test.ts`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add src/core/prng.ts src/core/weather.ts src/core/weather.test.ts
git commit -m "feat: seeded deterministic ambient weather"
```

---

### Task 6: Scene composition — `computeScene`

**Files:**
- Create: `src/core/scene.ts`
- Test: `src/core/scene.test.ts`

**Interfaces:**
- Consumes: `solarPosition`, `clampLat` (Task 2); `moonState` (Task 3); `skyPalette`, `clamp`, `SkyPalette` (Task 4); `weatherAt`, `WeatherState` (Task 5).
- Produces (the single input to all rendering in Tasks 8–11):

```ts
interface SceneConfig { latitude?: number; weather?: WeatherState }
interface BodyState { elevationDeg: number; x: number; y: number; visible: boolean }
interface SceneState {
  date: Date
  sun: BodyState
  moon: BodyState & { phase: number; illumination: number }
  sky: SkyPalette
  starOpacity: number
  weather: WeatherState
  flags: {
    isNight: boolean
    isGoldenHour: boolean
    windowsLit: boolean
    firefliesActive: boolean
    birdsActive: boolean
  }
}
computeScene(date: Date, config?: SceneConfig): SceneState
```

`x`/`y` are screen fractions in [0, 1] (multiply by 1600/900 in SVG space); y = 0.78 is the horizon line.

- [ ] **Step 1: Write the failing test**

`src/core/scene.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { computeScene } from './scene'

const noonSummer = new Date(2026, 5, 21, 12, 0)
const midnightWinter = new Date(2026, 11, 21, 0, 0)

describe('computeScene', () => {
  it('at summer noon: sun visible and high, no stars, windows dark', () => {
    const s = computeScene(noonSummer)
    expect(s.sun.visible).toBe(true)
    expect(s.sun.elevationDeg).toBeGreaterThan(60)
    expect(s.starOpacity).toBe(0)
    expect(s.flags.windowsLit).toBe(false)
    expect(s.flags.isNight).toBe(false)
  })

  it('at winter midnight: sun gone, stars out, windows lit, night flag set', () => {
    const s = computeScene(midnightWinter)
    expect(s.sun.visible).toBe(false)
    expect(s.starOpacity).toBeGreaterThan(0.2)
    expect(s.flags.windowsLit).toBe(true)
    expect(s.flags.isNight).toBe(true)
  })

  it('keeps screen coordinates within [0, 1]', () => {
    for (let h = 0; h < 24; h++) {
      const s = computeScene(new Date(2026, 2, 15, h, 0))
      for (const body of [s.sun, s.moon]) {
        expect(body.x).toBeGreaterThanOrEqual(0)
        expect(body.x).toBeLessThanOrEqual(1)
        expect(body.y).toBeGreaterThanOrEqual(0)
        expect(body.y).toBeLessThanOrEqual(1)
      }
    }
  })

  it('sun moves left-to-right through the day', () => {
    const morning = computeScene(new Date(2026, 2, 15, 8, 0))
    const evening = computeScene(new Date(2026, 2, 15, 17, 0))
    expect(morning.sun.x).toBeLessThan(0.5)
    expect(evening.sun.x).toBeGreaterThan(0.5)
  })

  it('an injected weather override is used verbatim', () => {
    const weather = { cloudDensity: 1, rainIntensity: 1, storm: true }
    const s = computeScene(noonSummer, { weather })
    expect(s.weather).toEqual(weather)
  })

  it('heavy clouds dim the stars but never erase them completely at night', () => {
    const overcast = computeScene(midnightWinter, {
      weather: { cloudDensity: 1, rainIntensity: 0, storm: false },
    })
    const clear = computeScene(midnightWinter, {
      weather: { cloudDensity: 0, rainIntensity: 0, storm: false },
    })
    expect(overcast.starOpacity).toBeLessThan(clear.starOpacity)
    expect(overcast.starOpacity).toBeGreaterThan(0.1)
  })

  it('fireflies need a dark, rain-free sky', () => {
    const dry = computeScene(midnightWinter, {
      weather: { cloudDensity: 0.2, rainIntensity: 0, storm: false },
    })
    const wet = computeScene(midnightWinter, {
      weather: { cloudDensity: 1, rainIntensity: 0.8, storm: false },
    })
    expect(dry.flags.firefliesActive).toBe(true)
    expect(wet.flags.firefliesActive).toBe(false)
    expect(computeScene(noonSummer).flags.firefliesActive).toBe(false)
  })

  it('birds fly only in the morning daylight', () => {
    // 06:30 on the summer solstice: sun is up (~17°) but still under the 20°
    // "early morning" ceiling. By 07:00 it would already be past it.
    const morning = computeScene(new Date(2026, 5, 21, 6, 30))
    const evening = computeScene(new Date(2026, 5, 21, 18, 30))
    expect(morning.flags.birdsActive).toBe(true)
    expect(evening.flags.birdsActive).toBe(false)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/core/scene.test.ts`
Expected: FAIL — cannot resolve `./scene`.

- [ ] **Step 3: Write the implementation**

`src/core/scene.ts`:

```ts
import { moonState } from './moon'
import { clamp, skyPalette, type SkyPalette } from './palette'
import { clampLat, solarPosition } from './sun'
import { weatherAt, type WeatherState } from './weather'

export interface SceneConfig {
  latitude?: number
  weather?: WeatherState
}

export interface BodyState {
  elevationDeg: number
  x: number
  y: number
  visible: boolean
}

export interface SceneState {
  date: Date
  sun: BodyState
  moon: BodyState & { phase: number; illumination: number }
  sky: SkyPalette
  starOpacity: number
  weather: WeatherState
  flags: {
    isNight: boolean
    isGoldenHour: boolean
    windowsLit: boolean
    firefliesActive: boolean
    birdsActive: boolean
  }
}

export const DEFAULT_LATITUDE = 28
export const HORIZON_Y = 0.78

function toScreen(hourAngleDeg: number, elevationDeg: number) {
  return {
    x: clamp(0.5 + hourAngleDeg / 200, 0.03, 0.97),
    y: clamp(HORIZON_Y - (elevationDeg / 90) * 0.68, 0, 1),
  }
}

export function computeScene(date: Date, config: SceneConfig = {}): SceneState {
  const latitude = clampLat(config.latitude ?? DEFAULT_LATITUDE)
  const sun = solarPosition(date, latitude)
  const moon = moonState(date, latitude)
  const weather = config.weather ?? weatherAt(date)
  const sky = skyPalette(sun.elevationDeg)

  const darkness = clamp((-sun.elevationDeg - 3) / 9, 0, 1)
  const starOpacity = darkness * (1 - weather.cloudDensity * 0.7)

  return {
    date,
    sun: {
      elevationDeg: sun.elevationDeg,
      ...toScreen(sun.hourAngleDeg, sun.elevationDeg),
      visible: sun.elevationDeg > -10,
    },
    moon: {
      elevationDeg: moon.elevationDeg,
      ...toScreen(moon.hourAngleDeg, moon.elevationDeg),
      visible: moon.elevationDeg > -8,
      phase: moon.phase,
      illumination: moon.illumination,
    },
    sky,
    starOpacity,
    weather,
    flags: {
      isNight: sun.elevationDeg < -6,
      isGoldenHour: sun.elevationDeg > -4 && sun.elevationDeg < 8,
      windowsLit: sun.elevationDeg < 0,
      firefliesActive: sun.elevationDeg < -5 && weather.rainIntensity === 0,
      birdsActive:
        sun.elevationDeg > 0 && sun.elevationDeg < 20 && sun.hourAngleDeg < 0,
    },
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/core/scene.test.ts`
Expected: 8 passed. Also run the full suite (`npm test`) — everything still green.

- [ ] **Step 5: Commit**

```bash
git add src/core/scene.ts src/core/scene.test.ts
git commit -m "feat: computeScene composes sun, moon, palette and weather"
```

---

### Task 7: Time controller hook

**Files:**
- Create: `src/core/time.ts`
- Test: `src/core/time.test.tsx`

**Interfaces:**
- Consumes: React (`useState`/`useEffect`/`useMemo`/`useCallback`).
- Produces (used by Task 11):

```ts
type TimeMode = 'real' | 'scrub'
interface SceneTime {
  date: Date
  mode: TimeMode
  scrubMinutes: number          // 0..1439, minutes since local midnight
  playSpeed: number             // scene-minutes advanced per real second; 0 = paused
  setScrubMinutes: (m: number) => void
  setPlaySpeed: (s: number) => void
  toggleMode: () => void
}
useSceneTime(): SceneTime
```

- [ ] **Step 1: Write the failing test**

`src/core/time.test.tsx`:

```tsx
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSceneTime } from './time'

describe('useSceneTime', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 8, 9, 30, 0))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts in real mode at the current time', () => {
    const { result } = renderHook(() => useSceneTime())
    expect(result.current.mode).toBe('real')
    expect(result.current.date.getHours()).toBe(9)
    expect(result.current.date.getMinutes()).toBe(30)
  })

  it('ticks real time forward every 30 seconds', () => {
    const { result } = renderHook(() => useSceneTime())
    act(() => {
      vi.setSystemTime(new Date(2026, 6, 8, 9, 35, 0))
      vi.advanceTimersByTime(30_000)
    })
    expect(result.current.date.getMinutes()).toBe(35)
  })

  it('toggleMode enters scrub mode seeded at the current time', () => {
    const { result } = renderHook(() => useSceneTime())
    act(() => result.current.toggleMode())
    expect(result.current.mode).toBe('scrub')
    expect(result.current.scrubMinutes).toBe(9 * 60 + 30)
  })

  it('setScrubMinutes drives the reported date', () => {
    const { result } = renderHook(() => useSceneTime())
    act(() => result.current.toggleMode())
    act(() => result.current.setScrubMinutes(720))
    expect(result.current.date.getHours()).toBe(12)
    expect(result.current.date.getMinutes()).toBe(0)
  })

  it('playSpeed advances scrubbed time and wraps at midnight', () => {
    const { result } = renderHook(() => useSceneTime())
    act(() => result.current.toggleMode())
    act(() => result.current.setScrubMinutes(1435))
    act(() => result.current.setPlaySpeed(10))
    act(() => vi.advanceTimersByTime(1000))
    expect(result.current.scrubMinutes).toBe(5)
  })

  it('toggling back returns to (fresh) real time', () => {
    const { result } = renderHook(() => useSceneTime())
    act(() => result.current.toggleMode())
    act(() => result.current.setScrubMinutes(0))
    act(() => result.current.toggleMode())
    expect(result.current.mode).toBe('real')
    expect(result.current.date.getHours()).toBe(9)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/core/time.test.tsx`
Expected: FAIL — cannot resolve `./time`.

- [ ] **Step 3: Write the implementation**

`src/core/time.ts`:

```ts
import { useCallback, useEffect, useMemo, useState } from 'react'

export type TimeMode = 'real' | 'scrub'

export interface SceneTime {
  date: Date
  mode: TimeMode
  scrubMinutes: number
  playSpeed: number
  setScrubMinutes: (m: number) => void
  setPlaySpeed: (s: number) => void
  toggleMode: () => void
}

const REAL_TICK_MS = 30_000
const MINUTES_PER_DAY = 1440

export function useSceneTime(): SceneTime {
  const [now, setNow] = useState(() => new Date())
  const [mode, setMode] = useState<TimeMode>('real')
  const [scrubMinutes, setScrubMinutes] = useState(720)
  const [playSpeed, setPlaySpeed] = useState(0)

  useEffect(() => {
    if (mode !== 'real') return
    const id = setInterval(() => setNow(new Date()), REAL_TICK_MS)
    return () => clearInterval(id)
  }, [mode])

  useEffect(() => {
    if (mode !== 'scrub' || playSpeed === 0) return
    const id = setInterval(
      () =>
        setScrubMinutes(
          (m) => (m + playSpeed + MINUTES_PER_DAY) % MINUTES_PER_DAY,
        ),
      1000,
    )
    return () => clearInterval(id)
  }, [mode, playSpeed])

  const toggleMode = useCallback(() => {
    setMode((prev) => {
      if (prev === 'real') {
        const d = new Date()
        setScrubMinutes(d.getHours() * 60 + d.getMinutes())
        return 'scrub'
      }
      setNow(new Date())
      return 'real'
    })
  }, [])

  // Scrubbing overrides only the time of day; the calendar date stays real,
  // so seasons and moon phase remain today's.
  const date = useMemo(() => {
    if (mode === 'real') return now
    const d = new Date(now)
    d.setHours(Math.floor(scrubMinutes / 60), Math.floor(scrubMinutes % 60), 0, 0)
    return d
  }, [mode, now, scrubMinutes])

  return { date, mode, scrubMinutes, playSpeed, setScrubMinutes, setPlaySpeed, toggleMode }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/core/time.test.tsx`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add src/core/time.ts src/core/time.test.tsx
git commit -m "feat: useSceneTime hook with real clock and scrub mode"
```

---

### Task 8: Celestial layers — Sky, Stars, Sun, Moon

**Files:**
- Create: `src/layers/Sky.tsx`, `src/layers/Stars.tsx`, `src/layers/Sun.tsx`, `src/layers/Moon.tsx`
- Test: `src/layers/celestial.test.tsx`

**Interfaces:**
- Consumes: `SkyPalette`, `lerpHex`, `clamp` (Task 4); `mulberry32` (Task 5); `SceneState` type (Task 6).
- Produces (rendered by Task 11 inside the root `<svg>`):
  - `Sky({ palette: SkyPalette })`
  - `Stars({ opacity: number })` — `data-testid="stars"`, returns null when `opacity <= 0.01`
  - `ShootingStar({ active: boolean })` — exported from `Stars.tsx`, `data-testid="shooting-star"`
  - `Sun({ sun: SceneState['sun'] })` — `data-testid="sun"`, null when not visible
  - `Moon({ moon: SceneState['moon'], skyTop: string })` — `data-testid="moon"`, null when not visible or new
- CSS classes referenced (defined in Task 11): `rtl-twinkle`, `rtl-shooting-star`.

- [ ] **Step 1: Write the failing test**

`src/layers/celestial.test.tsx`:

Queries must be scoped to each render's own container — RTL's returned queries
bind to `document.body`, so with multiple `render()` calls in one test they
would see earlier renders' DOM.

```tsx
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { Moon } from './Moon'
import { Sky } from './Sky'
import { ShootingStar, Stars } from './Stars'
import { Sun } from './Sun'

const inSvg = (el: ReactElement) => render(<svg>{el}</svg>).container

const byTestId = (root: HTMLElement, id: string) =>
  root.querySelector(`[data-testid="${id}"]`)

const palette = {
  top: '#02030a',
  mid: '#070d1f',
  horizon: '#0d1428',
  ambient: '#1b2440',
  lightIntensity: 0.05,
}

describe('Sky', () => {
  it('renders a full-canvas gradient rect', () => {
    const container = inSvg(<Sky palette={palette} />)
    const rect = container.querySelector('rect')
    expect(rect?.getAttribute('fill')).toContain('url(')
    expect(container.querySelectorAll('stop').length).toBe(3)
  })
})

describe('Stars', () => {
  it('hides completely in daylight', () => {
    expect(byTestId(inSvg(<Stars opacity={0} />), 'stars')).toBeNull()
  })

  it('renders many twinkling stars at night', () => {
    const stars = byTestId(inSvg(<Stars opacity={0.9} />), 'stars')
    expect(stars!.querySelectorAll('circle').length).toBeGreaterThan(80)
  })

  it('shooting star only appears when active', () => {
    expect(byTestId(inSvg(<ShootingStar active={false} />), 'shooting-star')).toBeNull()
    expect(byTestId(inSvg(<ShootingStar active={true} />), 'shooting-star')).toBeTruthy()
  })
})

describe('Sun', () => {
  it('renders core and glow when visible, nothing when set', () => {
    const up = { elevationDeg: 45, x: 0.5, y: 0.3, visible: true }
    const down = { elevationDeg: -20, x: 0.5, y: 0.95, visible: false }
    expect(byTestId(inSvg(<Sun sun={up} />), 'sun')!.querySelectorAll('circle').length).toBe(2)
    expect(byTestId(inSvg(<Sun sun={down} />), 'sun')).toBeNull()
  })
})

describe('Moon', () => {
  const base = { elevationDeg: 40, x: 0.4, y: 0.3, visible: true }

  it('renders when up and lit, hides when below horizon or new', () => {
    const full = { ...base, phase: 0.5, illumination: 1 }
    expect(byTestId(inSvg(<Moon moon={full} skyTop="#02030a" />), 'moon')).toBeTruthy()
    const newMoon = { ...base, phase: 0.001, illumination: 0.001 }
    expect(byTestId(inSvg(<Moon moon={newMoon} skyTop="#02030a" />), 'moon')).toBeNull()
    const setMoon = { ...base, visible: false, phase: 0.5, illumination: 1 }
    expect(byTestId(inSvg(<Moon moon={setMoon} skyTop="#02030a" />), 'moon')).toBeNull()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/layers/celestial.test.tsx`
Expected: FAIL — cannot resolve the layer modules.

- [ ] **Step 3: Write the implementations**

`src/layers/Sky.tsx`:

```tsx
import type { SkyPalette } from '../core/palette'

export function Sky({ palette }: { palette: SkyPalette }) {
  return (
    <>
      <defs>
        <linearGradient id="rtl-sky-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.top} />
          <stop offset="55%" stopColor={palette.mid} />
          <stop offset="100%" stopColor={palette.horizon} />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#rtl-sky-grad)" />
    </>
  )
}
```

`src/layers/Stars.tsx`:

```tsx
import { mulberry32 } from '../core/prng'

const rng = mulberry32(1234)
const STARS = Array.from({ length: 120 }, () => ({
  x: rng() * 1600,
  y: rng() * 520,
  r: 0.4 + rng() * 1.2,
  delay: rng() * 4,
}))

export function Stars({ opacity }: { opacity: number }) {
  if (opacity <= 0.01) return null
  return (
    <g opacity={opacity} data-testid="stars">
      {STARS.map((s, i) => (
        <circle
          key={i}
          cx={s.x}
          cy={s.y}
          r={s.r}
          fill="#ffffff"
          className="rtl-twinkle"
          style={{ animationDelay: `${s.delay}s` }}
        />
      ))}
    </g>
  )
}

export function ShootingStar({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <g className="rtl-shooting-star" data-testid="shooting-star">
      <line
        x1="0"
        y1="0"
        x2="90"
        y2="30"
        stroke="#ffffff"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </g>
  )
}
```

`src/layers/Sun.tsx`:

```tsx
import { clamp, lerpHex } from '../core/palette'
import type { SceneState } from '../core/scene'

export function Sun({ sun }: { sun: SceneState['sun'] }) {
  if (!sun.visible) return null
  const cx = sun.x * 1600
  const cy = sun.y * 900
  // Lower sun = warmer and slightly larger.
  const warmth = clamp(1 - sun.elevationDeg / 25, 0, 1)
  const core = lerpHex('#fff3b0', '#ffb347', warmth)
  const r = 38 + warmth * 14
  return (
    <g data-testid="sun">
      <defs>
        <radialGradient id="rtl-sun-glow">
          <stop offset="0%" stopColor={core} stopOpacity="0.85" />
          <stop offset="100%" stopColor={core} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r * 3.2} fill="url(#rtl-sun-glow)" />
      <circle cx={cx} cy={cy} r={r} fill={core} />
    </g>
  )
}
```

`src/layers/Moon.tsx`:

```tsx
import type { SceneState } from '../core/scene'

export function Moon({
  moon,
  skyTop,
}: {
  moon: SceneState['moon']
  skyTop: string
}) {
  if (!moon.visible || moon.illumination < 0.02) return null
  const cx = moon.x * 1600
  const cy = moon.y * 900
  const r = 34
  // A sky-colored shadow disc slides off the moon as illumination grows:
  // covering it at new moon, fully clear of it at full moon. Waxing and
  // waning shadows retreat to opposite sides.
  const direction = moon.phase < 0.5 ? -1 : 1
  const offset = direction * moon.illumination * 2.2 * r
  return (
    <g data-testid="moon">
      <circle cx={cx} cy={cy} r={r * 2.2} fill="#dfe7f7" opacity={0.1} />
      <circle cx={cx} cy={cy} r={r} fill="#e8ecf5" />
      <circle cx={cx + offset} cy={cy} r={r} fill={skyTop} opacity={0.94} />
    </g>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/layers/celestial.test.tsx`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add src/layers
git commit -m "feat: sky, stars, sun and moon layers"
```

---

### Task 9: Terrain layers — Mountains, Trees, House, Clouds

**Files:**
- Create: `src/layers/Mountains.tsx`, `src/layers/Trees.tsx`, `src/layers/House.tsx`, `src/layers/Clouds.tsx`
- Test: `src/layers/terrain.test.tsx`

**Interfaces:**
- Consumes: `shadeHex`, `lerpHex` (Task 4); `mulberry32` (Task 5).
- Produces (rendered by Task 11):
  - `Mountains({ lightIntensity: number, ambient: string })` — `data-testid="mountains"`, 3 silhouette paths, darker at night, tinted by ambient light.
  - `Trees({ lightIntensity: number })` — `data-testid="trees"`
  - `House({ windowsLit: boolean, lightIntensity: number, campfire: boolean })` — `data-testid="house"`, campfire group `data-testid="campfire"`
  - `Clouds({ density: number, lightIntensity: number })` — `data-testid="clouds"`, null at zero density, cloud count scales with density.
- CSS classes referenced (defined in Task 11): `rtl-drift`, `rtl-flicker`, `rtl-window`.

- [ ] **Step 1: Write the failing test**

`src/layers/terrain.test.tsx`:

Queries are scoped to each render's own container (RTL's returned queries bind
to `document.body` and would see earlier renders within the same test).

```tsx
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { Clouds } from './Clouds'
import { House } from './House'
import { Mountains } from './Mountains'
import { Trees } from './Trees'

const inSvg = (el: ReactElement) => render(<svg>{el}</svg>).container

const byTestId = (root: HTMLElement, id: string) =>
  root.querySelector(`[data-testid="${id}"]`)

describe('Mountains', () => {
  it('renders three silhouette layers', () => {
    const mountains = byTestId(inSvg(<Mountains lightIntensity={1} ambient="#ffffff" />), 'mountains')
    expect(mountains!.querySelectorAll('path').length).toBe(3)
  })

  it('is darker at night than at noon', () => {
    const day = byTestId(inSvg(<Mountains lightIntensity={1} ambient="#ffffff" />), 'mountains')!
      .querySelector('path')!
      .getAttribute('fill')!
    const night = byTestId(inSvg(<Mountains lightIntensity={0.05} ambient="#1b2440" />), 'mountains')!
      .querySelector('path')!
      .getAttribute('fill')!
    const lum = (hex: string) =>
      parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16)
    expect(lum(night)).toBeLessThan(lum(day))
  })
})

describe('Trees', () => {
  it('renders a stand of pines', () => {
    const trees = byTestId(inSvg(<Trees lightIntensity={1} />), 'trees')
    expect(trees!.querySelectorAll('polygon').length).toBeGreaterThan(5)
  })
})

describe('House', () => {
  it('windows glow when lit and dim in daylight', () => {
    const lit = byTestId(inSvg(<House windowsLit={true} lightIntensity={0.05} campfire={false} />), 'house')
    expect(Number(lit!.querySelector('.rtl-window')!.getAttribute('opacity'))).toBeGreaterThan(0.5)
    const day = byTestId(inSvg(<House windowsLit={false} lightIntensity={1} campfire={false} />), 'house')
    expect(Number(day!.querySelector('.rtl-window')!.getAttribute('opacity'))).toBeLessThan(0.2)
  })

  it('campfire appears only when requested', () => {
    expect(
      byTestId(inSvg(<House windowsLit={true} lightIntensity={0.05} campfire={true} />), 'campfire'),
    ).toBeTruthy()
    expect(
      byTestId(inSvg(<House windowsLit={true} lightIntensity={0.05} campfire={false} />), 'campfire'),
    ).toBeNull()
  })
})

describe('Clouds', () => {
  it('renders nothing in a perfectly clear sky', () => {
    expect(byTestId(inSvg(<Clouds density={0} lightIntensity={1} />), 'clouds')).toBeNull()
  })

  it('renders more clouds as density grows', () => {
    const few = byTestId(inSvg(<Clouds density={0.3} lightIntensity={1} />), 'clouds')!
      .querySelectorAll('.rtl-drift').length
    const many = byTestId(inSvg(<Clouds density={1} lightIntensity={1} />), 'clouds')!
      .querySelectorAll('.rtl-drift').length
    expect(many).toBeGreaterThan(few)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/layers/terrain.test.tsx`
Expected: FAIL — cannot resolve the layer modules.

- [ ] **Step 3: Write the implementations**

`src/layers/Mountains.tsx`:

```tsx
import { lerpHex, shadeHex } from '../core/palette'

const FAR =
  'M0 560 L200 430 L380 520 L560 400 L760 540 L980 420 L1200 530 L1400 440 L1600 540 L1600 900 L0 900 Z'
const MID =
  'M0 640 L180 500 L400 620 L620 470 L840 630 L1060 500 L1300 640 L1600 520 L1600 900 L0 900 Z'
const NEAR =
  'M0 760 L260 600 L520 740 L800 580 L1100 750 L1380 640 L1600 730 L1600 900 L0 900 Z'

export function Mountains({
  lightIntensity,
  ambient,
}: {
  lightIntensity: number
  ambient: string
}) {
  const tint = (base: string, floor: number, range: number) =>
    shadeHex(lerpHex(base, ambient, 0.3), floor + range * lightIntensity)
  return (
    <g data-testid="mountains">
      <path d={FAR} fill={tint('#6f8fb5', 0.15, 0.8)} />
      <path d={MID} fill={tint('#4a6a8f', 0.12, 0.75)} />
      <path d={NEAR} fill={tint('#2e4a66', 0.1, 0.7)} />
    </g>
  )
}
```

`src/layers/Trees.tsx`:

```tsx
import { shadeHex } from '../core/palette'

const TREES = [
  { x: 120, y: 820, s: 1 },
  { x: 200, y: 840, s: 1.3 },
  { x: 320, y: 830, s: 0.9 },
  { x: 420, y: 855, s: 1.1 },
  { x: 1180, y: 835, s: 1.2 },
  { x: 1290, y: 850, s: 1 },
  { x: 1420, y: 830, s: 1.4 },
  { x: 1520, y: 855, s: 0.95 },
]

function Pine({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <polygon points="0,-46 14,0 -14,0" />
      <polygon points="0,-60 11,-24 -11,-24" />
      <rect x="-2.5" y="0" width="5" height="10" />
    </g>
  )
}

export function Trees({ lightIntensity }: { lightIntensity: number }) {
  const fill = shadeHex('#1d3a2a', 0.15 + 0.7 * lightIntensity)
  return (
    <g data-testid="trees" fill={fill}>
      {TREES.map((t, i) => (
        <Pine key={i} {...t} />
      ))}
    </g>
  )
}
```

`src/layers/House.tsx`:

```tsx
import { shadeHex } from '../core/palette'

export function House({
  windowsLit,
  lightIntensity,
  campfire,
}: {
  windowsLit: boolean
  lightIntensity: number
  campfire: boolean
}) {
  const body = shadeHex('#4a3b33', 0.2 + 0.7 * lightIntensity)
  const roof = shadeHex('#2c231e', 0.2 + 0.7 * lightIntensity)
  const windowOpacity = windowsLit ? 0.95 : 0.08
  return (
    <g data-testid="house" transform="translate(820 770)">
      <rect x="0" y="0" width="120" height="70" fill={body} />
      <polygon points="-10,0 60,-48 130,0" fill={roof} />
      <rect x="18" y="22" width="22" height="22" fill="#ffd27a" className="rtl-window" opacity={windowOpacity} />
      <rect x="78" y="22" width="22" height="22" fill="#ffd27a" className="rtl-window" opacity={windowOpacity} />
      {campfire && (
        <g transform="translate(180 62)" data-testid="campfire">
          <circle r="26" fill="#ff9d3c" opacity="0.25" className="rtl-flicker" />
          <circle r="9" fill="#ffb347" className="rtl-flicker" />
          <rect x="-14" y="8" width="28" height="4" rx="2" fill="#3a2a1c" />
        </g>
      )}
    </g>
  )
}
```

`src/layers/Clouds.tsx`:

```tsx
import { shadeHex } from '../core/palette'
import { mulberry32 } from '../core/prng'

const rng = mulberry32(77)
const CLOUDS = Array.from({ length: 8 }, () => ({
  y: 60 + rng() * 260,
  scale: 0.7 + rng() * 0.9,
  duration: 70 + rng() * 80,
  delay: -rng() * 120, // negative delay: clouds start scattered mid-sky
}))

function CloudShape() {
  return (
    <g>
      <ellipse cx="0" cy="0" rx="90" ry="28" />
      <ellipse cx="-55" cy="10" rx="55" ry="20" />
      <ellipse cx="60" cy="8" rx="60" ry="22" />
      <ellipse cx="10" cy="-18" rx="50" ry="22" />
    </g>
  )
}

export function Clouds({
  density,
  lightIntensity,
}: {
  density: number
  lightIntensity: number
}) {
  const count = Math.round(density * CLOUDS.length)
  if (count === 0) return null
  const fill = shadeHex('#ffffff', 0.25 + 0.75 * lightIntensity)
  return (
    <g data-testid="clouds" fill={fill} opacity={0.5 + density * 0.4}>
      {CLOUDS.slice(0, count).map((c, i) => (
        <g
          key={i}
          className="rtl-drift"
          style={{ animationDuration: `${c.duration}s`, animationDelay: `${c.delay}s` }}
        >
          <g transform={`translate(0 ${c.y}) scale(${c.scale})`}>
            <CloudShape />
          </g>
        </g>
      ))}
    </g>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/layers/terrain.test.tsx`
Expected: 7 passed.

- [ ] **Step 5: Commit**

```bash
git add src/layers
git commit -m "feat: mountains, trees, house and clouds layers"
```

---

### Task 10: Ambient life and weather layers

**Files:**
- Create: `src/layers/Ambient.tsx`, `src/layers/WeatherLayer.tsx`
- Test: `src/layers/ambient.test.tsx`

**Interfaces:**
- Consumes: `mulberry32` (Task 5); `WeatherState` (Task 5).
- Produces (rendered by Task 11):
  - `Birds({ active: boolean })` — `data-testid="birds"`, null when inactive.
  - `Fireflies({ active: boolean })` — `data-testid="fireflies"`, null when inactive.
  - `WeatherLayer({ weather: WeatherState })` — `data-testid="weather"`; rain line count scales with `rainIntensity`; lightning rect only during storms.
- CSS classes referenced (defined in Task 11): `rtl-fly`, `rtl-firefly`, `rtl-rain`, `rtl-lightning`.

- [ ] **Step 1: Write the failing test**

`src/layers/ambient.test.tsx`:

Queries are scoped to each render's own container (RTL's returned queries bind
to `document.body` and would see earlier renders within the same test).

```tsx
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { Birds, Fireflies } from './Ambient'
import { WeatherLayer } from './WeatherLayer'

const inSvg = (el: ReactElement) => render(<svg>{el}</svg>).container

const byTestId = (root: HTMLElement, id: string) =>
  root.querySelector(`[data-testid="${id}"]`)

describe('Birds', () => {
  it('fly only when active', () => {
    expect(byTestId(inSvg(<Birds active={false} />), 'birds')).toBeNull()
    const birds = byTestId(inSvg(<Birds active={true} />), 'birds')
    expect(birds!.querySelectorAll('.rtl-fly').length).toBe(3)
  })
})

describe('Fireflies', () => {
  it('glow only when active', () => {
    expect(byTestId(inSvg(<Fireflies active={false} />), 'fireflies')).toBeNull()
    const flies = byTestId(inSvg(<Fireflies active={true} />), 'fireflies')
    expect(flies!.querySelectorAll('.rtl-firefly').length).toBe(15)
  })
})

describe('WeatherLayer', () => {
  it('renders no rain when dry', () => {
    const weather = byTestId(
      inSvg(<WeatherLayer weather={{ cloudDensity: 0.4, rainIntensity: 0, storm: false }} />),
      'weather',
    )
    expect(weather!.querySelectorAll('.rtl-rain').length).toBe(0)
  })

  it('rain drop count scales with intensity', () => {
    const light = byTestId(
      inSvg(<WeatherLayer weather={{ cloudDensity: 0.9, rainIntensity: 0.3, storm: false }} />),
      'weather',
    )!.querySelectorAll('.rtl-rain').length
    const heavy = byTestId(
      inSvg(<WeatherLayer weather={{ cloudDensity: 1, rainIntensity: 1, storm: false }} />),
      'weather',
    )!.querySelectorAll('.rtl-rain').length
    expect(light).toBeGreaterThan(0)
    expect(heavy).toBeGreaterThan(light)
  })

  it('lightning flashes only in storms', () => {
    expect(
      byTestId(
        inSvg(<WeatherLayer weather={{ cloudDensity: 1, rainIntensity: 1, storm: true }} />),
        'weather',
      )!.querySelectorAll('.rtl-lightning').length,
    ).toBe(1)
    expect(
      byTestId(
        inSvg(<WeatherLayer weather={{ cloudDensity: 1, rainIntensity: 1, storm: false }} />),
        'weather',
      )!.querySelectorAll('.rtl-lightning').length,
    ).toBe(0)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/layers/ambient.test.tsx`
Expected: FAIL — cannot resolve the layer modules.

- [ ] **Step 3: Write the implementations**

`src/layers/Ambient.tsx`:

```tsx
import { mulberry32 } from '../core/prng'

export function Birds({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <g data-testid="birds" stroke="#22262e" strokeWidth="3" fill="none" strokeLinecap="round">
      {[0, 1, 2].map((i) => (
        <g
          key={i}
          className="rtl-fly"
          style={{ animationDelay: `${i * 7}s`, animationDuration: `${34 + i * 6}s` }}
        >
          <g transform={`translate(0 ${140 + i * 55})`}>
            <path d="M0 0 Q7 -8 14 0 Q21 -8 28 0" />
          </g>
        </g>
      ))}
    </g>
  )
}

const rng = mulberry32(555)
const FLIES = Array.from({ length: 15 }, () => ({
  x: 200 + rng() * 1200,
  y: 700 + rng() * 150,
  delay: rng() * 6,
  duration: 4 + rng() * 5,
}))

export function Fireflies({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <g data-testid="fireflies">
      {FLIES.map((f, i) => (
        <circle
          key={i}
          cx={f.x}
          cy={f.y}
          r="2.4"
          fill="#d9f76c"
          className="rtl-firefly"
          style={{ animationDelay: `${f.delay}s`, animationDuration: `${f.duration}s` }}
        />
      ))}
    </g>
  )
}
```

`src/layers/WeatherLayer.tsx`:

```tsx
import { mulberry32 } from '../core/prng'
import type { WeatherState } from '../core/weather'

const rng = mulberry32(999)
const DROPS = Array.from({ length: 70 }, () => ({
  x: rng() * 1600,
  delay: rng(),
  duration: 0.5 + rng() * 0.4,
}))

export function WeatherLayer({ weather }: { weather: WeatherState }) {
  const count = Math.round(weather.rainIntensity * DROPS.length)
  return (
    <g data-testid="weather">
      {count > 0 && (
        <g stroke="#9fb6d8" strokeWidth="2" opacity="0.55">
          {DROPS.slice(0, count).map((d, i) => (
            <line
              key={i}
              x1={d.x}
              y1="-40"
              x2={d.x - 14}
              y2="0"
              className="rtl-rain"
              style={{ animationDelay: `${d.delay}s`, animationDuration: `${d.duration}s` }}
            />
          ))}
        </g>
      )}
      {weather.storm && (
        <rect width="1600" height="900" fill="#ffffff" className="rtl-lightning" pointerEvents="none" />
      )}
    </g>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/layers/ambient.test.tsx`
Expected: 5 passed.

- [ ] **Step 5: Commit**

```bash
git add src/layers
git commit -m "feat: birds, fireflies and rain/lightning weather layer"
```

---

### Task 11: Root component, scrubber, CSS, app integration

**Files:**
- Create: `src/RealTimeLandscape.tsx`, `src/layers/Scrubber.tsx`
- Modify: `src/App.tsx`, `src/index.css`
- Delete: `src/sanity.test.ts`
- Test: `src/RealTimeLandscape.test.tsx`

**Interfaces:**
- Consumes: everything above — `useSceneTime` (Task 7), `computeScene` (Task 6), all layers (Tasks 8–10).
- Produces: the public API —

```tsx
interface RealTimeLandscapeProps {
  latitude?: number          // default 28
  weather?: WeatherState     // optional external override
  className?: string
  style?: CSSProperties
}
function RealTimeLandscape(props: RealTimeLandscapeProps): JSX.Element
```

Pressing `T` toggles the scrubber overlay (`data-testid="scrubber"`).

- [ ] **Step 1: Write the failing test**

`src/RealTimeLandscape.test.tsx`:

```tsx
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RealTimeLandscape } from './RealTimeLandscape'

describe('RealTimeLandscape', () => {
  it('renders the scene svg with no scrubber by default', () => {
    const { container } = render(<RealTimeLandscape />)
    expect(container.querySelector('svg')).toBeTruthy()
    expect(screen.queryByTestId('scrubber')).toBeNull()
  })

  it('T toggles the scrubber, and scrubbing drives the scene', () => {
    render(<RealTimeLandscape />)
    fireEvent.keyDown(window, { key: 't' })
    const scrubber = screen.getByTestId('scrubber')
    expect(scrubber).toBeTruthy()

    const slider = scrubber.querySelector('input[type="range"]')!
    // Scrub to noon: the sun must be up.
    fireEvent.change(slider, { target: { value: '720' } })
    expect(screen.getByTestId('sun')).toBeTruthy()
    // Scrub to midnight: stars come out, sun goes away.
    fireEvent.change(slider, { target: { value: '0' } })
    expect(screen.queryByTestId('sun')).toBeNull()
    expect(screen.getByTestId('stars')).toBeTruthy()

    fireEvent.keyDown(window, { key: 'T' })
    expect(screen.queryByTestId('scrubber')).toBeNull()
  })

  it('honors an injected weather override', () => {
    render(
      <RealTimeLandscape weather={{ cloudDensity: 1, rainIntensity: 1, storm: true }} />,
    )
    const weather = screen.getByTestId('weather')
    expect(weather.querySelectorAll('.rtl-rain').length).toBeGreaterThan(0)
    expect(weather.querySelectorAll('.rtl-lightning').length).toBe(1)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/RealTimeLandscape.test.tsx`
Expected: FAIL — cannot resolve `./RealTimeLandscape`.

- [ ] **Step 3: Write the scrubber and root component**

`src/layers/Scrubber.tsx`:

```tsx
export function Scrubber({
  minutes,
  playSpeed,
  onMinutes,
  onSpeed,
}: {
  minutes: number
  playSpeed: number
  onMinutes: (m: number) => void
  onSpeed: (s: number) => void
}) {
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0')
  const mm = String(Math.floor(minutes % 60)).padStart(2, '0')
  return (
    <div className="rtl-scrubber" data-testid="scrubber">
      <span className="rtl-clock">
        {hh}:{mm}
      </span>
      <input
        type="range"
        min={0}
        max={1439}
        value={Math.floor(minutes)}
        onChange={(e) => onMinutes(Number(e.target.value))}
        aria-label="Time of day"
      />
      <select
        value={playSpeed}
        onChange={(e) => onSpeed(Number(e.target.value))}
        aria-label="Play speed"
      >
        <option value={0}>Paused</option>
        <option value={2}>2 min/s</option>
        <option value={10}>10 min/s</option>
        <option value={30}>30 min/s</option>
      </select>
    </div>
  )
}
```

`src/RealTimeLandscape.tsx`:

```tsx
import { useEffect, useMemo, type CSSProperties } from 'react'
import { computeScene } from './core/scene'
import { useSceneTime } from './core/time'
import type { WeatherState } from './core/weather'
import { Birds, Fireflies } from './layers/Ambient'
import { Clouds } from './layers/Clouds'
import { House } from './layers/House'
import { Moon } from './layers/Moon'
import { Mountains } from './layers/Mountains'
import { Scrubber } from './layers/Scrubber'
import { Sky } from './layers/Sky'
import { ShootingStar, Stars } from './layers/Stars'
import { Sun } from './layers/Sun'
import { Trees } from './layers/Trees'
import { WeatherLayer } from './layers/WeatherLayer'

export interface RealTimeLandscapeProps {
  latitude?: number
  weather?: WeatherState
  className?: string
  style?: CSSProperties
}

export function RealTimeLandscape({
  latitude = 28,
  weather,
  className,
  style,
}: RealTimeLandscapeProps) {
  const time = useSceneTime()
  const { toggleMode } = time

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 't' || e.key === 'T') toggleMode()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleMode])

  const scene = useMemo(
    () => computeScene(time.date, { latitude, weather }),
    [time.date, latitude, weather],
  )

  return (
    <div className={className ? `rtl-root ${className}` : 'rtl-root'} style={style}>
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Landscape reflecting the current time of day"
      >
        <Sky palette={scene.sky} />
        <Stars opacity={scene.starOpacity} />
        <ShootingStar active={scene.flags.isNight} />
        <Moon moon={scene.moon} skyTop={scene.sky.top} />
        <Sun sun={scene.sun} />
        <Mountains lightIntensity={scene.sky.lightIntensity} ambient={scene.sky.ambient} />
        <Trees lightIntensity={scene.sky.lightIntensity} />
        <House
          windowsLit={scene.flags.windowsLit}
          lightIntensity={scene.sky.lightIntensity}
          campfire={scene.flags.firefliesActive}
        />
        <Birds active={scene.flags.birdsActive} />
        <Fireflies active={scene.flags.firefliesActive} />
        <Clouds density={scene.weather.cloudDensity} lightIntensity={scene.sky.lightIntensity} />
        <WeatherLayer weather={scene.weather} />
      </svg>
      {time.mode === 'scrub' && (
        <Scrubber
          minutes={time.scrubMinutes}
          playSpeed={time.playSpeed}
          onMinutes={time.setScrubMinutes}
          onSpeed={time.setPlaySpeed}
        />
      )}
    </div>
  )
}
```

- [ ] **Step 4: Replace App and fill in the scene CSS**

`src/App.tsx`:

```tsx
import { RealTimeLandscape } from './RealTimeLandscape'

export default function App() {
  return <RealTimeLandscape style={{ position: 'fixed', inset: 0 }} />
}
```

Replace `src/index.css` with:

```css
html,
body,
#root {
  height: 100%;
  margin: 0;
}

.rtl-root {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #02030a;
}

.rtl-root svg {
  display: block;
  width: 100%;
  height: 100%;
}

/* --- continuous ambient motion ------------------------------------- */

@keyframes rtl-twinkle-kf {
  from { opacity: 0.25; }
  to { opacity: 1; }
}
.rtl-twinkle {
  animation: rtl-twinkle-kf 3.5s ease-in-out infinite alternate;
}

@keyframes rtl-drift-kf {
  from { transform: translateX(-260px); }
  to { transform: translateX(1860px); }
}
.rtl-drift {
  animation: rtl-drift-kf 90s linear infinite;
}

@keyframes rtl-flicker-kf {
  0%, 100% { opacity: 1; }
  45% { opacity: 0.72; }
  60% { opacity: 0.9; }
  80% { opacity: 0.65; }
}
.rtl-flicker {
  animation: rtl-flicker-kf 1.6s ease-in-out infinite;
}

@keyframes rtl-fly-kf {
  from { transform: translateX(-60px); }
  to { transform: translateX(1700px); }
}
.rtl-fly {
  animation: rtl-fly-kf 40s linear infinite;
}

@keyframes rtl-firefly-kf {
  0%, 100% { opacity: 0; transform: translate(0, 0); }
  40% { opacity: 0.9; }
  60% { opacity: 0.5; transform: translate(14px, -12px); }
  80% { opacity: 0.85; }
}
.rtl-firefly {
  animation: rtl-firefly-kf 6s ease-in-out infinite;
}

@keyframes rtl-rain-kf {
  from { transform: translateY(0); }
  to { transform: translateY(960px); }
}
.rtl-rain {
  animation: rtl-rain-kf 0.7s linear infinite;
}

@keyframes rtl-lightning-kf {
  0%, 96.5%, 98.5%, 100% { opacity: 0; }
  97% { opacity: 0.55; }
  98% { opacity: 0.18; }
}
.rtl-lightning {
  animation: rtl-lightning-kf 9s linear infinite;
}

@keyframes rtl-shoot-kf {
  0%, 92% { opacity: 0; transform: translate(1250px, 70px); }
  94% { opacity: 1; }
  100% { opacity: 0; transform: translate(350px, 380px); }
}
.rtl-shooting-star {
  animation: rtl-shoot-kf 23s linear infinite;
}

.rtl-window {
  transition: opacity 2s ease;
}

/* --- dev scrubber ---------------------------------------------------- */

.rtl-scrubber {
  position: absolute;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 10px 16px;
  border-radius: 999px;
  background: rgba(10, 14, 24, 0.55);
  backdrop-filter: blur(8px);
  color: #e8ecf5;
  font: 13px/1 system-ui, sans-serif;
}

.rtl-scrubber input[type='range'] {
  width: 280px;
}

.rtl-scrubber select {
  background: rgba(10, 14, 24, 0.7);
  color: #e8ecf5;
  border: 1px solid rgba(232, 236, 245, 0.25);
  border-radius: 6px;
  padding: 3px 6px;
}

.rtl-clock {
  font-variant-numeric: tabular-nums;
  min-width: 42px;
}

/* --- accessibility --------------------------------------------------- */

@media (prefers-reduced-motion: reduce) {
  .rtl-twinkle,
  .rtl-drift,
  .rtl-flicker,
  .rtl-fly,
  .rtl-firefly,
  .rtl-rain,
  .rtl-lightning,
  .rtl-shooting-star {
    animation: none;
  }
}
```

Delete the temporary sanity test:

```bash
rm src/sanity.test.ts
```

- [ ] **Step 5: Run the integration test, the full suite, and the build**

Run: `npx vitest run src/RealTimeLandscape.test.tsx`
Expected: 3 passed.
Run: `npm test`
Expected: all test files pass (sun, moon, palette, weather, scene, time, celestial, terrain, ambient, RealTimeLandscape).
Run: `npm run build`
Expected: clean tsc + Vite build.

- [ ] **Step 6: Visual verification**

Start the dev server (`npm run dev`), open the page, and confirm:
1. The scene renders for the current real time.
2. Press `T` — the scrubber appears; drag through 24h and watch: dawn colors → sunrise → day → golden hour → sunset → dusk → stars/moon → back to dawn. No color jumps.
3. Set play speed to 30 min/s and watch a full smooth cycle.
4. Press `T` again — back to real time, scrubber hidden.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: RealTimeLandscape root component with hidden scrubber"
```
