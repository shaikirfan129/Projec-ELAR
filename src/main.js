import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

import { createScene } from './core/createScene.js';
import { buildWorld } from './world/buildWorld.js';
import { ModelSetManager } from './world/ModelSetManager.js';
import { createPlayer } from './player/createPlayer.js';
import { Controls } from './controls/Controls.js';
import { createPickup } from './interaction/createPickup.js';
import { SettingsManager } from './settings/SettingsManager.js';
import { SettingsUI } from './settings/SettingsUI.js';

const message = document.querySelector('#message');
const coords = document.querySelector('#coords');
const perf = document.querySelector('#perf');

const say = text => {
  if (message) message.textContent = text;
};

try {
  const { scene, camera, renderer } = createScene();

  const world = buildWorld(scene);
  const modelSets = new ModelSetManager(scene, {
    assetOptions: {
      onProgress: ({ id, percent }) => {
        if (percent !== null) say(`Loading ${id}: ${percent}%`);
      }
    }
  });
  let activeModel = await modelSets.load(0);
  console.info('Loaded environment set:', activeModel?.name);
  if (activeModel?.report) console.info('ELAR asset diagnostics:', activeModel.report);
  console.info('ELAR asset cache:', modelSets.getAssetStats());
  addEventListener('pagehide', () => modelSets.dispose(), { once: true });
  const player = createPlayer(scene);
  player.position.copy(activeModel.spawn);

  const controls = new Controls(camera, player, say);
  controls.setTerrain(activeModel.terrain, activeModel.spawn);

  const settings = new SettingsManager(controls);

  controls.onGyroChanged = enabled => {
    settings.values.gyro = enabled;
    settings.save();
  };

  const settingsUI = new SettingsUI(settings, controls);

  // Environment/model-set switcher
  const switchSetBtn = document.querySelector('#switchSetBtn');
  switchSetBtn.title = 'Switch environment model set';
  switchSetBtn.addEventListener('click', async () => {
    if (modelSets.loading) return;
    switchSetBtn.disabled = true;
    const previousText = switchSetBtn.textContent;
    switchSetBtn.textContent = 'Loading…';
    try {
      const result = await modelSets.next();
      if (result) {
        activeModel = result;
        switchSetBtn.textContent = `Set: ${result.name}`;
        controls.setTerrain(result.terrain, result.spawn);
        console.info('ELAR asset diagnostics:', result.report);
        console.info('ELAR asset cache:', modelSets.getAssetStats());
        say(`${result.name} loaded. Ground collision and terrain boundaries active. Walkable slopes up to 48°.`);
      }
    } catch (error) {
      console.error('Environment switch failed:', error);
      say(`Could not load environment: ${error?.message || error}`);
      switchSetBtn.textContent = previousText;
    } finally {
      switchSetBtn.disabled = false;
    }
  });

  // GYRO OFF BY DEFAULT
  if (settings.values.gyro) {
    settings.values.gyro = false;
    settings.save();
  }

  const pickup = createPickup(scene);

  // ======================================
  // SHARED PICKUP FUNCTION
  // ======================================

  function collectPickup() {
    if (pickup.collected) {
      say('The energy orb is already collected!');
      return;
    }

    const distance = player.position.distanceTo(
      pickup.orb.position
    );

    console.log('Pickup distance:', distance);

    if (distance <= 3.2) {
      pickup.collected = true;

      scene.remove(pickup.orb);
      scene.remove(pickup.light);

      say('Energy orb collected successfully!');

      console.log('PICKUP SUCCESS');
    } else {
      say(
        `Too far away! Move closer to the glowing orb. Distance: ${distance.toFixed(1)}`
      );
    }
  }

  // ======================================
  // ON-SCREEN PICKUP BUTTON
  // ======================================

  const interactBtn = document.querySelector('#interactBtn');

  if (interactBtn) {
    interactBtn.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();

      console.log('Pickup button clicked');

      collectPickup();
    });
  }

  // ======================================
  // PC MOUSE LEFT-CLICK PICKUP
  // ======================================

  const raycaster = new THREE.Raycaster();
  const mousePosition = new THREE.Vector2();

  document.addEventListener('click', event => {
    if (event.button !== 0) return;

    // Ignore interface clicks
    if (
      event.target instanceof Element &&
      event.target.closest(
        'button, input, select, #settingsPanel'
      )
    ) {
      return;
    }

    if (controls.gyroOn) return;
    if (pickup.collected) return;

    // Pointer Lock: aim with center crosshair
    const pointerLocked =
      controls.mouse &&
      document.pointerLockElement === controls.mouse.area;

    if (pointerLocked) {
      mousePosition.set(0, 0);
    } else {
      // Normal mouse cursor aiming
      mousePosition.x =
        (event.clientX / window.innerWidth) * 2 - 1;

      mousePosition.y =
        -(event.clientY / window.innerHeight) * 2 + 1;
    }

    camera.updateMatrixWorld(true);
    pickup.orb.updateMatrixWorld(true);

    raycaster.setFromCamera(mousePosition, camera);

    const intersections = raycaster.intersectObject(
      pickup.orb,
      false
    );

    if (intersections.length === 0) return;

    console.log('Mouse aimed at energy orb');

    collectPickup();
  });

  // ======================================
  // RESET VIEW AND WORLD
  // ======================================

  document.querySelector('#resetBtn').addEventListener('click', () => {
    controls.reset();

    if (pickup.collected) {
      pickup.collected = false;

      scene.add(pickup.orb);
      scene.add(pickup.light);
    }

    say('World reset. Explore the island!');
  });

  // ======================================
  // PERFORMANCE MONITOR
  // ======================================

  let lastTime = performance.now();
  let fpsFrames = 0;
  let fpsStamp = performance.now();

  // ======================================
  // GAME LOOP
  // ======================================

  function animate(now) {
    requestAnimationFrame(animate);

    const dt = Math.min(
      (now - lastTime) / 1000,
      0.04
    );

    lastTime = now;
    fpsFrames++;

    // FPS
    if (now - fpsStamp >= 1000) {
      if (perf) {
        perf.textContent =
          `FPS: ${Math.round(fpsFrames * 1000 / (now - fpsStamp))} · DPR: ${renderer.getPixelRatio().toFixed(2)}`;
      }

      fpsFrames = 0;
      fpsStamp = now;
    }

    // CLOUD ANIMATION
    world.cloudGroups.forEach((cloud, i) => {
      cloud.position.x +=
        Math.sin(now * 0.00008 + i) * 0.0015;
    });

    // OCEAN ANIMATION

    // ENERGY ORB ANIMATION
    if (!pickup.collected) {
      pickup.orb.rotation.y += dt * 1.2;

      pickup.orb.position.y =
        1 + Math.sin(now * 0.002) * 0.18;

      pickup.light.position.copy(pickup.orb.position);
    }

    // PLAYER CONTROLS
    controls.update(dt);

    // POSITION DISPLAY
    if (coords) {
      coords.textContent =
        `Position: ${player.position.x.toFixed(1)}, ${player.position.z.toFixed(1)} · ${controls.remoteGyro.enabled ? 'Remote phone gyro' : controls.gyroOn ? 'Gyro camera' : 'Manual camera'}${controls.gamepadSeen ? ' · Gamepad detected' : ''}`;
    }

    // RENDER
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);

  // ======================================
  // WINDOW RESIZE
  // ======================================

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();

    renderer.setPixelRatio(
      Math.min(devicePixelRatio || 1, 1.25)
    );

    renderer.setSize(innerWidth, innerHeight);
  });

  say(
    'ELARION ready. Terrain collision, slope movement and environment spawn points are active.'
  );

} catch (err) {
  console.error('ELARION initialization error:', err);

  say(
    `ELARION failed to initialize: ${err?.message || err}. Open the browser console for details.`
  );
}