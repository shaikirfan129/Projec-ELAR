# ELAR Asset Management System

Status: Phase 1 foundation  
Runtime: browser ES modules, Three.js 0.160.0  
Primary targets: desktop browser and Android browser

## Goals

ELAR owns its asset lifecycle rather than depending on one third-party loader package. The system provides a catalogue, descriptor validation, asynchronous GLB/glTF loading, in-flight request sharing, source caching, independent scene/skeleton instances, progress callbacks, diagnostics, reference counting and explicit cleanup.

## Architecture

- \`AssetCatalog.js\`: stable asset IDs and source metadata.
- \`AssetValidator.js\`: rejects malformed or unsupported descriptors before loading.
- \`AssetManager.js\`: loader configuration, in-flight sharing, source cache, instance leases, reference counting, LRU trimming and disposal.
- \`AssetDiagnostics.js\`: mesh, material, geometry, vertex, triangle and bounds report.
- \`ModelSetManager.js\`: environment-specific transforms and terrain collision; delegates loading and ownership to AssetManager.

The cached GLTF is the source asset. Each acquire operation returns a cloned scene. Skinned meshes receive independent skeletons through SkeletonUtils, while immutable geometry and materials are shared to reduce memory use. Releasing a lease removes only that instance and its skeleton texture. The cached source GPU resources are disposed only when the cache evicts the entry or the manager is disposed and no leases remain.

## Add an asset

1. Put the asset under \`assets/models/\`.
2. Add a stable entry to \`src/assets/AssetCatalog.js\`.
3. Use a lowercase stable ID such as \`character.ravi\` or \`environment.elarion-island\`.
4. Record source/license, category, tags, scale policy and later LOD/collision/rig metadata.
5. Inspect the asset with \`inspectObject3D()\`.
6. Test on desktop and Android before marking it mobile-ready or playable.

Do not treat a visually loaded model as proof that its collision, scale, origin, rig or license is correct.

## Loading example

\`\`\`js
import { AssetManager } from './assets/AssetManager.js';
const assets = new AssetManager({
  onProgress: ({ id, percent }) => console.info('Asset progress', id, percent)
});
const lease = await assets.acquire('environment.elarion-island');
scene.add(lease.root);
// Later, when the instance is no longer used:
lease.release();
\`\`\`

## Current limits

- Phase 1 loads GLB/glTF. FBX, OBJ/MTL, audio, HDR and fonts are future adapters, not silently claimed as supported.
- Draco, KTX2 and Meshopt are optional decoder integrations. No external decoder URL is hard-coded.
- LOD selection, texture budgets, streaming/chunk loading, collision proxy loading, persistent IndexedDB cache and worker transcoding are planned, not implemented in this phase.
- The browser's GLTFLoader does not provide a general AbortSignal for every in-flight transfer. A failed request is removed from cache so it can be retried.
- Asset diagnostics are advisory. They do not prove an asset is visually correct or safe to use as walkable terrain.

## Mobile rules

- Prefer GLB with embedded textures for simple distribution.
- Use one shared source asset and cloned instances.
- Avoid deep-cloning geometry/materials unless an instance must mutate them.
- Keep shadow casting selective for dense vegetation and small props.
- Track triangle count and texture dimensions before adding large assets.
- Release environment leases only after the new environment has loaded successfully.
- Do not preload every environment on Android; load on demand.

## Planned phases

1. **Foundation:** catalogue, validation, GLB loading, caching, cloned instances, diagnostics, reference counting, environment integration.
2. **Production asset pipeline:** metadata schema, license/source tracking, thumbnail/contact-sheet generation, validation CLI, automated manifest generation.
3. **Performance:** LOD groups, texture budgets, KTX2/Draco/Meshopt setup, instancing policies and memory telemetry.
4. **World streaming:** terrain chunks, vegetation batches, collision proxies and region-based loading.
5. **Content adapters:** audio, HDRI, fonts, FBX/OBJ import conversion and future Unity export metadata.
