# Plan — Path 1: full realism everywhere

Companion to [`SESSION_LOG.md`](./SESSION_LOG.md), which covers what already
happened. This file is the forward-looking roadmap for what the user asked
for next, verbatim:

> "So good. But svg elements look very bad in respect to realistic webgl
> elements. Now what can we do about it? Or should be use webgl for other
> elements too or something coz I want it to be a masterpiece. Like realistic
> house with its surface and windows getting reflections of sun and moon and
> while it rains it should be wet and dripping rainwater. Are you getting my
> obsession with detailing how badly I want it to be so good? Clouds also
> need to be realistic. Moon sometimes in between clouds - sometimes out
> there between hills and all that. For each and every element - the best
> possible."

Offered a choice between (a) keep the poster-illustration identity and only
upgrade what visually touches the new WebGL water/sky, or (b) push full
physically-lit realism through every element and retire the flat-poster look
entirely. **The user chose (b), full realism everywhere.** This plan is
written for that choice. Read the honest scope note below before starting —
this is not a continuation of the previous session's pace.

## Scope reality check

Everything shipped so far — weather data model, optics math, SVG art pass,
WebGL water/sky hybrid — fits the "one focused session" size this project
has moved in so far. **Path 1 does not.** It means:
- Real 3D geometry (or at minimum, height-mapped/normal-mapped 2.5D
  geometry) for terrain, forest, and the cabin — flat SVG silhouettes have
  no surface to catch a light direction on, which is the actual complaint.
- Material response: wet/dry, snow accumulation, window reflection, roughness.
- Real shadow casting (sun and moon both), not art-directed gradient hacks.
- Volumetric or at least depth-sorted clouds so the moon can pass in front of
  or behind them believably.
- Particle systems (rain/snow) that interact with surfaces (dripping,
  accumulating) instead of drawing over them.

This is a multi-week-equivalent engineering effort even worked efficiently,
not a multi-hour one. Treat every phase below as its own session (or several),
each independently shippable with a working fallback, exactly like the WebGL
hybrid was — do not attempt it as one pass.

## Recommendation: adopt a real 3D engine now, don't keep hand-rolling WebGL2

This wasn't asked as a direct question this session but should be decided
before Phase 0 starts, so it's stated here as a clear recommendation rather
than left implicit.

The current `src/webgl/` code is hand-rolled raw WebGL2 (manual buffer/
framebuffer/shader plumbing, no scene graph) because its scope was narrow:
two fullscreen-triangle shader passes for sky and water. That scope was
right-sized for hand-rolling. Path 1's scope — many real 3D objects, each
needing materials, normal maps, shadow-map participation, and reflection
probes, all needing to composite consistently — is not. Hand-rolling that
means re-implementing (badly, and un-battle-tested) what a real engine
already solved: scene graph, shadow mapping, PBR materials, render-target
management, frustum culling.

**Recommendation: bring in Three.js** (or `react-three-fiber` for the React
integration layer) as the single renderer for the entire scene, and retire
the SVG layer stack once each element has a WebGL replacement — not before,
per-element, with the SVG version kept as the fallback until its WebGL
replacement is verified. Concretely this means:
- The existing hand-rolled `src/webgl/renderer.ts`/`shaders.ts` sky+water
  pass gets ported into a Three.js custom shader material (its GLSL is
  almost entirely reusable — this is a wrapper change, not a rewrite) OR
  replaced by Three.js's own sky/water helpers if they hold up to
  comparison; either way it stops being a hand-maintained render pipeline.
- Terrain becomes real (or height-mapped) geometry so it can receive/cast
  shadows and show a normal-mapped snow/rock/grass material.
- The cabin becomes a real mesh with a glass material (real reflection via
  an environment map or reflection probe, not a two-tone terrain-profile
  patch) and a roof material that responds to wetness/snow.
- Trees become instanced meshes (Three.js `InstancedMesh`) — this is also
  the actual performance answer for "hundreds of unique realistic trees,"
  which raw SVG could never do a lot better anyway, and hand-rolled WebGL
  instancing is exactly the kind of plumbing not worth re-deriving.
