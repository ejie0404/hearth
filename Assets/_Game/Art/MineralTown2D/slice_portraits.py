"""Slice the AI 4x2 portrait sheets into 40 transparent 256x256 RGBA cutouts + face anchors."""
from __future__ import annotations

from collections import deque
import json
from pathlib import Path
from PIL import Image
import numpy as np

ARTIFACT_DIR = Path(r"C:\Users\subze\.gemini\antigravity\brain\4a0ad17b-78c5-4ca8-b1e4-0ac76cebd7d7")
OUT_PORTRAITS = Path(r"D:\Farm Game V2\MineralTown2D\assets\portraits")
CONTACT_OUT = Path(r"D:\Farm Game V2\Assets\_Game\Art\MineralTown2D\out\portraits_contact.png")

# Base 5 sheets (40 portraits)
BASE_SHEETS: list[tuple[str, list[str]]] = [
    (
        "farm_rpg_character_portraits_grid_v2_1795797708579.jpg",
        [
            "farmer_male_0", "farmer_male_1", "farmer_male_2", "farmer_female_0",
            "farmer_female_1", "farmer_female_2", "mei", "taro",
        ],
    ),
    (
        "farm_rpg_npc_portraits_grid_1795797704118.jpg",
        [
            "leo", "johnny", "eleanor", "clara",
            "lily", "bram", "iris", "julian",
        ],
    ),
    (
        "npc_portraits_grid_8_1795797694517.jpg",
        [
            "lilah", "theo", "pippin", "hana",
            "kenji", "marta", "toby", "duke",
        ],
    ),
    (
        "farming_rpg_portraits_grid_1795797702743.jpg",
        [
            "manna", "oden", "arthur", "evelyn",
            "rosie", "willa", "marisol", "sable",
        ],
    ),
    (
        "farm_rpg_portraits_grid_final_1795797740064.jpg",
        [
            "agnes", "finn", "sammy", "garrick",
            "poppy", "freya", "rowan", "kai",
        ],
    ),
]

# Sprite-matched refresh sheet overrides (applied on top of base sheets)
OVERRIDE_SHEETS: list[tuple[str, list[str]]] = [
    (
        "farm_rpg_character_portraits_grid_1795800179581.jpg",
        [
            "farmer_male_0", "farmer_male_1", "farmer_male_2", "farmer_female_0",
            "johnny", "finn", "bram", "taro",
        ],
    ),
]

TARGET_SIZE = 256


