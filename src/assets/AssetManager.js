import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/utils/SkeletonUtils.js';
import { assertValidAssetDescriptor } from './AssetValidator.js';
import { getAssetDescriptor } from './AssetCatalog.js';

function disposeSkeletons(root) {
  root.traverse(object => {
    if (object.isSkinnedMesh && object.skeleton?.boneTexture) {
      object.skeleton.boneTexture.dispose();
      object.skeleton.boneTexture = null;
    }
  });
}

function disposeGLTF(gltf) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const scenes = gltf.scenes?.length ? gltf.scenes : [gltf.scene];
  for (const scene of scenes) {
    scene.traverse(object => {
      if (!object.isMesh) return;
      if (object.geometry) geometries.add(object.geometry);
      const list = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of list) {
        if (!material) continue;
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value?.isTexture) textures.add(value);
        }
      }
    });
  }
  textures.forEach(texture => texture.dispose());
  materials.forEach(material => material.dispose());
  geometries.forEach(geometry => geometry.dispose());
}

/**
 * Central GLTF/GLB asset lifecycle manager.
 * Cached source assets own GPU resources. Each acquire() returns an independently
 * cloned scene/skeleton; releasing an instance never disposes shared source geometry.
 */
export class AssetManager {
  constructor(options = {}) {
    this.loader = new GLTFLoader();
    this.cache = new Map();
    this.activeLeases = new Set();
    this.disposed = false;
    this.onProgress = options.onProgress ?? null;
    this.maxCachedAssets = options.maxCachedAssets ?? 24;
    this.dracoLoader = null;
    this.ktx2Loader = null;
    this.meshoptDecoder = null;
  }

  configure({ dracoLoader, ktx2Loader, renderer, meshoptDecoder } = {}) {
    if (dracoLoader) {
      this.dracoLoader = dracoLoader;
      this.loader.setDRACOLoader(dracoLoader);
    }
    if (ktx2Loader) {
      if (!renderer) throw new Error('A renderer is required when configuring KTX2Loader.');
      this.ktx2Loader = ktx2Loader;
      ktx2Loader.detectSupport(renderer);
      this.loader.setKTX2Loader(ktx2Loader);
    }
    if (meshoptDecoder) {
      this.meshoptDecoder = meshoptDecoder;
      this.loader.setMeshoptDecoder(meshoptDecoder);
    }
    return this;
  }

  resolveDescriptor(idOrDescriptor) {
    const descriptor = typeof idOrDescriptor === 'string'
      ? getAssetDescriptor(idOrDescriptor)
      : idOrDescriptor;
    assertValidAssetDescriptor(descriptor);
    return descriptor;
  }

  resolveURL(descriptor) {
    return new URL(descriptor.url, import.meta.url).href;
  }

  async acquire(idOrDescriptor, options = {}) {
    if (this.disposed) throw new Error('AssetManager has been disposed.');
    const descriptor = this.resolveDescriptor(idOrDescriptor);
    const url = this.resolveURL(descriptor);
    const key = descriptor.cacheKey ?? url;
    let entry = this.cache.get(key);
    if (!entry) {
      entry = { key, url, descriptor, refs: 0, lastUsed: Date.now(), gltf: null, promise: null };
      entry.promise = this.loadGLTF(entry, options);
      this.cache.set(key, entry);
    }
    try {
      const gltf = await entry.promise;
      if (this.disposed) throw new Error('AssetManager was disposed while loading.');
      const root = cloneSkeleton(gltf.scene);
      entry.refs++;
      entry.lastUsed = Date.now();
      root.name = options.instanceName ?? descriptor.name;
      root.userData.assetId = descriptor.id;
      root.userData.assetUrl = url;
      const lease = {
        id: descriptor.id,
        descriptor,
        root,
        animations: [...(gltf.animations ?? [])],
        released: false,
        release: () => this.release(lease)
      };
      this.activeLeases.add(lease);
      return lease;
    } catch (error) {
      if (entry.refs === 0) {
        if (entry.gltf) this.disposeEntry(entry);
        else this.cache.delete(key);
      }
      throw error;
    }
  }

  loadGLTF(entry, options) {
    return new Promise((resolve, reject) => {
      this.loader.load(
        entry.url,
        gltf => {
          entry.gltf = gltf;
          resolve(gltf);
        },
        event => {
          const loaded = event.loaded ?? 0;
          const total = event.total ?? 0;
          const progress = { id: entry.descriptor.id, url: entry.url, loaded, total, percent: total > 0 ? Math.round(loaded / total * 100) : null };
          this.onProgress?.(progress);
          options.onProgress?.(progress);
        },
        error => reject(new Error(\`Failed to load \${entry.descriptor.name} (\${entry.url}): \${error?.message ?? error}\`))
      );
    });
  }

  release(lease) {
    if (!lease || lease.released) return false;
    lease.released = true;
    this.activeLeases.delete(lease);
    lease.root.parent?.remove(lease.root);
    disposeSkeletons(lease.root);
    const url = this.resolveURL(lease.descriptor);
    const key = lease.descriptor.cacheKey ?? url;
    const entry = this.cache.get(key);
    if (entry) {
      entry.refs = Math.max(0, entry.refs - 1);
      entry.lastUsed = Date.now();
      if (this.disposed && entry.refs === 0) this.disposeEntry(entry);
      else this.trim();
    }
    return true;
  }

  disposeEntry(entry) {
    if (entry.refs > 0 || entry.disposed) return false;
    entry.disposed = true;
    if (entry.gltf) disposeGLTF(entry.gltf);
    entry.gltf = null;
    this.cache.delete(entry.key);
    return true;
  }

  trim(maxEntries = this.maxCachedAssets) {
    const idle = [...this.cache.values()]
      .filter(entry => entry.refs === 0 && entry.gltf)
      .sort((a, b) => a.lastUsed - b.lastUsed);
    while (this.cache.size > maxEntries && idle.length) this.disposeEntry(idle.shift());
    return this.cache.size;
  }

  getStats() {
    let activeReferences = 0;
    for (const entry of this.cache.values()) activeReferences += entry.refs;
    return {
      cachedAssets: this.cache.size,
      activeInstances: this.activeLeases.size,
      activeReferences,
      pendingLoads: [...this.cache.values()].filter(entry => !entry.gltf).length
    };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const entry of [...this.cache.values()]) {
      if (entry.refs === 0 && entry.gltf) this.disposeEntry(entry);
    }
    this.dracoLoader?.dispose?.();
    this.ktx2Loader?.dispose?.();
  }
}
