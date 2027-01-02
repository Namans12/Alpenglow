# Stage bakes

The picture is path traced once in Blender (Cycles), one render per light, then relit live in the browser.

| Step | Command |
| --- | --- |
| Build scene | `blender -b --factory-startup --python blender/scene.py -- <assets> <out>` |
| Preview | `blender -b <out>/scene.blend --python blender/preview.py -- p.png 50 24 -100 32` |
| Bake reflection | `blender -b <out>/scene.blend --python blender/bake.py -- <out>/mirror mirror 64` |
| Bake camera | `blender -b <out>/scene.blend --python blender/bake.py -- <out>/main main 72` |
| Pack for web | `blender -b --factory-startup --python blender/pack.py -- <out> public/stage/lake-cabin` |

`scene.py` is the lake cabin and `nordic.py` the fjord; both load the shared helpers in `kit.py`. The fjord takes a season
(`blender -b --factory-startup --python blender/nordic.py -- <assets> <out> winter`, then `summer`) and writes `winter.blend` and `summer.blend`,
each baked and packed like the lake into `public/stage/nordic-winter` and `nordic-summer`. `fuji.py` works the same way with
`spring`, `summer`, `autumn` and `winter`, packed into `public/stage/fuji-<season>`; its trees are grown by `tree.py`.
`india.py` (materials and builders) runs `india_scene.py` (layout) and `india_dress.py` (lamps, plants, things people left out) and writes `india.blend`.
The welcome on the plastered house is `india_mural.png`, drawn by `node blender/india_mural.mjs blender` in a browser, because Blender cannot shape Hindi text.
The lane drops at `STEPS` and slopes from `SLANT`; the height below the step must match `sunken` in `src/stage/scenes.ts`, or its puddles reflect the wrong place.
The flag's cloth is not in the bake: `flag.json` says where it hangs and the page draws it, so it can fly.
`newyork.py` runs the files in `newyork/`: `python -I newyork/city.py <buildings.geojson> <out>` first turns the city's building map into `city.npz` and two ground
pictures, then `blender -b --factory-startup --python blender/newyork.py -- <assets> <out> <summer|winter>` builds the city, the landmarks, the bridge and the terrace.
The view is mirrored (river on the right), stands at 40.7640 N 73.9560 W, 162 m up, and looks south-west. A few buildings in front of the river, the avenue and the
Empire State Building are kept lower than they are. Bake into folders named `ny-summer` and `ny-winter`; the summer colour corrections below are not meant for it.
The 231 nearest buildings get real windows, sills and roof clutter from `facades_.py`; the rest carry theirs as a pattern. `YAW` in `newyork.py` turns the view and the terrace together,
and the lights of the bake turn with them. The warm strip under the railing is the `led` material plus the `lampStrip` lights in `terrace_.py`.
`villa.py` runs the files in `villa/` (`-- <assets> <out> <summer|autumn|winter>`) and borrows the lane's plaster, tiles and walls. It needs no downloads of its own: its hills are the ones west of
Lake Kawaguchi, shaped from the Fuji survey by `terrain.py villa <fuji.npz> <out>` and stood 1.3 times as high, because they fold down to the water like those round Lake Como. The villa, its garden and both villages are invented.
`blender -b <out>/summer.blend --python blender/villa/fountain.py -- <out>/fountain.json` then finds where the fountain's water falls in the picture; `pack.py` adds that to `meta.json`. A material with a value
node called `SPRING` is fountain water and one named `paving...` gets wet: the bake writes both as `marks`, which travel in the green and blue of `veg.webp`. Bake summer into a folder called `green`, to stay clear of the colour corrections below.
`fountain` in `src/stage/scenes.ts` says how far below the eye the terrace lies; the page draws the water, stops it in hard frost and lets rain leave a shine on the stones.
`kyoto.py` runs the files in `kyoto/` (`-- <assets> <out> <spring|summer|autumn|winter>`) and borrows the lane's builders and the villa's plaster. It needs no downloads of its own. The garden, the house and the ridge are invented.
The house has its own frame, turned by `TURN` about `HO`; `eaves` in `src/stage/scenes.ts` repeats that turn and the distances to the edge of the roof, so that rain and snow stop there. Materials passed to `dry()` stand under the roof and get no snow.
`kyoto/fountain.py` finds the bamboo spout and its basin. The carp are not in the bake: `src/stage/koi.ts` moves them over open water, in metres from the eye, so check their loops there if the shore (`SHORE` in `land_.py`) changes.
The builder also writes `grade.json`, which `pack.py` reads: how much colour moss and dark lacquer keep, and that the lamps shine through half-clear paper screens.
It bakes without `BAKE_LEAN` in about 5 to 6 GB. With `BAKE_PAUSE=1` the bake stops once, printing `PAUSED`, before the layers that change every material; start it again and it finishes with clean memory. Summer goes into a folder called `green` here too.
`udaipur.py` runs the files in `udaipur/` (`-- <assets> <out> <summer|winter>`): green hills after the monsoon and straw-coloured ones from November, packed as `udaipur-green` and `udaipur-dry`. The hills across Lake Pichola are survey data
(`dem.py <dir> udaipur`, then `terrain.py udaipur <npz> <out>`); the palace, the town, the steps and the pavilion are invented. The steps have their own frame, turned by `TURN` about the pavilion's corner `P0`. The builder writes `flames.json`, where the page draws the oil lamps.
`street.py` runs the files in `street/` (`-- <assets> <out> <spring|summer|autumn|winter>`) and needs no downloads of its own; all of it is invented. It is built in the street's frame and turned to face the camera at the end. Its road is the mirror plane for puddles (`S['pools']`),
so ground sheets are called `lane_`, `terrace_` or `fallen` to stay out of the reflection, and `terrace` in `src/stage/scenes.ts` is the height of the sidewalk. A material with `m['tread']` keeps wheel tracks open in the snow, where the mesh attribute `tread` is high. `S['buried']` lists the materials that vanish under snow, such as fallen leaves and grass.
Bake the summers of both into a folder called `green` and their winters into `dry`. `lamps.json` beside the street's bakes, `{"scale": 0.95}`, sets what counts as full lamp light, so that the street lamps outshine the walls they light.
`kerala.py` runs the files in `kerala/` (`-- <assets> <out>`), one look for the whole year, and needs no downloads of its own: palms, banana plants, trees and water hyacinth are grown in `plants_.py`, the boat, its woven rails, the houses and canoes built from scratch. All of it is invented.

