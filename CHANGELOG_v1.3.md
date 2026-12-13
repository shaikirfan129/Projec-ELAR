# Changelog — v1.3.0

## Fixed / completed
- Integrated `assets/models/ELARION_Island_v1.glb` into the active game scene using Three.js GLTFLoader.
- Replaced the active procedural island build with a lightweight atmosphere builder so the previous island geometry and foliage are not layered over the GLB.
- Retained the old procedural world source as `src/world/buildWorld_legacy_backup.js` for rollback/reference.
- Moved the player spawn and reset position to the camp-side area of the new island model.
- Added model-load error reporting through the existing initialization error handler.
- Ensured the model meshes cast and receive shadows.
- Kept the model under `assets/models/` with an asset-specific README.

## Remote phone viewer / gyro
- Kept the existing phone WebSocket sensor protocol and room pairing.
- Preserved the local `GyroControls.js` module.
- Remote gyro ownership now suppresses mouse/touch look while leaving movement and interaction inputs active.
- Fixed queued ICE candidate processing after the PC receives the phone's WebRTC answer.
- Retained the PC-rendered canvas stream to the phone via WebRTC.

## Preserved
- Keyboard, mouse, touch, gamepad, local gyro, pickup interaction, player controls, settings storage and original v08 backup remain in the project.
- The model is a static environment asset; no terrain engine or terrain collision system is introduced in this release.

## Validation
- Checked server JavaScript syntax.
- Checked browser module JavaScript syntax.
- Verified GLB header/version and embedded glTF JSON.
- Verified server MIME mapping for `.glb`.
- Live browser rendering and PC-to-phone WebRTC still require testing on the user's devices/network.


## v1.3 loading hotfix
- Added a browser import map for the `three` bare module specifier used internally by Three.js GLTFLoader. Without it, browsers can stop module loading with `Failed to resolve module specifier "three"` before the game initializes.
- Made the GLB asset URL resolve relative to the loader module, so it works from a GitHub Pages project subpath as well as a root-hosted local server.
- Initialization error text now includes the actual error message.


## Environment model-set update
- Added four switchable environment assets: ELARION Island, Alcatraz Island, Old Factory, and Rome Riverside.
- Added `ModelSetManager.js` to load, normalize, center, swap, and dispose environment models.
- Added an in-game Switch Set button.
- Model switching is visual only at this stage; walkable terrain collision and per-model spawn points are not yet implemented.


## v1.3.1 — Terrain and collision
- Added `TerrainCollision.js` to raycast loaded GLB meshes and identify walkable surfaces by world-space face normal.
- Added environment-specific spawn sampling.
- Added terrain-following movement and walkable slope limit (48 degrees).
- Added jump landing against the active environment surface.
- Added per-environment horizontal boundaries and blocked movement when no supporting surface is found.
- Updated environment switching to replace the active collision adapter and spawn the player on the new environment.
- Note: this is a lightweight mesh-raycast controller, not a full rigid-body physics engine. Asset-specific validation remains necessary, especially where models contain flat roofs, platforms, or decorative horizontal meshes.
