# Visual Audit and Art-Direction Roadmap

**Date:** 2026-07-12  
**Scope:** `RealTimeLandscape` rendering, composition, lighting, motion, responsiveness, and visual quality

## Executive summary

The project has a strong technical foundation: deterministic scene computation, real solar/lunar state, coherent elevation-driven palettes, weather, accessible motion controls, and a clean layer architecture. The main gap is not more features. It is **art direction and shape language**.

The current render reads as functional vector clip art rather than a authored landscape because most natural forms are regular geometric primitives, depth is represented by only a few broad value bands, and the scene has no dominant focal hierarchy. The highest-value improvement is a focused scenic art pass:

1. Redesign the composition around a clear **sun → reflection → cabin** visual path.
2. Replace repeated triangular terrain and pill-shaped clouds with asymmetric, organic silhouettes.
3. Create stronger atmospheric depth through progressively lower contrast, cooler color, and less detail in distant layers.
4. Make the lake a visual centerpiece with broken reflections, horizontal surface variation, shore occlusion, and light that responds to the sky.
5. Add restrained material detail and foreground framing, not indiscriminate effects.

The current SVG/React approach is capable of a striking result; a switch to Three.js is not necessary.

## Architecture understood

The codebase has a useful separation of concerns:

- `src/core/scene.ts` composes time, solar/lunar positions, weather, palette, glare, cloud mix, wind, and scene flags into a pure `SceneState`.
- `src/core/palette.ts` interpolates a time-of-day color system from sun elevation, which is the right source of truth for seasonally consistent lighting.
- `src/RealTimeLandscape.tsx` is a declarative layer stack on a fixed `1600 × 900` SVG stage.
- `src/layers/*` are mostly stateless renderers, while `src/rtl.css` owns continuous ambient animation.
- The weather integration remains outside the reusable landscape component, preserving component purity.
- Seeded geometry makes renders deterministic and testable.

This architecture should be preserved. Visual improvement should happen primarily in layer geometry and in a small expansion of shared lighting state, rather than by moving drawing into imperative JavaScript.

## What already works

- The sky, terrain, weather, and ambient elements share a palette instead of behaving like disconnected assets.
- Solar elevation drives color and visibility, avoiding arbitrary clock-time transitions.
- Weather affects light, cloud families, wind, rain, and reflections.
- Wind already influences multiple elements, an important environmental-animation principle.
- Sun and moon have useful expressive details: glare, halo, phase mask, and reflected glitter.
- Motion is based on `transform` and `opacity` in most places.
- `prefers-reduced-motion` is implemented comprehensively.
- The component is dependency-light, embeddable, tested, and production-build clean.

## Current visual diagnosis

The scene was inspected at daytime, dawn, sunset, and night at `1600 × 900`.

### 1. Composition lacks a focal hierarchy

The horizon is visually close to the center, the mountain rhythm is evenly distributed, and the sun can sit near the middle of the frame. The cabin is small and pushed against the lower-left edge while the dock is a thin horizontal bar. As a result, the eye has no intentional route through the image.

**Target:** establish an asymmetric focal triangle:

- brightest celestial body near a thirds intersection;
- reflection/glitter drawing the eye downward;
- cabin as the warm secondary focal point;
- mountain slopes, shoreline, and dock all subtly leading toward those points.

### 2. Natural forms look constructed from primitives

The far range is a sequence of similarly sized triangles. Snow caps read as white hats rather than snow following gullies and ridges. Mid-range facets are isolated polygons. Pines repeat one four-shape symbol. Cumulus clouds are visibly overlapping ellipses, while cirrus and stratus read as rounded rectangles.

**Target:** preserve the graphic-poster language, but introduce irregular rhythm:

- peaks with shoulders, saddles, secondary ridges, and unequal spacing;
- snow fields with broken lower edges and shadow-side blue facets;
- tree clusters and canopy masses rather than evenly spaced symbols;
- cloud silhouettes made from fewer, more varied lobes with broad, soft undersides;
- no two major contours sharing the same cadence.

### 3. Atmospheric depth is too weak

There are nominally far and mid ranges plus two tree rows, but their edges remain similarly crisp and their value separation is modest. The current haze rectangles do not convincingly wrap the terrain. The image consequently reads as stacked strips rather than a deep valley.

**Target:** use atmospheric perspective systematically:

