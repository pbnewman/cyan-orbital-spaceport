# Cyan Orbital Spaceport

A pure-code Three.js orbital spaceport: fully procedural hard-surface sci-fi geometry, a wavefront progressive-reveal opening, a continuous one-shot 59-second cinematic flythrough, and a playable interactive viewer.

Built from `prompt1.txt`.

## Final video

**Google Drive:** [cyan_orbital_spaceport_tour_1080p.mp4](https://drive.google.com/file/d/1Hgh8tWMO3ZZZ538GcOXIOBWWTMK17FpS/view) — 1920×1080, 30 fps, 59 s, H.264, silent, 67.2 MB, anyone-with-link view. Encoded at CRF 22 from the captured JPEG frames (local CRF 17 master: 140.4 MB).

## Run it

```bash
npm install
npm start            # http://127.0.0.1:8123/
```

Requires Node 18+, Chrome/Chromium with hardware WebGL for the best frame rate.

## Interactive controls

The viewer boots into the reveal + one-shot tour. The bottom bar has:

- **Play / Pause** — Space
- **Replay** — R (restarts reveal from t=0)
- **Skip reveal** — S (jumps to the tour at t≈14.2 s)
- **Free look** — F; drag to orbit, wheel to zoom, WASD/arrows to pan, Q/E to lift, Shift for faster pan
- **Fullscreen** — fullscreen button
- Timeline scrubber — seek any point in the 59 s timeline

Query flags: `?ui=0` hides the overlay (used for the clean video render), `?t=28` starts at a given time, `?freeze=1` freezes the timeline for deterministic frame capture, `?ao=0`, `?bloom=0`, `?msaa=4`, `?direct=1` expose render toggles.

## What is in the scene

- **Art direction** — glacier cyan-white ceramic armour, dark teal-gray exposed trusses, cyan neon strips, warm interior light, restrained amber/vermilion/warm-yellow accents on containers, gantry booms, service vehicles, shuttle tails, café awnings and apartment balconies. Beveled boxes, flanged pipes, louvered vents, panel seams, brackets, bolts and canvas-textured signage.
- **Deep space** — golden ringed gas giant with procedural cloud bands, vortex storms and multi-layered rings; Milky Way band and starfield with dense star clouds, dust lanes and a bulge; layered sky shader.
- **Orbital megastructures** — heavy truss station with solar wings, rotating ring habitat, segmented parabolic radio telescope, orbital elevator with tether and climbers, drydock mothership cradling a frigate, tilted ring stargate with warm node pods and cyan energy guide ring, solar-sail probe, satellite formation, navigation beacon gates and spacecraft traffic.
- **Ground base** — chamfered main deck with illuminated under-deck keel; two-story east terminal with glass curtain walls, banners, glass jet bridges, concourse, check-in islands, holographic flight displays, café lounge and travelers; tall north-central control tower; taxiways, landing pads, canopies and ground crews across the plaza; north maglev line, twin-tower arch bridge and station halls; east research spire, science domes, residential terraces with warm balconies, data centre and radio observatory; west drydock arch, cruiser, hangars and shipyard; south rocket launch complex with umbilical tower, cryogenic vapor and the SkyNet counter-rotating electromagnetic launch array; southwest energy-research tower and fusion plant with steaming cooling towers; outer mooring buoys, cargo terminals and anchorages.
- **Living motion** — all driven from one clock: counter-rotating SkyNet rings, radars, cooling fans, gantry trolleys, vapor/steam drift, ships, maglev trains, pedestrians, ground vehicles and lift/elevator climbers.
- **Camera** — time-parameterized cubic Hermite splines for position, look-at target and FOV, with C1 continuity across the reveal-to-tour transition; the corridor segment is pinned to z=0 so the taxiway → west gate → concourse → boarding level → jet bridge trajectory is exactly straight.
  Chapters: 01 WAVEFRONT REVEAL (0–14 s) · 02 PLAZA DIVE (14–23.2) · 03 TAXIWAY RUN (23.2–27) · 04 TERMINAL CONCOURSE (27–36.4) · 05 GLASS JET BRIDGE (36.4–41.8) · 06 CONTROL TOWER RISE (41.8–53.5) · 07 HIGH OVERLOOK (53.5–59).

## Rendering / engineering notes

- Source modules: `deck.js`, `terminal.js`, `controlTower.js`, `sectors.js`, `orbital.js`, `sky.js`, `traffic.js`, `fx.js`, `launch.js`, `reveal.js`, `camera.js`, `materials.js`, `hardSurface.js`, `main.js`.
- Static geometry merged per material and spatial region by `hardSurface.js`; repeated elements (windows, posts, bolts, containers, light nodes) are instanced.
- MSAA 4× → GTAO (custom no-AO mask so sky/glazing/emissive strips stay untouched) → soft-threshold UnrealBloomPass → ACES filmic OutputPass. NoAO objects and depth offsets keep layered panes/strips/backing panels stable under motion.
- Procedural canvas textures (signage, banners, holographic boards) with mipmaps and anisotropic filtering.
- Current capture numbers: 1,962 draw calls and 4.13 M triangles on the final 1080p frame (1,387–1,694 calls / 4.0–4.1 M earlier in the tour); the full deterministic 1080p frame capture averaged 48 fps (≈21 ms per frame including JPEG readback and IPC) on this box's GPU.

## Tools

```bash
node tools/build.mjs                 # syntax + import/importmap static check
node tools/shot.mjs --times=10,57 --prefix=v16 --outdir=shots
node tools/ui_check.mjs             # boots UI, exercises all buttons/keys/scrubber
node tools/record.mjs               # deterministic 1920x1080 JPEG frame capture -> ffmpeg H.264 MP4
node tools/record.mjs --limit=12    # quick capture benchmark
```

`shot.mjs`/`record.mjs` drive system Chrome via `puppeteer-core`, read the WebGL canvas with `toDataURL` (avoids headless compositor tiling artifacts) and use ANGLE/EGL on the AMD GPU. `ui_check.mjs` writes `/tmp/cos-ui-check.json`.

## Repository contents

- `src/` — scene source modules
- `tools/` — build, screenshot, UI smoke-test and video-recorder scripts
- `index.html`, `server.mjs`, `package.json`, `package-lock.json` — runtime
- `previews/` — key frames from the final video plus the interactive UI
- `prompt1.txt` — build brief
- Final MP4 is uploaded to Google Drive (not committed; `renders/` is gitignored).
