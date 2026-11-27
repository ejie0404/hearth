"""Process retro 2D pixel-art sheets, synthesize seamless Wang-81 & stone-bevel terrain, and craft modular ranch fences."""
from __future__ import annotations

from collections import deque
import json
import shutil
from pathlib import Path
import numpy as np
from PIL import Image

RETRO_ROOT = Path(__file__).resolve().parent
RAW_DIR = RETRO_ROOT / "raw"
OUT_DIR = RETRO_ROOT / "out"
GAME_RETRO_DIR = Path(r"D:\Farm Game V2\MineralTown2D\assets_retro")

ARTIFACT_DIR = Path(r"C:\Users\subze\.gemini\antigravity\brain\4a0ad17b-78c5-4ca8-b1e4-0ac76cebd7d7")


def ensure_raw_sources() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    copies = {
        "buildings_town_retro.jpg": ARTIFACT_DIR / "village_buildings_grid_1795780162730.jpg",
        "terrain_retro.jpg": ARTIFACT_DIR / "retro_rpg_ground_textures_2x2_1795780169327.jpg",
    }
    for dst_name, src in copies.items():
        dst = RAW_DIR / dst_name
        if not dst.exists() and src.exists():
            shutil.copy2(src, dst)


def split_quadrants(path: Path, trim_frac: float = 0.03) -> list[Image.Image]:
    im = Image.open(path).convert("RGBA")
    w, h = im.size
    hw, hh = w // 2, h // 2
    mx = max(2, int(hw * trim_frac))
    my = max(2, int(hh * trim_frac))
    boxes = [
        (mx, my, hw - mx, hh - my),
        (hw + mx, my, w - mx, hh - my),
        (mx, hh + my, hw - mx, h - my),
        (hw + mx, hh + my, w - mx, h - my),
    ]
    return [im.crop(b) for b in boxes]


def key_magenta_retro(im: Image.Image) -> Image.Image:
    """Chroma-key #FF00FF via border + interior magenta pocket flood-fill, with crisp retro alpha edge."""
    arr = np.array(im.convert("RGBA"), dtype=np.int16)
    h, w = arr.shape[:2]
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    mag_score = np.minimum(r, b) - g
    is_bg_cand = (mag_score > 36) & (r > 105) & (b > 105)

    # 1. Border flood fill
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_bg_cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg_cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    # 2. Interior enclosed pure-magenta pockets (e.g. fountain/roof gaps)
    pure_mag = (mag_score > 78) & (np.minimum(r, b) > 155) & (~visited)
    ys, xs = np.where(pure_mag)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if not visited[sy, sx]:
            visited[sy, sx] = True
            q.append((sy, sx))
            while q:
                cy, cx = q.popleft()
                for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                        visited[ny, nx] = True
                        q.append((ny, nx))

    alpha = np.where(visited, 0, 255).astype(np.uint8)

    # Soft fringe spill suppression for 1-2px neighboring magenta compression bleed
    padded = np.pad(visited, 1, mode="constant", constant_values=True)
    near_bg = (
        padded[:-2, 1:-1] | padded[2:, 1:-1] | padded[1:-1, :-2] | padded[1:-1, 2:]
    ) & (~visited)
    fringe = near_bg & (mag_score > 24)
    arr[fringe & (mag_score > 65), 3] = 0
    alpha[fringe & (mag_score > 65)] = 0

    spill = near_bg & (alpha > 0) & (mag_score > 8)
    arr[spill, 0] = np.minimum(arr[spill, 0], arr[spill, 1] + 8)
    arr[spill, 2] = np.minimum(arr[spill, 2], arr[spill, 1] + 8)

    out = arr.clip(0, 255).astype(np.uint8)
    out[:, :, 3] = alpha
    return Image.fromarray(out, "RGBA")


def fit_sprite_in_cell(im: Image.Image, cw: int, ch: int, pad_x: int = 2, pad_bot: int = 2, pad_top: int = 2) -> Image.Image:
    bbox = im.getbbox()
    cell = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    if not bbox:
        return cell
    crop = im.crop(bbox)
    sw, sh = crop.size
    max_w = cw - pad_x * 2
    max_h = ch - pad_top - pad_bot
    scale = min(max_w / sw, max_h / sh)
    nw = max(1, int(round(sw * scale)))
    nh = max(1, int(round(sh * scale)))
    # Crisp retro downscale + sharp alpha threshold so silhouettes remain razor-crisp
    resized = crop.resize((nw, nh), Image.Resampling.BILINEAR)
    rarr = np.array(resized)
    a = rarr[:, :, 3]
    rarr[:, :, 3] = np.where(a >= 128, 255, 0)
    rarr[rarr[:, :, 3] == 0, :3] = 0
    ox = (cw - nw) // 2
    oy = ch - pad_bot - nh
    cell.paste(Image.fromarray(rarr, "RGBA"), (ox, oy))
    return cell