- far forms: lightest, coolest, least saturated, lowest contrast, least detail;
- middle forms: moderate contrast and selective directional facets;
- foreground: darkest darks, strongest saturation, sharpest edges, largest detail;
- add one subtle foothill/valley layer and localized mist pockets rather than uniform haze bars.

### 4. Lighting is global rather than directional

The palette is coherent, but individual terrain faces do not meaningfully react to the sun's horizontal position. Mountain highlights remain the same facets at sunrise and sunset. The cabin is shaded by ambient intensity, not by a clear key light. This makes dramatic dayparts flatter than they should be.

**Target:** derive a small `LightingState` from sun position:

```ts
interface LightingState {
  keyX: number
  warmth: number
  shadowStrength: number
  rimStrength: number
  night: number
}
```

Use it to swap or interpolate left/right terrain facets, edge-light cloud tops, tint snow, and create a subtle cabin rim light. Keep it graphic rather than physically simulated.

### 5. The lake is not yet a convincing surface

The lake currently uses a vertical gradient, a low-opacity mirrored terrain group, five ellipse ripples, and a centered glitter stack. In screenshots, the reflection can read as large translucent polygons. Water needs much more horizontal breakup and shoreline interaction.

**Target:**

- replace the continuous mirrored silhouette with clipped, segmented horizontal reflection bands;
- distort reflection widths progressively toward the viewer;
- add 3–4 low-contrast horizontal color bands sampled from the sky;
- make the glitter path wider and more fragmented near the viewer;
- add dark shore reflections beneath trees and cabin;
- let foreground banks occlude the water cleanly.

This can be done with static masks/clip paths and inexpensive transform/opacity animation; animated turbulence is unnecessary.

### 6. Foreground and cabin do not provide enough scale or story

The cabin is a good narrative anchor, but currently reads as a diagram: broad rectangles, small windows, and limited roof/wall depth. The meadow is a thin bottom strip with uniformly sparse tufts. There is no near-camera framing to reinforce scale.

**Target:**

- give the cabin a visible side plane, deeper roof overhang, porch/deck silhouette, stacked logs, and a stronger warm window bloom;
- enlarge it modestly and keep it inside the responsive safe zone;
- turn the dock into a perspective shape with plank breaks and posts reflected in water;
- add one or two cropped foreground silhouettes (pine bough, grass heads, rock edge) at the canvas corners;
- cluster meadow detail instead of distributing it evenly.

### 7. Motion needs hierarchy and phase variation

There are many good ambient systems, but motion can feel mechanically synchronized. All stars use the same twinkle duration, cloud groups traverse the same path, and repeated objects often share similar animation shapes.

**Target:**

- vary star duration as well as delay, and reserve strong twinkle for a small subset;
- create separate cloud lanes with different travel extents and mild vertical drift;
- make foreground motion slightly faster/larger than distant motion;
- use long calm holds and short gust accents for grass/smoke rather than perpetual equal sway;
- keep focal elements stable—the scene should breathe, not compete for attention.

### 8. Responsive composition needs explicit safe zones

`preserveAspectRatio="xMidYMid slice"` is appropriate for fullscreen art, but important left/right content can disappear on portrait or ultrawide displays. The cabin is especially vulnerable.

**Target:** define a central safe composition area (approximately x `260–1340`) for narrative elements, then treat edge scenery as expendable framing. Add screenshot checks at:

- `1600 × 900` desktop;
- `1366 × 768` laptop;
- `390 × 844` portrait;
- `844 × 390` mobile landscape;
- `2560 × 1080` ultrawide.

## Recommended visual direction

### “Cinematic screen-print landscape”

Stay adjacent to WPA/Firewatch, but avoid imitation. The differentiator should be real-time light and weather presented with a crafted screen-print aesthetic:

- broad, confident silhouettes;
- 5–7 deliberate depth values;
- asymmetric mountain and forest rhythms;
- restrained grain/dither as a static finishing layer;
- luminous but limited highlights;
- environmental storytelling centered on the cabin and water;
- motion that is slow, sparse, and weather-coherent.

A static grain overlay may add tactility, but it should be subtle, non-animated, and disabled or reduced on constrained devices if profiling shows a paint cost.

## Prioritized implementation roadmap

### Phase 1 — Composition and terrain silhouette (largest visual gain)

**Files:** `src/layers/geometry.ts`, `Mountains.tsx`, `Forest.tsx`, `Meadow.tsx`, `House.tsx`

