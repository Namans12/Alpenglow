# Alpenglow — Realism & Liveliness Improvement Plan

Audit date: based on the current `v6` branch (Spotify/YT radio widget commit `0cb3bf3` and everything before it).

## How to read this document

Alpenglow actually renders through **three separate backends** that coexist at runtime:

1. **SVG** (`src/layers/*.tsx`) — the original "cinematic screen-print" stylized renderer. Always available, always the fallback.
2. **WebGL2 sky/water hybrid** (`src/webgl/*`) — a real GLSL shader canvas that sits *under* the SVG layers and replaces just the sky gradient and lake surface with a physically-motivated Rayleigh/Mie sky and an animated wave-normal water shader. Used automatically when the device supports it (`renderer='auto'`, the default).
3. **3D scene** (`src/three/*`, react-three-fiber) — a genuine depth-tested 3D scene (heightfield terrain, instanced forest, extruded cabin, real directional lights + shadow maps) that replaces most — but not all — of the SVG layers. **Opt-in only**, via `?scene3D=1`, and explicitly called out in the code as "still being verified."

This matters for planning because **the 3D scene is the only path capable of the kind of realism you're asking about** (true depth occlusion, per-pixel normal shading, real shadows), but it's also the least finished of the three, and it currently has real gaps the other two don't — most notably, **it has no water surface of its own at all**; it just shows whichever 2D water (WebGL shader or flat SVG) happens to be underneath it. Every recommendation below says explicitly which backend it targets, but the overall thrust of this plan is: **finish and mature the 3D scene into the default renderer**, since that's the only way to get real waves, real wind, and real light interaction rather than more hand-tuned 2D art.

**Non-goal:** this plan is not "make it photorealistic." Alpenglow has a deliberate stylized, poster-like art direction (hand-tuned palettes, silhouette trees, painterly gradients) and that's worth keeping. The goal is **realism of *motion* and *light behavior*** — water that actually moves like water, wind that actually moves things, light that actually occludes and bounces — layered onto the existing art style, not a generic PBR-photoreal overhaul that would clash with it.

---

## 0a. UPDATE — root causes found and fixed (2026-09-17)

Three findings from reading the 3D path against what it actually renders.
The first two explain, almost entirely, why the scene reads as flat
"sketched" art even in 3D mode:

1. **The mountains were unlit.** TerrainMesh built real heightfield geometry
   with real computed vertex normals, set castShadow/receiveShadow on every
   range, and documented itself as being shaded by "a single directional
   light" — then drew all three ranges with `meshBasicMaterial`, which
   ignores every light, normal and shadow in the scene and paints flat
   vertex colours. All that machinery was dead weight. FIXED: now
   `meshStandardMaterial` (rock: fully dielectric, roughness 0.92-0.96).

2. **The mountains had zero relief.** All three ranges passed
   `reliefAmplitude: 0`, so the heightfield was a perfectly flat plane —
   geometrically identical to the SVG cutout it was meant to replace. The
   ridged-fBm relief system underneath was fully implemented and simply
   switched off. FIXED: far 26 / mid 38 / foothills 30. Relief displaces
   along Z, straight at the orthographic camera, so it tilts normals for
   lighting WITHOUT disturbing the art-directed ridgeline silhouette.

3. **No aerial perspective.** Nothing in the 3D scene used scene fog, so
   every range sat at equal contrast regardless of depth. FIXED: scene fog
   keyed to `palette.haze` (already computed per time-of-day), tuned so the
   three ranges land near 0% / 22% / 52% haze and the foreground stays crisp.

Also: shadows upgraded from `basic` (hard, aliased) to `soft` (PCF).

### Known blocker before scene3D can become the default

The 3D `WaterMesh` currently looks WORSE than the WebGL sky/water shader it
covers in scene3D mode: compare golden hour in each — the WebGL water throws
a real sun-glitter path across the lake, the 3D water reads as a flat band.
The 3D mesh has genuine vertex-displaced waves and normals, so this is a
shading/tuning gap, not a missing feature. Fix that before promoting
scene3D to default, otherwise the default view trades a great lake for
great mountains.

