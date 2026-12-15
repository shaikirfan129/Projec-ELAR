import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';
import { TerrainCollision } from './TerrainCollision.js';

export const MODEL_SETS = [
  {
    id: 'elar-terrain',
    name: 'ELAR Terrain Map',
    file: 'ELAR_Island_Terrain_Geometry_v1.glb',
    targetSize: 48,
    rotationX: -Math.PI / 2,
    reverseWinding: true
  },
  { id: 'factory', name: 'Old Factory', file: 'Old_Factory_Free.glb', targetSize: 38 },
  { id: 'rome', name: 'Rome Riverside', file: 'Rome_River_Side.glb', targetSize: 38 }
];

export class ModelSetManager {
  constructor(scene) {
    this.scene = scene;
    this.loader = new GLTFLoader();
    this.current = null;
    this.terrain = null;
    this.currentIndex = 0;
    this.loading = false;
  }

  async load(index) {
    if (this.loading) return null;
    this.loading = true;
    const safeIndex = (index + MODEL_SETS.length) % MODEL_SETS.length;
    const config = MODEL_SETS[safeIndex];

    try {
      const url = new URL(`../../assets/models/${encodeURIComponent(config.file)}`, import.meta.url).href;
      const gltf = await new Promise((resolve, reject) => {
        this.loader.load(url, resolve, undefined, reject);
      });

      const root = gltf.scene;
      root.name = `Environment_${config.id}`;

      // The ELAR terrain source is Z-up; convert it to Three.js Y-up first.
      if (config.rotationX) root.rotation.x = config.rotationX;

      // The source mesh has downward-facing winding. Reverse each triangle
      // and rebuild normals before bounds, spawn sampling and collision setup.
      if (config.reverseWinding) {
        root.traverse(obj => {
          if (!obj.isMesh || !obj.geometry) return;
          const geometry = obj.geometry;
          const index = geometry.getIndex();
          if (index) {
            const reversed = index.array.slice();
            for (let i = 0; i + 2 < reversed.length; i += 3) {
              const swap = reversed[i + 1];
              reversed[i + 1] = reversed[i + 2];
              reversed[i + 2] = swap;
            }
            geometry.setIndex(new THREE.BufferAttribute(reversed, 1));
          } else {
            const position = geometry.getAttribute('position');
            for (let i = 0; i + 2 < position.count; i += 3) {
              const ax = position.getX(i + 1), ay = position.getY(i + 1), az = position.getZ(i + 1);
              position.setXYZ(i + 1, position.getX(i + 2), position.getY(i + 2), position.getZ(i + 2));
              position.setXYZ(i + 2, ax, ay, az);
            }
            position.needsUpdate = true;
          }
          geometry.deleteAttribute('normal');
          geometry.computeVertexNormals();
          geometry.computeBoundingSphere();
        });
      }

      root.updateMatrixWorld(true);

      let box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const horizontal = Math.max(size.x, size.z);
      if (horizontal > 0) root.scale.setScalar(config.targetSize / horizontal);
      root.updateMatrixWorld(true);

      box = new THREE.Box3().setFromObject(root);
      box.getCenter(center);
      root.position.x -= center.x;
      root.position.z -= center.z;
      root.position.y -= box.min.y;
      root.updateMatrixWorld(true);

      root.traverse(obj => {
        if (!obj.isMesh) return;
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach(mat => {
            if (mat) {
              mat.needsUpdate = true;
              if ('envMapIntensity' in mat) mat.envMapIntensity = 0.8;
            }
          });
        }
      });

      const nextTerrain = new TerrainCollision(root, {
        maxSlopeDegrees: 48,
        maxStepHeight: 0.9,
        playerRadius: 0.45
      });
      const spawn = nextTerrain.findSpawn(new THREE.Vector3(0, 0, 0));

      if (this.current) {
        this.scene.remove(this.current);
        this.terrain?.dispose();
        this.disposeObject(this.current);
      }
      this.current = root;
      this.terrain = nextTerrain;
      this.currentIndex = safeIndex;
      this.scene.add(root);
      return {
        name: config.name,
        index: safeIndex,
        count: MODEL_SETS.length,
        object: root,
        bounds: nextTerrain.bounds,
        terrain: nextTerrain,
        spawn
      };
    } finally {
      this.loading = false;
    }
  }

  async next() {
    return this.load((this.currentIndex + 1) % MODEL_SETS.length);
  }

  disposeObject(root) {
    root.traverse(obj => {
      if (!obj.isMesh) return;
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach(mat => {
        if (!mat) return;
        for (const key of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap','alphaMap']) {
          mat[key]?.dispose?.();
        }
        mat.dispose?.();
      });
    });
  }
}
