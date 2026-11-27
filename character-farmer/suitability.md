# Reference suitability

**Verdict: character-conditional → stylized (proceed).**

Rubric (`grimoire/intake/validation_rubric.md`):

- One obvious target: a single full-body humanoid. Pass.
- Occupies enough of the frame: foreground coverage 0.3004, bbox 201–867 × 5–1377 on 1122×1402. Pass.
- Strong silhouette: standing figure plus hoe and watering can. Pass.
- Major materials visible: skin, hair, cloth, leather, wood, painted metal, emissive glass. Pass.
- Hidden side inferable: bilateral clothing and hair clumps; back is unobserved but can be mirrored. Conditional.
- Procedural primitives can approximate the stylized forms. Pass.

Character routing:

- Humanoid silhouette, pose readable, frontal-3/4, hair and cloth present.
- User asked img2threejs to rebuild this character. They did not request photoreal maximum-likeness of a real person.
- Style axis measured at **5.42 head-units** (hair-top y=5 to sole y=1377 = 1372 px; head hair-top to chin y=252 = 247 px). Stylized 5–6, not realistic 7.5, not chibi 2–3.
- Hidden back, tool far sides, and exact lace/button counts are single-image limits. Reconstruction is stylized and approximate on unobserved sides.

Not reject: the figure is not cropped, not a scene, not photoreal-microstructure-only.

Admission: `check_reference_admission.py` admitted the PNG (coherent single blob, largest-component fraction 1.0).
