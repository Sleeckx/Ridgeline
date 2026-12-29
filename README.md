# Ridgeline MX PC

[Ride Eagle Pass on PC](https://ridgeline-mx-pc.sharplatch9.chatgpt.site/) · [Mobile edition](https://github.com/Sleeckx/Ridgeline/tree/main)

Take a motocross bike down a 2.4 km alpine trail. A drone follows the run from the ridge to the finish. Choose **Watch drone footage** on the results screen to play back your ride in full screen.

The `pc` branch contains the desktop game, its assets and the static build deployed to ChatGPT Sites. The view fits the browser window and follows the display refresh rate. Graphics start on **Ultra**. Choose **Auto** in Settings if the ride feels slow.

## Controls

| Action | Key or mouse |
| --- | --- |
| Accelerate | ↑ or W |
| Brake | ↓ or S |
| Steer | ← and → or A and D |
| Jump | Space |
| Switch between helmet and chase views | C or the camera button on the main menu |
| Look around | Drag the mouse, then release to face forward |
| Pause the ride | Escape |
| Pause or resume drone footage | Space |
| Return to results from the replay | Escape or Enter |

## Run locally

Serve the checked-in `dist/` directory at the root of a local HTTP server. For example, run `python3 -m http.server 8080 --directory dist` and open [localhost](http://localhost:8080). Use HTTPS for WebGPU and service workers when hosting remotely.

## Build and test

Use a current Node.js release with npm.

```sh
npm ci
npm run build
npm test
```

The build bundles the checked-in `dist/raster.wasm`. The desktop renderer lives in `src/runtime/`. The bike simulation runs at 120 Hz. The drone records the bike and camera poses for playback in `src/race-film.js`.

To rebuild the portable shadow pass, put Zig 0.13.0 and WABT 1.0.39 on PATH. The PC version uses the original 0.7.0 rasterizer and the light-space depth routines in `engine/ride-shadow.h`. The older standalone C build lacks the required terrain export, so use the PC build command below in place of `npm run raster`.

```sh
node scripts/soften-rider.mjs engine/raster-0.7.0.wasm dist/raster.wasm
npm run build
npm test
```

[Mobile rendering notes](docs/mobile-rendering.md) describe the original mobile release.
