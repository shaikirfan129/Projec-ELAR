import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { KeyboardControls } from './KeyboardControls.js';
import { MouseControls } from './MouseControls.js';
import { TouchControls } from './TouchControls.js';
import { GyroControls } from './GyroControls.js';
import { GamepadControls } from './GamepadControls.js';
import { VRControls } from './VRControls.js';
import { RemoteGyroControls } from './RemoteGyroControls.js';
import { ELARCollisionEngine } from '../physics/ELARCollisionEngine.js';

export class Controls {
  constructor(camera, player, onMessage, scene, renderer) {
    this.camera = camera;
    this.player = player;
    this.onMessage = onMessage;
    this.yaw = 0;
    this.pitch = -0.08;
    this.paused = false;
    this.lookSensitivity = 0.006;
    this.onGyroChanged = () => {};
    this.jumpQueued = false;
    this.jumpWasHeld = false;
    this.terrain = null;
    this.spawn = new THREE.Vector3(0, 0, 17.5);

    this.keyboard = new KeyboardControls();
    this.mouse = new MouseControls(document.querySelector('#lookArea'), { pointerLock: true });
    this.touch = new TouchControls();
    this.gamepad = new GamepadControls();
    this.gyro = new GyroControls(camera, player, onMessage, () => {});
    this.remoteGyro = new RemoteGyroControls(camera, message => {
      this.remoteStatus = message;
      this.setGyroCameraPriority(this.gyro.enabled || this.remoteGyro.enabled);
      this.onRemoteStatus?.(message);
    });
    this.remoteStatus = 'Not connected';
    this.vr = new VRControls(this.gyro, this.gamepad);

    this.collision = new ELARCollisionEngine({
      scene,
      camera,
      renderer,
      playerAnchor: player,
      onStatus: onMessage,
    });

    this.bindButtons();
    this.setGyroCameraPriority(false);
  }

  async setTerrain(terrain, spawn) {
    this.terrain = terrain;
    if (spawn) this.spawn.copy(spawn);
    await this.collision.setWorld(terrain, this.spawn);
    this.updateCamera();
  }

  get gyroOn() {
    return this.gyro.enabled || this.remoteGyro.enabled;
  }

  get gamepadSeen() {
    return this.gamepad.seen;
  }

  get isGrounded() {
    return this.collision.getIsOnGround();
  }

  setPaused(value) {
    this.paused = !!value;
    if (value) {
      this.mouse.consume();
      this.touch.consumeLook();
      this.collision.setInput({ moveX: 0, moveY: 0, jump: false, shift: false });
    }
  }

  setGyroCameraPriority(enabled) {
    const manual = !enabled;
    this.mouse.setEnabled(manual);
    this.touch.setLookEnabled(manual);
  }

  bindButtons() {
    document.querySelector('#gyroBtn').addEventListener('click', async () => {
      if (this.gyro.enabled) this.gyro.disable();
      else await this.gyro.enable();
      this.setGyroCameraPriority(this.gyro.enabled);
      document.querySelector('#gyroBtn').textContent = this.gyro.enabled ? 'Gyro: ON' : 'Gyro: OFF';
    });

    document.querySelector('#jumpBtn').addEventListener('pointerdown', event => {
      event.preventDefault();
      this.jump();
    });
  }

  jump() {
    this.jumpQueued = true;
  }

  reset() {
    const spawn = this.terrain
      ? this.terrain.findSpawn(new THREE.Vector3(0, 0, 17.5))
      : this.spawn;
    this.spawn.copy(spawn);
    this.collision.reset(spawn);
    this.yaw = 0;
    this.pitch = -0.08;
    this.jumpQueued = false;
    this.jumpWasHeld = false;
    if (this.gyro.enabled) this.gyro.recalibrate();
    if (this.remoteGyro.enabled) this.remoteGyro.calibrate();
    this.updateCamera();
  }

  updateCamera() {
    const capsulePosition = this.collision.getPosition();
    if (capsulePosition) {
      this.camera.position.set(
        capsulePosition.x,
        capsulePosition.y + this.collision.getCameraHeightOffset(),
        capsulePosition.z,
      );
    } else {
      this.camera.position.set(
        this.player.position.x,
        this.player.position.y + 1.62,
        this.player.position.z,
      );
    }

    if (this.remoteGyro.apply()) return;
    if (!this.gyro.apply(this.yaw, this.pitch)) {
      this.camera.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    }
  }

  update(delta) {
    if (this.paused) {
      this.collision.setInput({ moveX: 0, moveY: 0, jump: false, shift: false });
      this.updateCamera();
      return;
    }

    this.gamepad.poll();
    const keyboard = this.keyboard.getMove();
    const touch = this.touch.move;
    const gamepad = this.gamepad.move;

    let moveX = keyboard.x + touch.x + gamepad.x;
    let moveY = keyboard.y + touch.y + gamepad.y;
    const magnitude = Math.hypot(moveX, moveY);
    if (magnitude > 1) {
      moveX /= magnitude;
      moveY /= magnitude;
    }

    const jumpHeld = this.keyboard.jumpPressed || this.gamepad.jump;
    const jumpPressed = this.jumpQueued || (jumpHeld && !this.jumpWasHeld);
    this.jumpQueued = false;
    this.jumpWasHeld = jumpHeld;

    // ELAR remains the camera owner. Apply gyro/manual look before the
    // controller reads camera direction to calculate camera-relative movement.
    if (!this.gyro.enabled && !this.remoteGyro.enabled) {
      const mouseDelta = this.mouse.consume();
      const touchDelta = this.touch.consumeLook();
      this.yaw -= mouseDelta.x * this.mouse.sensitivity + touchDelta.x * this.lookSensitivity
        + this.gamepad.look.x * 0.035;
      const invert = this.mouse.invertY ? -1 : 1;
      this.pitch = Math.max(
        -1.05,
        Math.min(0.65, this.pitch + (
          mouseDelta.y * this.mouse.sensitivity
          + touchDelta.y * this.lookSensitivity * 0.83
          + this.gamepad.look.y * 0.035
        ) * invert),
      );
      this.yaw -= gamepad.x * 0.035;
    } else {
      this.mouse.consume();
      this.touch.consumeLook();
    }

    this.updateCamera();
    this.collision.update(delta, {
      moveX,
      moveY,
      jump: jumpPressed,
      shift: false,
    });
    this.updateCamera();
  }

  destroy() {
    this.keyboard.destroy();
    this.mouse.destroy();
    this.gyro.destroy();
    this.remoteGyro.destroy();
    this.collision.destroy();
  }
}