def make_seamless_swatch(crop: Image.Image, size: int = 64) -> np.ndarray:
    """Downsample swatch cleanly and wrap-blend outer 10% border so 32x32 tiles wrap seamlessly."""
    sm = crop.convert("RGB").resize((size, size), Image.Resampling.BILINEAR)
    arr = np.array(sm, dtype=np.float32)
    rolled = np.roll(np.roll(arr, size // 2, axis=0), size // 2, axis=1)
    y = np.linspace(-1.0, 1.0, size)[:, None]
    x = np.linspace(-1.0, 1.0, size)[None, :]
    wx = np.clip((np.abs(x) - 0.72) / 0.28, 0.0, 1.0)
    wy = np.clip((np.abs(y) - 0.72) / 0.28, 0.0, 1.0)
    w = np.maximum(wx, wy)[:, :, None] * 0.5
    blended = arr * (1.0 - w) + rolled * w
    return np.clip(blended, 0, 255).astype(np.uint8)


def hash_grid(h: int, w: int, seed: int) -> np.ndarray:
    yy, xx = np.mgrid[0:h, 0:w]
    n = (xx * 374761393 + yy * 668265263 + seed * 1442695041) ^ 0x5BF03635
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF).astype(np.float32) / 65535.0


def synthesize_terrain(terrain_path: Path) -> None:
    raw = Image.open(terrain_path).convert("RGB")
    rw, rh = raw.size

    # Careful crops avoiding divider seams AND top-right dirt's dark outer edge frames
    crops = {
        "grass": raw.crop((int(rw * 0.04), int(rh * 0.04), int(rw * 0.46), int(rh * 0.46))),
        "dirt": raw.crop((int(rw * 0.58), int(rh * 0.05), int(rw * 0.92), int(rh * 0.45))),
        "water": raw.crop((int(rw * 0.04), int(rh * 0.54), int(rw * 0.46), int(rh * 0.96))),
        "stone": raw.crop((int(rw * 0.54), int(rh * 0.54), int(rw * 0.96), int(rh * 0.96))),
    }
    swatches = {k: make_seamless_swatch(v, 64) for k, v in crops.items()}

    # 4 variants of 32x32 tiles sliced toroidally from each 64x64 swatch
    offsets = [(0, 0), (32, 0), (0, 32), (32, 32)]
    mats = {0: [], 1: [], 2: []}
    for ox, oy in offsets:
        for idx, name in ((0, "water"), (1, "grass"), (2, "dirt")):
            sub = np.roll(np.roll(swatches[name], oy, axis=0), ox, axis=1)[:32, :32]
            mats[idx].append(sub.copy())

    # Stepped 2px retro-pixel bilinear distance fields for Wang-81 transitions
    T = 32
    yy, xx = np.mgrid[0:T, 0:T]
    # Snap onto 2px pixel blocks for authentic retro stepped edges
    sy = ((yy // 2) * 2 + 1).astype(np.float32) / T
    sx = ((xx // 2) * 2 + 1).astype(np.float32) / T
    n_jit = (hash_grid(T // 2, T // 2, 17).repeat(2, axis=0).repeat(2, axis=1) - 0.5) * 0.14

    wang_sheet = Image.new("RGBA", (9 * T, 36 * T), (0, 0, 0, 255))
    for v_idx in range(4):
        w_tex = mats[0][v_idx].astype(np.float32)
        g_tex = mats[1][v_idx].astype(np.float32)
        d_tex = mats[2][v_idx].astype(np.float32)
        for combo in range(81):
            c = combo
            tl = c // 27; c %= 27
            tr = c // 9; c %= 9
            bl = c // 3; br = c % 3

            weights = {}
            for m_id in (0, 1, 2):
                ctl = 1.0 if tl == m_id else 0.0
                ctr = 1.0 if tr == m_id else 0.0
                cbl = 1.0 if bl == m_id else 0.0
                cbr = 1.0 if br == m_id else 0.0
                top = ctl * (1 - sx) + ctr * sx
                bot = cbl * (1 - sx) + cbr * sx
                weights[m_id] = top * (1 - sy) + bot * sy + n_jit * (1.0 if m_id == 1 else 0.6)

            is_grass = (weights[1] >= weights[2]) & (weights[1] >= weights[0])
            is_dirt = (weights[2] > weights[1]) & (weights[2] >= weights[0])
            is_water = ~(is_grass | is_dirt)

            out = np.where(is_grass[:, :, None], g_tex, np.where(is_dirt[:, :, None], d_tex, w_tex)).copy()

            # Crisp retro edge accents: dark earth lip under grass-over-dirt, cyan/white shoreline foam against water
            grass_pad = np.pad(is_grass, 1, mode="edge")
            dirt_edge = is_dirt & (grass_pad[:-2, 1:-1] | grass_pad[1:-1, :-2] | grass_pad[1:-1, 2:] | grass_pad[2:, 1:-1])
            out[dirt_edge] = out[dirt_edge] * 0.64

            land_mask = is_grass | is_dirt
            land_pad = np.pad(land_mask, 1, mode="edge")
            shore_foam = is_water & (land_pad[:-2, 1:-1] | land_pad[2:, 1:-1] | land_pad[1:-1, :-2] | land_pad[1:-1, 2:])
            out[shore_foam] = np.array([196.0, 238.0, 255.0])

            rgba = np.dstack([np.clip(out, 0, 255).astype(np.uint8), np.full((T, T), 255, dtype=np.uint8)])
            tile_im = Image.fromarray(rgba, "RGBA")
            idx = v_idx * 81 + combo
            col = idx % 9
            row = idx // 9
            wang_sheet.paste(tile_im, (col * T, row * T))

    wang_sheet.save(OUT_DIR / "terrain_wang81_retro.png")

    # Stone bevel 16 masks x 4 variants (4 cols x 16 rows of 32x32)
    stone_sheet = Image.new("RGBA", (4 * T, 16 * T), (0, 0, 0, 255))
    for v_idx, (ox, oy) in enumerate(offsets):
        base = np.roll(np.roll(swatches["stone"], oy, axis=0), ox, axis=1)[:T, :T].astype(np.float32)
        for mask in range(16):
            # mask bits: 1=N, 2=E, 4=S, 8=W connected stone (0 bit means exposed edge!)
            tile = base.copy()
            if not (mask & 1):  # exposed top ridge -> sunlit cliff lip + outline
                tile[0:2, :] = np.array([45.0, 48.0, 62.0])
                tile[2:6, :] = np.clip(tile[2:6, :] * 1.24, 0, 255)
            if not (mask & 8):  # exposed left cliff edge
                tile[:, 0:2] = np.array([45.0, 48.0, 62.0])
                tile[:, 2:4] = tile[:, 2:4] * 0.85
            if not (mask & 2):  # exposed right cliff edge
                tile[:, -2:] = np.array([38.0, 40.0, 52.0])
                tile[:, -5:-2] = tile[:, -5:-2] * 0.78
            if not (mask & 4):  # exposed bottom cliff face shadow
                tile[-2:, :] = np.array([35.0, 38.0, 48.0])
                tile[-8:-2, :] = tile[-8:-2, :] * 0.66
            rgba = np.dstack([np.clip(tile, 0, 255).astype(np.uint8), np.full((T, T), 255, dtype=np.uint8)])
            idx = v_idx * 16 + mask
            stone_sheet.paste(Image.fromarray(rgba, "RGBA"), ((idx % 4) * T, (idx // 4) * T))
    stone_sheet.save(OUT_DIR / "stone_bevel_retro.png")

    # Terrain extras (6 cols x 1 row of 32x32: bridge-v, bridge-h, soil-dry, soil-wet, flowers-a, flowers-b)
    # Harmonize soil-dry & soil-wet with retro dirt swatch + crisp tilled ridges
    dirt_base = swatches["dirt"][:T, :T].astype(np.float32)
    soil_dry = dirt_base * 0.86
    soil_wet = dirt_base * 0.48
    for r in range(T):
        band = (r % 8)
        if band in (0, 1):
            soil_dry[r] = soil_dry[r] * 0.72
            soil_wet[r] = soil_wet[r] * 0.65
        elif band in (3, 4):
            soil_dry[r] = np.clip(soil_dry[r] * 1.14, 0, 255)
            soil_wet[r] = np.clip(soil_wet[r] * 1.18, 0, 255)

    # Copy crisp 16px bridges & meadow flowers scaled 2x nearest from codeart2d soil_tiles.png
    src_extras = Image.open(r"D:\Farm Game V2\MineralTown2D\assets\soil_tiles.png").convert("RGBA")
    extras = Image.new("RGBA", (6 * T, T), (0, 0, 0, 0))
    # col 0 = bridge-v (src col 3), col 1 = bridge-h (src col 2), col 4/5 = flowers
    extras.paste(src_extras.crop((48, 0, 64, 16)).resize((T, T), Image.Resampling.NEAREST), (0, 0))
    extras.paste(src_extras.crop((32, 0, 48, 16)).resize((T, T), Image.Resampling.NEAREST), (T, 0))
    extras.paste(Image.fromarray(np.dstack([np.clip(soil_dry, 0, 255).astype(np.uint8), np.full((T, T), 255, np.uint8)]), "RGBA"), (2 * T, 0))
    extras.paste(Image.fromarray(np.dstack([np.clip(soil_wet, 0, 255).astype(np.uint8), np.full((T, T), 255, np.uint8)]), "RGBA"), (3 * T, 0))
    extras.paste(src_extras.crop((64, 0, 80, 16)).resize((T, T), Image.Resampling.NEAREST), (4 * T, 0))
    extras.paste(src_extras.crop((80, 0, 96, 16)).resize((T, T), Image.Resampling.NEAREST), (5 * T, 0))
    extras.save(OUT_DIR / "terrain_extras_retro.png")


def build_modular_fences() -> list[str]:
    """Craft crisp 16x16 modular open-rail cedar ranch fences upscaled 2x nearest-neighbor to 32x32."""
    pal = {
        ".": (0, 0, 0, 0),
        "k": (43, 24, 16, 255),    # crisp dark outline
        "h": (232, 184, 122, 255), # sunlit cedar bevel
        "l": (196, 134, 73, 255),  # warm cedar mid
        "o": (140, 82, 41, 255),   # shaded cedar
        "O": (92, 49, 24, 255),    # deep shadow wood
        "i": (164, 176, 199, 255), # iron hinge / nail
    }

    def render16(rows: list[str]) -> Image.Image:
        assert len(rows) == 16 and all(len(r) == 16 for r in rows)
        arr = np.zeros((16, 16, 4), dtype=np.uint8)
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                arr[y, x] = pal[ch]
        return Image.fromarray(arr, "RGBA").resize((32, 32), Image.Resampling.NEAREST)

    fence_h = [
        "................",
        "......kkkk......",
        ".....khhhhk.....",
        ".....kllllk.....",
        "kkkkkkllllkkkkkk",
        "hhhhhkllllkhhhhh",
        "lllllkllllklllll",
        "OOOOOkllllkOOOOO",
        ".....kllllk.....",
        "kkkkkkllllkkkkkk",
        "hhhhhkllllkhhhhh",
        "lllllkllllklllll",
        "OOOOOkoooOkOOOOO",
        ".....koooOk.....",
        ".....kOOOOk.....",
        "......kkkk......",
    ]
    fence_v = [
        ".....kllllk.....",
        ".....kllllk.....",
        ".....khhhhk.....",
        ".....kllllk.....",
        ".....kllllk.....",
        ".....koooOk.....",
        ".....kllllk.....",
        ".....kllllk.....",
        ".....khhhhk.....",
        ".....kllllk.....",
        ".....kllllk.....",
        ".....koooOk.....",
        ".....kllllk.....",
        ".....kllllk.....",
        ".....kllllk.....",
        ".....kllllk.....",
    ]
    fence_cap_top = [
        "................",
        "................",
        "......kkkk......",
        ".....khhhhk.....",
        ".....khhllk.....",
        ".....kllllk.....",
        ".....koooOk.....",
        ".....kllllk.....",
        ".....kllllk.....",
        ".....khhhhk.....",
        ".....kllllk.....",
        ".....kllllk.....",
        ".....koooOk.....",
        ".....kllllk.....",
        ".....kllllk.....",
        ".....kllllk.....",
    ]
    fence_corner_bl = [
        ".....kllllk.....",
        ".....kllllk.....",
        ".....khhhhk.....",
        ".....kllllk.....",
        ".....kllllkkkkkk",
        ".....kllllkhhhhh",
        ".....kllllklllll",
        ".....kllllkOOOOO",
        ".....kllllk.....",
        ".....kllllkkkkkk",
        ".....kllllkhhhhh",
        ".....kllllklllll",
        ".....koooOkOOOOO",
        ".....koooOk.....",
        ".....kOOOOk.....",
        "......kkkk......",
    ]
    fence_corner_br = ["".join(reversed(r)) for r in fence_corner_bl]
    fence_gate_l = [
        "........kkkk....",
        ".......khhhhk...",
        ".......khlllk...",
        ".......kllllk...",
        "kkkkkkkkllllk...",
        "hhhhhhhklllik...",
        "lllllllkllllk...",
        "OOOOOOOkllllk...",
        ".......kllllk...",
        "kkkkkkkkllllk...",
        "hhhhhhhklllik...",
        "lllllllkllllk...",
        "OOOOOOokoookk...",
        ".......kOOOOk...",
        ".......kOOOOk...",
        "........kkkk....",
    ]
    fence_gate_r = ["".join(reversed(r)) for r in fence_gate_l]

    frames = [
        ("fence-h", fence_h),
        ("fence-v", fence_v),
        ("fence-corner-bl", fence_corner_bl),
        ("fence-corner-br", fence_corner_br),
        ("fence-cap-top", fence_cap_top),
        ("fence-gate-l", fence_gate_l),
        ("fence-gate-r", fence_gate_r),
    ]
    sheet = Image.new("RGBA", (len(frames) * 32, 32), (0, 0, 0, 0))
    for i, (_, rows) in enumerate(frames):
        sheet.paste(render16(rows), (i * 32, 0))
    sheet.save(OUT_DIR / "fences_retro.png")
    return [name for name, _ in frames]


def build_contact_sheet(catalog: dict) -> None:
    cw, ch = 960, 520
    canvas = Image.new("RGBA", (cw, ch), (242, 234, 214, 255))

    # Row 1: Buildings + Fountain
    bld = Image.open(OUT_DIR / "buildings_retro.png").convert("RGBA")
    canvas.paste(bld, (16, 16), bld)
    fnt = Image.open(OUT_DIR / "props_retro.png").convert("RGBA")
    canvas.paste(fnt, (16 + bld.width + 24, 60), fnt)

    # Row 2: Mini assembled pasture fence enclosure over retro grass!
    wang = Image.open(OUT_DIR / "terrain_wang81_retro.png").convert("RGBA")
    grass_tile = wang.crop((0, (40 // 9) * 32, 32, (40 // 9) * 32 + 32))
    # Actual flat grass is tl=1,tr=1,bl=1,br=1 -> combo = 27+9+3+1 = 40
    grass_tile = wang.crop(((40 % 9) * 32, (40 // 9) * 32, (40 % 9) * 32 + 32, (40 // 9) * 32 + 32))
    fences = Image.open(OUT_DIR / "fences_retro.png").convert("RGBA")
    f_names = catalog["sheets"]["fences_retro"]["names"]
    f_map = {n: fences.crop((i * 32, 0, (i + 1) * 32, 32)) for i, n in enumerate(f_names)}

    fx0, fy0 = 16, 170
    for ty in range(5):
        for tx in range(9):
            canvas.paste(grass_tile, (fx0 + tx * 32, fy0 + ty * 32))
    layout = [
        (0, 0, "fence-cap-top"), (8, 0, "fence-cap-top"),
        (0, 1, "fence-v"), (8, 1, "fence-v"),
        (0, 2, "fence-v"), (8, 2, "fence-v"),
        (0, 3, "fence-v"), (8, 3, "fence-v"),
        (0, 4, "fence-corner-bl"), (1, 4, "fence-h"), (2, 4, "fence-gate-l"),
        (5, 4, "fence-gate-r"), (6, 4, "fence-h"), (7, 4, "fence-h"), (8, 4, "fence-corner-br"),
    ]
    for tx, ty, fn in layout:
        canvas.paste(f_map[fn], (fx0 + tx * 32, fy0 + ty * 32), f_map[fn])

    # Row 3: Terrain sample (water + grass + dirt + bridge + stone)
    tx0, ty0 = 340, 170
    for r in range(5):
        for c in range(9):
            combo = 40  # grass
            if r == 3:
                combo = 0  # water
            elif r == 2 and c in (3, 4, 5):
                combo = 80  # dirt
            elif r == 4 and c in (3, 4, 5):
                combo = 80
            canvas.paste(wang.crop(((combo % 9) * 32, (combo // 9) * 32, (combo % 9) * 32 + 32, (combo // 9) * 32 + 32)), (tx0 + c * 32, ty0 + r * 32))
    ext = Image.open(OUT_DIR / "terrain_extras_retro.png").convert("RGBA")
    for c in (3, 4, 5):
        canvas.paste(ext.crop((0, 0, 32, 32)), (tx0 + c * 32, ty0 + 3 * 32), ext.crop((0, 0, 32, 32)))
    canvas.paste(ext.crop((64, 0, 96, 32)), (tx0 + 32, ty0 + 32))
    canvas.paste(ext.crop((96, 0, 128, 32)), (tx0 + 64, ty0 + 32))

    stone = Image.open(OUT_DIR / "stone_bevel_retro.png").convert("RGBA")
    for i, m in enumerate([0, 6, 12, 15]):
        canvas.paste(stone.crop(((m % 4) * 32, (m // 4) * 32, (m % 4) * 32 + 32, (m // 4) * 32 + 32)), (680 + i * 36, 170))
    canvas.paste(ext, (16, 370), ext)
    canvas.save(OUT_DIR / "retro_contact_sheet.png")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ensure_raw_sources()

    # 1. Process Town Buildings + Fountain from buildings_town_retro.jpg
    q_town = split_quadrants(RAW_DIR / "buildings_town_retro.jpg")
    town_keyed = [key_magenta_retro(q) for q in q_town]
    bldg_items = [
        ("shop-general", town_keyed[0]),
        ("smithy", town_keyed[1]),
        ("inn", town_keyed[2]),
    ]
    fountain_cell = fit_sprite_in_cell(town_keyed[3], 48, 48, pad_x=2, pad_bot=2, pad_top=2)

    b_sheet = Image.new("RGBA", (len(bldg_items) * 128, 128), (0, 0, 0, 0))
    for i, (_, im) in enumerate(bldg_items):
        b_sheet.paste(fit_sprite_in_cell(im, 128, 128, pad_x=2, pad_bot=2, pad_top=4), (i * 128, 0))
    b_sheet.save(OUT_DIR / "buildings_retro.png")

    fountain_cell.save(OUT_DIR / "props_retro.png")

    # 2. Synthesize seamless retro Wang-81, Stone-Bevel, and Terrain Extras
    synthesize_terrain(RAW_DIR / "terrain_retro.jpg")

    # 3. Build modular open-rail ranch fences
    fence_names = build_modular_fences()

    catalog = {
        "sheets": {
            "buildings_retro": {
                "file": "buildings_retro.png",
                "cellSize": [128, 128],
                "names": [n for n, _ in bldg_items],
            },
            "props_retro": {
                "file": "props_retro.png",
                "cellSize": [48, 48],
                "names": ["fountain"],
            },
            "fences_retro": {
                "file": "fences_retro.png",
                "cellSize": [32, 32],
                "names": fence_names,
            },
        },
        "terrain": {
            "wang81": "terrain_wang81_retro.png",
            "stone": "stone_bevel_retro.png",
            "extras": "terrain_extras_retro.png",
        },
    }
    (OUT_DIR / "retro_catalog.json").write_text(json.dumps(catalog, indent=2) + "\n", encoding="utf-8")
    build_contact_sheet(catalog)

    if GAME_RETRO_DIR.exists():
        shutil.rmtree(GAME_RETRO_DIR)
    GAME_RETRO_DIR.mkdir(parents=True, exist_ok=True)
    for fname in [
        "retro_catalog.json",
        "buildings_retro.png",
        "props_retro.png",
        "fences_retro.png",
        "terrain_wang81_retro.png",
        "stone_bevel_retro.png",
        "terrain_extras_retro.png",
    ]:
        shutil.copy2(OUT_DIR / fname, GAME_RETRO_DIR / fname)
    print("RETRO_PACK_OK", GAME_RETRO_DIR)


if __name__ == "__main__":
    main()
