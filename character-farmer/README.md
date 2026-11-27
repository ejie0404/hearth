# Farm Boy Gardener — img2threejs reconstruction

Stylized procedural Three.js rebuild of `reference.png`.

## View it

A local server is required (ES modules):

```bat
cd character-farmer
python -m http.server 8765
```

Then open http://127.0.0.1:8765/preview/index.html

Drag to orbit, scroll to zoom. Query flags: `?view=hero|front|orbit35|orbitNeg35|profile|rear|head|hands|hoeHand|canHand&hud=0`.

## What you get

| Path | What it is |
|---|---|
| `src/createFarmBoyModel.js` | Hand-authored procedural factory (the model you see) |
| `src/hands.js` | Fingerless C-wrap grips for hoe (Y) and can (Z) |
| `src/face.js` | Stylized youth face on one skull volume |
| `src/createObjectModel.ts` | Pipeline-generated factory from the sculpt spec |
| `character-sculpt-spec.json` | Character spec (anatomy, parts, materials, rig) |
| `preview/index.html` | Three.js r169 viewer |
| `captures/` | Hero, orbit, profile, rear, head, hand screenshots |
| `analysis.md` / `anatomy.json` | Intake measurements |

## Honesty

This is a **stylized approximation**, not a pixel-matched likeness. Single 3/4 reference; hidden back is inferred.

**Finished product (blockout, action=`stop`):**

| System | What shipped | Still not the reference |
|---|---|---|
| Outfit / palette | Open cream jacket, green shirt + buttons, orange scarf, belt, satchel + lantern + plant, teal can, olive pants, tan zigzag boots | Jacket back is a smooth egg; no dirt/wear; satchel is boxy |
| Hands | Fingerless glove C-tubes wrap both tools. Can grip is the clearer of the two. Hoe reads as stacked fingers from mid-shot | Hoe extreme close-up is still primitive tubes, not a sculpted fist |
| Face | Round green irises + pupils, thin smile, small nose | Sphere head, not the illustration face |
| Hair | Scalp mound + short locks / tuft | Helmet, not messy swept volume |
| Anatomy | ~5.4-head stylized humanoid, capsule limbs | Toy proportions, not the slimmer youth |

**Gates (deterministic):**
- Silhouette IoU **0.581** (hard gate wants 0.85) — expected for illustration-vs-procedural
- Scale delta **0.017** (pass)
- Aspect-ratio delta **0.079** (soft fail)
- Multi-angle: **not degenerate** (orbit / profile / rear hold volume)
- Pipeline fidelity **0.68**. Critical face/anatomy scores stay below `continue` thresholds.

Part-coverage vs the generated spec fails on **name drift** (factory uses `skull` / `satchel-body` / `fglove-*`; the spec still has generated ids like `head` / `satchel` / `index-r-1`). The built model has 168 named meshes and `root.userData.sculptRuntime`. That gate proves spec↔mesh name alignment, not that parts are missing from the scene.

Route: stylized procedural character, not projection-first. Further primitive passes will not reach the illustration; that would need sculpted meshes, more views, or a different fidelity route.
