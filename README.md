# Create & Explore by Fox V2.1

Walk down Buchanan Street in Devonport, paint a cottage, then climb above the rooftops in a propeller plane. Bank left towards the harbour to see the wharf and Auckland skyline. Drop back down for a paint run or switch to walking to find your artwork.

![Banking over Devonport towards Auckland at golden hour](docs/sunset.jpg)

## Light over Waitematā Harbour

Press **L** or tap the sun to cycle through these views. Watch the light move across the water or walk down [Buchanan Street](docs/devonport.jpg) as cottage windows and street lamps start to glow.

| Daylight                                    | Golden hour                                       | Blue hour                                        |
| ------------------------------------------- | ------------------------------------------------- | ------------------------------------------------ |
| ![Daylight over Auckland](docs/harbour.jpg) | ![Sunset reflected on the water](docs/sunset.jpg) | ![Twilight over the harbour](docs/blue-hour.jpg) |

## Try a drift

- Press **4** for the car. Hold **W** to accelerate, release to coast and use **S** to brake and reverse. Hold **Shift** or the **Boost** button to accelerate beyond cruising speed in any vehicle.
- Press **8** in the starter village or choose **Map → Harbour → Travel** for the jet ski. It leans into turns, slides further than the car and leaves a twin wake. Press **Space** to leave just foam and spray.
- In either ride, build speed and hold **X** or **Drift** while steering. When the button turns gold, let go of Drift to get a short burst. On a phone, steer with the left stick and hold the ride buttons with your right thumb.

![Sliding across Waitematā Harbour with a charged drift](docs/jet-ski.jpg)

## Try the flight

1. Choose **Plane** or press **7**. Start at rooftop height.
2. Tap **Fly high** or press **C** to climb to a target of 155 metres above the ground. Hold **W** to fly forward, **A** or **D** to bank. Release to glide to a stop. Hold **Shift** for a faster pass.
3. Hold **E** to climb or **Q** to descend. The height readout shows ground clearance. Automatic spray pauses while cruising. Press **V** or tap the camera for a pilot’s view with working instruments. Press **R** or tap **Roll** to roll in the direction of the turn.
4. Tap **Paint run** or press **C** again. The plane comes down to about 12 metres, rising over obstacles. Pick a colour and fly forward to spray. **Space** toggles the spray on low passes.
5. Press **1** to land on foot. If a building is underneath, the fox looks for a nearby open spot.

![The cockpit instruments looking out across the harbour](docs/pilot.jpg)

## Run locally

Use Node.js 22.12+ or 24 and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the local address shown by Vite. No API key, database or account is needed. The Devonport starter area, its harbour view and the globe ship with the game. Place-name search, the street map and exploring beyond the bundled tiles need an internet connection.

## Play

- Walk with **WASD** or the arrows. Hold **Shift** to run. On a touch screen, drag the stick.
- Drag the scene to look around and scroll to zoom. The compass and north-up minimap follow the camera. Moving in a steerable vehicle gently brings the camera back behind you.
- Tap the minimap or **Map**, or press **M**. Drag the globe, tap to open a region and choose a spot on the street map. You can also search by name or enter a latitude and longitude separated by a comma. Tap the star to save your current spot or selection, and **Travel** to visit a selection.
- Try **Village shops** for the shopfronts or **Takarunga** for Mount Victoria. Use **Devonport** to return to Buchanan Street.
- Keys **1–8** select Walk, Bike, Scooter, Car, Train, Boat, Plane and Jet Ski in that order.
- Pick one of seven colours and tap a surface. Open the splat menu for eight patterns, four brush sizes and **Clean a whole object**. Outside the plane, **E** selects the eraser, **B** selects the brush and **Z** undoes the last change.
- Use the transport buttons on the right. On narrow screens, tap the current ride to open it. Use **W/S** to go forward or reverse, **A/D** to steer. On a guided train, **A/D** turn the camera. **Space** or the trail button toggles automatic painting. You can still click to cast individual splashes.
- For real tracks, try **Map → Wellington train → Travel**. Press **W** to leave the station. Use **Map → Devonport → Travel** to get back.

| Ride            | Paint effect                                                               |
| --------------- | -------------------------------------------------------------------------- |
| Bike            | A dotted line                                                              |
| Scooter         | A string of stars                                                          |
| Car             | A broad, winding snail trail with droplets                                 |
| Train           | Luminous lines, a wash across the track bed and splashes on nearby scenery |
| Boat            | A widening wake of colour                                                  |
| Jet Ski         | Two curving jets of paint with droplets and a temporary foamy wake         |
| Propeller plane | Rapid forward splashes from alternate wings using the selected pattern     |

## What is saved

The game keeps your location, camera, light setting, starred places, recent stops and paint in this browser's local storage. Use the same browser profile and site address to return. It resumes on foot. V2 reads V1 saves and estimates the height adjustment for older splashes on the steeper terrain. Some old marks may shift if a surface changed. Clearing site data deletes your work. Long paint runs are grouped for undo in the current session. After a reload you can undo individual nearby marks. Very long painting sessions can reach the browser storage limit. A warning appears if a save fails.

The game never asks for your device location. Place queries go to the search provider only when submitted. The map and terrain services receive tile requests for the places you view. Avoid entering private addresses into public search services.

## Scope

