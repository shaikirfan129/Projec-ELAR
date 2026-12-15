# Project ELARION — Modular v1.3

Browser-based Three.js island exploration prototype. The PC runs the game; an Android phone can act as a wireless motion controller and receive a live video view of the PC-rendered game.

## v1.3 highlights

- **The authored island is now loaded into the playable scene.** `assets/models/ELARION_Island_v1.glb` is loaded with Three.js `GLTFLoader` from `src/world/loadIslandModel.js`.
- The old procedural island builder is retained as `src/world/buildWorld_legacy_backup.js` for reference, but it is no longer used by default.
- The new `src/world/buildWorld.js` creates only the lightweight sky/cloud atmosphere. The GLB supplies the island terrain, ocean base, vegetation, ruins, camp structures and lake details.
- Player spawn/reset moved to the camp-side area of the new model.
- Remote gyro remains separate from the proven local `GyroControls.js` implementation.
- Remote gyro now takes camera ownership when calibrated; mouse/touch look is suppressed while gyro owns the camera, while movement and interaction remain available.
- WebRTC answer handling now drains queued ICE candidates after the remote description is applied.
- Node relay serves `.glb` assets and relays room-scoped WebRTC signaling and phone sensor packets.

## Project structure

```text
Project_ELAR_Modular_v01.3/
├── assets/
│   └── models/
│       ├── ELARION_Island_v1.glb
│       └── README.md
├── docs/
│   └── index_v08_original_backup.html
├── docs/
│   └── ELAR_ASSET_SYSTEM.md
├── src/
│   ├── assets/
│   │   ├── AssetCatalog.js
│   │   ├── AssetValidator.js
│   │   ├── AssetManager.js
│   │   └── AssetDiagnostics.js
│   ├── controls/
│   ├── core/
│   ├── interaction/
│   ├── player/
│   ├── settings/
│   ├── ui/
│   └── world/
│       ├── buildWorld.js
│       ├── buildWorld_legacy_backup.js
│       └── loadIslandModel.js
├── phone.html
├── server.js
├── package.json
└── index.html
```

## Run on Windows

Install Node.js LTS first. Open PowerShell in this project folder:

```powershell
npm install
npm start
```

Keep the terminal open. The server listens on port 8000 and provides the static site, `/health`, and the WebSocket relay at `/ws`.

Open the PC game:

```text
http://localhost:8000/
```

Health check:

```text
http://localhost:8000/health
```

## Phone gyro + live PC view

1. Keep the Node server running on the PC.
2. Keep Tailscale Serve forwarding the tailnet HTTPS hostname to `http://127.0.0.1:8000`.
3. On the PC, open ELARION Settings → **Remote Phone VR View** → **Create connection**.
4. On the phone, open the same tailnet hostname with `/phone.html` appended (for example `https://YOUR-PC-NAME.YOUR-TAILNET.ts.net/phone.html`). Do not use `localhost` on the phone.
5. Enter the room code and tap **Connect to PC**.
6. Tap **Start phone tracking** and grant motion permission if requested.
7. On the PC, select **Start phone VR view**. The phone should receive the PC canvas through WebRTC.
8. Use the phone's Fullscreen button and landscape orientation for viewing.

The PC remains the game renderer and authoritative game instance. The phone receives a video stream and sends its orientation to the PC. This is a **single-view remote viewer**, not stereoscopic Cardboard/WebXR VR.

## Networking notes

- Tailscale Serve should remain private to your tailnet. Do not expose the relay publicly without adding authentication and abuse protections.
- WebSocket signaling uses the same host as the web page (`/ws`).
- WebRTC currently uses public STUN servers only; some network paths may require a TURN service. TURN is not bundled.
- Video capture uses `HTMLCanvasElement.captureStream(24)`. Browser support and performance vary by device/GPU.
- The phone browser must remain foregrounded for reliable motion events and video playback. Motion permission is requested only after the user taps Start.
- GitHub Pages can host the static game files, but it cannot run this Node WebSocket relay. For phone pairing and signaling, use the PC Node server behind Tailscale Serve as described above.

## Controls

- PC: WASD, mouse look, jump, pickup.
- Phone: virtual movement controls are available in the game UI; for remote PC camera tracking use `phone.html`.
- Remote phone gyro owns camera rotation once calibrated. PC movement and interaction inputs remain independent.
- Local gyro remains available and its existing orientation math is preserved.

## Asset notes

The included GLB is a static authored model. It is loaded directly at runtime, scaled to the current prototype's world size, and added to the scene. This release does not include a terrain-editing engine, terrain LOD, dynamic terrain collision, or procedural region streaming. Those are future terrain-module work.

## Troubleshooting

- **Phone says disconnected:** confirm `npm start` is still running and `/health` opens through the Tailscale hostname.
- **Phone connects but no video:** ensure the PC and phone both show connected in the same room; click Start phone VR view on the PC; inspect browser console and relay terminal. If ICE cannot establish a direct path, a TURN server will be needed.
- **Island missing:** check the browser Network tab for `assets/models/ELARION_Island_v1.glb` and verify it returns HTTP 200 with `model/gltf-binary` content type.
- **Old island appears:** hard-refresh the browser (Ctrl+F5) and verify the deployed folder contains the v1.3 `src/world/buildWorld.js` and `src/world/loadIslandModel.js` files.


## Environment model sets
Use the **Switch Set** button in the top controls to cycle through the three catalogued playable environment sets: ELARION Island, Old Factory and Wuhu Island. The separate ELAR terrain-geometry GLB is catalogued for inspection but is not included in the playable switcher until its orientation and collision behavior are validated.


## Terrain collision update
Each loaded environment now builds a raycast-based walkable-surface adapter from its GLB meshes. The player spawns on a sampled walkable surface, follows walkable slopes up to 48 degrees, is blocked by unsupported gaps and terrain bounds, and lands on the sampled surface after jumping. This is mesh-derived collision rather than a baked physics collider; decorative horizontal meshes may also be treated as walkable, so each asset still needs in-game validation.


## ELAR Asset Management System (Phase 1)

ELAR now has a project-owned asset lifecycle layer in `src/assets/`. It provides stable asset IDs, descriptor validation, GLB/glTF loading, shared in-flight requests, source caching, independent scene/skeleton instances, progress callbacks, reference counting, cache trimming and explicit GPU-resource cleanup. Environment switching uses this system through `ModelSetManager`.

Start with [docs/ELAR_ASSET_SYSTEM.md](docs/ELAR_ASSET_SYSTEM.md) for architecture, usage, mobile constraints and the planned production phases. Phase 1 intentionally focuses on GLB/glTF; audio, HDR, fonts, LOD streaming, collision proxies and persistent browser caching are not yet implemented.
