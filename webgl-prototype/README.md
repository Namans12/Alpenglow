# Sky + Water WebGL2 Prototype

A throwaway, standalone comparison piece for the Alpenglow SVG scene. Raw
WebGL2, no build step, no libraries (no Three.js, no bundler, no npm
dependencies). It renders **only** sky + water full-bleed, plus a thin dark
silhouette line at the horizon for grounding — no mountains, no cabin, no
precipitation. That is intentional: the only question this prototype answers
is "is a WebGL sky/water layer worth it," not "can WebGL replace the whole
scene."

## How to open it

Easiest: double-click `index.html` — it runs directly over `file://` with no
server, since everything is plain concatenated `<script>` tags (no ES
modules, so no CORS restrictions on local files).

If your browser is picky about `file://` and WebGL (some browsers restrict
certain texture/extension behavior over `file://`), serve the folder with any
static server, e.g. from this directory:

```
python -m http.server 8080
```

then open `http://localhost:8080/index.html`. Both were tested during
development; both work identically.

Requires a browser with WebGL2 (any current Chrome/Edge/Firefox). There is no
fallback renderer — if WebGL2 is unavailable you'll see a red error box
instead of a canvas.

## Files

- `index.html` — page shell, the control panel (range inputs), and a small
  inline `window.onerror` hook that surfaces any JS error into a visible red
  box (in addition to shader compile errors, which `main.js` also routes into
  that same box).
- `shaders.js` — all GLSL source as template-literal strings: the fullscreen
  triangle vertex shader, the sky+water scene fragment shader, and the
  bright-pass / blur / composite fragment shaders used for bloom.
- `main.js` — WebGL2 setup, the 5-pass render loop (scene → bright-pass →
  blur × 3 (ping-pong, horizontal+vertical) → composite/tonemap), resize
  handling, and the slider/autoplay wiring.

## Controls

- **Sun elevation** (-90° to 90°): the primary driver. Matches
  `SceneState.sun.elevationDeg` from the real app. Drives both the sky's
  Rayleigh/Mie color and the water's reflected sky + glitter direction.
- **Wind / roughness** (0–1): scales wave amplitude *and* frequency (choppier,
  not just taller, at high wind) and drives the Cox-Munk-style specular
  glitter spread — near 0 the sun's reflection collapses to a small bright
  near-mirror point; near 1 it spreads into a wide, dim sparkling column.
- **Cloud / haze amount** (0–1): desaturates and flattens the sky (lifts the
  black point, pulls toward luma) and dims/softens the sun and its aureole.
  Lower-fidelity than the other two by design (per the brief, this was
  explicitly lower priority).
- **Auto-animate checkbox** (on by default): slowly oscillates the sun
  elevation through a full night→sunrise→noon→sunset→night cycle (~90s
  period) so the scene looks alive with no input. Waves always animate via
  elapsed time regardless of this checkbox. Touching the elevation slider
  immediately switches it off (and unchecks the box) so your input always
  wins; wind/haze sliders just update live, no interaction with autoplay.

## What's actually implemented, and where it lives

**Sky** (`SCENE_FRAG_SRC`, `atmosphere()` function): per-pixel Rayleigh term
using channel-weighted scattering coefficients (`BETA_R`, blue > green > red,
same reason skies are blue and sunsets are red), an *excess air-mass*
formulation (optical depth relative to straight-up, not raw `1/sin`) so the
sky actually reaches a clean neutral blue at high sun instead of staying
tinted forever, a Mie aureole (`pow(cosTheta, miePower)`) that widens and
brightens as the sun nears the horizon, an HDR sun disc (up to ~220x normal
brightness pre-tonemap) with a soft core+halo falloff, and a night floor that
fades the whole sky to dim indigo as the sun drops below roughly -20°. All of
it is continuous in both view angle and sun elevation — there is no
branching on elevation ranges, no keyframes, no lookup table.

**Water** (same shader, `uv.y < horizon` branch): world-space wave sampling
reconstructed from the view ray/horizon intersection (so ripples have real
spatial scale and naturally foreshorten near the horizon), 4 layered
directional sine waves for the normal perturbation (amplitude + frequency
both wind-scaled), Schlick Fresnel blending water-body color into the
*actual* reflected sky color (via a second call into the same `atmosphere()`
function with the reflected view ray — this is not a hardcoded blue, it's
the same physically-motivated color the sky uses), and a Cox-Munk-ish
specular term (`pow(dot(normal, halfVector), shininess)`, with shininess
*and* an explicit peak-dimming multiplier both driven by wind, so energy
visibly spreads rather than just "getting wider for free").

**Bloom**: real 5-pass pipeline — HDR scene render (RGBA16F) → bright-pass
threshold extract at half resolution → 3 iterations of separable Gaussian
blur (ping-ponged) → additive composite → ACES filmic tonemap → gamma
correction. This is the actual thing requested as a stretch goal, not just
the "minimum" per-pixel tonemap fallback — it was cheap enough to include
given raw WebGL2 has direct FBO/float-texture access.

## Verification notes

Tested via the Claude Code browser tool (both direct `file://` and a local
`python -m http.server`). No console errors, no shader compile errors, no
WebGL errors (`gl.getError()` checked after every pass). Confirmed visually
and via direct pixel readback at several sun elevations:

- **Noon (~70°)**: pale blue sky (RGB roughly 150-240 range, blue channel
  highest throughout), water strongly reflective near the horizon and
  markedly darker/more "body color" dominant near the bottom of frame —
  i.e. the Fresnel gradient is real, not a flat blend.
