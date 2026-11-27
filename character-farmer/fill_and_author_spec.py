#!/usr/bin/env python3
"""Fill assessment + detail inventory, generate the character spec, then add farmer parts."""
from __future__ import annotations

import json
import subprocess
import sys
from copy import deepcopy
from pathlib import Path

SKILL = Path(r"C:\Users\subze\.grok\skills\img2threejs")
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(SKILL))
sys.path.insert(0, str(SKILL / "forge" / "stage2_spec"))

from new_sculpt_spec import (  # noqa: E402
    _cnode,
    _limb_attachment,
    make_spec,
    apply_character_template,
)


HU = 0.28


def mat(
    mid: str,
    name: str,
    color: str,
    roughness: float,
    metalness: float = 0.0,
    extra: dict | None = None,
) -> dict:
    shade = extra.pop("shade", None) if extra else None
    if shade is None:
        h = color.lstrip("#")
        r, g, b = (int(h[i : i + 2], 16) for i in (0, 2, 4))
        shade = f"#{max(0, int(r * 0.82)):02x}{max(0, int(g * 0.82)):02x}{max(0, int(b * 0.82)):02x}"
    payload = {
        "id": mid,
        "name": name,
        "type": "standard",
        "baseColor": color,
        "color": color,
        "metalness": metalness,
        "roughness": {"base": roughness, "variation": 0.08},
        "albedo": {"dominant": color, "secondary": [shade]},
        "colorVariation": {
            "palette": [color, shade],
            "pattern": "flat",
            "amplitude": 0.06,
            "heightCorrelation": 0.0,
        },
        "localOverrides": [],
    }
    if extra:
        payload.update(extra)
    return payload


def fill_assessment(raw: dict) -> dict:
    pre = raw["preSpecAssessment"]
    pre["objectClass"] = {
        "primaryType": "stylized-farm-protagonist",
        "primaryDomain": "character",
        "formLanguage": ["character-like", "organic", "fabric-like", "hard-surface"],
        "structureKind": ["articulated assembly", "layered shell", "branching hierarchy"],
        "motionPotential": ["articulated", "detachable", "whole-object transform"],
        "materialFamilies": ["skin-like", "cloth", "leather", "wood", "metal", "painted-metal"],
        "notes": (
            "Young stylized male gardener, 5.42 HU, 3/4-front. Identity is hair tuft, rust scarf, "
            "cream jacket over green shirt, satchel+lantern+rope, hoe, teal watering can."
        ),
    }
    pre["complexity"] = {
        "tier": "complex",
        "scores": {
            "silhouetteComplexity": 2,
            "componentCount": 3,
            "hierarchyDepth": 3,
            "repetitionDensity": 2,
            "materialLayerCount": 3,
            "localDetailDensity": 2,
            "occlusionRisk": 2,
            "actionReadinessNeed": 3,
        },
        "estimatedCounts": {
            "macroComponents": 7,
            "mesoComponents": 22,
            "microFeatureGroups": 12,
            "materialLayers": 12,
            "repetitionSystems": 3,
        },
        "reasoning": [
            "Full humanoid plus open jacket, satchel system, two held tools, dirt-stained cloth.",
            "Measured 5.42 HU stylized youth; torso 1.09 HU, legs 3.18 HU.",
            "Not ultra-complex: no dense microstructure, stylized painted surfaces.",
        ],
    }
    pre["specDepthDecision"] = {
        "requiredDepth": "complex",
        "minimumComponentLevels": ["macro", "meso", "micro"],
        "needsRepetitionSystems": True,
        "needsMaterialLocalOverrides": True,
        "needsMultipleReviewViews": True,
        "needsActionReadyHierarchy": True,
        "rationale": "Articulated character with clothing shells, bag, and two held props.",
    }
    pre["unknownsToResolveBeforeImplementation"] = [
        "Back of jacket, hair occiput, and satchel reverse are unobserved; mirror clothing, infer hair clumps.",
        "Exact shirt button count (3-4) and lace count are uncertain.",
        "Hoe head reads as a single-sided steel blade (mattock/adze), not a fork.",
        "Far side of watering can and boot soles are inferred.",
    ]
    anatomy = json.loads((HERE / "anatomy.json").read_text(encoding="utf-8"))["anatomy"]
    pre["anatomy"] = anatomy
    pre["detailInventory"] = json.loads((HERE / "di.json").read_text(encoding="utf-8"))["detailInventory"]
    qc = raw["qualityContract"]
    qc["qualityBar"] = "complex"
    qc["definitionOfDone"] = [
        "5.4 HU youth silhouette with large head, standing 3/4 pose, hoe in character-right hand, watering can in character-left.",
        "Tousled brown hair with front tuft and side locks; large yellow-green eyes with catchlights; slight smile.",
        "Rust neckerchief, cream open jacket over green button shirt, olive dirt-stained pants, tan lace-up boots.",
        "Cross-body brown satchel with plant sprigs, hanging cyan lantern, and rope coil.",
        "Teal watering can with gold three-leaf motif; wooden-handled steel hoe/mattock.",
        "Orbit views keep volume (not a flat card) and keep tools/bag attached.",
    ]
    qc["featureGroups"] = [
        {
            "id": "anatomy-proportion",
            "name": "Head-unit proportions and youth silhouette",
            "required": True,
            "qualityCriteria": [
                "styleHeads 5.2-5.6; large head; short torso; planted boots.",
                "Shoulder width ~1.78 HU, hip width ~1.38 HU.",
            ],
            "evidenceRefs": ["full-object", "landmarks.png"],
            "failureModes": ["adult 7.5 HU body", "giraffe neck", "chibi 3 HU"],
        },
        {
            "id": "face-and-hair",
            "name": "Face landmarks and clustered hair",
            "required": True,
            "qualityCriteria": [
                "Eye line ~0.60 of hair-inclusive head box; interocular ~0.33 head width.",
                "Hair is scalp mass plus tapered locks, not a single ellipsoid helmet.",
            ],
            "evidenceRefs": ["full-object"],
            "failureModes": ["flat eye decals", "helmet hair", "missing tuft"],
        },
        {
            "id": "outfit-identity",
            "name": "Jacket, scarf, satchel, tools",
            "required": True,
            "qualityCriteria": [
                "Cream open jacket over green shirt, rust scarf, brown satchel with lantern+rope.",
                "Hoe in right hand, teal can with gold leaf in left hand.",
            ],
            "evidenceRefs": ["full-object"],
            "failureModes": ["generic hoodie", "missing tools", "satchel floating"],
        },
        {
            "id": "palette-materials",
            "name": "Sampled palette and PBR response",
            "required": True,
            "qualityCriteria": [
                "Skin peach, hair mid-brown, shirt sap-green, jacket cream, scarf rust, pants olive, boots tan, can teal.",
                "Leather satin, painted-metal can, emissive lantern, wood shaft, worn steel head.",
            ],
            "evidenceRefs": ["full-object"],
            "failureModes": ["default dark hoodie palette", "chrome can", "plastic skin"],
        },
    ]
    return raw


