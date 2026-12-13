# ELARION Modular v1.2 — Change Log

## Added
- Remote phone gyro pairing using a six-character room code.
- `phone.html` sensor controller with user-initiated motion permission and start/stop flow.
- WebSocket relay (`server.js`) and Node package configuration.
- Remote gyro receiver (`src/controls/RemoteGyroControls.js`).
- Settings controls for creating/disconnecting a session, copying the room code, and viewing connection status.

## Changed
- `Controls.js` now gives remote phone gyro first camera priority, local gyro second priority, and manual look third priority.
- Settings panel includes the remote-phone connection section.
- Main page branding and version label updated to v1.2.
- README now documents Node setup, phone pairing, Tailscale/private-network use, and limitations.

## Deliberately unchanged
- Local `GyroControls.js` and its tested threeVR-style orientation math.
- Keyboard, mouse, touch, gamepad and VR adapter modules.
- Scene creation, island/world generation, player model, pickup interaction, and original v08 backup.

## Known setup change
Remote gyro requires the included Node server and `npm install`; Python's static HTTP server does not support the required WebSocket relay.
