"""Package codeart2d outputs into Unity-ready sheets and mirror to MineralTown2D/assets."""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path
import numpy as np
from PIL import Image

MT_ROOT = Path(__file__).resolve().parent
OUT_DIR = MT_ROOT / "out"
UNITY_DIR = MT_ROOT / "unity"
FARMER_DIR = MT_ROOT.parent / "Characters" / "Farmer2D"
GAME_ASSETS_DIR = Path(r"D:\Farm Game V2\MineralTown2D\assets")


def build_sheet(frame_paths: list[Path], cols: int, out_path: Path) -> dict:
    imgs = [Image.open(p).convert("RGBA") for p in frame_paths]
    cw, ch = imgs[0].size
    rows = (len(imgs) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * cw, rows * ch), (0, 0, 0, 0))
    frames_meta = {}
    for idx, (p, im) in enumerate(zip(frame_paths, imgs)):
        assert im.size == (cw, ch), f"Size mismatch {p}: {im.size} != {(cw, ch)}"
        r, c = divmod(idx, cols)
        sheet.paste(im, (c * cw, r * ch))
        frames_meta[p.stem] = {"col": c, "row": r, "x": c * cw, "y": r * ch, "w": cw, "h": ch}
    arr = np.array(sheet)
    arr[arr[:, :, 3] == 0, :3] = 0
    out_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(arr, "RGBA").save(out_path)
    return {
        "file": out_path.name,
        "cellSize": [cw, ch],
        "columns": cols,
        "rows": rows,
        "frames": frames_meta,
    }


def main() -> None:
    for d in (UNITY_DIR, GAME_ASSETS_DIR):
        if d.exists():
            shutil.rmtree(d)
        d.mkdir(parents=True, exist_ok=True)

    catalog: dict = {"art_source": "code", "disclosure": "code-drawn, no image model", "sheets": {}, "terrain": {}}

    # 1. Copy terrain atlases + manifests
    terrain_out = OUT_DIR / "terrain"
    for fname in [
        "water-grass-dirt-wang81.png",
        "water-grass-dirt-wang81.tileset.json",
        "grass-dirt-blob47.png",
        "grass-dirt-blob47.tileset.json",
        "stone-bevel16.png",
        "stone-bevel16.tileset.json",
        "grass-flat.png",
        "grass-flat.tileset.json",
    ]:
        shutil.copy2(terrain_out / fname, UNITY_DIR / fname)
        shutil.copy2(terrain_out / fname, GAME_ASSETS_DIR / fname)
    catalog["terrain"] = {
        "wang81": "water-grass-dirt-wang81.png",
        "blob47": "grass-dirt-blob47.png",
        "stone": "stone-bevel16.png",
        "grass_flat": "grass-flat.png",
    }

    # 2. Copy upgraded 24x32 farmer sheets
    for variant in ["hearthroot", "mineral_town", "autumn"]:
        src = FARMER_DIR / f"farmer-spritesheet-{variant}.png"
        shutil.copy2(src, UNITY_DIR / src.name)
        shutil.copy2(src, GAME_ASSETS_DIR / src.name)

    # 3. Pack each codeart2d sprite set into clean grid PNG sheets preserving spec frame order
    pack_specs = [
        ("soil_tiles", "base", 6, "soil_tiles.png"),
        ("npcs", "base", 10, "npcs.png"),
        ("animals", "white_cow", 9, "cow_white.png"),
        ("animals", "brown_cow", 9, "cow_brown.png"),
        ("chicken", "white_hen", 8, "chicken_white.png"),
        ("chicken", "brown_hen", 8, "chicken_brown.png"),
        ("crops", "base", 4, "crops.png"),
        ("trees", "base", 3, "trees.png"),
        ("nature", "base", 8, "nature.png"),
        ("farmhouse", "base", 2, "farmhouse.png"),
        ("barn", "base", 1, "barn.png"),
        ("structures", "base", 8, "structures.png"),
        ("tools", "base", 5, "tools.png"),
        ("town_buildings", "base", 5, "town_buildings.png"),
        ("town_npcs", "base", 6, "town_npcs.png"),
        ("town_props", "base", 6, "town_props.png"),
    ]
    for pack_name, variant, cols, out_name in pack_specs:
        spec = json.loads((MT_ROOT / "specs" / f"{pack_name}.pixelspec.json").read_text(encoding="utf-8"))
        fdir = OUT_DIR / pack_name / variant / "frames"
        frame_paths = [fdir / f"{fr['name']}.png" for fr in spec["frames"]]
        key = out_name.replace(".png", "")
        meta = build_sheet(frame_paths, cols, UNITY_DIR / out_name)
        shutil.copy2(UNITY_DIR / out_name, GAME_ASSETS_DIR / out_name)
        catalog["sheets"][key] = meta
        print("PACKED", out_name, meta["cellSize"], f"{cols}x{meta['rows']}")

    (UNITY_DIR / "catalog.json").write_text(json.dumps(catalog, indent=2) + "\n", encoding="utf-8")
    shutil.copy2(UNITY_DIR / "catalog.json", GAME_ASSETS_DIR / "catalog.json")
    print("CATALOG_OK", UNITY_DIR / "catalog.json")

    exp_script = MT_ROOT / "build_town_expansion.py"
    if exp_script.is_file():
        subprocess.run([sys.executable, str(exp_script)], check=True)
    subprocess.run([sys.executable, str(MT_ROOT / "build_world.py")], check=True)


if __name__ == "__main__":
    main()