def fill_details() -> dict:
    details = [
        {
            "id": "hair-tuft-locks",
            "kind": "contour",
            "description": "High front brown tuft plus layered side locks leaving forehead open.",
            "region": {"x": 0.36, "y": 0.00, "width": 0.28, "height": 0.18, "units": "normalized"},
            "scale": "meso",
            "affects": "silhouette",
            "mapsTo": {"type": "component.localFeatures", "ref": "hair-tuft-locks"},
            "evidenceRef": "detail-inventory/zone-r0c1.png",
            "confidence": 0.9,
        },
        {
            "id": "iris-catchlight",
            "kind": "gloss",
            "description": "Yellow-green iris discs with small white catchlights.",
            "region": {"x": 0.42, "y": 0.09, "width": 0.16, "height": 0.06, "units": "normalized"},
            "scale": "micro",
            "affects": "material",
            "mapsTo": {"type": "material.localOverrides", "ref": "iris-gloss"},
            "evidenceRef": "detail-inventory/zone-r0c1.png",
            "confidence": 0.88,
        },
        {
            "id": "scarf-knot",
            "kind": "seam",
            "description": "Rust neckerchief knotted at character-right collarbone, draped over shirt collar.",
            "region": {"x": 0.40, "y": 0.18, "width": 0.22, "height": 0.10, "units": "normalized"},
            "scale": "meso",
            "affects": "geometry",
            "mapsTo": {"type": "component.localFeatures", "ref": "scarf-knot"},
            "evidenceRef": "detail-inventory/zone-r0c1.png",
            "confidence": 0.86,
        },
        {
            "id": "leaf-shoulder-patch",
            "kind": "decal",
            "description": "Green three-leaf patch on cream jacket, character-left upper sleeve.",
            "region": {"x": 0.58, "y": 0.22, "width": 0.10, "height": 0.08, "units": "normalized"},
            "scale": "micro",
            "affects": "material",
            "mapsTo": {"type": "material.localOverrides", "ref": "leaf-patch-decal"},
            "evidenceRef": "detail-inventory/zone-r0c2.png",
            "confidence": 0.9,
        },
        {
            "id": "shirt-buttons",
            "kind": "fastener",
            "description": "Row of 4 dark disc buttons on green shirt placket.",
            "region": {"x": 0.46, "y": 0.28, "width": 0.06, "height": 0.12, "units": "normalized"},
            "scale": "micro",
            "affects": "geometry",
            "mapsTo": {"type": "component.localFeatures", "ref": "shirt-button-row"},
            "evidenceRef": "detail-inventory/zone-r1c1.png",
            "confidence": 0.8,
        },
        {
            "id": "belt-buckle",
            "kind": "fastener",
            "description": "Rectangular satin metal buckle on brown leather belt.",
            "region": {"x": 0.44, "y": 0.36, "width": 0.08, "height": 0.05, "units": "normalized"},
            "scale": "micro",
            "affects": "geometry",
            "mapsTo": {"type": "component.localFeatures", "ref": "belt-buckle-frame"},
            "evidenceRef": "detail-inventory/zone-r1c1.png",
            "confidence": 0.88,
        },
        {
            "id": "lantern-glow",
            "kind": "emissive",
            "description": "Small hanging lantern with cyan emissive glass on satchel flap.",
            "region": {"x": 0.54, "y": 0.44, "width": 0.06, "height": 0.07, "units": "normalized"},
            "scale": "micro",
            "affects": "material",
            "mapsTo": {"type": "material.localOverrides", "ref": "lantern-emissive"},
            "evidenceRef": "detail-inventory/zone-r1c1.png",
            "confidence": 0.92,
        },
        {
            "id": "rope-coil",
            "kind": "ridge",
            "description": "Tan fiber rope coiled and hanging from satchel.",
            "region": {"x": 0.48, "y": 0.44, "width": 0.08, "height": 0.12, "units": "normalized"},
            "scale": "meso",
            "affects": "geometry",
            "mapsTo": {"type": "component.localFeatures", "ref": "rope-windings"},
            "evidenceRef": "detail-inventory/zone-r1c1.png",
            "confidence": 0.84,
        },
        {
            "id": "pants-dirt",
            "kind": "stain",
            "description": "Brown soil stains on olive thighs and knees, cavity-biased.",
            "region": {"x": 0.40, "y": 0.50, "width": 0.22, "height": 0.18, "units": "normalized"},
            "scale": "meso",
            "affects": "material",
            "mapsTo": {"type": "material.localOverrides", "ref": "pants-dirt-stain"},
            "evidenceRef": "detail-inventory/zone-r1c1.png",
            "confidence": 0.85,
        },
        {
            "id": "can-leaf-motif",
            "kind": "decal",
            "description": "Gold three-leaf painted motif on teal watering-can body.",
            "region": {"x": 0.62, "y": 0.62, "width": 0.12, "height": 0.10, "units": "normalized"},
            "scale": "micro",
            "affects": "material",
            "mapsTo": {"type": "material.localOverrides", "ref": "can-gold-leaf"},
            "evidenceRef": "detail-inventory/zone-r2c2.png",
            "confidence": 0.9,
        },
        {
            "id": "can-rose-holes",
            "kind": "hole",
            "description": "Sprinkler rose with a grid of circular holes on the spout tip.",
            "region": {"x": 0.54, "y": 0.62, "width": 0.08, "height": 0.06, "units": "normalized"},
            "scale": "micro",
            "affects": "geometry",
            "mapsTo": {"type": "component.localFeatures", "ref": "can-rose-holes"},
            "evidenceRef": "detail-inventory/zone-r2c1.png",
            "confidence": 0.82,
        },
        {
            "id": "boot-laces",
            "kind": "fastener",
            "description": "Tan crossed laces and metal eyelets on both work-boot shafts.",
            "region": {"x": 0.40, "y": 0.72, "width": 0.28, "height": 0.20, "units": "normalized"},
            "scale": "micro",
            "affects": "geometry",
            "mapsTo": {"type": "component.localFeatures", "ref": "boot-lace-row"},
            "evidenceRef": "detail-inventory/zone-r2c1.png",
            "confidence": 0.84,
        },
        {
            "id": "hoe-collar",
            "kind": "bevel",
            "description": "Steel collar joining wooden shaft to the mattock head, chamfered rim.",
            "region": {"x": 0.22, "y": 0.78, "width": 0.10, "height": 0.08, "units": "normalized"},
            "scale": "micro",
            "affects": "geometry",
            "mapsTo": {"type": "component.localFeatures", "ref": "hoe-collar-bevel"},
            "evidenceRef": "detail-inventory/zone-r2c0.png",
            "confidence": 0.8,
        },
        {
            "id": "glove-knuckles",
            "kind": "stitch",
            "description": "Fingerless brown gloves with knuckle stitching and a gold left wristband.",
            "region": {"x": 0.28, "y": 0.42, "width": 0.44, "height": 0.12, "units": "normalized"},
            "scale": "micro",
            "affects": "geometry",
            "mapsTo": {"type": "component.localFeatures", "ref": "glove-stitch"},
            "evidenceRef": "detail-inventory/zone-r1c0.png",
            "confidence": 0.78,
        },
    ]
    return {
        "sourceImage": str(HERE / "reference.png"),
        "zonesDir": str(HERE / "detail-inventory"),
        "detailInventory": {
            "scanMethod": "grid-3x3",
            "targetMinDetails": 10,
            "details": details,
        },
    }