`bali.py` runs the files in `bali/` on top of the Kerala plants (`-- <assets> <out>`), one look for the whole year. The fields lie at whole steps of 0.7 m; `watersheets`, hidden in every other picture, marks the water of each, and the `level` layer says which step it lies on, so the page knows what each field mirrors (`paddies` in `scenes.ts`). Trees and hills are flagged `whole`, so the mirror keeps the part of them below the nearest field. The village is invented; the volcano stands where Mount Agung would.

`amsterdam.py` runs the files in `amsterdam/` (`-- <assets> <out> <summer|autumn|winter> [quick]`) and needs no downloads of its own; it borrows the bicycle and the tree grower of `street/`. Canal, houses, bridge and boats are built in the canal's frame (u across, v along, turned by `TURN`, bending left past `BEND0`); the quay in front, with every clinker its own block, in the camera's. Each house is one line of `SPEC`. Its paving is called `paving...` and carries the mesh attribute `pool`, so rain collects in the low bricks (`boat` in `scenes.ts` is the eye above it). All of it is invented.

`monastery.py` runs the files in `monastery/` (`-- <assets> <out>`), one look for the whole year plus snow. First run `python -I monastery/valley.py <out>`: it grows the valley and the peaks by simulated erosion, no slope steeper than rock or scree can stand, and writes them for `hill_.py`. Prayer flags are not in the picture: `dress_.py` writes the lines they hang on to `flags.json`, `pack.py` copies them into `meta.json`, and the page hangs the cloth there and lets the wind move it (`prayers` in `scenes.ts`). Butter lamps are lights named `flame...`.

