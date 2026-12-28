# Rendering Eagle Pass on a phone

## Changes in 0.6.8

- The river crosses the seam between the track surface and the valley terrain. Both grids now keep the bank high enough to cover the outer boundary, including the first gravel shelf and the last section of rapids. The perimeter test samples 5,826 points on each terrain setting with the boulders removed. The lowest margins above the resting water were 36 cm on the full mesh and 27 cm on the portable mesh.
- Looking down a steep channel, the far bank can be dry and still lie behind a nearer pool. For these low sightlines, the GPU probes three positions between the eye and the bank. Two spare bytes of the existing river texture store elevation. This needs no extra camera, texture allocation or depth copy. To check the view, pause at the start of Millrace Bend and look down beside the near rocks, then turn downstream at 2.4×.
- When a shadow map is due, project each nearby tree or rock onto both axes of the light's view. Keep off-camera objects that can cast a visible shadow. Skip the caster list when the map is reused. Isolating the shadow change gave identical images in 26 offscreen WebGPU views. Across those views tree and rock shadow triangles fell from 376,064 to 229,496. In the first eight views through 235 m they fell from 119,244 to 65,216. The complete update reduced total submitted triangles across all 26 views from 6,794,614 to 6,648,042. These counts measure geometry workload. They cannot predict phone FPS.
- Run `node --test --test-isolation=none test/river.test.mjs test/growth.test.mjs` to check the banks, submerged surfaces, low sightlines, stable crowns and shadow selection.

## Changes in 0.6.7

- At Millrace Bend the shallow part of the survey lined up with ground three metres below the river along the camera ray. This exposed direct sun and a sharp tree shadow through deep water. The contact maps still drive foam, current and bank shading. The ground, slope and rock shaders now write an estimate of immersion at the visible surface to the unused alpha channel of the existing half-float scene target. The water blend uses that value and restores alpha to one. The final display pass always outputs opaque colour. No depth copy or extra water draw is needed.
- The portable renderer uses the distance from the water to the first opaque hit in its existing depth buffer. There is a test with a shallow entry and a bed at three different distances. Two more checks trace the original view at tour stop 12 and a coarse terrain triangle across the channel.
- Sky radiance is precomputed at the top and bottom of the altitude range during loading. The display and reflections interpolate as the rider descends. A 26-view offscreen WebGPU comparison with 0.6.6 removed 11 sky table updates, including the one at 190 m. These are counts of rendering operations. Frame times still depend on the phone.
- The public Sites update contains the compiled game in `dist/`. This private repository contains the matching source, tests, build scripts and assets. Start subsequent builds here.

## Changes in 0.6.6

- Each planted tree has a fixed crown, trunk and set of wind weights. A whole-tree coverage fade uses distance, height and graphics preset. A lower frame rate cannot cause more branches to appear. The software renderer uses wider sprays and a simpler permanent mesh. The directional shadow bake uses the full geometry.
- The GPU resolves jagged colour boundaries in the existing scene-to-display pass. The shader measures RGB contrast across neighbouring pixels and tests for steps along the edge. A short search is enough under pressure. High allows a six-pixel search along the edge. This is spatial anti-aliasing. It uses no frame history and leaves the HTML controls at native display resolution.
- The software renderer reuses depth memory for the final colour image after particles. At high load it checks corners in groups of four pixels with WebAssembly SIMD. Longer searches target only pixels with visible colour changes.
- A stronger low sun, cool sky fill and overlapping baked and live shadows retain detail across light and shade. Extended highlights require both a high dynamic range display query and a confirmed extended `rgba16float` WebGPU canvas. All other paths use a bounded standard-range tone curve.
- The lake and gorge share a 960 × 1152 contact atlas. Red stores optical depth, green the relief above water and blue the distance to the nearest bank. The same geometry drives the damp gravel, short wavelets and reflected bank shading. Run `npm run shores` after changing those banks or their rocks. Run `npm run river` for the lower river and `npm run lighting` for vegetation or grade changes, then `npm run build`. Commit the rebuilt textures, atlas modules, application and service worker together.
- The bridge descent runs out over 52 m. The other short takeoffs land on straighter ground. Steering assist off uses world heading and projects wheel motion back into track coordinates. Tests cover a complete simulated ride with 30 Hz steering input and no automatic realignment.

To check on a phone, compare the fine suspension cables and the balloon seams, then watch a single roadside spruce from the first bend. In the tour, pinch in at Mirror Lake, look across the island and check the rocks under the bridge. Try the start switch, reload, and resume with the setting changed in Pause. Keep device, camera and preset the same when comparing frame rates.

## Where the frame budget goes

