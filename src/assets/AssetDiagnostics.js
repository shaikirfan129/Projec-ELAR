import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

export function inspectObject3D(root) {
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  bounds.getSize(size);
  bounds.getCenter(center);
  const report = {
    name: root.name || 'Unnamed asset',
    meshes: 0,
    skinnedMeshes: 0,
    materials: 0,
    geometries: 0,
    vertices: 0,
    triangles: 0,
    animations: 0,
    bounds: {
      min: bounds.min.toArray(),
      max: bounds.max.toArray(),
      size: size.toArray(),
      center: center.toArray()
    },
    warnings: []
  };
  const materials = new Set();
  const geometries = new Set();
  root.traverse(object => {
    if (!object.isMesh) return;
    report.meshes++;
    if (object.isSkinnedMesh) report.skinnedMeshes++;
    if (object.geometry) {
      geometries.add(object.geometry);
      const position = object.geometry.attributes.position;
      if (position) report.vertices += position.count;
      const index = object.geometry.index;
      report.triangles += index ? index.count / 3 : (position?.count ?? 0) / 3;
    }
    for (const material of (Array.isArray(object.material) ? object.material : [object.material])) {
      if (material) materials.add(material);
    }
  });
  report.geometries = geometries.size;
  report.materials = materials.size;
  if (report.meshes === 0) report.warnings.push('No mesh objects were found.');
  if (report.vertices > 500000) report.warnings.push('High vertex count; consider mesh optimization or LODs.');
  if (report.triangles > 300000) report.warnings.push('High triangle count; consider LODs and mobile performance testing.');
  if (size.length() === 0) report.warnings.push('Asset bounds are empty or zero-sized.');
  return report;
}