- **Sunset (~2-3°)**: warm gold near the horizon deepening to red/maroon
  higher up, water tinted matching red-purple, sun disc bloated and diffuse
  (wide Mie term, as specified).
- **Night (~-50 to -90°)**: uniform dim indigo, no pure black, no residual
  warm tint.
- **Wind 0.02 vs 1.0** (same elevation): glitter collapses to a small tight
  near-mirror image of the sun at low wind, and visibly widens into a broad,
  dimmer, choppier sparkle band at high wind — confirmed both by screenshot
  and by the shader math directly (shininess and peak-brightness are both
  wind-driven, in opposite directions).

One real bug was caught and fixed during this pass: the initial optical-depth
formula for extinction never actually reached zero at high sun elevation
(it asymptotically approached ~1.05 rather than 0), so the whole sky stayed
warm-tinted regardless of the elevation slider. Fixed by reformulating optical
depth as *excess* air mass relative to the zenith. A second minor robustness
fix: `resize()` now falls back to `window.innerWidth/innerHeight` if the
canvas briefly reports zero client size (e.g. before first layout/paint),
so it can't permanently lock in a degenerate 1x1 backing buffer.

## Honest tradeoff assessment (for the hybrid-renderer decision)

**What you'd gain by moving sky/water to WebGL:**

- **True continuity.** The SVG version is fundamentally a finite set of
  gradient stops/keyframes; this shader is a closed-form function of sun
  elevation and view angle. There is categorically no "which stop are we
  between" seam to hide, at any elevation, including exact sunrise/sunset
  crossing. If the real app ever needs sun elevation to update smoothly at
  60fps (vs. discrete weather/time updates), this is the only way to avoid
  visible banding.
- **Real Fresnel + per-pixel wave normals.** The SVG's 18 sliced reflection
  bands are a reasonable illusion at a glance, but they cannot produce
  genuinely continuous per-pixel distortion — this shader's reflection
  warps at the same resolution as the waves themselves, and Fresnel is an
  actual angle-dependent function rather than a hand-tuned band opacity
  curve.
- **Actual HDR bloom.** The SVG sun is, structurally, incapable of reading as
  "overexposed" — it's flat vector fills, so brightness caps at opaque
  white. The tonemap step here is the only way to get the "the light source
  is genuinely brighter than the display can show" feeling.

**What it costs, concretely:**

- **Determinism/testability.** The SVG scene is almost certainly snapshot-
  testable (deterministic markup for a given `SceneState`). This shader is
  not meaningfully snapshot-testable in the same way — you'd be asserting on
  rendered pixels from floating-point trig across GPU vendors/drivers, which
  is exactly the kind of test that's flaky across CI runners and even across
  a user's own GPU driver updates. Any regression test would have to be
  visual-diff-with-tolerance at best, or move to testing the *inputs* to the
  shader (uniforms) and trust the math, which doesn't catch actual rendering
  regressions.
- **Accessibility / reduced motion.** The auto-animate here is a naive
  `requestAnimationFrame` loop with no `prefers-reduced-motion` handling
  built in (easy to add, but it's a whole new code path that has to be
  wired through, and unlike CSS/SVG keyframes there's no "just stop the
  animation" — you have to explicitly branch the shader/loop to freeze
  motion, and separately decide whether "reduced motion" should also kill
  the wave shader or just the elevation auto-drift). SVG's declarative
  keyframes get this closer to free.
- **Debuggability.** An SVG gradient stop is inspectable in devtools as an
  actual DOM node with actual attribute values. A shader uniform driving a
  `pow(cosTheta, miePower)` term is not inspectable by a non-shader-fluent
  contributor without instrumentation; if this look ever needs tweaking by
  someone who isn't comfortable in GLSL, that's a real velocity cost the SVG
  version doesn't have.
- **Failure mode.** If WebGL2 or a needed extension (`EXT_color_buffer_float`)
  is unavailable — some locked-down corporate browsers, some older
  integrated GPUs, definitely any environment doing server-side/headless
  rendering of the scene for e.g. a static export or thumbnail — this
  degrades to nothing rather than gracefully. SVG degrades to "still an
  image" essentially everywhere, including print/PDF export paths.
- **Compositing complexity.** This prototype is one canvas covering the
  whole viewport. A real hybrid renderer sandwiching this between SVG
  terrain/cabin/precipitation layers means: getting the horizon line to
  align pixel-perfectly with the SVG mountain silhouette at every viewport
  size, keeping the WebGL canvas's DPR/resize behavior in lockstep with the
  SVG viewBox, and figuring out z-index/compositing so precipitation (rain,
  snow) reads as in *front of* the water but the water's own reflection
  still needs the mountain silhouette *composited into it* (this prototype
  fakes that with one flat procedural ridge line — the real app's actual
  jagged mountain silhouette would need to be fed into the water shader
  somehow to reflect correctly, which is nontrivial: either rasterize the
  SVG silhouette into a texture and sample it, or duplicate the mountain
  geometry in a second WebGL draw call).

**Bottom line:** the fidelity gain for sky continuity and the sun's bloom is
real and immediately visible side-by-side — it is not a subtle difference.
The wave/Fresnel gain is real but more marginal in practice at the distances
and speeds this scene actually needs (the SVG's 18-band illusion is more
convincing than it sounds, per the brief's own framing). If a hybrid is
pursued, the cheapest-to-de-risk slice is probably the sky *alone* (a single
canvas layer that only replaces the current sky gradient/sun, leaving water
as SVG) — that isolates the highest-value, lowest-integration-risk piece
(no silhouette-reflection problem, no need to match wave motion to anything
else) from the higher-cost, harder-to-integrate water layer.
