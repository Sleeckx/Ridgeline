# Adding a track to Ridgeline MX PC

The game uses one renderer, one 120 Hz bike simulation and one replay player. Each track supplies a route, camera cues and a scene. [Blacktide](../src/blacktide/scene.js) is the example to follow. Eagle Pass still uses its original surveyed terrain and scenery loader inside the same renderer.

## 1. Register the course

Add an entry to [src/tracks.js](../src/tracks.js) with a permanent lowercase URL ID. Put the scene in `src/<id>/scene.js`. For example, an entry for a course named Mesa could look like this.

```js
import {survey as mesa} from './mesa/survey.js'
import * as cameras from './mesa/shots.js'

// Append to the tracks array
{
  id:'mesa', name:'Mesa', region:'Utah', descent:165,
  survey:mesa, ...cameras, homeShot:0,
  textures:['rock','dirt','floor','iron','gneiss'],
  gpuTextures:['gneiss-xy','ripples'],
  load:()=>import('./mesa/scene.js')
}
```

Keep these imports small. The survey and shots provide data at startup. The dynamic import loads geometry and scene code when selected. The texture arrays contain asset keys understood by the renderer. The offline cache stages all courses for later use.

Add a 16:9 screenshot at `dist/assets/course-<id>.webp`. The menu, URL, per-course record and diagnostic log use the ID. Keep IDs stable when renaming a track. The default link opens Eagle Pass. Switching tracks navigates to `?track=<id>` to release the old scene. The page and the rendering worker read the same selection. Preferences are shared and the original Eagle Pass score retains its existing storage key.

## 2. Survey the riding line