- The track worker constructs each of the 33 batches before the countdown. The terrain, bridge, gallery, cables and lamps are static. Only the rider, suspension, aircraft, cabins, water, weather, shadows and airborne particles need to change during a ride. The renderer prepares representative materials ahead of their first appearance and restores culling even when shader compilation fails.
- Auto measures completed frames and tunes resolution during the countdown. It also measures how many triangles would go into visible trees and stones. It reduces distant stone detail gradually when the scene exceeds the current geometry budget. Each pine keeps a fixed set of limbs. Camera cuts reset that history. A second index range shares mountain vertices with the detailed mesh.
- Sun and occlusion on the bridge deck and in the gallery are baked into the track vertices. The sky and cloud field modulate broad illumination. Backlit needles transmit a little warm light. Only nearby roadside conifers shed needles. Their colour and density follow the crown tint. Reduced motion suppresses the effect. Wet clay darkens while its surface film reflects light. A moving wheel displaces the water and leaves compressed lug marks.
- Small pools use the mountain silhouette and a compact sky lookup. The covered gallery and its portal drains stay dry in both renderers, including the tyre contact and sound survey. WebGPU can also capture a clipped reflection of the real scene on the lake and gorge. Auto restricts that extra camera to the tour when it has headroom. High can enable it on a ride. The fallback projects rays into the existing depth buffer for near reflections. At low resolution it reuses rough soil lighting within a 2×2 group of pixels.
- The portable renderer tests a terrain patch’s projected bounding box against the depth buffer. Patches crossing the near plane remain eligible. The updated bounds produced identical pixels in an offscreen comparison of 122 helmet, chase and tour views on the same machine at 181×376.
- The air effects share one depth-tested batch. The rear wheel samples the actual surface. Throttle, tyre rotation, speed, braking, side slip, terrain and landing force affect the roost. A contact above a bridge joint can produce a sound but never ejects dirt. The gallery blends four damped stereo reflections into the engine and tyre sounds while the open-air ambience falls away.

## Checking the first bend and mirror

The renderer sets its shadow mode before building the sky radiance table. It also prepares all spruce and granite detail levels before play. In an offscreen WebGPU trace of 0.6.1, the first descent triggered a new sky pipeline around 190 m, about 8.4 seconds into an unassisted run. Repeating the same samples through the first ten seconds of 0.6.2 produced no new game buffers or render pipelines after the menu. A separate readback buffer captured each test image.

The reflection camera uses the main target’s linear color space and half-float format. This keeps Three.js from rebuilding pipelines on each change of camera. The two cameras still have different projection matrices. Each clips the terrain independently before collecting its visible meshes.

The GPU stores each static grid as a set of 8 × 8 blocks in one index buffer. Mountain blocks follow the apparent order of peaks from uphill of the start. The road and valley banks follow track distance. Each camera drops consecutive blocks wholly outside its view at the beginning and end of the draw. The indices inside the retained range stay on the GPU. Run `node --test test/terrain-window.test.mjs` to verify the retained topology and independently check omitted triangles against the camera planes.

The 0.6.1 to 0.6.2 comparison covered 25 WebGPU samples at 179 × 372 pixels. Submitted triangles fell from 9,898,054 to 7,088,694, including shadows and reflections. In the first ten seconds of riding the reduction was 12.5%. Only 33 of 1,664,700 output pixels differed. SwiftShader ran the comparisons offscreen. Timing on mobile hardware remains device-specific.

## Water, stone and road clearance

Version 0.6.3 replaces repeated falling sheets with six different flow profiles. Each surveyed drop defines the trajectory, terrain and particle origins. The lake is still, with a pier and a boathouse in its reflection. The lower waterway changes width and depth at gravel bars. The mill turns through one bucket every 0.8 seconds. The arch adds a short, open echo. Steering and the camera remain in the road frame as the route approaches the two falls.

The arch mesh follows 36 sections across a rock spur. Its underside cannot hang below the riding envelope. The shadow baker projects the same triangulated surface into the contact atlas. Rebuild lighting after changing the arch, placements or alignment. Both renderers use the same metre-scale projection for granite across the rim and the buttresses.

## River flow and wet rock in 0.6.5

The river survey covers 502 m of track. Run `npm run river` and `npm run build` together if the track geometry, river profile, stone placement, survey or wave spectrum changes. The generator updates both the hashed PNG in `dist/assets` and the spray contacts in `src/river-atlas.js`. Commit them together with the regenerated bundles and service worker.

The bake samples the water, bed and rock triangles in world space. A rock blocks the channel only where its vertical extent reaches the water. A depth-weighted potential solve directs flow into open channels. Near the downstream faces, a short reverse current approximates separated flow. The generator carries entrained air down the resulting velocity field, with a shorter persistence in still water.

