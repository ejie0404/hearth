# Image analysis — stylized farm-boy character

Reference: `reference.png` (1122×1402 PNG, 1.17 MB). Black studio background, single full-body figure.

Observation before inference. 3D object-space (character-left / character-right / proximal / distal), not photo-left/right.

## Layer 1 — Identification & classification

- **Observe:** one standing young male humanoid, full body, 3/4-front camera, already a stylized 3D render (not a photograph of a real person).
- **Work type:** stylized farm / gardener protagonist.
- **Broad class:** full-body humanoid character with held tools and worn accessories.
- **primaryDomain:** `character`.
- **Confidence:** 0.95.
- **Not:** photoreal likeness of a real person; not a prop-only request.

## Layer 2 — Overall form & silhouette

- **Bounding volume:** standing humanoid capsule. Figure aspect roughly 0.45–0.50 wide vs tall excluding held tools. Hoe and watering can extend the silhouette laterally and downward.
- **Symmetry:** body is bilateral; pose and accessories are asymmetric (hoe in character-right hand, watering can in character-left, satchel on character-left hip, strap over character-right shoulder).
- **Shape language:** organic stylized anatomy (large head, large eyes, simplified youth proportions) plus hard-surface tools (hoe head, watering-can cylinder) and leather accessories.
- **Camera:** slight 3/4-front. Face is nearly frontal, body slightly turned so more of the character-right torso/arm reads than the character-left. Camera slightly above hip height, looking roughly at the chest/face.
- **Style axis (inference from measured head-units):** stylized ~5.2–5.6 HU, not realistic 7.5 and not chibi 2–3.

## Layer 3 — Macro → meso → micro

### Macro (independent assemblies)

1. Head + hair + neck
2. Torso clothing stack (shirt, open jacket, scarf, belt)
3. Arms + gloves + wristband
4. Legs + boots
5. Cross-body satchel system (strap, bag, lantern, rope, plant)
6. Hoe / mattock (held)
7. Watering can (held)

### Meso (sub-assemblies)

- Hair: crown mass, front tuft, side locks, nape volume
- Face: brow, eyes, nose, mouth, ears, cheeks
- Scarf: rust neckerchief knotted at character-right collarbone
- Shirt: green button-front, collar, visible placket
- Jacket: cream open shell, rolled sleeves with green lining, character-left shoulder leaf patch, cuff tabs
- Belt: brown leather strap + rectangular metal buckle
- Pants: olive trousers, dirt stains, rolled cuffs
- Boots: tan lace-up shafts, rounded toes, chunky soles
- Gloves: brown fingerless
- Wristband: yellow/gold cuff on character-left wrist
- Satchel: flap bag, shoulder strap, hanging lantern, coiled rope, plant sprigs
- Hoe: wooden shaft + steel adze/mattock head
- Watering can: teal cylinder, spout + rose, bail handle, gold plant motif

### Micro (feature groups)

- Shirt buttons (row of 3–4 dark discs)
- Belt buckle slot / frame
- Boot laces + eyelets + welt
- Jacket cuff buttons
- Leaf-patch embroidery on character-left shoulder
- Satchel flap hardware
- Lantern glass + cyan emissive core
- Watering-can rose holes + handle wrap + faint rivets
- Dirt / soil stains on thighs and knees
- Rope coil windings
- Hair lock tapers
- Eye catchlights
- Glove knuckle / stitch marks

## Layer 4 — Spatial relationships (scene-graph)

- `<hair, attached-to, scalp>` contact: overlap / embed
- `<scarf, wrapped-around, neck>` contact: overlap over shirt collar
- `<jacket, worn-over, shirt>` contact: open shell, overlap at shoulders/sleeves
- `<belt, cinches, waist>` contact: overlap over shirt/jacket hem
- `<satchel-strap, crosses, torso>` from character-left hip over character-right shoulder; contact: overlap
- `<satchel-bag, hangs-from, strap>` at character-left hip; contact: socket / overlap
- `<lantern, hangs-from, satchel-flap>` contact: loop / socket
- `<rope-coil, hangs-from, satchel>` character-right of bag; contact: loop
- `<plant-sprigs, sit-inside, satchel-pocket>` contact: embed
- `<hoe-shaft, gripped-by, character-right-hand>` contact: embed / overlap
- `<watering-can-handle, gripped-by, character-left-hand>` contact: embed / overlap
- `<gloves, worn-on, hands>` contact: overlap
- `<wristband, worn-on, character-left-wrist>` contact: overlap over glove/sleeve
- `<boots, worn-on, feet>` contact: overlap; pants cuffs sit over boot shafts

## Layer 5 — Materials & surface (PBR)

