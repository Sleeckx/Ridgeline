# Ridgeline MX · Eagle Pass

[Ride the public build](https://ridgeline-mx.sharplatch9.chatgpt.site/)

A portrait motocross time trial for Chrome on Android. Eagle Pass descends 320 m over 2.4 km, from a balloon launch on the ridge to a suspension bridge, waterfall crossings, a stone gallery and a river lined with autumn larches. Your time stops at the finish gate. The bike rolls on to the overlook, where you can hide the results and drag to explore.

## Controls

- Drag left or right to steer. Throttle is automatic.
- **Steering assist** starts on. Tap the switch below **Start ride** or open **Pause → Settings** to turn it off. In manual mode the bike holds its direction as the bars return to neutral, so you need to steer through each turn. The setting is saved on this device. Steering sensitivity remains independent.
- Pull down to brake, or swipe up to jump.
- With assist on, a left flick can launch you off the open ridge. In manual mode, steer over the lip yourself.
- Tap the camera to switch between helmet and chase views. Settings lets you change steering sensitivity and the automatic chase camera for launches.
- Leave **Graphics** on **Auto** to tune detail during the countdown. Restarts reuse the last measured resolution for the current session.
- Choose **Track tour** for 14 moving views of the actual course. Tap the timeline to skip, drag to look around, pinch to zoom and tap the scenery to hide the controls. **Ride here** starts a practice run ahead of that landmark. Practice leaves your personal best intact.
- In the tour, the arrow keys change views, Space pauses the camera, + and − zoom, H hides the controls and Escape returns to the start screen.
- Open the PWA in Chrome and use **Install game** when available. Choose **Update** on the start screen to apply a new release. Your best time and preferences stay on your device.

## Development

Use a recent Node.js release with the built-in test runner and npm. From the repository root run

```sh
npm ci
node scripts/build.mjs
node --test --test-isolation=none
```

Serve the contents of `dist/` at the site root. Use HTTPS or localhost for WebGPU, installation, service workers and screen wake lock. The public deployment runs on ChatGPT Sites.

### Engine

The browser renderer uses Three.js r188, WebGPURenderer and composable TSL nodes. Chrome can use WebGL 2 with the same materials. A custom WebAssembly rasterizer uses the same course and frame snapshot on devices without GPU rendering. Physics runs in fixed 1/120 s steps.

- `src/course.js` and `src/physics.js` define the playable heightfield and bike simulation. The longitudinal grade drives takeoff while tyre ruts affect suspension travel. The outer mountain terrain is visual only.
- `src/track.js` prepares all 33 sections during loading. If a browser blocks module workers, it finishes any remaining sections locally before the countdown.
- `src/pace.js` adjusts Auto graphics using completed frames. The software renderer counts finished worker draws even when the display refreshes faster.
- `src/world.js` coordinates scene preparation and rendering. `src/atmosphere.js` and `src/cloud-light.js` model daylight, cloud density and shadows. `src/antialias.js` resolves edges with the final GPU display conversion. `engine/antialias.h` handles software coverage.
- `src/conifers.js` assigns a permanent crown to every tree. The renderers vary whole-tree visibility at the horizon. Nearby trees keep their original branch geometry.
- `npm run shores` rebuilds the Mirror Lake and Eagle Gorge contact fields from the actual bank and rock geometry. Regenerate these after editing those features.
- `npm run trail` bakes the wet road after changes to the course, drainage or puddle shapes. `npm run cascade` generates the seamless waterfall texture. Rebuild the app after either command to update the file names in the game and offline cache.
- **Millrace Bend** follows the water from the wheel into a shallow ford and over the opposite bank. Its route also drives tyre spray and sound. Run `npm run river` after changing the outflow or the last step of Glacial Run so the river foam meets the new geometry.
- `src/basin.js`, `src/wildwater.js`, `src/water.js` and `src/tarn.js` share a water survey across the valley, wet trail and river. The six moving water features are a gorge plunge, forked falls, glacier cascade, four-step rapids, millrace and a shallow brook. The covered gallery has drains at both portals.
- `scripts/river.mjs` and `scripts/wavelets.mjs` generate the current map, standing waves, sunlight and spray contacts. Both renderers use the same flow data. In **Track tour**, pause at **Amber Rapids** and zoom in to see the current split around the islands. **Larch Valley** shows the calmer water.
- `src/arch.js` generates the rock span and its crest vegetation. The shadow bake uses the same profile. `src/riverside.js` builds the jetty, boathouse and flume. The wheel shares a moving material with the helicopter and tram.
- `src/structures.js` builds landmarks into the track batches. `node scripts/timber.mjs` regenerates the plank and painted steel textures. Run `npm run lighting` after changing tree placements or the road alignment. Run `npm run river` after editing the lower river, its banks or any nearby rocks, then rebuild the application.
- `src/dust.js` emits mud, spray and grit from tyre contact. `src/audio.js` and `src/acoustics.js` control wheel impacts, echoes, falls and overhead movement. `src/tour.js` shares the locations and camera paths with the ride.
- `src/software.js` and `engine/` implement the portable renderer. Rebuild the WebAssembly binary with `sh scripts/compile.sh` after editing C sources.
- `dist/assets/` and `dist/audio/` include runtime textures, packed terrain, fonts and sounds. Keep these files when rebuilding the JavaScript bundles.
- `assets/landing.wav` and `assets/timber-wheel.wav` are the original Sound effects at the dock and mill. Rebuild the spatial mono loops with `node scripts/river-sound.mjs` using FFmpeg with libopus.
- `assets/tyre-water.wav` is the original water recording generated with Sound for this project. Rebuild the stereo spray loop with `node scripts/wash.mjs` using FFmpeg with libopus. During a ride the game samples the water under each tyre at 120 Hz, crossfades gravel into spray and sends the result through the gallery acoustics.

For graphics tests use `?renderer=webgl2` or `?renderer=wasm`. In Chrome DevTools, `window.RidgelineMX.snapshot()` returns the last rendered scene state. The small FPS display in the upper left is on by default and can be turned off in Settings.

The FPS display measures animation callbacks on the main rendering path and completed draws on the software worker. Neither counts physical panel refreshes. During long gaps, `src/ride-clock.js` keeps controls and physics responsive while the game is visible.

Run `node scripts/frame-times.mjs` to sample the opening and all landmark approaches. Pass `--quick` for the first ten seconds, `--chase` for the external camera, or `--reference /path/to/other/checkout` to alternate two prepared builds. Add `--output times.json` for per-frame measurements. [Mobile rendering notes](docs/mobile-rendering.md) cover the rendering choices, references and phone checks.

Run `node scripts/benchmark.mjs` to compare the first ten seconds of the same ride across builds on one machine. It samples 121 frames using the bundled WebAssembly renderer at a fixed Auto resolution. It reports draw times in milliseconds. Use a physical phone for display and input testing. The included WebAssembly binary was built with Zig 0.14.1.