`paris.py` runs the files in `paris/` (`-- <assets> <out> <summer|winter> [quick]`). Houses, roofs and the tower are built strut by strut, nothing is downloaded. It writes `sparks.json`, places on the tower where flash bulbs go off in the first five minutes of every hour after dark (`sparkles`); `pack.py` copies them.

`lighthouse.py` runs the files in `lighthouse/` (`-- <assets> <out>`), one look for the whole year plus a layer of snow. It needs the scanned rocks listed at the top of `rocks_.py`. `sea_.py` works out how the swell bends round the rocks and writes `sea.bin` (lag, distance from rock, exposure and height for each 31 cm square) and `sea.json` (where spray is thrown up, and where the lamp stands); `pack.py` copies both. The `surf` layer holds the height of every rock near the sea, so that waves can climb it. The headland, tower and cottage are invented.
The boat has its own frame, `BM`. Its deck is a material called `paving_deck`, and `S['wetdeck']` makes the bake write where rain may lie on it; `boat` in `src/stage/scenes.ts` is how far below the eye it is. Plants low on the left bank keep clear of the clock, and nothing tall stands between the boat and the houses (`clear`).
`mugs` in `src/stage/scenes.ts` says where the coffee steams, `deck` how far below the eye the terrace lies, so rain can leave a shine on it.
A bake folder named `winter` or `summer` gets the small colour corrections in `pack.py`. A material with a value node called `LAMP`
shines only in the lamp layer (windows, street lamps, the paper lantern), and one named `sway_...` moves in the wind.
A scene with `S['pools']` has no lake: the `pool` attribute on its paving says how low each stone lies, and the page fills the lowest first when it rains.
`WINDOW` marks lit rooms (own layer; `WINID` gives each room its hour and lamp colour), and lights named `flame...` go in a layer for open flames.
`S['nosnow']` skips the snow layer where snow never lies.

Sources, run with `python -I`: `dem.py <dir> <teton|ersfjord|fuji|udaipur>` downloads elevation tiles, `terrain.py <teton|ersfjord|fuji|villa|udaipur> <dem.npz> <out>` turns them
into the mountain mesh, and `ph.py <assets> <lake|nordic|india>` downloads the models and textures; New York has its own list in `newyork/assets.py <assets>`. Fuji uses models from the first two sets, the lane from all three.
With 4 GB of graphics memory, the last layer of `bake.py ... main` (guide) can run out straight after the snow layer. Run the same command again and it adds only that layer.
If memory runs short, look at the textures first: every picture counts twice, on the graphics card and in memory. The villa caps them at 1024, finer than a pixel at its distances, and went from 8.6 to 5.8 GB.
For a scene as big as New York set `BAKE_LEAN=1`: each run bakes one layer, frees its memory and stops, so start it again until it prints `ALLDONE`. It needs about 6 GB of free memory;
watch the disk too, because Windows grows its page file when memory runs short. Streets, walls and windows there glow without being searched for light, or the lamp layer alone takes 8 GB.
Finished layers are skipped, so delete one EXR to redo just that layer. A full bake takes about 40 minutes on an RTX 3050 Ti. Blender 4.5 LTS.

The moon map in `public/stage/moon.webp` is from NASA's Scientific Visualization Studio (CGI Moon Kit, public domain).

To add a layout: build and bake another scene, pack it to `public/stage/<id>`, and add an entry to `src/stage/scenes.ts`
with its real place (`home`) and what its ground does in snow (`ground`). Bakes for other times of year go in `seasons`, with a `calendar` of when each begins. Add `still.webp` (fallback) and `thumb.webp` (272 by 153, picker).

New York's building outlines, heights and years: [NYC Open Data, Building Footprints](https://data.cityofnewyork.us/d/5zhs-2jue).

Sources: models and textures from [Poly Haven](https://polyhaven.com) (CC0). Terrain: Teton Range, Wyoming, Ersfjord, Norway, Mount Fuji, Japan, and the Aravalli hills, India, from
[Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) (USGS 3DEP, Kartverket, NASA SRTM and others).