| Surface | Substance | metalness | roughness | notes |
|---|---|---|---|---|
| Skin | stylized flesh | 0.0 | 0.45–0.55 | soft sheen, no visible pores |
| Hair | brown lock masses | 0.0 | 0.40–0.55 | root darker, soft highlight bands |
| Eyes | glossy cornea + iris disc | 0.0 | 0.08–0.15 | green-gold iris, white catchlight |
| Shirt | woven cotton | 0.0 | 0.68–0.78 | matte, slight fold shading |
| Jacket | cream cloth | 0.0 | 0.60–0.72 | rolled-cuff interior greener |
| Scarf | woven cloth | 0.0 | 0.55–0.68 | rust, soft folds |
| Pants | twill / canvas | 0.0 | 0.70–0.85 | dirt stains raise roughness |
| Leather (belt, bag, gloves, boots) | dyed leather | 0.0 | 0.38–0.58 | local darker creases |
| Buckle / hoe head | worn metal | 0.75–0.90 | 0.30–0.50 | satin, not chrome |
| Hoe handle | wood | 0.0 | 0.55–0.70 | longitudinal grain |
| Watering can | painted metal | 0.15–0.35 | 0.35–0.50 | teal paint over metal |
| Lantern glass | emissive dielectric | 0.0 | 0.15 | cyan emission |
| Rope | fiber | 0.0 | 0.80 | twisted strands |

Do not read baked key-light on the face/jacket as albedo.

## Layer 6 — Color & finish

- Hair: warm mid-brown, value mid, saturation moderate. Darker roots, lighter tuft tips.
- Skin: warm peach / light tan, high value.
- Iris: yellow-green, mid value, high saturation at the rim.
- Shirt: leaf / sap green, mid value.
- Jacket: warm cream / off-white, high value.
- Scarf: rust / burnt orange, mid-high saturation.
- Pants: olive-khaki, mid-low value, brown dirt patches of lower value.
- Boots / satchel / gloves: tan-to-mid brown leather family.
- Watering can: desaturated teal, gold leaf motif.
- Hoe: warm wood shaft, cool grey steel head.
- Finish language: stylized painted-3D, satin cloth, slightly glossy leather, painted metal can, emissive lantern.

## Layer 7 — Identity-defining features

These are what make *this* farmer, not a generic boy:

1. Tousled brown hair with a high front tuft and side locks that leave the forehead mostly open
2. Large green-gold eyes, thin brows, small nose, closed slight smile
3. Rust-orange neckerchief
4. Cream open jacket over green button shirt
5. Green leaf patch on the character-left upper sleeve
6. Cross-body brown satchel with plant sprigs, hanging cyan lantern, and a rope coil
7. Teal watering can with a gold three-leaf motif
8. Wooden-handled hoe / mattock in the character-right hand
9. Fingerless brown gloves + gold/yellow left wristband
10. Dirt-stained olive pants + tan lace-up work boots
11. Rectangular silver belt buckle

## Layer 8 — Uncertainty & single-image limits

- **Hidden:** entire back (jacket back, hair occiput, satchel back, heel/sole tread).
- **Occluded:** character-right ear mostly under hair; palms; inside of jacket; far side of watering can; far side of hoe head; fingers fully wrapping tools.
- **Uncertain:** exact shirt button count (3–4); exact lace count; exact number of watering-can rose holes; whether the tool is a hoe, adze, or mattock (head reads as a single-sided steel blade, not a two-prong fork).
- **Inferred only:** rear hair volume, jacket back vents, boot soles, satchel reverse.
- A single 3/4 view cannot guarantee exact rear topology. Reconstruction is stylized and approximate on hidden sides.

## Suitability verdict

**character-conditional → stylized (proceed).**

- One obvious full-body humanoid, large in frame, strong silhouette, major materials visible.
- Hidden back can be inferred by bilateral clothing + hair clumps.
- User asked img2threejs to rebuild this specific character; they did not request photoreal maximum-likeness of a real person.
- Route: stylized procedural character factory (head-units, landmarks, clump hair, cloth shells, separate tool props). Projection of the already-lit 3D render onto the mesh would bake lighting and is not required for this solid-color / accessory-geometry identity.

## Complexity (feeds pre-spec)

Tier: **complex**.

| Axis | Score | Why |
|---|---|---|
| silhouetteComplexity | 2 | interrupted by hair tuft, satchel, hoe, can |
| componentCount | 3 | many visible subparts |
| hierarchyDepth | 3 | body → clothing → accessories → held tools |
| repetitionDensity | 2 | buttons, laces, hair locks, rose holes |
| materialLayerCount | 3 | skin, hair, cloth, leather, wood, metal, emissive |
| localDetailDensity | 2 | dirt, patches, stitching, lantern |
| occlusionRisk | 2 | back, grips, bag interior |
| actionReadinessNeed | 3 | full humanoid + held props + bag |

`targetMinDetails` = 10 (complex floor).