Start with [Blacktide's survey](../src/blacktide/survey.js). All dimensions are metres. A station `s` increases from zero at the start. Lateral offset `u` is positive to the right. The world is Y-up and the default direction is negative Z.

| Survey data | Role |
| --- | --- |
| `length`, `gates`, `sectors`, `place(s)` | Use a start, two intermediate gates and the finish. The current timing UI has three sectors. |
| `turns`, `jumps`, `shape(s)`, `elevation(s)` | Heading keys in radians, ramp profile and elevation. Cover at least −40 m through `length + 180` for derivatives, camera travel and the finish rollout. |
| `width(s,k)`, `road(row,u)`, `shoulder(row,u,edge)` | Half-width and absolute riding heights. Join both shoulders to the supplied edge height. |
| `span`, `gallery`, `cover(s)` | Crossing and roof intervals, plus a smooth 0–1 enclosure value for lighting. |
| `forest(s)`, `openEdge(row)` | Tree density and whether a rider can leave the ridge. |
| `moisture(s,t)` | Optional. Omit for a dry surface and full grip. Use the normalized lateral coordinate `t = u / row.w`. Return `damp`, `clay`, `pool`, `puddle`, `wetness` and `grip`. The tyres and simulation use these values. |
| `weather`, `surf(listener)` | Sun direction, atmosphere, ambient and surface palettes, wind and optional sea level. The ambience function returns gain, stereo pan and playback rate. Omit `surf` for silence. |

Use `line(s)`, `pos(row,u)`, `roadHeight(row,u)` and `verge(row,u)` from [course.js](../src/course.js) for geometry, placement and camera checks. The bike follows this survey and travels ballistically when airborne. Keep a clear landing zone and check roof clearance at maximum speed.

## 3. Build the scene

```js
import {assemblePack} from '../runtime/track-pack.js'
import {terrain} from './terrain.js'
import {landmarks} from './landmarks.js'
import {layout} from './hardware.js'

export {terrain,layout}

export function assemble(engine){
  return assemblePack(engine,{models:[terrain,landmarks],layout})
}
```

Each model builder receives `(root, assets, engine)`. Add meshes to the root once. For moving objects and visibility changes, return a function taking `(timeSeconds, rider, camera, quality, frame)`. Use the supplied clock so recordings and tours stay synchronized. The renderer manages frame scheduling, camera projection, quality, shadow and reflection passes, and shader preparation.

| Shared module under `src/runtime/` | Use it for |
| --- | --- |
| [model-lib.js](../src/runtime/model-lib.js) and [shader-lib.js](../src/runtime/shader-lib.js) | The engine's existing Three objects and shader nodes. Import from here to keep one set of scene objects, materials and GPU resources. |
| [terrain.js](../src/runtime/terrain.js) | `ribbon` builds an indexed strip with continuous boundary normals. A sample returns `[position, color, u, v, roadU]`. Enable `race` for the extra surface chart and `lod` for a coarse range. `terrainVisibility` switches connected sections together. |
| [course-dressing.js](../src/runtime/course-dressing.js) | Pass a layout with flag stations, sign map, marker predicate and optional detail builder. Timing gates use the survey. |
| [landmark-yard.js](../src/runtime/landmark-yard.js) | Batched beams, panels, tubes, hoops, wires and weathered finishes. |
| [wildlife-model.js](../src/runtime/wildlife-model.js) | 3D profiles and instanced geometry with partial updates. |
| [track-models.js](../src/runtime/track-models.js) and [air.js](../src/runtime/air.js) | Shared lighting, clouds, aerial perspective and coastal haze. Supply `decorate(material,mesh,engine)` for a custom finish. A material is decorated once, so give each distinct finish its own source material. |
| [sea.js](../src/runtime/sea.js) | An optional ocean for northbound routes. Both renderers use a [shore survey](../src/runtime/shore-field.js) built from the scene. |
| [portable-pack.js](../src/runtime/portable-pack.js) | Adapts the same opaque meshes to the portable rasterizer. Set `userData.animated` on moving parents and `userData.portableRange` on small details. Translucent steam and additive beams currently require GPU rendering. |

For a natural road, call `joinTrail(lane, [left, right], variation)` after building the lane and banks. Use the same ground texture, bump map, repeat coordinates and roughness on both sides. The helper shares boundary normals and blends tint, tread and standing water independently. Keep the optional variation smooth and deterministic in station and lateral offset. Use `lane.userData.hardEdge = true` only for intentional material breaks such as a poured concrete deck. Return `terrainVisibility(sections)` so the tests can inspect the same meshes that render.

### Water and drainage

Start dry. Only supply water where it can reach the ground. For standing water, use [surveyDrainage](../src/drainage.js) once per course. Its source returns effective metres of water after infiltration, at a row and normalized lateral offset. Account for roofs, exposed edges and local runoff in this function. A dry day can have no water anywhere. Never tile a puddle mask or require a minimum number of puddles.

```js
let field
function source(row,t){
  return recentRain(row.s,t)*(1-survey.cover(row.s))
}
survey.standingWater=()=>field??=surveyDrainage(survey,source)
```

Match the ribbon's station step and column count (defaults of 0.5 m and 29). The solver uses elevation, bank, wheel wear and triangle connectivity to find the lowest outlets. Each depression retains at most its local supply. Use the resulting field's `sample(s,t)` for both `pool` and `puddle` in the moisture function. Use `poolMask(field,s,t)` in the shader. Exposing `survey.standingWater` lets the engine skip rider reflections on dry stretches.

For wet surfaces, [trail-water.js](../src/runtime/trail-water.js) provides a common shader. Call `wetTrail` with the drainage function, as in [Blacktide's water](../src/blacktide/water.js). A decorator can set the central material nodes and return a function that shades the lit base. The engine applies the final edge weights. Match the CPU survey’s puddles to the shader. Both [spray](../src/tyre-spray.js) and the [GPU wake](../src/runtime/tyre-wake.js) sample the loaded wheel contacts, including between frames. The portable renderer draws spray and mist.

Supply `clay` and `damp` in the same moisture samples used by the tyres and the surface. Keep `clay` at zero on paved spans. The renderer uses the rear contact path for the tread imprint, visible on soft ground in the alpha channel of the existing [wake field](../src/runtime/tyre-wake.js). It draws the largest [mud clods](../src/runtime/soil-clods.js) as instanced shadow casters.

For a sea, set `survey.weather.sea` to the mean waterline and pass `ocean:{waves,reflections}` to `assemblePack`. Each wave is `[kx,kz,amplitude,phase]` in world X/Z radians per metre, metres and radians. Place the main swell first for the portable renderer. The reflection range is a pair of route stations. Optionally add `crossingSpan` for a low, straight causeway aligned with negative Z.

Build all solid shoreline geometry in `models` with outward facing triangles. At load, the engine intersects opaque meshes and their instances with the water plane. It keeps openings under arches, then uses the resulting face directions and distances for wave motion, foam and impact spray. Mark moving parents with `userData.animated` and water meshes with `userData.water = true` to exclude them. Rebuild the survey if static geometry or mean water level changes. The portable renderer uses coarser samples and just the main swell.

For geothermal pools, register each source in `engine.light.steam` during model creation. [Blacktide’s springs](../src/blacktide/wildlife-springs.js) supply a world-space water origin, radial distances around the rim, the X to Z aspect ratio and local boiling cells. Each cell has an X offset, Z offset and radius in metres. [The volume shader](../src/runtime/steam.js) uses the same waterline and cells for evaporation, then integrates scattering and absorption up to the nearest visible surface in the GPU light shaft pass.

Reference [wind.js](../src/wind.js) for the world-space direction. Use the same wind for plants, cloud advection and any drifting steam. A change of road heading or the side of a flag pole must leave the wind direction intact.

The optional `effects` list contains GPU builders that receive the engine and may return an update function. Keep structural geometry in `models` so both render paths have the same roads and landmarks.

## 4. Choreograph and test

[shots.js](../src/blacktide/shots.js) shows the formats. Drone cues use `[station, lead, lateralOffset, height, verticalFovDegrees]`. Include the coast through `length + 121`. Set `portraits` to close-up centres and radii, and `revealWindow` to four stations for a landscape reveal. The shared player interpolates the cues and captures the actual ride. Each tour entry specifies a name, practice start, location, duration, two eye anchors, a target and field of view. Select one with `homeShot`.

Run `npm run build` and `npm test`. [The pack tests](../test/track-pack.test.mjs) exercise a minimal independent road, its seams and the shared engine bundle. [The Blacktide tests](../test/blacktide.test.mjs) cover an assisted ride, the flight through the hull, camera clearance, practice starts and a continuous replay. Add equivalent coverage for the new route. Check helmet, chase and drone views, both ends of each tour move and the finish rollout. Check the portable renderer separately and compare performance logs on the target GPU.

## Regression checks

`npm test` discovers every scene pack in the registry. Export the same `terrain` and `layout` objects used to build the scene. The checks run each survey in its own process.

- `node scripts/check-terrain.mjs blacktide` checks both shoulder joins and each section boundary. It compares mesh positions, normals, texture coordinates, materials, tints, and the gradients used to fade puddles and tread marks.
- `node scripts/check-wind.mjs blacktide` builds the actual flag batches. It checks every mast and cloth vertex against the local weather at five gust times. The wind tests also compare GPU expressions, the shadow calculation and the shipped WebAssembly rasterizer.
- `node scripts/check-puddles.mjs blacktide` compares connected wet patches from the in-game tyre sampler, independent of lane and starting station. This runs for every registered track, including completely dry ones. [Drainage tests](../test/drainage.test.mjs) check supply, outlets and coverage. [Shore tests](../test/shore-field.test.mjs) check contact with transformed obstacles, openings and submerged rocks.
- The tyre tests check droplet height and spread, measured wake slope, when crest foam settles, low frame rates and the absence of fresh splashes in flight.
- `node scripts/check-rocks.mjs` inspects formations along each registered route. It checks the visible size of broad flat faces, repeated profiles and simple extrusions. Review the same locations from the rider's seat and the drone. The geometry tests cannot judge the finished composition.

## Rock and stream tools

Use [rock-forms.js](../src/runtime/rock-forms.js) to group fractured stone, columns and smaller shards by material and visibility range. A `Stone` batch marks its meshes for the shared [rock material](../src/runtime/stone-surface.js). Set `rockForms: true` in the course registry for packs with natural rock scenery. Keep manmade geometry in a separate model builder. Mark any constructed items inside the rock detail batches with `mesh.userData.rockForm = false`.

For a stream, survey its source, crossing corridor and receiving pool. [Eagle Pass](../src/eagle-runoff.js) shows the format. Widths are in metres and the signed offset is in trail half-widths. The [channel builder](../src/runtime/runoff.js) samples the actual triangulated ground and [rock surfaces](../src/runtime/rock-collision.js). The [steady flow solver](../src/runtime/flow.js) routes discharge downhill, allows hollows to fill to their lowest spill point and divides flow around high obstacles. Use this for static beds. Recompute the solution if the underlying geometry moves.

Check incoming and outgoing water against the actual meshes with [heightAt and contacts](../test-support/mesh-height.mjs). Verify a visible downhill route from impact to outlet on both renderers, including the coarser bed. The [flow tests](../test/flow.test.mjs) exercise conservation, obstructions and drops on artificial terrain. Keep course coordinates in the survey and avoid assertions tied to a single screenshot or a particular arrangement of stones.
