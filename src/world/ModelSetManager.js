import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { TerrainCollision } from './TerrainCollision.js';
import { AssetManager } from '../assets/AssetManager.js';
import { inspectObject3D } from '../assets/AssetDiagnostics.js';

export const MODEL_SETS = [
  { id: 'elarion', name: 'ELARION Island', assetId: 'environment.elarion-island', targetSize: 48 },
  { id: 'factory', name: 'Old Factory', assetId: 'environment.old-factory', targetSize: 38 },
  { id: 'wuhu', name: 'Wuhu Island', assetId: 'environment.wuhu-island', targetSize: 48 }
];

export class ModelSetManager {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.assets = options.assetManager ?? new AssetManager(options.assetOptions);
    this.ownsAssetManager = !options.assetManager;
    this.current = null;
    this.currentLease = null;
    this.terrain = null;
    this.currentIndex = 0;
    this.loading = false;
  }

  async load(index) {
    if (this.loading) return null;
    this.loading = true;
    const safeIndex = (index + MODEL_SETS.length) % MODEL_SETS.length;
    const config = MODEL_SETS[safeIndex];
    let lease = null;
    let nextTerrain = null;

    try {
      lease = await this.assets.acquire(config.assetId, {
        instanceName: \`Environment_\${config.id}\`
      });
      const root = lease.root;
      root.updateMatrixWorld(true);

      // Fit the visual environment to ELAR's current prototype world scale.
      let box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const horizontal = Math.max(size.x, size.z);
      if (!Number.isFinite(horizontal) || horizontal <= 0) {
        throw new Error(\`Environment "\${config.name}" has invalid or empty bounds.\`);
      }
      root.scale.setScalar(config.targetSize / horizontal);
      root.updateMatrixWorld(true);

      box = new THREE.Box3().setFromObject(root);
      box.getCenter(center);
      root.position.x -= center.x;
      root.position.z -= center.z;
      root.position.y -= box.min.y;
      root.updateMatrixWorld(true);

      root.traverse(object => {
        if (!object.isMesh) return;
        object.castShadow = true;
        object.receiveShadow = true;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (!material) continue;
          material.needsUpdate = true;
          if ('envMapIntensity' in material) material.envMapIntensity = 0.8;
        }
      });

      const report = inspectObject3D(root);
      report.animations = lease.animations.length;
      nextTerrain = new TerrainCollision(root, {
        maxSlopeDegrees: 48,
        maxStepHeight: 0.9,
        playerRadius: 0.45
      });
      const spawn = nextTerrain.findSpawn(new THREE.Vector3(0, 0, 0));
      if (!spawn || !Number.isFinite(spawn.y)) {
        throw new Error(\`Could not find a valid spawn position for "\${config.name}".\`);
      }

      // Keep the previous environment alive until the replacement has loaded,
      // been inspected and produced a terrain/spawn adapter successfully.
      const previousRoot = this.current;
      const previousLease = this.currentLease;
      const previousTerrain = this.terrain;
      this.scene.add(root);
      this.current = root;
      this.currentLease = lease;
      this.terrain = nextTerrain;
      this.currentIndex = safeIndex;
      lease = null;
      nextTerrain = null;

      if (previousRoot) this.scene.remove(previousRoot);
      previousTerrain?.dispose();
      previousLease?.release();

      return {
        id: config.id,
        assetId: config.assetId,
        name: config.name,
        index: safeIndex,
        count: MODEL_SETS.length,
        object: root,
        bounds: this.terrain.bounds,
        terrain: this.terrain,
        spawn,
        report
      };
    } catch (error) {
      nextTerrain?.dispose();
      lease?.release();
      throw error;
    } finally {
      this.loading = false;
    }
  }

  async next() {
    return this.load((this.currentIndex + 1) % MODEL_SETS.length);
  }

  getAssetStats() {
    return this.assets.getStats();
  }

  dispose() {
    if (this.current) this.scene.remove(this.current);
    this.terrain?.dispose();
    this.currentLease?.release();
    this.current = null;
    this.currentLease = null;
    this.terrain = null;
    if (this.ownsAssetManager) this.assets.dispose();
  }
}
