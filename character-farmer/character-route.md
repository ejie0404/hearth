# Character contract + route decision

Read:

- `grimoire/character/reconstruction.md`
- `grimoire/character/likeness_maximization.md`
- `grimoire/character/structure_decomposition.md`
- `grimoire/character/head_construction.md`
- `grimoire/character/stylized_hair_threejs.md`
- `grimoire/readiness/standard_character_pipeline.md`

## Route

**Stylized procedural character factory. Projection is not required.**

Reasons:

1. The reference is already a stylized 3D render (painted cloth, solid leather, graphic hair clumps), not a photograph of a real person whose surface must be copied.
2. Identity is silhouette + palette + accessory geometry (scarf, leaf patch, satchel, lantern, hoe, watering can), not a unique skin pore / fabric weave.
3. Projecting the lit render would bake the studio key light into albedo and fight the new scene lights.
4. A single 3/4 view cannot cover the back; a de-lit projection would still leave the reverse inferred.

Projection-first (`solve_camera_pose` + `delight_albedo` + `bake_projected_texture`) is skipped with this reason.

Hair route: clustered stylized locks (scalp mass + tapered ribbon/tube locks), not strand groom.

Head route: continuous stylized ellipsoid skull + landmark-placed eyes/nose/mouth; no photoreal FLAME fit.
