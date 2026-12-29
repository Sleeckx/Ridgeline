# Ridgeline MX PC

[Ride Eagle Pass](https://ridgeline-mx-pc.sharplatch9.chatgpt.site/) · [Ride Blacktide](https://ridgeline-mx-pc.sharplatch9.chatgpt.site/?track=blacktide) · [Mobile edition](https://github.com/Sleeckx/Ridgeline/tree/main)

Choose a 2.4 km time trial on the main menu. Eagle Pass descends an alpine ridge and crosses a suspension bridge. Blacktide takes you through a wrecked freighter, a basalt cave and a wave-swept causeway on the way to the lighthouse. Each track keeps its own best time. Camera, graphics and riding preferences carry over.

A drone follows the run from the start to the finish. Choose **Watch drone footage** on the results screen to play back your ride in full screen.

Both tracks use the same rendering, physics and replay systems. See [Adding a track](docs/tracks.md) for the course registry, terrain tools, shared graphics modules and camera cues.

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
| Mark a stutter during a ride or drone replay | M |
| Pause the ride | Escape |
| Pause or resume drone footage | Space |
| Return to results from the replay | Escape or Enter |

## Finding frame drops

The game records each ride locally, including practice and any drone replays you watch. Press **M** when you notice a hitch. From the pause menu or the results screen, choose **Save performance log** to download a JSON file. You can also save the last ride in Settings until you start a new one or reload. The game never uploads the file.

The report includes the track ID and separates countdown, racing, rollout and replay. Each phase has a frame-time summary, the 12 slowest intervals with surrounding frame data, and a breakdown by 50 m of track. To inspect the raw frames, use the column names in `columns` to read each array in `frames`. GPU time is sampled only when the graphics backend exposes timestamp queries.

For uneven motion, compare `intervalMs` (browser frame timestamps or completed worker frames), `callbackIntervalMs` (time between callbacks), `motionDeltaMs` (time used for riding or replay) and `submitIntervalMs` (time between main-thread submissions). A browser timestamp can jump by two refresh periods even when the game callbacks are much closer together. These measurements cannot tell you exactly when the monitor displayed a frame.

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

To rebuild portable wind and shadows, put Zig 0.13.0 and WABT 1.0.39 on PATH. The PC version uses the original 0.7.0 rasterizer, wind motion from `engine/raster.c` and the light-space depth routines in `engine/ride-shadow.h`. The older standalone C build lacks the required terrain export, so use the PC build command below in place of `npm run raster`.

```sh
node scripts/soften-rider.mjs engine/raster-0.7.0.wasm dist/raster.wasm
npm run build
npm test
```

[Mobile rendering notes](docs/mobile-rendering.md) describe the original mobile release.
