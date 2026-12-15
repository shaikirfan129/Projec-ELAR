# ELARION Environment Model Sets

The in-game **Switch Set** button cycles through these environment assets:

1. `ELAR_Island_Terrain_Geometry_v1.glb` — replacement ELAR landform terrain (default)
2. `Alcatraz_Island.glb`
3. `Old_Factory_Free.glb`
4. `Rome_River_Side.glb`

The ELAR terrain source is Z-up and has downward-facing triangle winding. The default model-set loader converts it to Three.js Y-up, reverses triangle winding, rebuilds vertex normals, normalizes it to a 48-unit horizontal footprint, and then builds the existing terrain collision sampler.

This is landform geometry only. It does not include biome textures, vegetation, buildings, roads, bridges, or actual water surfaces. The terrain must be uploaded at the exact path above before the new default map can load.
