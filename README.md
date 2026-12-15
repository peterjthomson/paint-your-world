# Create & Explore by Fox

A Three.js painting game on a little slice of Earth. Start on Buchanan Street in Devonport, Auckland, walk up to a cottage and give it a splash of colour. Then take a ride and let the vehicle do the painting.

![The fox painting a cottage, a roof, a tree and the road in Devonport](docs/paint.jpg)

## Run locally

Use Node.js 22.12+ or 24 and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the local address shown by Vite. No API key, database or account is needed. The starter neighbourhood ships with the game. Searching, opening the street map and visiting other parts of Earth need an internet connection.

## Play

- Walk with **WASD** or the arrows. Hold **Shift** to run. On a touch screen, drag the stick.
- Drag the scene to look around and scroll to zoom. Tap **Map** or press **M** to search, choose a result or drop a pin, then press **Travel**. The fox marks your current spot.
- Pick one of seven colours and tap a surface. Open the splat menu for eight patterns, four brush sizes and **Clean a whole object**. **E** selects the eraser, **B** selects the brush and **Z** undoes the last change.
- Use the transport capsule at the bottom. On narrow screens, tap the current ride to open it. Use **W/S** to go forward or reverse, **A/D** to steer. On a guided train, **A/D** turn the camera. **Space** or the trail button toggles automatic painting. You can still click to cast individual splashes.
- For real tracks, try **Map → Wellington train → Travel**. Press **W** to leave the station. Use **Map → Devonport → Travel** to get back.

| Ride            | Paint effect                                                               |
| --------------- | -------------------------------------------------------------------------- |
| Bike            | A dotted line                                                              |
| Scooter         | A string of stars                                                          |
| Car             | A broad, winding snail trail with droplets                                 |
| Train           | Luminous lines, a wash across the track bed and splashes on nearby scenery |
| Boat            | A widening wake of colour                                                  |
| Propeller plane | Rapid forward splashes from alternate wings using the selected pattern     |

## What is saved

The game keeps your location, camera, recent stops and paint in this browser's local storage. Use the same browser profile and site address to return. It resumes on foot. Clearing site data deletes your work. Long paint runs are grouped for undo in the current session. After a reload you can undo individual nearby marks. Very long painting sessions can reach the browser storage limit. A warning appears if a save fails.

The game never asks for your device location. Place queries go to the search provider only when submitted. The map and terrain services receive tile requests for the places you view. Avoid entering private addresses into public search services.

## Scope

This is the first playable milestone plus lightweight transport. Roads, water, railways, relief and building footprints come from map data. Small houses are stylised approximations, streets are paved like garden paths and elevation is softened. Gardens, tree placement, clouds and distant hill silhouettes are decorative. Incomplete mapping can produce sparse scenery or disconnected routes. Trains seek a mapped railway within 90 metres. Otherwise they use a temporary street track or can be steered in open country. Boats can glide on land. The plane adjusts its height automatically.

The next milestone is entering a building and decorating its interior. Other species, wardrobes, shops and currency are still future work.

## Development

```sh
npm run build
npm run preview
npx playwright install chromium
npm test
```

To use an installed Chrome instead of Playwright's Chromium, run `CHROME_CHANNEL=chrome npm test`. The tests build the production bundle, serve it on port 4178 and exercise painting, travel, reloading, movement, touch controls and vehicle trails. Search responses and street map tiles are intercepted in the tests. The 3D scene uses the bundled geographic data.

### Implementation choices

- [Streets GL](https://github.com/StrandedKitty/streets-gl), [OSM Buildings](https://github.com/OSMBuildings/OSMBuildings) and [ThreeGeoPlay](https://github.com/lorenzoMezza/Three-geo-play) informed the comparison of complete map renderers. [three-map-terrain](https://github.com/whidrubeld/three-map-terrain) provides a compact MIT-licensed foundation with elevation sampling, vector tile decoding, Mercator conversion, draped roads, bridges and building extrusion in Three.js meshes. This lets the game raycast against the same geometry it displays.
- `src/earth.ts` streams terrain tiles around a local origin, shares zoom-14 vector sources across layers and drops distant tiles. `src/landscape.ts` batches the procedural cottages, trees, flowers and street furniture into instanced meshes with distance-dependent detail.
- `src/paint.ts` records geographic coordinates, surface normals, feature or generated owner IDs, colours and pattern parameters independently of the source data. [DecalGeometry](https://threejs.org/docs/pages/DecalGeometry.html) clips projections to surfaces. A canvas texture atlas and one combined mesh keep the draw count independent of the splash count. A large source map edit may change where a stored splash appears.
- `src/fox.ts` and `src/rides.ts` build and animate the characters and vehicles. The models and UI illustrations are original. [Lucide](https://lucide.dev/license) supplies interface icons and [Nunito](https://fontsource.org/fonts/nunito) is bundled locally.
- [Leaflet](https://leafletjs.com/) renders the travel map. [Photon](https://github.com/komoot/photon#demo-server) handles occasional, submitted searches. For wider use, set `VITE_PHOTON_URL` to your own compatible search endpoint and `VITE_MAP_TILES` to a suitable XYZ tile template. Update the visible credits for any replacement providers. Follow the [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/).

## Map and terrain credits

[OpenFreeMap](https://openfreemap.org/) · [© OpenMapTiles](https://openmaptiles.org/) · [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). OpenStreetMap data is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). The OpenMapTiles schema is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The bundled files are unchanged tiles for XYZ 14/16147/9997, accessed 15 December 2026.

- [devonport.pbf](public/data/devonport.pbf) is an [OpenFreeMap planet tile](https://tiles.openfreemap.org/planet/20261122_124456_pt/14/16147/9997.pbf) using the OpenMapTiles schema.
- [devonport.png](public/data/devonport.png) contains [Mapzen Terrarium elevation values](https://s3.amazonaws.com/elevation-tiles-prod/terrarium/14/16147/9997.png) from [Terrain Tiles on AWS Open Data](https://registry.opendata.aws/terrain-tiles/). New Zealand terrain data © Crown copyright 2011, Land Information New Zealand and the New Zealand Government. All rights reserved. See the [full terrain source credits and licences](https://github.com/tilezen/joerd/blob/master/docs/attribution.md), also linked from the game.
