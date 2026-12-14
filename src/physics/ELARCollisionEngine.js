import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { playerController } from 'three-player-controller';

/**
 * ELAR adapter around hh-hang/three-player-controller.
 *
 * The upstream controller owns player movement, capsule collision, ground
 * support, gravity, jumping and BVH-backed static mesh queries. ELAR retains
 * ownership of rendering, camera orientation, gyro, networking and UI input.
 */
export class ELARCollisionEngine {
  constructor({ scene, camera, renderer, playerAnchor, onStatus = () => {} }) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.playerAnchor = playerAnchor;
    this.onStatus = onStatus;
    this.controller = null;
    this.terrain = null;
    this.spawn = new THREE.Vector3();
    this.proxyModel = null;
    this.proxyGeometry = null;
    this.proxyMaterial = null;
    this.ready = false;
  }

  async setWorld(terrain, spawn) {
    if (!terrain?.root || !spawn?.isVector3) {
      throw new Error('Collision world requires a terrain root and a valid spawn Vector3.');
    }

    this.destroyController();
    this.terrain = terrain;
    this.spawn.copy(spawn);

    // The upstream controller derives capsule dimensions from its model bounds.
    // This hidden proxy gives it a stable 1.8 m character height without
    // changing ELAR's own invisible first-person player anchor.
    this.proxyModel = new THREE.Group();
    this.proxyGeometry = new THREE.BoxGeometry(0.72, 1.8, 0.72);
    this.proxyMaterial = new THREE.MeshBasicMaterial({ visible: false });
    const proxyMesh = new THREE.Mesh(this.proxyGeometry, this.proxyMaterial);
    proxyMesh.position.y = 0.9;
    this.proxyModel.add(proxyMesh);
    // Empty clips keep the upstream animation state machine initialized while
    // ELAR continues to render its own placeholder avatar.
    const proxyAnimations = ['idle', 'walk', 'run', 'jump'].map(name =>
      new THREE.AnimationClip(name, 1, [])
    );

    const controller = new playerController();
    this.controller = controller;

    const externalControls = {
      domElement: this.renderer.domElement,
      enabled: false,
      target: new THREE.Vector3(),
      update() {},
    };

    await controller.init({
      scene: this.scene,
      camera: this.camera,
      controls: externalControls,
      manageCamera: false,
      bindKeyboardEvents: false,
      bindLookEvents: false,
      isShowMobileControls: false,
      enableGroundVolumeProbe: true,
      initPos: this.spawn.clone(),
      playerModelConfig: {
        model: this.proxyModel,
        animations: proxyAnimations,
        idleAnim: 'idle',
        walkAnim: 'walk',
        runAnim: 'run',
        jumpAnim: 'jump',
        scale: 0.01,
        capsuleRadiusRatio: 1,
        speed: 520,
        runSpeed: 780,
        jumpHeight: 650,
        gravity: -1800,
        acceleration: 12,
        deceleration: 14,
      },
      colliders: [{
        motion: 'static',
        shape: {
          kind: 'mesh',
          source: terrain.root,
        },
        // Build synchronously during environment loading. This avoids a
        // window where the player can move before the asynchronous BVH exists.
        useWorker: false,
      }],
    });

    if (!controller.getPlayerCapsule() || !controller.isStaticColliderUsable()) {
      this.destroyController();
      throw new Error('The collision controller did not create a ready static terrain collider.');
    }

    controller.setColliderDebug(false);
    controller.setPlayerCapsuleDebug(false);
    controller.setDynamicBodyDebug(false);

    // Controller capsule origin is offset above the ground by its support height.
    // TerrainCollision.findSpawn() returns the ground point, so lift the capsule.
    const capsuleSpawn = this.spawn.clone();
    capsuleSpawn.y += controller.getCapsuleGroundHeight();
    controller.reset(capsuleSpawn);

    this.ready = true;
    this.syncPlayerAnchor();
    this.onStatus('Capsule collision engine ready · static terrain BVH active.');
    return controller;
  }

  setInput(input = {}) {
    if (!this.controller || !this.ready) return;
    this.controller.setInput({
      moveX: THREE.MathUtils.clamp(Number(input.moveX) || 0, -1, 1),
      moveY: THREE.MathUtils.clamp(Number(input.moveY) || 0, -1, 1),
      jump: !!input.jump,
      shift: !!input.shift,
    });
  }

  update(delta, input) {
    if (!this.controller || !this.ready) return;
    this.setInput(input);
    // update() performs its bounded simulation steps synchronously; the
    // Promise is intentionally not awaited inside ELAR's animation loop.
    this.controller.update(delta).catch(error => {
      console.error('ELAR collision update failed:', error);
      this.onStatus(`Collision update error: ${error?.message || error}`);
    });
    this.syncPlayerAnchor();
  }

  syncPlayerAnchor() {
    if (!this.controller || !this.playerAnchor) return;
    const position = this.controller.getPosition();
    const capsule = this.controller.getPlayerCapsule();
    if (!position || !capsule) return;

    // ELAR's legacy anchor is at foot/ground level. The controller's capsule
    // origin sits at the configured standing height above its support surface.
    const footOffset = this.controller.getCapsuleGroundHeight();
    this.playerAnchor.position.set(position.x, position.y - footOffset, position.z);
    this.playerAnchor.quaternion.copy(capsule.quaternion);
  }

  getPosition() {
    return this.controller?.getPosition() ?? null;
  }

  getCameraHeightOffset() {
    if (!this.controller) return 1.62;
    return 1.62 - this.controller.getCapsuleGroundHeight();
  }

  getIsOnGround() {
    return !!this.controller?.getIsOnGround();
  }

  getGroundSupport() {
    return this.controller?.getGroundSupport() ?? null;
  }

  getVelocity() {
    return this.controller?.getVelocity() ?? new THREE.Vector3();
  }

  reset(position = this.spawn) {
    if (!this.controller || !position) return;
    this.controller.setInput({ moveX: 0, moveY: 0, jump: false, shift: false });
    const capsulePosition = position.clone();
    capsulePosition.y += this.controller.getCapsuleGroundHeight();
    this.controller.reset(capsulePosition);
    this.syncPlayerAnchor();
  }

  setDebugVisible(enabled) {
    if (!this.controller) return;
    this.controller.setColliderDebug(!!enabled);
    this.controller.setPlayerCapsuleDebug(!!enabled);
  }

  destroyController() {
    this.ready = false;
    if (this.controller) {
      try {
        this.controller.destroy();
      } catch (error) {
        console.warn('Collision controller cleanup warning:', error);
      }
      this.controller = null;
    }
    this.proxyGeometry?.dispose();
    this.proxyMaterial?.dispose();
    this.proxyGeometry = null;
    this.proxyMaterial = null;
    this.proxyModel = null;
  }

  destroy() {
    this.destroyController();
    this.terrain = null;
  }
}