- Redraw far/mid/foothill contours with asymmetric valleys and secondary ridges.
- Rebuild snow as ridge-following fields with cool shadow facets.
- Add a third terrain depth plane.
- Convert forest rows into clustered canopy/treeline silhouettes plus selected hero pines.
- Move/scale cabin and dock into a more intentional focal relationship.
- Introduce corner framing silhouettes.

### Phase 2 — Directional light and atmosphere

**Files:** `src/core/scene.ts`, `src/core/palette.ts`, `Sky.tsx`, `Mountains.tsx`, `Clouds.tsx`

- Add derived directional-light fields without changing the public API.
- Light mountain and snow facets based on sun side.
- Replace uniform haze rectangles with valley-shaped gradients/masks.
- Add a narrow warm horizon band at golden hour and a cooler upper-sky night transition.
- Improve cloud silhouettes and separate top light from underside values.

### Phase 3 — Water as the centerpiece

**Files:** `src/layers/Lake.tsx`, `geometry.ts`, `rtl.css`

- Rebuild terrain/tree reflection as broken horizontal bands.
- Add sky-color bands and near-water tonal variation.
- Redesign glitter with irregular seeded dashes and perspective spread.
- Add dock/cabin/tree reflection accents.
- Keep blur static and tightly bounded.

### Phase 4 — Narrative detail and motion polish

**Files:** `House.tsx`, `Ambient.tsx`, `Stars.tsx`, `Moon.tsx`, `rtl.css`

- Refine cabin planes, trim, porch, chimney, light spill, and smoke.
- Vary star brightness, twinkle duration, and clustering; soften the Milky Way.
- Add restrained nocturnal light halos to fireflies and windows.
- Give grass, clouds, smoke, and water distinct motion scales.
- Avoid adding more simultaneous animated systems unless one replaces a weaker effect.

### Phase 5 — Responsive and visual regression pass

- Capture fixed daypart/weather scenarios at the five target aspect ratios.
- Add a dev-only deterministic preview route or test harness for time/weather snapshots.
- Profile desktop and mid-range mobile paint/composite behavior.
- Verify reduced motion, high-contrast readability, and storm flashes.

## Concrete quality bar

The redesign is successful when:

1. The image remains recognizable as the same scene in silhouette alone.
2. A grayscale view clearly separates at least five depth planes.
3. The sun/reflection/cabin form an obvious but not forced visual path.
4. Dawn, noon, sunset, clear night, rain, and storm each feel art-directed—not merely recolored.
5. Clouds, trees, snow, and peaks no longer expose their construction primitives at first glance.
6. Water reads as water even with glitter and ripples disabled.
7. Portrait and ultrawide crops retain the cabin and primary light source or intentionally substitute edge framing.
8. Reduced-motion mode still looks complete rather than like a paused animation.

## Research notes

The recommendations are based on established landscape and SVG principles:

- Atmospheric perspective creates distance by reducing contrast and saturation, lightening distant darks, and shifting them cooler; the strongest contrast belongs in the foreground. Samuel Earp’s landscape tutorial provides a practical summary: <https://samuelearp.com/blog/how-to-create-atmospheric-depth-in-a-landscape-painting/>
- Strong landscape compositions simplify major masses and use terrain/water lines to lead toward an off-center focal area; the same source discusses avoiding predictable centered horizons and focal points.
- Sarah Drasner’s SVG motion lesson recommends reducing natural effects to understandable elemental patterns and making wind legible through its effect on multiple scene elements—an approach this codebase already uses well: <https://frontendmasters.com/courses/svg-essentials-animation/atmospheric-elemental-motion>
- SVG filters can become a major animation-performance cost. A practical comparison shows simple layered strokes outperforming animated blur for glow-like results: <https://stackoverflow.com/questions/73199905/svg-and-svg-animation-efficiency>
- Smashing Magazine’s filter comparison also records additional paint cost for SVG filters and recommends choosing the simplest effect that achieves the result: <https://www.smashingmagazine.com/2016/05/web-image-effects-performance-showdown>

## Recommendation

Implement Phases 1–3 as one cohesive art pass before adding new features. Better contours, hierarchy, directional light, and water will produce a much larger perceived-quality jump than particles, extra wildlife, or heavier effects. The existing architecture is already suitable; the next milestone should be judged as an illustration, not as a checklist of scene features.