- Clouds get real depth (billboarded/volumetric sprites at actual distances
  in front of/behind the moon) instead of 2D painter's-order bezier shapes.

The entire `src/core/*` module (astronomy, weather decoding, optics math,
palette) is **technology-agnostic and does not change** regardless of this
decision — it produces plain numbers (sun elevation, cloud cover, ridge
colours) that any renderer consumes. This is the biggest asset carried
forward from the previous session; nothing about Path 1 threatens it.

If Three.js is rejected for some reason (bundle size is the only real
argument — it's ~150KB gzipped for `three` core), the fallback is to keep
hand-rolling but budget real extra time for scene-graph/shadow-map/material
plumbing that Three.js would otherwise supply; this plan assumes Three.js is
adopted.

## Phased breakdown

Each phase should end with something visibly better AND a working fallback
to whatever the previous phase produced — same discipline as the WebGL
hybrid's `webglFailed` runtime fallback. Don't start a phase before the
previous one is merged and verified in a real browser.

### Phase 0 — Engine foundation
- Add `three` + `@react-three/fiber` (+ `@react-three/drei` for camera/
  environment helpers).
- Stand up an orthographic (or near-orthographic, matching the current flat
  2.5D staging) camera matching the existing 1600×900 composition exactly,
  so early phases are pixel-comparable to the current SVG/WebGL hybrid.
- Port the current sky+water shader pass in as a Three.js
  `ShaderMaterial`/`RawShaderMaterial` on a fullscreen plane, reusing the
  existing `sceneUniforms.ts`/`terrainProfile.ts` (technology-agnostic —
  these keep working as-is, only the consumer changes). This proves the
  migration path before anything new is built.
- Verify: side-by-side screenshot diff against the current hybrid at the
  existing snapshot scenes; should be visually identical.

### Phase 1 — Terrain
- Replace flat mountain/foothill SVG polygons with actual height-mapped
  geometry (a heightfield mesh is enough — this scene doesn't need
  overhangs/caves). Can derive the heightfield from the existing ridge path
  data as a starting point so the silhouette stays familiar, then add real
  slope/normal detail.
- Real material: rock albedo/roughness, snow-line-driven snow material
  blend (reuse `snowLineFrac` from `core/weather.ts` directly — this is
  exactly the kind of value the core layer was built to hand off).
- Real directional light (sun) + point/directional (moon) casting real
  shadows onto the terrain.
- Verify: sun-elevation sweep (dawn → noon → dusk → night) shows shadows
  actually moving and lengthening correctly, snow line responds to
  `snowLineFrac` sweeps.

### Phase 2 — Forest
- Instanced conifer meshes (start from simple cone/cylinder geometry, low
  triangle budget per tree, hundreds of instances). Reuse the existing
  `treeShapes.ts` seeded-placement logic (`buildTreeRow`) for *where* trees
  go and how they cluster — only the per-tree geometry changes from an SVG
  path to a mesh.
- Snow-crown material response on the same `snowCover` signal already wired.
- Verify: performance check at a real instance count (target: no visible
  frame drop vs. Phase 1 on a mid-range GPU) before adding wind sway, if any.

### Phase 3 — Cabin
- Real geometry: walls, roof, window cutouts.
- Glass material for windows: environment-map or reflection-probe based, so
  it genuinely reflects sun/moon position and sky colour — the user's
  explicit example ("realistic house with its surface and windows getting
  reflections of sun and moon").
- Wetness/dripping response: a shader term (rim-darkening + specular boost
  on wet surfaces, plus simple particle or shader-based drip streaks on
  windows/roof edges) driven by `core/weather.ts`'s existing precip
  channels (`precipKind`, intensity) — no new weather data needed, this is
  purely a rendering consumer of what already exists.
- Verify: rain-intensity sweep shows visibly wetter/drippier glass; sun/moon
  sweep shows the window reflection tracking real position.

### Phase 4 — Sun and moon (port, not rebuild)
- The existing SVG `Sun.tsx`/whatever renders the moon encode a lot of
  hard-won art direction (11-ray irregular starburst, lens ghosts, horizon
  refraction squash, elevation colour ramp) — port the *visual logic*, not
  just "put a sphere in Three.js and call it done." A textured/shader-driven
  billboard sprite in the 3D scene, using the same math, is likely right;
  a literal 3D sphere light source is probably wrong for this style (it'd
  fight the deliberately 2D-flare aesthetic that's actually good already).
- This phase depends on Phase 5 (clouds) for the "moon sometimes between
  clouds, sometimes between hills" depth-sorting the user explicitly asked
  for — do them in tandem or Phase 4 before Phase 5, not after.

### Phase 5 — Clouds (real depth)
- Move clouds to actual world-space distances instead of flat 2D painter's-
  order shapes, so standard depth testing puts the moon in front of or
  behind them correctly without manual z-ordering hacks.
- Volumetric look can be faked well with layered soft-alpha billboards at
  different depths + real lighting (sunset underlighting already exists as
  a concept in `Clouds.tsx` — port the idea, not necessarily the code).
- This is the single hardest phase to get looking *better* than the current
  bezier clouds rather than just different — budget real iteration time and
  compare against the current `Clouds.tsx` output before committing.

### Phase 6 — Precipitation + wetness
- Rain/snow as real GPU particle systems reacting to wind (`windDirX`/
  `gustiness` already exist) instead of SVG streak elements.
- Wetness accumulation as a material parameter on terrain/roof/ground that
  ramps up during rain and dries down after, feeding the Phase 1 and
  Phase 3 materials.

### Phase 7 — Polish and performance
- Shadow-map resolution/cascade tuning, tonemapping pass (reuse the existing
  ACES tonemap from `shaders.ts`), device-tier fallback (this project
  already has the right instinct here — the WebGL hybrid's `webglFailed`
  runtime fallback and `MAX_RENDER_DIM` retry-by-halving are exactly the
  kind of graceful-degradation pattern to keep applying: e.g. reduce
  instance counts or shadow resolution on low-end GPUs rather than an
  all-or-nothing WebGL/SVG switch).
- Full snapshot-suite parity check against all 10 existing hero scenes.

### Testing strategy (the one real complication)
`jsdom` (used by the current Vitest setup) cannot execute WebGL — this is
why `src/test-setup.ts` stubs `getContext('webgl2')` to return `null` rather
than trying to run real GL calls in tests. That constraint gets *more*
binding under Path 1, not less:
- Keep unit-testing everything technology-agnostic in plain functions —
  heightfield generation, instance placement, material parameter mapping —
  exactly like `terrainProfile.ts`/`sceneUniforms.ts` already do. This is
  the majority of genuinely testable logic and it all carries forward.
- Visual verification stays Playwright-screenshot-based (`scripts/
  snapshot.mjs`), extended to cover new scene axes (shadow direction, wet
  vs. dry, snow accumulation stages) the same way the 10 hero scenes cover
  weather axes today.
- Do not attempt to unit-test actual Three.js render output — that's what
  the screenshot suite is for.

## What does NOT change

- `src/core/*` (astronomy, weather decode, observation mapping, optics,
  palette) — pure data/math, renderer-agnostic, fully reused as-is.
- The live-weather integration (`liveWeather.ts`) and the dev query-string
  override scheme in `App.tsx` — both are pure state producers, not renderers.
- The discipline established this session: real runtime fallback + graceful
  degradation over all-or-nothing switches; verify in a real browser via
  direct JS execution, not just Playwright, when debugging anything
  WebGL-specific; per-phase shippability over one giant rewrite.

## Immediate next step

Before writing any Three.js code: confirm with the user whether to start at
**Phase 0** (engine foundation + sky/water port, lowest-risk proof the
migration path works) or whether they'd rather see a rough visual mockup of
one hard element first (e.g. the cabin with reflective windows) to validate
the *art direction* before committing engine-wide. Given the emphasis on
"masterpiece" and specific per-element detail, a single convincing element
first is worth floating as an option even though Phase 0 is the technically
lower-risk start.
