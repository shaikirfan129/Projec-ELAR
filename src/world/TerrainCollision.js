import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

export class TerrainCollision {
  constructor(environmentRoot, options = {}) {
    this.root = environmentRoot;
    this.raycaster = new THREE.Raycaster();
    this.down = new THREE.Vector3(0, -1, 0);
    this.normalMatrix = new THREE.Matrix3();
    this.meshes = [];
    this.maxSlopeDegrees = options.maxSlopeDegrees ?? 48;
    this.maxStepHeight = options.maxStepHeight ?? 0.85;
    this.playerRadius = options.playerRadius ?? 0.42;
    this.bounds = new THREE.Box3().setFromObject(environmentRoot);
    this.bounds.expandByScalar(-this.playerRadius);
    this.minGroundY = this.bounds.min.y - 2;
    this.maxGroundY = this.bounds.max.y + 2;

    environmentRoot.updateMatrixWorld(true);
    environmentRoot.traverse(object => {
      if (!object.isMesh || !object.geometry) return;
      if (!object.geometry.attributes.position) return;
      this.meshes.push(object);
    });
    this.slopeCos = Math.cos(THREE.MathUtils.degToRad(this.maxSlopeDegrees));
  }

  insideBounds(x, z) {
    return x >= this.bounds.min.x && x <= this.bounds.max.x &&
           z >= this.bounds.min.z && z <= this.bounds.max.z;
  }

  sample(x, z, referenceY = this.bounds.max.y) {
    if (!this.insideBounds(x, z) || !this.meshes.length) return null;
    this.raycaster.set(
      new THREE.Vector3(x, Math.min(this.maxGroundY, referenceY + 40), z),
      this.down
    );
    this.raycaster.far = Math.max(80, this.bounds.max.y - this.bounds.min.y + 80);
    const hits = this.raycaster.intersectObjects(this.meshes, false);
    for (const hit of hits) {
      if (hit.point.y < this.minGroundY) continue;
      this.normalMatrix.getNormalMatrix(hit.object.matrixWorld);
      const normal = hit.face
        ? hit.face.normal.clone().applyMatrix3(this.normalMatrix).normalize()
        : hit.normal.clone().normalize();
      // Ignore walls, cliff faces and undersides.
      if (normal.y < this.slopeCos) continue;
      return { height: hit.point.y, normal, object: hit.object, point: hit.point.clone() };
    }
    return null;
  }

  findSpawn(preferred = new THREE.Vector3(0, 0, 0)) {
    const candidates = [];
    const step = Math.max(1.2, Math.min(
      (this.bounds.max.x - this.bounds.min.x) / 24,
      (this.bounds.max.z - this.bounds.min.z) / 24
    ));
    candidates.push([preferred.x, preferred.z]);
    for (let ring = 1; ring <= 6; ring++) {
      const r = ring * step;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        candidates.push([preferred.x + Math.cos(a) * r, preferred.z + Math.sin(a) * r]);
      }
    }

    let best = null;
    for (const [x, z] of candidates) {
      const ground = this.sample(x, z);
      if (!ground) continue;
      const left = this.sample(x - 0.65, z, ground.height + 1.5);
      const right = this.sample(x + 0.65, z, ground.height + 1.5);
      const front = this.sample(x, z - 0.65, ground.height + 1.5);
      const back = this.sample(x, z + 0.65, ground.height + 1.5);
      if (!left || !right || !front || !back) continue;
      const spread = Math.max(left.height, right.height, front.height, back.height) -
                     Math.min(left.height, right.height, front.height, back.height);
      if (spread > 0.8) continue;
      const score = Math.hypot(x - preferred.x, z - preferred.z) + spread * 4;
      if (!best || score < best.score) best = { x, z, y: ground.height, score };
    }
    if (best) return new THREE.Vector3(best.x, best.y, best.z);

    // Fallback: scan the bounds on a coarse grid for any walkable patch.
    const nx = 10, nz = 10;
    for (let iz = 0; iz <= nz; iz++) {
      for (let ix = 0; ix <= nx; ix++) {
        const x = THREE.MathUtils.lerp(this.bounds.min.x, this.bounds.max.x, ix / nx);
        const z = THREE.MathUtils.lerp(this.bounds.min.z, this.bounds.max.z, iz / nz);
        const ground = this.sample(x, z);
        if (ground) return new THREE.Vector3(x, ground.height, z);
      }
    }
    return new THREE.Vector3(preferred.x, 0, preferred.z);
  }

  dispose() {
    this.meshes.length = 0;
  }
}