def farmer_materials() -> list[dict]:
    mats = [
        mat("hidden", "Hidden", "#000000", 1.0, extra={"opacity": {"base": 0.0}}),
        mat("skin", "Skin", "#e8b896", 0.52, extra={"sheen": 0.35, "sheenColor": "#f3c4a4"}),
        mat("hair", "Hair", "#6b3d24", 0.46),
        mat("shirt", "Shirt", "#4a7a32", 0.74),
        mat("jacket", "Jacket", "#e8dcb4", 0.66),
        mat("scarf", "Scarf", "#c24a1e", 0.6),
        mat("pants", "Pants", "#6a6840", 0.78),
        mat("shoes", "Boots", "#b07a3c", 0.48),
        mat("leather", "Leather", "#8a5428", 0.46),
        mat("glove", "Glove", "#8b4a22", 0.5),
        mat("eye", "Sclera", "#f4eee6", 0.12),
        mat("iris", "Iris", "#8aaa3a", 0.16),
        mat("lips", "Lips", "#c98070", 0.5),
        mat("metal", "Satin metal", "#9aa0a6", 0.36, 0.82),
        mat("wood", "Wood", "#a07038", 0.62),
        mat("can", "Watering can", "#4a7a74", 0.42, 0.22),
        mat("gold", "Gold motif", "#c9a24a", 0.35, 0.55),
        mat("rope", "Rope", "#c4a06a", 0.82),
        mat("plant", "Plant", "#3f8a38", 0.7),
        mat("lantern-glass", "Lantern glass", "#7ee8ff", 0.18, extra={"emissive": "#5ad4ff", "emissiveIntensity": 1.6}),
        mat("wristband", "Wristband", "#d4b04a", 0.4, 0.35),
    ]
    by_id = {m["id"]: m for m in mats}
    by_id["iris"]["localOverrides"].append(
        {"id": "iris-gloss", "roughness": 0.08, "clearcoat": 0.4, "region": "iris disc + cornea"}
    )
    by_id["jacket"]["localOverrides"].append(
        {"id": "leaf-patch-decal", "kind": "decal", "color": "#3d7a2c", "region": "character-left upper sleeve"}
    )
    by_id["pants"]["localOverrides"].append(
        {
            "id": "pants-dirt-stain",
            "kind": "stain",
            "dirtAmount": 0.45,
            "cavityBias": True,
            "patinaColor": "#5a4020",
            "region": "thighs and knees",
        }
    )
    by_id["can"]["localOverrides"].append(
        {"id": "can-gold-leaf", "kind": "decal", "color": "#c9a24a", "region": "can body front"}
    )
    by_id["lantern-glass"]["localOverrides"].append(
        {"id": "lantern-emissive", "emissive": "#5ad4ff", "emissiveIntensity": 1.8, "region": "lantern core"}
    )
    return list(by_id.values())


