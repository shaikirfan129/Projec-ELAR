# ELAR Collision Engine Rebuild — Integration Notes

## Status

- Target branch: `feature/three-player-controller-collision`
- Base branch: `main`
- Upstream: https://github.com/hh-hang/three-player-controller
- Upstream version/tag: `v0.6.3` (commit `ec937aceb824f243b5f2c74406d33db8e21e5cc8`)
- Upstream licence: MIT
- ELAR Three.js version: `0.160.0`
- Integration approach: browser-native ES modules via import map; no React or Vite migration.

This branch is an isolated integration candidate. It does not modify `main`.

## What changed

1. Added `src/physics/ELARCollisionEngine.js`, an ELAR adapter around the upstream controller.
2. Reworked `src/controls/Controls.js` so keyboard, touch joystick, gamepad and jump inputs feed the upstream character controller.
3. Updated `src/main.js` to await collision-world construction during initial environment load and model-set changes.
4. Updated `index.html` with pinned import-map entries for Three.js, the upstream controller source and three-mesh-bvh.

## Ownership boundaries

The upstream controller now owns:
- Player capsule creation and movement.
- Static mesh collision against the loaded environment.
- Ground probing and grounded state.
- Gravity, jumping, falling and collision response.
- BVH-backed static collision queries.

ELAR continues to own:
- Scene creation and rendering.
- Environment/model-set loading and spawn selection.
- Camera orientation and camera placement.
- Keyboard, mouse, touch, gamepad and gyro input capture.
- Remote phone gyro, WebRTC video and WebSocket signalling.
- Pickup interaction, UI and settings.

The upstream controller is initialized with `manageCamera: false`, `bindKeyboardEvents: false`, `bindLookEvents: false`, and `isShowMobileControls: false`. This prevents it from installing a second set of camera/input controls or duplicating ELAR's phone controls.

## Coordinate and scale notes

ELAR's environment spawn finder returns a ground-surface point. The upstream controller's capsule origin is offset above the ground by `getCapsuleGroundHeight()`. The adapter therefore lifts the capsule at initial spawn and reset, then maps the capsule position back to ELAR's foot-level player anchor.

The adapter uses a hidden 1.8 m proxy model to derive the upstream capsule dimensions. Initial tuning uses a 0.30 m capsule radius (before any ratio adjustment), approximately 1.8 m character height, 5.2 m/s walk speed, and 6.5 m/s jump impulse after the upstream scale factor. These are starting values and require in-game tuning.

## Environment collider

The loaded GLB root is registered as one static mesh collider. The upstream implementation merges mesh geometry into a collision mesh and builds a BVH synchronously during environment setup (`useWorker: false`). Synchronous construction avoids a period where the player could move before the collider becomes ready, but large environments may cause a loading pause.

The upstream collider builder supports excluding objects with `userData.excludeFromCollider = true`. ELAR asset preparation can use this for foliage, decorative meshes, water surfaces, particle helpers, and other geometry that should not block the player. Do not mark objects until each model is inspected in-game.

## Dependency resolution

The upstream repository's current v0.6.3 release has API features needed here, including external camera ownership and programmatic `setInput()`. The older npm/jsDelivr listing may expose v0.6.2, which does not include the same `manageCamera` integration contract. This branch therefore points the import map at the pinned GitHub release commit source through esm.sh, externalizing `three` and `three-mesh-bvh`.

The import map keeps the existing Three.js 0.160.0 module identity. The upstream package declares Three.js >=0.159.0 and three-mesh-bvh >=0.7.8 as peer dependencies. The chosen BVH version is 0.8.3.

## Important limitations / not yet verified

- No live browser/device session has been run from this branch.
- No automated browser integration test has been run.
- The actual imported esm.sh module response and CDN availability must be verified in a browser.
- Collision quality depends on the source GLB. The upstream default static collider collects all meshes/line segments unless excluded with `userData.excludeFromCollider`.
- The upstream ground support threshold is based on a minimum normal Y of 0.5 (approximately 60 degrees from horizontal); ELAR's previous 48-degree terrain sampler is no longer the authority once this engine is active. If ELAR must retain a 48-degree limit, that needs a small upstream extension/fork or a supported configuration hook.
- BVH generation is synchronous at present. A large model may block the main thread during environment loading.
- The adapter currently does not add dynamic object colliders, moving platforms, vehicle physics, foot IK, or route-following. Those are separate later phases.
- The old `TerrainCollision` object is retained for environment bounds and spawn finding. Its per-frame movement sampling is no longer used by the new player controller.
- The existing player anchor remains invisible and is synchronized from the physics capsule for pickup distance and ELAR UI position reporting.

## Manual validation checklist

Run `npm install` and `npm start`, then test in a modern desktop browser.

### Startup and world setup
- [ ] Import-map module loads without 404 or CORS errors.
- [ ] Three.js is loaded only once (no duplicate Three instances).
- [ ] Initial GLB loads and static BVH collider reports ready.
- [ ] Player starts on the sampled spawn point without sinking or hovering.
- [ ] Switching to each environment builds a new collider and releases the previous one.

### Character movement
- [ ] WASD and arrow keys move relative to camera heading.
- [ ] Touch joystick moves the player.
- [ ] Gamepad left stick moves the player.
- [ ] Jump button and Space jump once per press.
- [ ] Player lands and returns to grounded state.
- [ ] Player cannot pass through terrain, walls, rocks or buildings.
- [ ] Player does not snag on non-collidable foliage or water after exclusions are marked.
- [ ] Cliff edges and unsupported gaps cause falling rather than hovering.
- [ ] Reset returns to a valid spawn point.

### ELAR systems preserved
- [ ] Local gyro still controls camera orientation.
- [ ] Remote phone gyro still controls camera orientation.
- [ ] Mouse and touch look are suppressed only while gyro owns the camera.
- [ ] WebRTC phone video stream still runs.
- [ ] Pickup distance remains correct because the player anchor stays at foot level.
- [ ] Environment switching, settings, UI and FPS display still work.

### Performance
- [ ] Record initial BVH build time for each environment.
- [ ] Record average FPS and frame-time spikes while moving.
- [ ] Test on the target Android phone and a lower-end desktop.
- [ ] Compare synchronous BVH construction against worker mode only after basic correctness passes.

## Rollback

The branch can be discarded without changing `main`. To return to the previous terrain sampler, restore `src/controls/Controls.js`, `src/main.js`, and `index.html` from `main`, then remove `src/physics/ELARCollisionEngine.js`.

## Next engineering pass

1. Verify the browser module import and run the manual test matrix.
2. Inspect each GLB for decorative meshes that should be excluded from collision.
3. Tune capsule dimensions, movement speed, jump impulse and slope handling.
4. Add a debug toggle for the static collider and player capsule.
5. Only after this passes, consider moving-platform and dynamic rigid-body features.
