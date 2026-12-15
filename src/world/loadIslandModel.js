import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';

/** Loads the ELAR terrain asset and converts its Z-up source to Three.js Y-up. */
export function loadIslandModel(scene) {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.load(
      new URL('../../assets/models/ELAR_Island_Terrain_Geometry_v1.glb', import.meta.url).href,
      gltf => {
        const island = gltf.scene;
        island.name = 'ELAR_Island_Terrain_Geometry_v1';
        island.rotation.x = -Math.PI / 2;
        island.traverse(object => {
          if (!object.isMesh || !object.geometry) return;
          const geometry = object.geometry;
          const index = geometry.getIndex();
          if (index) {
            const reversed = index.array.slice();
            for (let i = 0; i + 2 < reversed.length; i += 3) {
              const swap = reversed[i + 1];
              reversed[i + 1] = reversed[i + 2];
              reversed[i + 2] = swap;
            }
            geometry.setIndex(new THREE.BufferAttribute(reversed, 1));
          }
          geometry.deleteAttribute('normal');
          geometry.computeVertexNormals();
          object.castShadow = true;
          object.receiveShadow = true;
          if (object.material) {
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach(material => {
              if ('envMapIntensity' in material) material.envMapIntensity = 0.8;
            });
          }
        });
        island.scale.setScalar(48 / 9843.75);
        island.position.set(0, 0, 0);
        island.updateMatrixWorld(true);
        scene.add(island);
        resolve({ island, animations: gltf.animations || [] });
      },
      undefined,
      error => reject(new Error(`Could not load ELAR terrain model: ${error?.message || error}`))
    );
  });
}