def remove_cream_background_bfs(cell: Image.Image, bg_rgb: np.ndarray) -> Image.Image:
    """Flood-fill exterior cream pixels from outer border edges into transparent RGBA."""
    rgb = np.asarray(cell.convert("RGB"), dtype=np.float32)
    h, w, _ = rgb.shape
    dist = np.linalg.norm(rgb - bg_rgb[None, None, :], axis=2)

    # Exterior cream candidate mask (kept safely below crisp white highlights inside dark outlines)
    bg_cand = dist < 24.0
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    # Seed from top, left, right borders (plus bottom outer corners)
    for x in range(w):
        if bg_cand[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if bg_cand[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(1, h - 1):
        if bg_cand[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if bg_cand[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(visited, 0, 255).astype(np.uint8)

    # Clean 1px soft anti-alias edge where opaque pixels border transparent pixels and still carry cream tint
    pad_v = np.pad(visited, 1, mode="constant", constant_values=False)
    touches_bg = (
        pad_v[:-2, 1:-1] | pad_v[2:, 1:-1] | pad_v[1:-1, :-2] | pad_v[1:-1, 2:]
    ) & (~visited)
    edge_soft = touches_bg & (dist < 42.0)
    alpha[edge_soft] = np.clip((dist[edge_soft] - 18.0) * 10.5, 0, 255).astype(np.uint8)

    # Decontaminate cream bleed slightly on partial alpha pixels
    out_rgb = rgb.copy()
    fringe = (alpha > 0) & (alpha < 245)
    if np.any(fringe):
        a_norm = np.maximum(0.18, alpha[fringe][:, None] / 255.0)
        decontam = (out_rgb[fringe] - bg_rgb[None, :] * (1.0 - a_norm)) / a_norm
        out_rgb[fringe] = np.clip(decontam, 0, 255)

    rgba = np.dstack([out_rgb.astype(np.uint8), alpha])
    return Image.fromarray(rgba, mode="RGBA")


def extract_transparent_portrait(
    sheet: Image.Image, row: int, col: int, bg_rgb: np.ndarray
) -> tuple[Image.Image, dict]:
    w, h = sheet.size
    cw = w / 4.0
    rh = h / 2.0
    cell = sheet.crop((
        int(round(col * cw)),
        int(round(row * rh)),
        int(round((col + 1) * cw)),
        int(round((row + 1) * rh)),
    ))
    cutout = remove_cream_background_bfs(cell, bg_rgb)
    arr = np.asarray(cutout)
    a = arr[:, :, 3]
    ys, xs = np.where(a > 24)
    cell_w, cell_h = cutout.size
    if len(xs) == 0 or len(ys) == 0:
        im = cutout.resize((TARGET_SIZE, TARGET_SIZE), Image.Resampling.LANCZOS)
        return im, {"cx": 128, "topY": 24, "botY": 250, "faceY": 115, "faceW": 110}

    bx0, bx1 = int(xs.min()), int(xs.max())
    by0, by1 = int(ys.min()), int(ys.max())
    bw = bx1 - bx0 + 1
    bh = by1 - by0 + 1

    # Square crop anchoring bust cleanly near bottom so cutout stands solidly on dialogue box
    pad_top = max(8, int(round(bh * 0.05)))
    pad_sides = 14
    side = max(bw + pad_sides * 2, bh + pad_top + 4)

    cx_raw = (bx0 + bx1) / 2.0
    crop_x0 = int(round(cx_raw - side / 2.0))
    crop_x1 = crop_x0 + side
    crop_y1 = by1 + 2
    crop_y0 = crop_y1 - side

    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sx0 = max(0, crop_x0)
    sy0 = max(0, crop_y0)
    sx1 = min(cell_w, crop_x1)
    sy1 = min(cell_h, crop_y1)
    square.paste(cutout.crop((sx0, sy0, sx1, sy1)), (sx0 - crop_x0, sy0 - crop_y0))
    final = square.resize((TARGET_SIZE, TARGET_SIZE), Image.Resampling.LANCZOS)

    # Compute face anchor in 256x256 normalized space
    fa = np.asarray(final)[:, :, 3] > 24
    fys, fxs = np.where(fa)
    top_y = int(fys.min())
    bot_y = int(fys.max())
    span_h = max(40, bot_y - top_y)
    # Sample upper head silhouette width/center to find head cx & approximate eye/cheek height
    head_slice = fa[top_y + int(span_h * 0.16) : top_y + int(span_h * 0.48), :]
    hys, hxs = np.where(head_slice)
    if len(hxs) > 0:
        head_cx = int(round((float(hxs.min()) + float(hxs.max())) / 2.0))
        face_w = int(round(float(hxs.max()) - float(hxs.min())))
    else:
        head_cx = 128
        face_w = 112
    face_y = top_y + int(round(span_h * 0.36))
    anchor = {
        "cx": max(72, min(184, head_cx)),
        "topY": top_y,
        "botY": bot_y,
        "faceY": max(64, min(168, face_y)),
        "faceW": max(76, min(155, face_w)),
    }
    return final, anchor


def main() -> None:
    OUT_PORTRAITS.mkdir(parents=True, exist_ok=True)
    CONTACT_OUT.parent.mkdir(parents=True, exist_ok=True)

    portraits: dict[str, Image.Image] = {}
    anchors: dict[str, dict] = {}
    order: list[str] = []

    for filename, ids in BASE_SHEETS + OVERRIDE_SHEETS:
        src_path = ARTIFACT_DIR / filename
        sheet = Image.open(src_path).convert("RGB")
        corner = np.asarray(sheet.crop((4, 4, 24, 24)), dtype=np.float32)
        bg_rgb = np.median(corner.reshape(-1, 3), axis=0)

        for idx, cid in enumerate(ids):
            row, col = divmod(idx, 4)
            cutout, anchor = extract_transparent_portrait(sheet, row, col, bg_rgb)
            if cid not in portraits:
                order.append(cid)
            portraits[cid] = cutout
            anchors[cid] = anchor

    for cid in order:
        portraits[cid].save(OUT_PORTRAITS / f"{cid}.png")

    (OUT_PORTRAITS / "face_anchors.json").write_text(
        json.dumps(anchors, indent=2) + "\n", encoding="utf-8"
    )

    # Checkerboard contact sheet (160px preview cells) to inspect transparency cutouts clearly
    pv = 160
    cols, rows = 8, 5
    gap = 4
    cw_all = cols * (pv + gap) + gap
    ch_all = rows * (pv + gap) + gap
    contact = Image.new("RGBA", (cw_all, ch_all), (42, 26, 18, 255))
    checker = Image.new("RGBA", (pv, pv), (218, 212, 200, 255))
    ch_px = checker.load()
    for yy in range(pv):
        for xx in range(pv):
            if ((xx // 16) + (yy // 16)) % 2 == 1:
                ch_px[xx, yy] = (182, 176, 166, 255)

    for i, cid in enumerate(order):
        r, c = divmod(i, cols)
        ox = gap + c * (pv + gap)
        oy = gap + r * (pv + gap)
        thumb = portraits[cid].resize((pv, pv), Image.Resampling.LANCZOS)
        tile = checker.copy()
        tile.alpha_composite(thumb)
        contact.paste(tile, (ox, oy))
    contact.convert("RGB").save(CONTACT_OUT)

    print(f"SLICED_CUTOUTS_OK count={len(order)} out={OUT_PORTRAITS}")


if __name__ == "__main__":
    main()
