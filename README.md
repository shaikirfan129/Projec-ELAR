# Project ELARION — Modular v1.3

Browser-based Three.js island exploration prototype. The PC runs the game; an Android phone can act as a wireless motion controller and receive a live video view of the PC-rendered game.

## Map replacement branch

The default environment is being switched to `assets/models/ELAR_Island_Terrain_Geometry_v1.glb`. The loader converts its Z-up source to Three.js Y-up, reverses its downward-facing triangle winding, rebuilds normals, and scales it to the existing 48-unit playable footprint before terrain collision and spawn sampling.

**Required asset upload:** add the supplied `ELAR_Island_Terrain_Geometry_v1.glb` file at exactly `assets/models/ELAR_Island_Terrain_Geometry_v1.glb` on this branch. The GitHub connector used for the code changes cannot upload binary GLB data directly, so the code branch is prepared but the map asset itself still needs that one browser upload before the preview can load.

## Existing runtime

Run with Node.js LTS from the project folder:

```powershell
npm install
npm start
```

The server listens on port 8000 and provides the static site, `/health`, and the WebSocket relay at `/ws`.

Open the PC game at `http://localhost:8000/`. The phone can join through the configured Tailscale Serve HTTPS hostname with `/phone.html` appended. GitHub Pages can host static files, but cannot run the Node WebSocket relay; phone pairing still requires the Node server.

The rest of the project controls, phone gyro, WebRTC relay, settings, and interaction modules are unchanged by this map replacement.