def add_farmer_parts(spec: dict) -> None:
    tree = spec["componentTree"]
    extra = [
        _cnode(
            "hair-tuft",
            "Front hair tuft",
            "capsule",
            "head",
            (0.02 * HU, 0.42 * HU, 0.08 * HU),
            (0.22 * HU, 0.38 * HU, 0.18 * HU),
            material="hair",
            role="hair",
            level="meso",
            rotation=(0.4, 0.2, 0.15),
            importance=0.9,
            local_features=["hair-tuft-locks"],
        ),
        _cnode(
            "hair-lock-l",
            "Hair lock L",
            "capsule",
            "head",
            (0.38 * HU, 0.18 * HU, 0.05 * HU),
            (0.14 * HU, 0.32 * HU, 0.12 * HU),
            material="hair",
            role="hair",
            level="micro",
            rotation=(0.2, 0, 0.45),
            importance=0.55,
        ),
        _cnode(
            "hair-lock-r",
            "Hair lock R",
            "capsule",
            "head",
            (-0.36 * HU, 0.16 * HU, 0.04 * HU),
            (0.14 * HU, 0.30 * HU, 0.12 * HU),
            material="hair",
            role="hair",
            level="micro",
            rotation=(0.15, 0, -0.4),
            importance=0.55,
        ),
        _cnode(
            "scarf",
            "Neckerchief",
            "torus",
            "neck",
            (0.0, 0.06 * HU, 0.04 * HU),
            (0.42 * HU, 0.16 * HU, 0.42 * HU),
            material="scarf",
            role="shell",
            level="meso",
            importance=0.95,
            local_features=["scarf-knot"],
        ),
        _cnode(
            "scarf-tail",
            "Scarf tail",
            "capsule",
            "chest",
            (0.08 * HU, 0.18 * HU, 0.16 * HU),
            (0.16 * HU, 0.28 * HU, 0.08 * HU),
            material="scarf",
            role="shell",
            level="micro",
            rotation=(0.5, 0.2, 0.1),
            importance=0.6,
        ),
        _cnode(
            "jacket-l",
            "Jacket panel L",
            "box",
            "chest",
            (0.22 * HU, 0.02 * HU, 0.12 * HU),
            (0.28 * HU, 0.72 * HU, 0.16 * HU),
            material="jacket",
            role="shell",
            level="meso",
            importance=0.85,
            local_features=["leaf-patch-decal"],
        ),
        _cnode(
            "jacket-r",
            "Jacket panel R",
            "box",
            "chest",
            (-0.22 * HU, 0.02 * HU, 0.12 * HU),
            (0.28 * HU, 0.72 * HU, 0.16 * HU),
            material="jacket",
            role="shell",
            level="meso",
            importance=0.85,
        ),
        _cnode(
            "jacket-collar",
            "Jacket collar",
            "box",
            "chest",
            (0.0, 0.38 * HU, 0.10 * HU),
            (0.42 * HU, 0.12 * HU, 0.10 * HU),
            material="shirt",
            role="trim",
            level="micro",
            importance=0.5,
        ),
        _cnode(
            "belt",
            "Belt",
            "torus",
            "abdomen",
            (0.0, 0.02 * HU, 0.02 * HU),
            (0.55 * HU, 0.08 * HU, 0.42 * HU),
            material="leather",
            role="trim",
            level="meso",
            importance=0.8,
            local_features=["belt-buckle-frame"],
        ),
        _cnode(
            "buckle",
            "Belt buckle",
            "box",
            "abdomen",
            (0.0, 0.02 * HU, 0.22 * HU),
            (0.12 * HU, 0.08 * HU, 0.03 * HU),
            material="metal",
            role="detail",
            level="micro",
            importance=0.6,
        ),
        _cnode(
            "satchel",
            "Satchel bag",
            "box",
            "abdomen",
            (0.28 * HU, -0.06 * HU, 0.18 * HU),
            (0.28 * HU, 0.26 * HU, 0.12 * HU),
            material="leather",
            role="prop",
            level="meso",
            importance=0.9,
            local_features=["satchel-flap"],
            attachment=_limb_attachment(
                (0.18 * HU, 0.08 * HU, 0.10 * HU),
                (0.28 * HU, -0.06 * HU, 0.18 * HU),
                0.02 * HU,
                0.04 * HU,
                socket="abdomen-satchel",
                contact_type="overlap",
            ),
        ),
        _cnode(
            "satchel-flap",
            "Satchel flap",
            "box",
            "satchel",
            (0.0, 0.10 * HU, 0.04 * HU),
            (0.28 * HU, 0.12 * HU, 0.04 * HU),
            material="leather",
            role="prop",
            level="micro",
            importance=0.55,
        ),
        _cnode(
            "satchel-strap",
            "Satchel strap",
            "capsule",
            "chest",
            (-0.08 * HU, 0.10 * HU, 0.14 * HU),
            (0.06 * HU, 0.85 * HU, 0.04 * HU),
            material="leather",
            role="support",
            level="meso",
            rotation=(0.15, 0.0, 0.7),
            importance=0.7,
            attachment=_limb_attachment(
                (-0.18 * HU, 0.36 * HU, 0.08 * HU),
                (0.22 * HU, -0.22 * HU, 0.16 * HU),
                0.018 * HU,
                0.018 * HU,
                socket="chest-strap",
                contact_type="overlap",
            ),
        ),
        _cnode(
            "lantern",
            "Lantern",
            "cylinder",
            "satchel",
            (0.02 * HU, -0.10 * HU, 0.08 * HU),
            (0.07 * HU, 0.10 * HU, 0.07 * HU),
            material="lantern-glass",
            role="prop",
            level="micro",
            importance=0.75,
            local_features=["lantern-emissive"],
            attachment=_limb_attachment(
                (0.0, 0.02 * HU, 0.06 * HU),
                (0.02 * HU, -0.10 * HU, 0.08 * HU),
                0.01 * HU,
                0.03 * HU,
                socket="satchel-lantern",
                contact_type="socket",
            ),
        ),
        _cnode(
            "rope",
            "Rope coil",
            "torus",
            "satchel",
            (-0.10 * HU, -0.04 * HU, 0.04 * HU),
            (0.14 * HU, 0.14 * HU, 0.06 * HU),
            material="rope",
            role="prop",
            level="micro",
            importance=0.65,
            local_features=["rope-windings"],
        ),
        _cnode(
            "plant",
            "Satchel plant",
            "cone",
            "satchel",
            (0.04 * HU, 0.16 * HU, 0.02 * HU),
            (0.08 * HU, 0.10 * HU, 0.06 * HU),
            material="plant",
            role="prop",
            level="micro",
            importance=0.5,
        ),
        _cnode(
            "glove-l",
            "Glove L",
            "box",
            "hand-l",
            (0.0, 0.0, 0.0),
            (0.24 * HU, 0.22 * HU, 0.14 * HU),
            material="glove",
            role="shell",
            level="micro",
            importance=0.55,
            local_features=["glove-stitch"],
        ),
        _cnode(
            "glove-r",
            "Glove R",
            "box",
            "hand-r",
            (0.0, 0.0, 0.0),
            (0.24 * HU, 0.22 * HU, 0.14 * HU),
            material="glove",
            role="shell",
            level="micro",
            importance=0.55,
        ),
        _cnode(
            "wristband",
            "Left wristband",
            "torus",
            "forearm-l",
            (0.0, 0.02 * HU, 0.0),
            (0.12 * HU, 0.06 * HU, 0.12 * HU),
            material="wristband",
            role="trim",
            level="micro",
            importance=0.55,
        ),
        _cnode(
            "hoe-shaft",
            "Hoe shaft",
            "cylinder",
            "hand-r",
            (0.0, -0.55 * HU, 0.02 * HU),
            (0.045 * HU, 1.15 * HU, 0.045 * HU),
            material="wood",
            role="prop",
            level="meso",
            importance=0.9,
            attachment=_limb_attachment(
                (0.0, 0.02 * HU, 0.0),
                (0.0, -1.05 * HU, 0.02 * HU),
                0.022 * HU,
                0.022 * HU,
                socket="hand-r-hoe",
                contact_type="embed",
            ),
        ),
        _cnode(
            "hoe-collar",
            "Hoe collar",
            "cylinder",
            "hoe-shaft",
            (0.0, -0.52 * HU, 0.0),
            (0.06 * HU, 0.06 * HU, 0.06 * HU),
            material="metal",
            role="trim",
            level="micro",
            importance=0.5,
            local_features=["hoe-collar-bevel"],
        ),
        _cnode(
            "hoe-head",
            "Hoe head",
            "box",
            "hoe-shaft",
            (0.08 * HU, -0.58 * HU, 0.0),
            (0.28 * HU, 0.06 * HU, 0.14 * HU),
            material="metal",
            role="prop",
            level="meso",
            importance=0.85,
        ),
        _cnode(
            "can-body",
            "Watering can body",
            "cylinder",
            "hand-l",
            (0.02 * HU, -0.18 * HU, 0.08 * HU),
            (0.22 * HU, 0.22 * HU, 0.22 * HU),
            material="can",
            role="prop",
            level="meso",
            importance=0.95,
            local_features=["can-gold-leaf"],
            attachment=_limb_attachment(
                (0.0, 0.02 * HU, 0.02 * HU),
                (0.02 * HU, -0.08 * HU, 0.08 * HU),
                0.02 * HU,
                0.04 * HU,
                socket="hand-l-can",
                contact_type="embed",
            ),
        ),
        _cnode(
            "can-handle",
            "Can bail handle",
            "torus",
            "can-body",
            (0.0, 0.16 * HU, 0.0),
            (0.20 * HU, 0.16 * HU, 0.04 * HU),
            material="metal",
            role="prop",
            level="micro",
            rotation=(1.57, 0, 0),
            importance=0.6,
        ),
        _cnode(
            "can-spout",
            "Can spout",
            "capsule",
            "can-body",
            (-0.22 * HU, 0.02 * HU, 0.04 * HU),
            (0.08 * HU, 0.22 * HU, 0.08 * HU),
            material="can",
            role="prop",
            level="micro",
            rotation=(0.0, 0.0, 1.15),
            importance=0.7,
        ),
        _cnode(
            "can-rose",
            "Can rose",
            "cylinder",
            "can-spout",
            (0.0, 0.12 * HU, 0.0),
            (0.10 * HU, 0.03 * HU, 0.10 * HU),
            material="metal",
            role="prop",
            level="micro",
            importance=0.55,
            local_features=["can-rose-holes"],
        ),
        _cnode(
            "shirt-buttons",
            "Shirt buttons",
            "cylinder",
            "chest",
            (0.0, 0.06 * HU, 0.20 * HU),
            (0.03 * HU, 0.28 * HU, 0.03 * HU),
            material="metal",
            role="detail",
            level="micro",
            importance=0.4,
            local_features=["shirt-button-row"],
        ),
        _cnode(
            "boot-laces-l",
            "Boot laces L",
            "box",
            "foot-l",
            (0.0, 0.06 * HU, 0.08 * HU),
            (0.08 * HU, 0.14 * HU, 0.02 * HU),
            material="leather",
            role="detail",
            level="micro",
            importance=0.35,
            local_features=["boot-lace-row"],
        ),
        _cnode(
            "boot-laces-r",
            "Boot laces R",
            "box",
            "foot-r",
            (0.0, 0.06 * HU, 0.08 * HU),
            (0.08 * HU, 0.14 * HU, 0.02 * HU),
            material="leather",
            role="detail",
            level="micro",
            importance=0.35,
        ),
        _cnode(
            "iris-l",
            "Iris L",
            "sphere",
            "eye-l",
            (0.0, 0.0, 0.04 * HU),
            (0.07 * HU, 0.07 * HU, 0.04 * HU),
            material="iris",
            role="detail",
            level="micro",
            importance=0.7,
            local_features=["iris-gloss"],
        ),
        _cnode(
            "iris-r",
            "Iris R",
            "sphere",
            "eye-r",
            (0.0, 0.0, 0.04 * HU),
            (0.07 * HU, 0.07 * HU, 0.04 * HU),
            material="iris",
            role="detail",
            level="micro",
            importance=0.7,
        ),
    ]
    # Parent existence check
    ids = {c["id"] for c in tree}
    for node in extra:
        parent = node.get("parent")
        if parent and parent not in ids and parent not in {n["id"] for n in extra}:
            raise SystemExit(f"missing parent {parent} for {node['id']}")
        tree.append(node)
        ids.add(node["id"])

    # Tag existing hair / shirt / pants / shoes / chest with identity features
    by_id = {c["id"]: c for c in tree}
    if "hair" in by_id:
        feats = by_id["hair"].setdefault("localFeatures", [])
        if "hair-tuft-locks" not in feats:
            feats.append("layered crown mass")
        by_id["hair"]["material"] = "hair"
    if "chest" in by_id:
        by_id["chest"]["material"] = "shirt"
        feats = by_id["chest"].setdefault("localFeatures", [])
        feats.append("shirt-button-row")
    if "abdomen" in by_id:
        by_id["abdomen"]["material"] = "shirt"
    for key in ("upper-arm-l", "upper-arm-r"):
        if key in by_id:
            by_id[key]["material"] = "jacket"
    for key in ("forearm-l", "forearm-r"):
        if key in by_id:
            by_id[key]["material"] = "shirt"
    for key in ("thigh-l", "thigh-r", "shin-l", "shin-r", "pelvis"):
        if key in by_id:
            by_id[key]["material"] = "pants"
            if "localFeatures" in by_id[key]:
                by_id[key]["localFeatures"].append("pants-dirt-stain")
    for key in ("foot-l", "foot-r"):
        if key in by_id:
            by_id[key]["material"] = "shoes"
            by_id[key]["primitive"] = "box"
            by_id[key].setdefault("localFeatures", []).append("boot-lace-row")

    spec["materials"] = farmer_materials()
    spec["repetitionSystems"] = [
        {
            "id": "shirt-buttons",
            "name": "Shirt placket buttons",
            "kind": "linear-instance",
            "count": 4,
            "componentRef": "shirt-buttons",
            "distribution": "vertical placket, 0.06 HU spacing",
        },
        {
            "id": "boot-laces",
            "name": "Boot lace crosses",
            "kind": "paired-instance",
            "count": 8,
            "componentRef": "boot-laces-l",
            "distribution": "4 crosses per boot shaft",
        },
        {
            "id": "can-rose-holes",
            "name": "Watering-can rose holes",
            "kind": "radial-grid",
            "count": 12,
            "componentRef": "can-rose",
            "distribution": "circular rose face",
        },
    ]
    spec["featureReviewTargets"] = [
        {
            "id": "anatomy-proportion",
            "name": "Head-unit proportions and youth build",
            "tier": "critical",
            "passIds": ["blockout", "proportion-lock"],
            "minimumScore": 0.78,
            "mustPass": True,
            "componentRefs": ["root", "head", "chest"],
            "evidenceRefs": ["full-object"],
        },
        {
            "id": "face-landmark-placement",
            "name": "Face landmarks and recessed eyes",
            "tier": "critical",
            "passIds": ["feature-placement"],
            "minimumScore": 0.75,
            "mustPass": True,
            "componentRefs": ["head", "eye-l", "eye-cavity-l", "nose", "iris-l"],
            "evidenceRefs": ["full-object"],
        },
        {
            "id": "pose-silhouette",
            "name": "Standing pose with hoe and can",
            "tier": "critical",
            "passIds": ["blockout", "proportion-lock"],
            "minimumScore": 0.75,
            "mustPass": True,
            "componentRefs": ["root", "hoe-shaft", "can-body", "upper-arm-r"],
            "evidenceRefs": ["full-object"],
        },
        {
            "id": "outfit-and-palette",
            "name": "Jacket, scarf, satchel, tools, palette",
            "tier": "important",
            "passIds": ["material-pass"],
            "minimumScore": 0.7,
            "mustPass": False,
            "componentRefs": ["jacket-l", "scarf", "satchel", "can-body"],
            "evidenceRefs": ["full-object"],
        },
        {
            "id": "hair-silhouette",
            "name": "Tousled tuft and side locks",
            "tier": "important",
            "passIds": ["feature-placement"],
            "minimumScore": 0.7,
            "mustPass": False,
            "componentRefs": ["hair", "hair-tuft", "hair-lock-l"],
            "evidenceRefs": ["full-object"],
        },
    ]
    spec["suitability"] = "conditional"
    spec["scores"] = {
        "object_isolation": 3,
        "silhouette_readability": 3,
        "depth_inference": 2,
        "primitive_decomposition": 2,
        "material_procedurality": 3,
        "occlusion_risk": 2,
        "interaction_fit": 3,
    }
    spec["referenceCamera"] = {
        "solved": False,
        "fovDegrees": 32.0,
        "aspect": 1122 / 1402,
        "orientation": {"yaw": 12.0, "pitch": -4.0, "roll": 0.0},
        "positionHint": [0.35, 0.95, 3.4],
        "targetHint": [0.0, 0.85, 0.0],
        "note": "3/4-front matching the reference. Not a solved photogrammetry camera; stylized route.",
    }


def main() -> int:
    di = fill_details()
    (HERE / "di.json").write_text(json.dumps(di, indent=2), encoding="utf-8")

    assessment = json.loads((HERE / "assessment.json").read_text(encoding="utf-8"))
    assessment = fill_assessment(assessment)
    (HERE / "assessment.json").write_text(json.dumps(assessment, indent=2), encoding="utf-8")

    spec = make_spec("Farm Boy Gardener", "reference.png", assessment)
    apply_character_template(spec, assessment["preSpecAssessment"].get("anatomy"), include_accessories=False)
    add_farmer_parts(spec)
    out = HERE / "character-sculpt-spec.json"
    out.write_text(json.dumps(spec, indent=2), encoding="utf-8")
    print(f"wrote {out} with {len(spec['componentTree'])} components")

    cmd = [
        sys.executable,
        str(SKILL / "forge" / "stage2_spec" / "validate_sculpt_spec.py"),
        str(out),
        "--strict-quality",
    ]
    result = subprocess.run(cmd, cwd=str(HERE))
    return result.returncode


if __name__ == "__main__":
    raise SystemExit(main())
