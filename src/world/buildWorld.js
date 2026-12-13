import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// Lightweight atmosphere only. The island, vegetation, ruins, camp and lake
// now come from assets/models/ELARION_Island_v1.glb.
export function buildWorld(scene) {
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf4fbf7, roughness: 1 });
  const cloudGroups = [];

  function makeCloud(x, y, z, scale = 1) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.scale.setScalar(scale);
    [[0,0,0,1.25],[1.1,.12,0,.9],[-1,.05,.08,.82],[.15,.48,.02,.82]].forEach(([a,b,c,r]) => {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), cloudMat);
      puff.position.set(a,b,c);
      group.add(puff);
    });
    scene.add(group);
    cloudGroups.push(group);
  }

  makeCloud(-17, 15, -23, 1.35);
  makeCloud(8, 18, -34, 1.1);
  makeCloud(25, 14, 4, 1.25);
  makeCloud(-28, 17, 15, .95);

  return { cloudGroups };
}
