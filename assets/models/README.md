# ELARION Environment Model Sets

The in-game **Switch Set** button cycles through these supplied environment assets:

1. `ELARION_Island_v1.glb` — original ELARION island
2. `Alcatraz_Island.glb` — extracted from the supplied `alcatraz.zip`
3. `Old_Factory_Free.glb` — supplied standalone GLB
4. `Rome_River_Side.glb` — supplied standalone GLB

The loader scales each model to a consistent approximate horizontal footprint and centers it on the world origin.

Important: these are imported visual environment models. Their source assets do not provide a common walkable collision surface. Terrain-aware player movement, slope climbing, and per-environment spawn placement remain a separate physics task. The Switch Set button changes the displayed environment; it does not claim that every model is currently walkable.
