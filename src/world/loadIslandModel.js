import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';

/** Loads the authored ELARION island asset and fits it to the game's world scale. */
export function loadIslandModel(scene) {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.load(
      new URL('../../assets/models/ELARION_Island_v1.glb', import.meta.url).href,
      gltf => {
        const island = gltf.scene;
        island.name = 'ELARION_Island_v1';
        island.scale.setScalar(0.25);
        island.position.set(0, 0, 0);
        island.traverse(object => {
          if (!object.isMesh) return;
          object.castShadow = true;
          object.receiveShadow = true;
          if (object.material) {
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach(material => {
              if ('envMapIntensity' in material) material.envMapIntensity = 0.8;
            });
          }
        });
        island.updateMatrixWorld(true);
        scene.add(island);
        resolve({ island, animations: gltf.animations || [] });
      },
      undefined,
      error => reject(new Error(`Could not load ELARION island model: ${error?.message || error}`))
    );
  });
}
