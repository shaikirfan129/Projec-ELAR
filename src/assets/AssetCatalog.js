/**
 * ELAR asset catalogue.
 * Paths are relative to this module so they work from local Node hosting and static hosting.
 * Add assets here before referencing them by ID elsewhere in the game.
 */
export const ASSET_CATALOG = Object.freeze({
  'environment.elarion-island': {
    id: 'environment.elarion-island',
    name: 'ELARION Island',
    type: 'environment',
    format: 'glb',
    url: '../../assets/models/ELARION_Island_v1.glb',
    tags: ['island', 'environment', 'terrain', 'default'],
    targetSize: 48,
    playable: true,
    license: 'project-owned-or-user-supplied'
  },
  'environment.old-factory': {
    id: 'environment.old-factory',
    name: 'Old Factory',
    type: 'environment',
    format: 'glb',
    url: '../../assets/models/Old_Factory_Free.glb',
    tags: ['industrial', 'environment'],
    targetSize: 38,
    playable: true,
    license: 'see-source-asset-license'
  },
  'environment.wuhu-island': {
    id: 'environment.wuhu-island',
    name: 'Wuhu Island',
    type: 'environment',
    format: 'glb',
    url: '../../assets/models/wuhu_island_-_wii_sports_resort.glb',
    tags: ['island', 'environment', 'reference'],
    targetSize: 48,
    playable: true,
    license: 'verify-before-redistribution'
  },
  'environment.elar-terrain-geometry': {
    id: 'environment.elar-terrain-geometry',
    name: 'ELAR Terrain Geometry',
    type: 'terrain',
    format: 'glb',
    url: '../../assets/models/ELAR_Island_Terrain_Geometry_v1(1).glb',
    tags: ['terrain', 'geometry', 'island'],
    targetSize: 48,
    playable: false,
    license: 'project-asset'
  }
});

export function getAssetDescriptor(id) {
  const asset = ASSET_CATALOG[id];
  if (!asset) throw new Error(\`Unknown ELAR asset: \${id}\`);
  return asset;
}