## 0. Priority Summary

| # | Item | Backend | Impact | Effort | Why it's ranked here |
|---|------|---------|--------|--------|----------------------|
| 1 | Real water mesh in the 3D scene | 3D | Very High | High | Explicitly requested; currently **doesn't exist** in `src/three/*` at all |
| 2 | Wind sway on 3D grass | 3D | High | Low | Cheapest possible win — SVG already does this, 3D silently doesn't |
| 3 | Wind-driven cloud drift in 3D | 3D | Medium | Low | Same class of bug — SVG ties drift to wind, 3D hardcodes it |
| 4 | Post-processing pipeline (bloom/tonemap) for the r3f canvas | 3D | High | Medium | The 3D canvas is the only one of the three with *zero* tone mapping; it visually mismatches the WebGL hybrid's HDR look |
| 5 | Volumetric/occlusion-based godrays | 3D | Medium-High | Medium | Currently hand-drawn triangle fans in **all three** backends; this is the single biggest "fake vs. alive" tell |
| 6 | Wind sway on trees | 3D | Medium | Low-Med | Same technique as #2, applied to canopies |
| 7 | Capability detection + fallback for `scene3D` | Arch | High (safety) | Low | The WebGL hybrid has a careful device probe; the 3D scene has none — it can hard-fail on weak devices with no fallback |
| 8 | Cloud shadows on terrain/water | 3D | Medium | Medium | Big perceived-realism win for relatively little code, once #1 exists |
| 9 | Snow/water specular "sparkle" pass | 3D | Medium | Low-Med | Reuse the *existing* Cox-Munk glitter math from the WebGL shader on 3D snow and water |
| 10 | Astronomically real star field | 3D+SVG | Medium | Medium | Current stars are a fixed seeded pattern, unrelated to date/latitude, unlike everything else in the sky |
| 11 | Volumetric-feeling fog | 3D | Medium | Medium | Currently flat billboard fog in both 3D and SVG |
| 12 | IBL / environment reflections | 3D | Medium | Medium | Cabin windows and water currently only see the two directional lights, no sky contribution |
| 13 | Wet/snow-accumulation surface response | 3D | Low-Medium | Medium | Nice-to-have polish once the above land |

---

## 1. Cross-Cutting Foundations (do these before the per-element polish)

### 1.1 Thread wind and time as first-class uniforms everywhere in the 3D scene

Right now, "wind" is inconsistently wired: `layers/Meadow.tsx` and `layers/Clouds.tsx` (SVG) both genuinely scale their animation speed off `WeatherState.windSpeed`; their 3D equivalents (`three/VegetationInstances.tsx`, `three/CloudBillboards.tsx` + `cloudDrift.ts`) **don't take wind as an input at all** — `cloudDrift.ts`'s drift function doesn't even have a wind parameter in its signature, and grass/flowers in `VegetationInstances.tsx` never run a per-frame update (`useFrame`) after their initial placement.

**Recommendation:** introduce one small shared hook, e.g. `src/three/useWindClock.ts`, that exposes `{ elapsed, windSpeed, windDirX }` (elapsed time + the live `WeatherState` wind fields) via context, and have every animated 3D element (grass, flowers, trees, clouds, fog, chimney smoke) read from it instead of each inventing its own local clock. This is what makes the whole scene feel like one coherent windy place instead of independently-wiggling parts.

### 1.2 Give the 3D canvas a post-processing pipeline

