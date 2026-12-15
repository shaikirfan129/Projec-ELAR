# ELAR Asset System

See [the full architecture and usage guide](../../docs/ELAR_ASSET_SYSTEM.md).

The public API starts with:

- \`AssetManager\` — load, cache, clone, track and release GLB/glTF assets.
- \`ASSET_CATALOG\` / \`getAssetDescriptor\` — stable catalogue entries.
- \`validateAssetDescriptor\` — validate catalogue records.
- \`inspectObject3D\` — inspect a loaded scene's geometry and bounds.

Phase 1 intentionally focuses on GLB/glTF, the format already used by ELAR. Other formats should be converted to GLB during the asset-authoring pipeline or added later through explicit adapters.
