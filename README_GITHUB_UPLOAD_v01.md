# ELARION — GitHub Pages Upload v01

This folder is a **static GitHub Pages build** of the ELARION browser prototype.

## Included features
- Three.js browser game.
- ELARION Island, Old Factory, and Rome Riverside environment sets.
- In-game **Switch Set** button.
- Terrain raycast adapter, sampled spawn point, slope limit, jump/landing and horizontal model bounds.
- Local phone gyroscope (tap **Gyro: OFF** to request motion permission).
- Touch movement joystick, jump and pickup buttons.
- Desktop keyboard/mouse and gamepad controls.

## Important distinction: GitHub Pages vs PC relay
GitHub Pages serves static files only. It does **not** run `server.js`, WebSockets, or WebRTC signaling.
Therefore:
- Open the GitHub Pages site on the phone to play the browser game directly. The phone's own gyro controls that phone's game camera.
- The separate PC-to-phone live video / remote gyro feature still requires the Node relay on the PC (or another WebSocket host). It will not connect through GitHub Pages alone.

## Upload to your existing repository

Repository: `shaikirfan129/Projec-ELAR`

1. Open the repository on GitHub.
2. Choose **Add file → Upload files**.
3. Upload the *contents of this folder* (not the parent folder) into the repository root.
4. Commit to `main`.
5. In **Settings → Pages**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
6. Wait for the Pages deployment to finish.

Expected site:
`https://shaikirfan129.github.io/Projec-ELAR/`

Do not upload this folder as a nested directory if you want the URL above to open the game directly. `index.html` must be at the repository root.

## Included environment assets

| Environment | Asset | Included |
|---|---|---|
| ELARION Island | `assets/models/ELARION_Island_v1.glb` | Yes |
| Old Factory | `assets/models/Old_Factory_Free.glb` | Yes |
| Rome Riverside | `assets/models/Rome_River_Side.glb` | Yes |
| Alcatraz Island | `Alcatraz_Island.glb` | No — 101.7 MiB, exceeds GitHub's 100 MB single-file limit |

The Alcatraz file is intentionally excluded so this folder can be uploaded without Git LFS. It can be optimized/compressed and added in a later update.

## Test on phone
1. Open the Pages URL in Chrome.
2. Wait for the island to load.
3. Tap **Gyro: OFF** and grant motion/orientation permission.
4. Use the left joystick to move; tap **JUMP** to jump.
5. Tap **Switch Set** to cycle through the three included environments.
6. Use **Reset View** to return to the environment's detected spawn.

Use landscape orientation for more comfortable play. Keep the page open while testing gyro.

## Terrain collision caveat
Collision is currently mesh-raycast based, not a dedicated physics engine. The system samples the loaded model's meshes and uses a 48-degree slope threshold. Imported decorative meshes may be mistaken for walkable surfaces, and each environment still requires real-device playtesting. If a model has no suitable continuous ground mesh, collision cannot make it walkable automatically.

## PC development / relay
The Node relay files (`server.js`, `package.json`, `phone.html`) are retained for local PC development. GitHub Pages ignores the Node server; to run the PC relay locally, install Node.js and run `npm install` then `npm start` in this folder.

## Troubleshooting
- **Blank page:** wait for CDN modules and GLB files to load; then check Chrome DevTools Console.
- **Model missing:** verify the `assets/models/...` request returns HTTP 200.
- **Gyro not responding:** use HTTPS (GitHub Pages provides HTTPS), tap the gyro button, and allow motion access.
- **Pages shows 404:** verify `index.html` is at repository root and Pages is configured for `main` / root.