The WebGL sky/water hybrid already has a full HDR pipeline — bright-pass, separable Gaussian bloom, ACES tonemap, gamma correction (`webgl/shaders.ts`'s `BRIGHT_FRAG_SRC`/`BLUR_FRAG_SRC`/`COMPOSITE_FRAG_SRC`). The r3f `<Canvas>` has **none of this** — no `EffectComposer`, default (non-filmic) tone curve. This is the single biggest reason the 3D scene currently looks flatter/less "alive" than the WebGL hybrid sitting right next to it in the same app.

**Recommendation:** add `@react-three/postprocessing` to the 3D canvas with, at minimum:
- **Bloom** (so sun glints, window glow, and the new water specular actually bleed light the way the WebGL shader's does)
- **ACES filmic tone mapping** (`ToneMapping` effect, or set `THREE.ACESFilmicToneMapping` as the renderer's tone mapping directly — cheaper, do this first)
- A subtle **vignette** to match the SVG/WebGL layers' framing

This single change will make almost every other improvement below look noticeably better for free, so do it early.

### 1.3 Give `scene3D` the same capability-detection discipline as the WebGL hybrid

`webgl/support.ts`'s `detectWebglCapability()` is a genuinely careful check (real WebGL2 context, `EXT_color_buffer_float`, a trial float-framebuffer render to catch software-renderer false positives) with automatic, permanent fallback to SVG on any runtime failure. `scene3D` has **none of this** — it's a bare query-string flag with no capability probe and no error boundary around the `<Canvas>`.

**Recommendation:** before promoting `scene3D` toward being the default (which the code comments say is the eventual intent), add:
- A capability probe (WebGL2 support is a reasonable minimum bar; r3f/Three will already refuse to construct without it, but you want to *know that in advance*, not after a blank screen).
- A React error boundary around `<TerrainForestCabinCanvas>` that falls back to the SVG layers on any render-time exception, mirroring `SkyWaterCanvas`'s `onFailure` contract.

---

## 2. Water / Lake

**Current state:** the *only* place with real animated water is the WebGL hybrid shader (`webgl/shaders.ts`) — 4 summed sine-wave octaves for a per-pixel animated normal (Gerstner-like in spirit, but it displaces the *normal*, not actual vertex geometry), Schlick Fresnel, and genuine wind-driven Cox-Munk specular glitter, composited through the HDR bloom pipeline. It's good, but it's a **2D screen-space effect** — the "reflection" is a mirrored 1D terrain silhouette texture, not real 3D reflection, and it has no rain/fog reactivity at all (only the SVG rain-dimple overlay drawn on top reacts to rain). The SVG lake is CSS-band-wobble with a formula-driven glitter width — convincing at a glance, static under the hood. **The 3D scene has no water mesh whatsoever** — in `scene3D` mode you're looking at 3D terrain/forest/cabin with real depth and shadows sitting on top of a completely flat, non-depth-tested 2D water layer underneath. This is the most visible seam in the whole app once you know to look for it.

### 2.1 Build a real 3D water mesh (`three/WaterMesh.tsx`)

This is the anchor deliverable. Concretely:

- A modest-resolution plane (e.g. 64×64) at the lake's world position, using a **custom `ShaderMaterial`** (or `onBeforeCompile`-extended `MeshStandardMaterial`) so it participates in the scene's real depth buffer and shadow-casting geometry.
- **Vertex displacement**, not just normal perturbation: port the existing 4-octave sine-wave sum from `webgl/shaders.ts`'s `waveNormal()` into the vertex shader as actual Y-displacement (small amplitude, wind-scaled — this is the direct 3D upgrade of the "Gerstner-like" math that already exists, just applied to geometry instead of screen pixels). Compute the true per-vertex normal from the displacement analytically (or via a cheap finite-difference sample) so lighting responds correctly.
- **Fragment shading**: reuse the same Fresnel/Cox-Munk-glitter formulas already proven out in `shaders.ts` — don't reinvent them, port them. Feed the real directional sun/moon light direction from `SceneLighting.tsx` instead of a hand-set uniform, so the glitter always points at the *actual* current light, including the moon at night (something the current WebGL water can't do — it only glitters for the sun).
- **Reflection**: for a believable-but-cheap approach, render the scene to an offscreen render target from a Y-mirrored camera once per frame (or every other frame — reflections don't need full framerate) and sample it in the water fragment shader, blended by the Fresnel term. This is the standard "planar reflection" technique and is well within react-three-fiber's capabilities (`useFBO` + a second render pass). It will let the cabin, trees, and mountains actually reflect in the water for the first time in any backend.
- **Refraction / depth color**: darken/tint water color with a simple depth-based falloff (distance from camera or a fixed "deep water" tint near the shore vs. center) so the lake doesn't read as a uniform flat color.
- **Shoreline foam**: a thin foam band where the water mesh meets the shore geometry (`ShoreProps.tsx`/ground edge) — even a simple distance-to-shore alpha ramp with a scrolling noise texture reads very well.

### 2.2 Reactivity gaps to close (affects both the new 3D water and the existing WebGL shader)

- **Rain**: the WebGL shader currently ignores rain entirely. Add a `u_rain` uniform that (a) dampens the reflection/Fresnel term (rain-dimpled water reflects less clearly — the SVG version already knows this, port the same logic), and (b) adds a cheap animated ripple-ring texture or extra high-frequency noise octave for raindrop impact circles.
- **Fog**: same treatment — dampen reflection strength as `haze`/fog increases, matching what SVG's `Lake` already does.
- **Wind → wave amplitude, not just glitter**: right now wind drives glitter width/shininess in the WebGL shader; extend it to also scale wave amplitude/frequency (calmer, near-flat water at low wind; visibly choppier at high wind), which is the more obviously "alive" cue at a glance.

---

## 3. Sky & Atmosphere

**Current state:** genuinely the most physically real part of the whole codebase already. The WebGL hybrid's `atmosphere()` function in `shaders.ts` does real per-channel Rayleigh scattering, an airmass/optical-depth approximation, and a Mie term for the sun's aureole — continuously driven by the sun's true elevation/azimuth and `haze`. The SVG sky is a hand-authored 9-keyframe color ramp (`core/palette.ts`) which looks great but doesn't *compute* anything. `TwilightSky.tsx` in the 3D path just bakes the same SVG gradients onto textured planes rather than running its own atmosphere shader.

### 3.1 Give the 3D scene its own sky dome using the same atmosphere math

Rather than baking flat gradient planes, render a large inverted sphere (sky dome) around the 3D scene with a `ShaderMaterial` port of `atmosphere()` from `shaders.ts`. This gets you:
- A sky that's correctly depth-relative to clouds/terrain (right now `TwilightSky` planes are just another flat card at a fixed Z).
- Real-time consistency with the WebGL hybrid's sky when both are visible, instead of two different rendering strategies for what should be the same phenomenon.
- Cloud shadows and godrays (below) become much easier to integrate consistently once sky and clouds share one 3D space.

### 3.2 Cloud shadows

Once §3.1 exists (or even independently), project the cloud layer's alpha as a soft moving shadow onto the terrain and water — a small top-down alpha texture of cloud coverage, sampled in the terrain/water fragment shaders with a slow scroll matching `cloudDriftX`. This is one of the highest realism-per-effort wins available: nothing currently in the app makes clouds look like they're actually between the sun and the ground.

---

## 4. Clouds

**Current state:** SVG clouds (`layers/cloudShapes.ts`) are genuinely well-built — seeded bezier lobe silhouettes from real noise-jittered control points, three physically-distinct decks (cirrus/cumulus/stratus) with correct under-lit/rim-lit behavior relative to the sun, and drift speed **correctly tied to wind** (`speed = 0.45 + wind * 1.85`). The 3D clouds (`three/CloudBillboards.tsx`) are real depth-placed camera-facing billboards (a genuine upgrade — they now correctly occlude/are-occluded by the moon and terrain, which SVG paint-order can't do) but are visually simpler flat soft discs, and — the significant regression — **`cloudDrift.ts`'s drift is a hardcoded per-layer sinusoid that doesn't take wind at all.**

### 4.1 Fix wind reactivity (do this first — it's cheap)

Thread `windSpeed`/`windDirX` into `cloudDrift.ts`'s drift function the same way `Clouds.tsx` (SVG) already does. This alone will make `scene3D` clouds feel dramatically more alive during storms and dead-calm scenes alike, for very little code.

### 4.2 Add shape/silhouette variety to 3D cloud billboards

The soft-disc billboard look is fine as a base layer but reads blobbier than the SVG lobe shapes. Two reasonably cheap upgrades, either or both:
- Use a **small atlas of pre-rendered lobe-silhouette alpha textures** (bake a few variants of the existing `cumulusPath()` bezier shapes to canvas textures, the same way `MoonMesh`/`CabinMesh` already bake 2D canvas art into 3D textures elsewhere in this codebase) instead of one generic radial-alpha disc, and pick per-instance by hash.
- Animate a **slow noise-based alpha morph** (scroll a fractal noise texture through the alpha channel over time) so individual clouds subtly change shape rather than being rigid billboards, which is a classic "cheap volumetric cloud" trick.

### 4.3 Cloud shadows — see §3.2.

---

## 5. Sun & Godrays

**Current state:** sun *position* is genuinely astronomical (`core/sun.ts`'s `solarPosition()`, a real simplified-NOAA solar geometry formula from latitude/day-of-year/clock time). Sun *rendering* is a hand-art-directed 2D layered stack (bloom, horizon smear, starburst, lens ghosts) — stylistically strong, not physically simulated, and that's fine to keep as-is; it's not the weak link. **Godrays are the weak link, in all three backends identically**: `godrayPlacement.ts`'s `buildGodrayShafts()` produces a seeded fan of *fixed* triangular polygons radiating from the sun's screen position, masked/clipped against the terrain silhouette. It's the same static shaft list reused by SVG, and re-rendered as 3D-positioned (but still hand-authored) triangles in `three/GodrayShafts.tsx`. Real trigger conditions are physically motivated (`core/optics.ts`'s bell-curve gate on cloud density × elevation × haze), but the visual itself never actually interacts with scene geometry per pixel.

### 5.1 Screen-space volumetric godrays (the real fix, 3D path only)

This is the classic "crepuscular rays" post-processing technique and is very achievable now that §1.2 adds a post-processing pipeline:
1. Render an occlusion pre-pass: everything in the scene rendered pure black, *except* the sun/bright sky rendered at full brightness (or reuse an emissive-only pass).
2. Radially blur that pass from the sun's screen-space position (a handful of decreasing-weight samples along the vector from each pixel toward the sun — this is a well-documented, cheap technique, no raymarching required).
3. Additively composite the result over the final image, gated by the existing `optics.godray` strength value so the *triggering logic you already have* (cloud density/elevation/haze bell curve) stays exactly as-is — only the visual technique changes.

The payoff: rays will genuinely thread between real tree branches, roofline edges, and cloud gaps, changing every frame as the camera or clouds move — something no amount of hand-tuned triangle fans can do, and the single biggest "this looks fake" tell currently in the scene.

### 5.2 Halo — leave as-is

`layers/Halo.tsx`'s 22° halo ring is a reasonable, cheap, physically-plausible effect already; not worth the cost of a real ice-crystal ray-optics simulation for a background detail.

---

## 6. House / Cabin

**Current state:** already the most technically mature 3D element in the codebase. `three/CabinMesh.tsx` has real extruded wall/roof/chimney geometry, procedurally baked log/shingle textures, and — notably — `meshPhysicalMaterial` windows with `clearcoat`/`reflectivity` that **genuinely track the real directional light**, which is a level of realism nothing else in the scene has yet. `ChimneySmoke.tsx` does real per-frame puff animation (rise/sway/size), well ahead of the SVG's 3-circle CSS loop.

### 6.1 Close the wind-sway wiring gap

`House.tsx` (SVG) computes a `smokeDrift` value from wind but the audit found it **isn't actually plumbed into `ChimneySmoke`'s sway** in the 3D path — the pieces exist, they're just not connected. Wire `windSpeed`/`windDirX` (via the shared wind hook from §1.1) into the puffs' horizontal drift.

### 6.2 Small additional polish (low effort, once §1.1 exists)

- Subtle **flicker** on the window emissive intensity at night (very small random/sine variation) to suggest firelight rather than a flat lit rectangle.
- **Snow accumulation** on window sills/roof ridge edges that scales with `snowCover`, beyond the existing roof-cap mesh — a thin accumulated-snow strip along horizontal ledges reads very well for "lived-in" realism.
- Warm-vs-cool **color temperature contrast** between the window glow and the ambient exterior light (already partially implicit via emissive color choice — worth explicitly pushing the window color warmer as ambient light cools toward blue hour/night, for a stronger cozy-cabin effect).

---

## 7. Grass / Meadow

**Current state:** this is the most clear-cut regression in the entire audit. SVG (`layers/Meadow.tsx`) has real per-blade bezier geometry *and* reactive wind sway (`swayDuration = 3.6 - wind * 2.2`, faster at higher wind, plus a "gust" variant on ~40% of tufts). The 3D equivalent (`three/VegetationInstances.tsx`) has genuinely nicer geometry — real instanced tapered-blade meshes with per-instance jitter, built from a real heightfield ground (`GroundMesh.tsx`) rather than a flat polygon — but **there is no per-frame update at all**. Blade transforms are set once in a `useEffect` and never touched again. In `scene3D` mode, grass that visibly sways in every other mode of the app goes completely static.

### 7.1 Add vertex-shader wind sway to the grass `InstancedMesh` (do this early — cheapest high-impact item on the whole list)

This does **not** need a per-frame CPU update of instance matrices (which would be expensive at grass-field scale). Instead, extend the material's vertex shader (via `onBeforeCompile` on a `MeshStandardMaterial`, or a small custom `ShaderMaterial`) to bend each blade's *top* vertices (leave the root fixed) by an offset like:

```
bendAmount = sin(u_time * windSpeed + hash(instancePosition.xz)) * windSpeed * heightFactor
```

— where `heightFactor` is 0 at the blade base and 1 at the tip (so blades pivot naturally rather than translating rigidly), and the per-instance `hash(instancePosition.xz)` phase offset is what makes a whole field ripple rather than pulse in unison. This is the standard "grass shader" technique used across essentially every game with animated grass, and it's a single uniform (`u_time`) plus a few lines of vertex shader — no new geometry, no new draw calls, no CPU cost. Apply the same `heightFactor`-weighted bend to the flower stems in `FlowerField`.

### 7.2 Gust variant

Match the SVG's ~40%-of-tufts "gust" behavior by giving a per-instance random subset a stronger bend multiplier — same hash-based selection technique, one extra `if` in the vertex shader.

---

## 8. Trees / Forest

**Current state:** `three/ForestInstances.tsx` is a real technical upgrade over SVG — genuine `LatheGeometry`-revolved conifer profiles (two distinct silhouette profiles split by hash, not one repeated cone), separate instanced trunks and dead-snags, and real shadow casting. Like grass, though, **there is no animation at all** in either backend — no wind sway exists for trees anywhere in the codebase today, SVG or 3D.

### 8.1 Add canopy sway (same technique family as §7.1)

Trees need a gentler, lower-frequency version of the grass technique: a small per-instance sine sway of the *trunk-and-crown as a rigid unit* (pivoting from the base) rather than per-branch deformation — much cheaper, and visually correct for how conifers actually move in wind (they sway as whole trees, not with fluttering foliage the way broadleaf trees do). Vary phase/amplitude per-instance via the same position-hash trick so a whole hillside of trees doesn't sway in lockstep.

### 8.2 Forest reflected in water

Once §2.1's planar reflection exists, near-shore trees will automatically appear in the lake reflection for free — worth calling out as a reason to sequence water before this polish, not after.

---

## 9. Mountains / Terrain

**Current state:** already strong. `three/TerrainMesh.tsx` extracts the *actual* SVG ridge silhouette and extrudes it into a real heightfield with computed per-vertex normals — meaning a single directional light correctly shades ridgelines at any sun angle, and it has a genuine alpenglow last-light crest-tint (`core/optics.ts`'s `AlpenglowState`) that the SVG mountains layer doesn't even implement. This is in good shape.

### 9.1 Surface detail via triplanar texturing

Current shading is per-vertex-color (rock/snow/alpenglow blend) at a fairly coarse mesh resolution, so up close (or at low sun angles where lighting variation matters most) it can look smooth/plasticky rather than rocky. A **triplanar-projected normal/detail texture** (tileable rock normal map projected along X/Y/Z and blended by surface normal, so it needs no UV unwrapping on the terrain) is a standard, moderate-effort way to add per-pixel rock detail without touching the underlying geometry or weather logic at all.

### 9.2 Snow specular sparkle

Direct sunlight on snow produces the same kind of high-frequency specular glitter water does (it's literally the same physical phenomenon — light glinting off many small randomly-oriented facets). Since the Cox-Munk-style glitter math already exists and is proven in `webgl/shaders.ts`, port a cheap version of it onto snow-covered terrain/roof surfaces gated by `snowLineFrac`/`snowCover` and direct sun visibility — reusing existing math rather than inventing a new technique is why this is ranked low-effort/medium-impact.

### 9.3 Cloud shadows — see §3.2 (applies here too, arguably the highest-value single addition to terrain realism).

---

## 10. Moon & Stars

**Current state:** moon phase/illumination/elevation is genuinely real astronomy (`core/moonPhase.ts`, a real synodic-month calculation with a correct semicircle-limb/elliptical-terminator path, not the common "two circles" approximation — the code comments explicitly call out why that approximation is wrong). Both renderers stay pixel-consistent since they share the same `Path2D` construction. **Stars are the one place where the "everything else is real astronomy" pattern breaks down**: `layers/Stars.tsx` is a fixed 150-star pattern from a single hardcoded seed (`mulberry32(1234)`), generated once at module load, with no relationship to date, time, or latitude — and there is **no 3D star field at all**; stars stay SVG-only even in `scene3D` mode.

### 10.1 Astronomically real star field

Given the sun and moon already use real position math, the star field is the obvious next piece to make consistent: project a modest real star catalog (the ~500 brightest stars is plenty for a background effect and is a small embeddable data table — magnitude + right ascension + declination) through local sidereal time and the same latitude already used for `solarPosition()`, so the star field actually rotates with time/date and shifts with latitude the way the rest of the sky does. This also opens the door to recognizable constellations near the horizon, which is a nice, free "someone cared about this" detail.

### 10.2 3D star field for `scene3D`

Add a simple large-radius point-sprite sphere (or a shader on the sky dome from §3.1) so stars exist in the 3D scene at all, with real depth (behind clouds/moon, correctly occluded) rather than being permanently absent.

### 10.3 Rare shooting stars

Small, cheap, high delight-per-effort: an occasional (very low probability per frame, only on clear nights) fast streak — a single animated line/sprite with a short lifespan. Pure polish, not required for the core plan.

---

## 11. Weather Effects (rain / snow / fog / rainbow / lightning)

**Current state:** this subsystem is already quite well designed — both backends correctly branch on decoded WMO `precipKind` (not one generic severity slider), and the 3D precipitation (`three/PrecipitationInstances.tsx`) is real per-frame instanced-mesh animation, properly depth-placed so precipitation can be occluded by the cabin/forest (SVG's is a flat overlay by necessity). Lightning flash is computed analytically per-frame, not a copy-pasted CSS keyframe. Rainbow geometry/coloring is physically correct in both backends (correct antisolar centering, correct spectral ordering implying Alexander's dark band). **Fog is the weak point**: both backends render it as flat 2D billboard planes with a soft radial gradient — better than nothing, not remotely volumetric.

### 11.1 Layered volumetric-feeling fog (3D path)

A full raymarched volumetric fog is disproportionate effort for this app. A much cheaper approximation that reads almost as well: **multiple depth-sorted semi-transparent fog planes at different world depths and heights**, each drifting independently and with height-based density falloff (denser near the ground/water, thinning with altitude) — essentially a "layered cards" volumetric fake, a well-established real-time technique. This also naturally interacts correctly with godrays (§5.1) once both exist, since light shafts passing through fog layers is one of the most visually rich effects available for very little extra cost.

### 11.2 Wet-surface response to rain

Currently no surface in the scene visibly changes appearance during rain (only the water itself dampens). Add a rain-wetness factor that: darkens exposed roof/ground diffuse color slightly, and adds a thin Fresnel-based specular sheen (same math family as water/snow glitter) to roofs and any exposed rock/ground — the classic "wet asphalt" look, scaled by `rainIntensity` and fading out over a short window after rain stops (avoids an unrealistic instant dry-off).

### 11.3 Puddle formation (stretch)

Small flat reflective patches on the ground mesh that fade in during sustained rain and fade out afterward, using the same planar-reflection approach as §2.1's lake (can literally reuse the same reflection render target). Rank this after the core water work, not before — it's the same technique applied a second time, so it gets much cheaper once §2.1 exists.

---

## 12. Lighting Model & Materials (`three/SceneLighting.tsx`)

**Current state:** genuinely solid foundation — one hemisphere light plus two real directional lights (sun and moon, both correctly positioned from the same astronomy driving the 2D layers), proper shadow maps with a sized-to-scene orthographic frustum, and mostly-correct material choices (`MeshStandardMaterial`/`MeshPhysicalMaterial` for lit surfaces, `MeshBasicMaterial` deliberately for self-illuminated effects like fog/smoke/precipitation).

### 12.1 Image-based ambient lighting

Right now ambient contribution is just the hemisphere light's two flat colors. Once §3.1's sky dome exists, bake it (or a cheap approximation of its zenith/horizon colors) into a small environment map and feed it to `scene.environment` — this gives the cabin's clearcoat windows and the new water surface a believable sky reflection in their ambient specular response, rather than only ever reflecting the two hard-edged directional lights. This is a natural pairing with §2.1 and §3.1, not a standalone task.

### 12.2 Ambient occlusion

A cheap SSAO pass (also available via `@react-three/postprocessing`, so effectively free once §1.2's pipeline exists) will noticeably ground the cabin against the terrain and trees against each other — currently everything is lit correctly but nothing self-shadows at the contact-crevice scale that sells "solid object sitting on ground."

---

## 13. Suggested Phasing

This groups the above into shippable chunks, roughly ordered so each phase's output makes the next phase easier or more impactful.

**Phase 1 — Foundations + cheapest wins (days, not weeks)**
- §1.1 shared wind/time hook
- §7.1 grass wind sway
- §4.1 cloud wind-drift fix
- §6.1 chimney smoke wind wiring
- §1.3 `scene3D` capability detection + error boundary

**Phase 2 — The big visual anchor**
- §1.2 post-processing pipeline (bloom/tonemap/vignette)
- §2.1 real 3D water mesh with vertex-displaced waves, reused Fresnel/glitter, planar reflection
- §2.2 rain/fog reactivity for water (both the new 3D water and the existing WebGL shader)

**Phase 3 — Light behaving like light**
- §5.1 volumetric screen-space godrays
- §3.2 / §9.3 cloud shadows on terrain and water
- §12.1 image-based ambient lighting
- §12.2 SSAO

**Phase 4 — Everything else moving**
- §8.1 tree canopy sway
- §4.2 cloud shape/morph variety
- §11.1 layered volumetric fog
- §9.1 terrain triplanar detail texture
- §9.2 / §11.2 snow and wet-surface specular sparkle

**Phase 5 — Polish and delight**
- §10.1 / §10.2 real star field (astronomical + 3D)
- §6.2 cabin window flicker/snow ledges/color temperature
- §10.3 shooting stars
- §11.3 puddle reflections
- §7.2 gust variant

---

## 14. Notes on Verification

The project already has a strong convention of unit-testing pure computation (`core/*.test.ts`, `three/*Placement.test.ts` etc.) and a snapshot harness (`scripts/snapshot.mjs`, driven by the `?t=&lat=&clouds=&rain=&wind=&storm=` dev-override query params already wired in `App.tsx`). Keep that pattern for this work:

- Any new pure placement/animation math (wave displacement formulas, wind-hash functions, star projection) should get the same kind of deterministic unit tests as `cloudPlacement.test.ts`/`godrayPlacement.test.ts` already have — seeded inputs, exact expected outputs.
- Use the existing dev-override query params to snapshot the new water/godrays/fog across a spread of conditions (clear noon, storm, dusk with high wind, snow) before and after each phase, the same way the existing snapshot script presumably already exercises weather variety.
- Because `scene3D` currently has no fallback (§1.3), test the new capability probe explicitly on at least one deliberately-degraded environment before treating Phase 1 as done — a silent full-scene failure is worse than staying on SVG.
