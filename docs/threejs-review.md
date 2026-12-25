# Three.js game architecture review

The most useful performance change was in the trees. A single draw call in the Devonport street scene sent **275,232 triangles** of fine leaf detail to the renderer. The broad, solid foliage underneath already gives each tree its silhouette and shadow. We can keep the painted leaves close to the player, omit them from shadow casting, and stop drawing them at flight altitude.

## Measurements

I sampled `renderer.info.render` after drawing the outdoor scene in headless Chrome at 1000 × 650, using the bundled terrain, daylight and the opening cloud preset. The comparison isolates the foliage changes in the weather build. The camera stays still in both captures. For the airborne view, open the map, choose Devonport and travel. The [Three.js renderer counters](https://threejs.org/docs/pages/WebGLRenderer.html) measure submitted geometry. Frame time on a phone still needs a hardware test.

| View | Draw calls before → after | Triangles before → after | Reduction |
| --- | ---: | ---: | ---: |
| Buchanan Street on foot | 237 → 234 | 1,907,626 → 1,572,778 | 17.6% |
| Devonport at 155 m | 344 → 341 | 1,700,575 → 1,365,727 | 19.7% |

In the final Devonport storm capture, the renderer reported 343 calls and 1,372,397 triangles, plus rain lines. The number of visible objects changes with the camera, fog and moving wildlife. These samples are useful for spotting regressions in the same views.

- `landscape.ts` keeps shadows on the solid canopies. Individual petals, grass blades and outer leaf sprays still receive light and shadow.
- `earth.ts` hides those three batches above 94 m and restores them at 78 m. Separate thresholds prevent flicker as the plane bobs. Streamed batches inherit the current setting.
- `main.ts` reuses the camera’s obstruction probe, sight line and boom vectors across frames.

## Why a successful search looked broken

On a 375 × 730 touch viewport, a London result came back with the right coordinates but its marker measured about 1.3 CSS pixels across and sat outside the map. A global 24 px SVG rule shrank the whole Leaflet overlay to icon size. The icon style now leaves Leaflet in control of its overlay dimensions. The map tests check the visible marker’s bounds and centre after changing the destination, in addition to the destination text.

The location list is available as soon as the atlas opens. Saved stops, names with accents and the built-in city list work even if the search provider is down. Starting a different search clears the selected pin and cancels the previous request. A slow response cannot replace the new selection.

## What to keep

**One animation loop and one renderer.** Outdoor play, the reef, home editing, rooms and portraits share the renderer. Outdoor simulation pauses while a dialog is open. The frame delta is capped at 60 ms. Weather uses elapsed simulation time, so closing the map does not suddenly advance a storm. The existing split between movement, rendering and input follows the separation described in the [Three.js game guide](https://threejs.org/manual/pages/game.html).

**One source of truth for weather.** `weather.ts` advances the fronts, moves banks and funnels, and samples the player's position. The aircraft receives crosswind, bank and lift from that field. The same cloud density controls fog. The simulation can run without a DOM or GPU. `weatherView.ts` owns five reusable batches for billows, rays, rain, the funnel and swirling debris. `sky.ts` supplies the shared noise texture, sunlight, sea reflections and haze. This uses [instancing](https://threejs.org/docs/pages/InstancedMesh.html) to keep clouds and debris cheap to submit. Transparent layers can still cost time when they cover many pixels.

**Separate map intent from vehicle changes.** `atlas.ts` returns a geographic selection. `main.ts` distinguishes a map flight, a walking start and a watercraft launch with a typed trip. `Rides.bind` starts at the destination without replaying a takeoff. Ordinary vehicle changes retain the parachute, splashdown and other transitions. The previous world stays available until its replacement loads.

**Own resources at the right lifetime.** The renderer, sky and weather persist across trips. Each Earth owns its terrain, horizon tiles, neighbours and local textures. Keep shared materials alive while disposing of replaced per-world buffers and maps, following the [Three.js cleanup guide](https://threejs.org/manual/pages/cleanup.html). After warming both scenes, two successive harbour returns in the development profile each reported 150 geometries and 30 textures. This short check cannot rule out slow leaks.

## Next engineering priorities

1. **Measure sustained flight on a phone.** Fly at boost over a tile boundary, through a cloud and into rain. Compare the 95th percentile frame time to 33 ms for a 30 fps device. Track time spent rebuilding neighbourhoods separately from GPU time. If the GPU dominates, test a smaller shadow map and a lower drawing-buffer pixel ratio before reducing model detail. If CPU spikes line up with `Earth.load`, spread decoration work over several frames and keep the previous collision data until the replacement is ready.
2. **Separate vehicle art from handling.** `rides.ts` contains model construction, transport controls, vehicle state, collision probes and the aircraft controller. Move model factories out first. Then extract the flight calculation as a pure step with explicit inputs for terrain clearance and air forces. Reuse the existing motion, parkour and transfer tests to protect the feel of switching rides.
3. **Measure allocations during long flights.** `Earth.floor` filters road meshes on every query, and the flight look-ahead loop creates temporary vectors. Cache the deck list when road layers change and reuse the probes if the allocation profile confirms these are hot. Retain the hill and rooftop camera tests.
4. **Plan search capacity before a wider launch.** The public [Photon demo](https://github.com/komoot/photon#demo-server) is intended for occasional searches. The city index loads only with the atlas. Typing searches locally and only a submitted name or address reaches Photon. Use a hosted or self-managed compatible endpoint through `VITE_PHOTON_URL` as traffic grows. Test tile access separately because finding a name and loading its terrain are independent requests.

## Regression checks

Run `npm test` for the production build and browser tests. The smaller set `npm test -- tests/atlas.spec.js tests/flight.spec.js tests/weather.spec.js tests/interaction.spec.js` covers the map, camera, both flight views, weather and controls. Tests intercept public services. For a manual smoke test, pick Harbour, fly straight through the opening cloud, circle a tornado, switch to the submarine over water and then return to the street. Check the WebGL console and verify that the map works after a second trip.