The world uses real roads, coastlines, railways, elevation, building footprints and shop locations. It interprets them as a stylised neighbourhood. House shapes, shop signs, crossings, parked cars, gardens, trees and walking animal neighbours are decorative. Shops are exteriors. Distant buildings simplify into silhouettes, and detail can change as tiles arrive. Paint is attached to the close-up scenery. Missing data or an interrupted connection can leave gaps in the view or the route.

Trains seek a mapped railway within 90 metres. Otherwise they use a temporary street track or can be steered in open country. Boats can glide on land. Jet skis stay on mapped water polygons. They look for water within 140 metres, skipping swimming pools. In the Devonport area, the harbour is the fallback launch spot. Return to Buchanan Street via **Map → Devonport → Travel**.

Flight uses assisted steering and terrain clearance. You can hover, reverse and roll without stalling. The chase camera banks gently. The optional pilot view follows the full rotation.

The next milestone is entering a building and decorating its interior. Other species, wardrobes, shops and currency are still future work.

## Development

```sh
npm run build
npm run preview
npx playwright install chromium
npm test
```

To use an installed Chrome instead of Playwright's Chromium, run `CHROME_CHANNEL=chrome npm test`. The tests build the production bundle, serve it on port 4178 and exercise painting, globe navigation, saved stops, touch controls, all the rides, altitude changes, crossing a tile boundary, both flight cameras, drifting, boosting, coasting, light settings and reloading. They use bundled 3D data and intercept street map and search requests. Playwright puts gameplay screenshots under `test-results/`.

### Implementation choices

- [Streets GL](https://github.com/StrandedKitty/streets-gl), [OSM Buildings](https://github.com/OSMBuildings/OSMBuildings) and [ThreeGeoPlay](https://github.com/lorenzoMezza/Three-geo-play) informed the comparison of complete map renderers. [three-map-terrain](https://github.com/whidrubeld/three-map-terrain) provides a compact MIT-licensed foundation with elevation sampling, vector tile decoding, Mercator conversion, draped roads, bridges and building extrusion in Three.js meshes. This lets the game raycast against the same geometry it displays.
- `src/earth.ts` streams terrain tiles around a local origin, shares zoom-14 vector sources across layers and drops distant tiles. `src/landscape.ts` batches the procedural cottages, trees, flowers and street furniture into instanced meshes with distance-dependent detail.
- `src/horizon.ts` extends the detailed terrain with two lower-resolution layers. Zoom 14 adds building silhouettes, roads and trees. Zoom 12 carries the broader coastline and relief. A parent tile only hides an area after its replacement loads. The minimap reuses these same drawings. `src/tiles.ts` shares vector and elevation requests between layers.
- `src/paint.ts` records geographic coordinates, surface normals, feature or generated owner IDs, colours and pattern parameters independently of the source data. [DecalGeometry](https://threejs.org/docs/pages/DecalGeometry.html) clips projections to surfaces. A canvas texture atlas and one combined mesh keep the draw count independent of the splash count. A large source map edit may change where a stored splash appears.
- `src/motion.ts` integrates speed, steering and sideways slip. `src/wake.ts` renders temporary spray, sparks and wing trails independently of saved paint.
- `src/sky.ts` uses a shared noise texture for cloud layers, moving water and reflected light. The three light settings are artistic presets.
- `src/fox.ts`, `src/cockpit.ts` and `src/rides.ts` build and animate the characters and vehicles. The models and UI illustrations are original. [Lucide](https://lucide.dev/license) supplies interface icons and [Nunito](https://fontsource.org/fonts/nunito) is bundled locally.
- [D3 Geo](https://github.com/d3/d3-geo) projects the interactive globe using [world-atlas](https://github.com/topojson/world-atlas) land from Natural Earth and [TopoJSON](https://github.com/topojson/topojson-client).
- [Leaflet](https://leafletjs.com/) renders the travel map. [Photon](https://github.com/komoot/photon#demo-server) handles occasional, submitted searches. For wider use, set `VITE_PHOTON_URL` to your own compatible search endpoint and `VITE_MAP_TILES` to a suitable XYZ tile template. Update the visible credits for any replacement providers. Follow the [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/).

## Map and terrain credits

[OpenFreeMap](https://openfreemap.org/) · [© OpenMapTiles](https://openmaptiles.org/) · [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). OpenStreetMap data is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). The OpenMapTiles schema is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Bundled map data was retrieved on 15 December 2026. The original starter tile is XYZ 14/16147/9997.

- [devonport.pbf](public/data/devonport.pbf) is an [OpenFreeMap planet tile](https://tiles.openfreemap.org/planet/20261122_124456_pt/14/16147/9997.pbf) using the OpenMapTiles schema.
- [devonport.png](public/data/devonport.png) contains [Mapzen Terrarium elevation values](https://s3.amazonaws.com/elevation-tiles-prod/terrarium/14/16147/9997.png) from [Terrain Tiles on AWS Open Data](https://registry.opendata.aws/terrain-tiles/). New Zealand terrain data © Crown copyright 2011, Land Information New Zealand and the New Zealand Government. All rights reserved. See the [full terrain source credits and licences](https://github.com/tilezen/joerd/blob/master/docs/attribution.md), also linked from the game.

[Harbour tiles](public/data/harbour) use the same two sources and credits. Each `z-x-y.pbf` file comes from `https://tiles.openfreemap.org/planet/20261122_124456_pt/{z}/{x}/{y}.pbf` and the corresponding PNG comes from `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`. The six zoom 12 tiles cover the wider area. The six additional zoom 14 tiles include neighbouring suburbs, Waitematā Harbour and the Auckland city centre.
