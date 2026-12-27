# Ridgeline MX · Eagle Pass

[Ride the public build](https://ridgeline-mx.sharplatch9.chatgpt.site/)

A portrait motocross time trial for Chrome on Android. Eagle Pass descends 320 m over 2.4 km of alpine ridge, forest, waterfall runoff and lake shore. Your time stops at the finish gate. The bike rolls on to the overlook, where you can hide the results and drag to explore.

## Controls

- Drag left or right to steer. Throttle is automatic.
- Pull down to brake, or swipe up to jump.
- Flick left across the open ridge to launch off the course.
- Tap the camera to switch between helmet and chase views. Settings lets you change steering sensitivity and the automatic chase camera for launches.
- Leave **Graphics** on **Auto** to tune detail during the countdown. Restarts reuse the last measured resolution for the current session.
- Open the PWA in Chrome and use **Install game** when available. Choose **Update** on the start screen to apply a new release. Your best time and preferences stay on your device.

## Development

Use a recent Node.js release with the built-in test runner and npm. From the repository root run

```sh
npm ci
node --test --test-isolation=none
node scripts/build.mjs
```

Serve the contents of `dist/` at the site root. Use HTTPS or localhost for WebGPU, installation, service workers and screen wake lock. The public deployment runs on ChatGPT Sites.

### Engine

The browser renderer uses Three.js r188, WebGPURenderer and composable TSL nodes. Chrome can use WebGL 2 with the same materials. A custom WebAssembly rasterizer uses the same course and frame snapshot on devices without GPU rendering. Physics runs in fixed 1/120 s steps.

- `src/course.js` and `src/physics.js` define the playable heightfield and bike simulation. The outer mountain terrain is visual only.
- `src/track.js` prepares all 33 sections during loading. If a browser blocks module workers, it finishes any remaining sections locally before the countdown.
- `src/pace.js` adjusts Auto graphics using completed frames. The software renderer counts finished worker draws even when the display refreshes faster.
- `src/world.js` coordinates scene preparation and rendering. `src/atmosphere.js` and `src/cloud-light.js` model daylight, cloud density and shadows.
- `src/basin.js`, `src/water.js` and `src/tarn.js` define the valley, runoff, isolated puddles and waterfalls.
- `src/software.js` and `engine/` implement the portable renderer. Rebuild the WebAssembly binary with `sh scripts/compile.sh` after editing C sources.
- `dist/assets/` and `dist/audio/` include runtime textures, packed terrain, fonts and sounds. Keep these files when rebuilding the JavaScript bundles.

For graphics tests use `?renderer=webgl2` or `?renderer=wasm`. In Chrome DevTools, `window.RidgelineMX.snapshot()` returns the last rendered scene state. Enable **Show FPS** in Settings to see completed frames.

On the software worker, **Show FPS** also reports the average draw time. If browser animation callbacks drop below 12 per second, the readout shows their frequency separately. The worker can finish more frames than the browser displays. During long gaps, `src/ride-clock.js` keeps controls and physics responsive while the game is visible.

Run `node scripts/benchmark.mjs` to compare the first ten seconds of the same ride across builds on one machine. It samples 121 frames using the bundled WebAssembly renderer at a fixed Auto resolution. It reports draw times in milliseconds. Use a physical phone for display and input testing. The included WebAssembly binary was built with Zig 0.14.1.