One texture holds velocity, foam, optical thickness, sunlight visibility, river elevation and a repeating capillary wave tile. Two moving samples crossfade as they restart. The result remains bounded over long sessions. The game blends shallows over the submerged geometry and darkens stone near the local river slope. This approximates a steady flow around fixed obstacles. The bike does not change the large-scale river current.

For the WebGPU tour of Larch Valley, Aerial Tramway and Amber Rapids, a reflected camera follows the local water slope on High or when Auto has enough headroom. It fades into the distant sky and hillside outside that reach. The longest side of the capture is capped at 384 pixels. Timed rides and Speed skip the river camera. The portable renderer reuses opaque colour and depth for nearby reflections.

To check the effect, pause the tour and pinch to 2.4×. Compare the foam around the boulder bar at Amber Rapids with the calmer Larch Valley bank. Run `node --test test/river.test.mjs test/dust.test.mjs` to check the flow split, lee current, shoreline contacts, camera budget and local needle fall.

## References

The implementation draws on general techniques from the following talks and papers. Published budgets for other engines and hardware do not predict frame rates for this game.

- [Mobile rendering in HypeHype, SIGGRAPH 2025](https://advances.realtimerendering.com/s2025/#hypehype) covers bandwidth limits on phones. [SLIM, SIGGRAPH 2026](https://advances.realtimerendering.com/s2026/#slim) explores geometry budgets and screen coverage.
- [Tencent, SIGGRAPH 2024](https://advances.realtimerendering.com/s2024/#tencent), [Roughton, SIGGRAPH 2024](https://advances.realtimerendering.com/s2024/#roughton) and [Dinkov et al., I3D 2024](https://dl.acm.org/doi/10.1145/3651292) cover simplified shadows, baked directional illumination and hybrid lighting.
- [Nubis Cubed, SIGGRAPH 2023](https://www.guerrilla-games.com/read/nubis-cubed) and [Smolder, SIGGRAPH 2026](https://advances.realtimerendering.com/s2026/#smolder) discuss volumetric effects. [Epic’s planar reflection guide](https://dev.epicgames.com/documentation/en-us/unreal-engine/planar-reflections-in-unreal-engine) explains their cost. [GPU Gems](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-2-rendering-water-caustics) discusses water caustics.
- [Android texture guidance](https://developer.android.com/games/optimize/textures), [Castaño on alpha coverage](https://www.ludicon.com/castano/blog/articles/computing-alpha-mipmaps/) and [Filament on specular antialiasing](https://google.github.io/filament/main/materials.html#anti-aliasing-specularantialiasing) cover mip selection and shimmer.
- [Three.js renderer documentation](https://threejs.org/docs/pages/Renderer.html#compileAsync) and [WebGPU pipeline compilation](https://developer.mozilla.org/en-US/docs/Web/API/GPUDevice/createRenderPipelineAsync) describe async shader preparation.

## A texture check on the game’s actual assets

This test counted texels passing the game’s alpha thresholds, then repeated the count after averaging alpha within complete square blocks. This estimates mip behavior before GPU filtering.

| Asset | Threshold | Original | 16 × 16 blocks | 64 × 64 blocks |
| --- | ---: | ---: | ---: | ---: |
| Pine bough | 0.356 | 47.85% | 49.48% | 53.65% |
| Ground flora | 0.290 | 57.02% | 59.24% | 64.96% |

Coverage increased at coarse levels. Increasing alpha to rescue distant foliage could thicken those silhouettes further. Compare eased bias in motion across both cameras.

## What to verify on a phone

Compare a cold launch, the opening ten seconds, each landmark’s approach, repeated camera switches and a restart. Record the median, 95th percentile, worst frame, and the number of frames exceeding 50 ms. At 60 Hz one refresh takes 16.7 ms. At 30 Hz it takes 33.3 ms. Measure frame intervals independently from worker completion times and optional GPU timings. Repeat after ten minutes to catch sustained thermal throttling.

[Tokey et al., I3D 2026](https://research.nvidia.com/publication/2026-05_impact-graphical-fidelity-and-frame-time-stutter-first-person-shooter-game) found pronounced loss of perceived smoothness from frame-time spikes in a first-person shooter. Their 21-person study used 225 and 675 ms spikes, so its results do not define a racing-game budget. The [Android frame pacing guide](https://developer.android.com/games/sdk/frame-pacing) explains display cadence. Chrome documents [optional GPU timestamps](https://developer.chrome.com/blog/new-in-webgpu-121) and MDN documents [long animation frames](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceLongAnimationFrameTiming).
