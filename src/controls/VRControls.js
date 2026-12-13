// V1 VR input adapter: gyro supplies head/camera orientation; a connected
// gamepad supplies movement/actions. A full WebXR session is a later milestone.
export class VRControls {
  constructor(gyroControls, gamepadControls){this.gyro=gyroControls;this.gamepad=gamepadControls;}
  async enable(){return this.gyro.enable();}
  disable(){this.gyro.disable();}
}
