const ID_PATTERN = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;
const SUPPORTED_FORMATS = new Set(['glb', 'gltf']);

export function validateAssetDescriptor(asset) {
  const errors = [];
  if (!asset || typeof asset !== 'object') return ['Asset descriptor must be an object.'];
  if (typeof asset.id !== 'string' || !ID_PATTERN.test(asset.id)) errors.push('Invalid or missing asset ID.');
  if (typeof asset.name !== 'string' || !asset.name.trim()) errors.push('Asset name is required.');
  if (!SUPPORTED_FORMATS.has(asset.format)) errors.push('Unsupported model format.');
  if (typeof asset.url !== 'string' || !asset.url.trim()) errors.push('Asset URL is required.');
  if (asset.format === 'glb' && !/\.glb(?:$|[?#])/i.test(asset.url)) errors.push('GLB descriptor must point to a .glb file.');
  if (asset.format === 'gltf' && !/\.gltf(?:$|[?#])/i.test(asset.url)) errors.push('glTF descriptor must point to a .gltf file.');
  if (asset.targetSize !== undefined && (!Number.isFinite(asset.targetSize) || asset.targetSize <= 0)) errors.push('targetSize must be a positive number.');
  if (asset.tags !== undefined && (!Array.isArray(asset.tags) || asset.tags.some(tag => typeof tag !== 'string'))) errors.push('tags must be an array of strings.');
  return errors;
}

export function assertValidAssetDescriptor(asset) {
  const errors = validateAssetDescriptor(asset);
  if (errors.length) throw new Error(\`Invalid asset "\${asset?.id ?? 'unknown'}": \${errors.join(' ')}\`);
  return asset;
}
