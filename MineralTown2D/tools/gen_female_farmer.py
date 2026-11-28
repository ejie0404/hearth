"""Generate female farmer 96x896 spritesheets from the 3 male farmer spritesheets.
Preserves exact 4x28 grid of 24x32 cells and exact hand/arm coordinates so all tool
swings, watering, carrying, and fishing rod alignments match pixel-for-pixel.
"""

from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"

OUTLINE = (28, 20, 32, 255)
SKIN_MAIN = (245, 198, 152)
SKIN_SHADE = (201, 136, 99)

STYLES = {
    "mineral_town": {
        "cap_colors": {
            (59, 95, 153), (34, 68, 130), (25, 40, 79), (108, 165, 240), (59, 112, 196),
            (238, 238, 238), (242, 242, 242), (255, 255, 255), (224, 224, 224),
        },
        "hair_hi": (248, 214, 112, 255),
        "hair_mid": (224, 172, 64, 255),
        "hair_sh": (166, 110, 36, 255),
        "ribbon_hi": (244, 108, 118, 255),
        "ribbon_mid": (204, 52, 68, 255),
        "ribbon_sh": (146, 28, 44, 255),
        "outfit_map": {
            # Blue overalls -> bright denim pinafore skirt
            (59, 95, 153): (76, 128, 202),
            (34, 68, 130): (54, 96, 168),
            (25, 40, 79): (36, 62, 118),
            (59, 112, 196): (104, 162, 232),
            (108, 165, 240): (146, 196, 250),
            # Red scarf -> soft rose-pink blouse/collar & ribbon accent
            (176, 32, 40): (218, 72, 98),
            (224, 68, 68): (245, 118, 140),
        },
        "skirt_hi": (104, 162, 232, 255),
        "skirt_mid": (76, 128, 202, 255),
        "skirt_sh": (46, 82, 146, 255),
        "blush": (242, 132, 138, 255),
    },
    "hearthroot": {
        "cap_colors": {
            (131, 163, 68), (82, 110, 40), (52, 74, 26), (170, 198, 96),
            (238, 238, 238), (242, 242, 242), (255, 255, 255), (224, 224, 224),
        },
        "hair_hi": (232, 138, 70, 255),  # copper, like portrait farmer_female_1
        "hair_mid": (192, 94, 44, 255),
        "hair_sh": (130, 56, 28, 255),
        "ribbon_hi": (232, 78, 84, 255),  # red headband
        "ribbon_mid": (188, 42, 54, 255),
        "ribbon_sh": (128, 24, 36, 255),
        "outfit_map": {
            (196, 58, 29): (228, 98, 72),
            (131, 163, 68): (86, 154, 74),
            (82, 110, 40): (58, 118, 52),
            (52, 74, 26): (36, 78, 34),
        },
        "skirt_hi": (126, 194, 104, 255),
        "skirt_mid": (86, 154, 74, 255),
        "skirt_sh": (48, 98, 44, 255),
        "blush": (240, 128, 124, 255),
    },
    "autumn": {
        "cap_colors": {
            (117, 38, 20), (66, 22, 16), (181, 72, 34), (230, 128, 69),
            (135, 27, 45), (238, 238, 238), (242, 242, 242), (255, 255, 255),
        },
        "hair_hi": (146, 94, 64, 255),  # medium brown, like portrait farmer_female_2
        "hair_mid": (108, 64, 42, 255),
        "hair_sh": (68, 38, 26, 255),
        "ribbon_hi": (236, 104, 116, 255),
        "ribbon_mid": (184, 46, 68, 255),
        "ribbon_sh": (124, 24, 42, 255),
        "outfit_map": {
            (135, 27, 45): (192, 54, 78),
            (181, 72, 34): (212, 104, 48),
            (230, 128, 69): (242, 156, 86),
        },
        "skirt_hi": (236, 158, 86, 255),
        "skirt_mid": (196, 102, 46, 255),
        "skirt_sh": (136, 62, 28, 255),
        "blush": (242, 130, 134, 255),
    },
}


def cell_is_empty(im, cx, cy):
    for y in range(32):
        for x in range(24):
            if im.getpixel((cx + x, cy + y))[3] > 0:
                return False
    return True


def put(im, x, y, col):
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), col)


def add_outline_to_cell(cell):
    src = cell.copy()
    for y in range(32):
        for x in range(24):
            if src.getpixel((x, y))[3] > 0:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < 24 and 0 <= ny < 32 and src.getpixel((nx, ny))[3] > 0:
                    cell.putpixel((x, y), OUTLINE)
                    break
    return cell


def transform_cell(cell, dir_name, state_row, col_idx, cfg):
    out = Image.new("RGBA", (24, 32), (0, 0, 0, 0))
    # Find vertical head top to preserve bobbing
    top_y = 31
    for y in range(32):
        if any(cell.getpixel((x, y))[3] > 0 for x in range(24)):
            top_y = y
            break
    bob = top_y - 3  # 0 when normal head starts at y=3

    # Detect exact cap/hair colors dynamically from top dome (y <= 9)
    # and convert male cap into hair + headscarf ribbon
    cap_cols = set(cfg["cap_colors"])
    for y in range(32):
        for x in range(24):
            r, g, b, a = cell.getpixel((x, y))
            if a == 0:
                continue
            rgb = (r, g, b)
            # In head region (y <= 10 + bob): convert cap pixels to hair + cute ribbon headband
            if y <= 10 + bob and (rgb in cap_cols or (y <= 7 + bob and rgb != (28, 20, 32) and rgb != SKIN_MAIN and rgb != SKIN_SHADE)):
                # Bandana/headband stripe across rows 5..6 + bob
                if y == 5 + bob or (y == 6 + bob and (dir_name != "down" or x in (6, 7, 16, 17))):
                    col = cfg["ribbon_hi"] if x % 3 == 0 else cfg["ribbon_mid"]
                elif y <= 4 + bob:
                    col = cfg["hair_hi"] if (y == 3 + bob or x in (9, 10, 11, 12, 13)) else cfg["hair_mid"]
                else:
                    col = cfg["hair_mid"] if y <= 8 + bob else cfg["hair_sh"]
                out.putpixel((x, y), col)
                continue

            # Recolor original male hair to match female hair palette
            if rgb in ((46, 25, 24), (89, 48, 27), (130, 74, 42)):
                if rgb == (46, 25, 24):
                    out.putpixel((x, y), cfg["hair_sh"])
                elif rgb == (89, 48, 27):
                    out.putpixel((x, y), cfg["hair_mid"])
                else:
                    out.putpixel((x, y), cfg["hair_hi"])
                continue

            # Recolor outfit pixels
            if rgb in cfg["outfit_map"]:
                nr, ng, nb = cfg["outfit_map"][rgb]
                out.putpixel((x, y), (nr, ng, nb, 255))
                continue

            out.putpixel((x, y), (r, g, b, a))

    # --- Gender-distinctive hair, bangs, side locks, ponytail & skirt hem ---
    if dir_name == "down":
        # Cute side locks framing face (keep arms/raised hands intact during carry/swing)
        for dy in range(9 + bob, 16 + bob):
            put(out, 4, dy, cfg["hair_mid"])
            put(out, 5, dy, cfg["hair_sh"] if dy >= 13 + bob else cfg["hair_hi"])
            put(out, 18, dy, cfg["hair_sh"] if dy >= 13 + bob else cfg["hair_hi"])
            put(out, 19, dy, cfg["hair_mid"])
        # Cute bangs
        for bx in (8, 9, 14, 15):
            put(out, bx, 9 + bob, cfg["hair_mid"])
        put(out, 11, 8 + bob, cfg["hair_hi"])
        put(out, 12, 8 + bob, cfg["hair_hi"])
        # Cute side ribbon bow on top-right of head
        put(out, 16, 4 + bob, cfg["ribbon_hi"])
        put(out, 17, 4 + bob, cfg["ribbon_mid"])
        put(out, 16, 5 + bob, cfg["ribbon_sh"])
        # Warm rosy cheek pixels
        if state_row not in (5, 6):
            put(out, 7, 13 + bob, cfg["blush"])
            put(out, 16, 13 + bob, cfg["blush"])

    elif dir_name == "up":
        # Full lush back hair + ribbon + bouncing ponytail
        for dy in range(7 + bob, 16 + bob):
            for dx in range(5, 19):
                if out.getpixel((dx, dy))[3] == 0 or out.getpixel((dx, dy)) == OUTLINE or dy >= 8 + bob:
                    if dx in (5, 18) or dy >= 14 + bob:
                        put(out, dx, dy, cfg["hair_sh"])
                    elif dy <= 9 + bob and 8 <= dx <= 15:
                        put(out, dx, dy, cfg["hair_hi"])
                    else:
                        put(out, dx, dy, cfg["hair_mid"])
        # Ribbon tie & ponytail tip
        sway = -1 if (col_idx % 2 == 1 and state_row in (1, 2, 4)) else 0
        for dx in (10, 11, 12, 13):
            put(out, dx, 11 + bob, cfg["ribbon_mid"])
        put(out, 11, 10 + bob, cfg["ribbon_hi"])
        put(out, 12, 10 + bob, cfg["ribbon_hi"])
        for py in range(12 + bob, 18 + bob):
            put(out, 11 + sway, py, cfg["hair_hi"] if py < 15 + bob else cfg["hair_mid"])
            put(out, 12 + sway, py, cfg["hair_mid"] if py < 15 + bob else cfg["hair_sh"])

    elif dir_name in ("right", "left"):
        flip = (dir_name == "left")
        def px_dir(lx, ly, c):
            put(out, 23 - lx if flip else lx, ly, c)

        # Trim male cap visor sticking out front (x=18..20, y=7..9)
        for vx in (18, 19, 20, 21):
            for vy in (6 + bob, 7 + bob, 8 + bob, 9 + bob):
                ax = 23 - vx if flip else vx
                if 0 <= ax < 24 and 0 <= vy < 32:
                    if vy >= 8 + bob and vx == 18:
                        px_dir(vx, vy, cfg["hair_hi"])
                    elif vx >= 19:
                        out.putpixel((ax, vy), (0, 0, 0, 0))
        # Cute front bangs & side lock
        px_dir(14, 9 + bob, cfg["hair_hi"])
        px_dir(15, 9 + bob, cfg["hair_mid"])
        px_dir(11, 11 + bob, cfg["hair_hi"])
        px_dir(11, 12 + bob, cfg["hair_mid"])
        px_dir(11, 13 + bob, cfg["hair_sh"])
        # Ribbon tie & flowing ponytail at back of head
        px_dir(4, 8 + bob, cfg["ribbon_hi"])
        px_dir(5, 8 + bob, cfg["ribbon_mid"])
        px_dir(4, 9 + bob, cfg["ribbon_sh"])
        sway = -1 if (col_idx % 2 == 1 and state_row in (1, 2, 4)) else 0
        for py, pw in ((9, 3), (10, 3), (11, 3), (12, 2), (13, 2), (14, 2), (15, 1)):
            for dx in range(pw):
                px_dir(1 + dx + sway, py + bob, cfg["hair_hi"] if dx == pw - 1 else cfg["hair_mid"])
        # Rosy cheek
        px_dir(14, 13 + bob, cfg["blush"])

    # Soft flared pinafore skirt hem at y=24..26 (preserves legs/boots below & hands at sides)
    if dir_name in ("down", "up"):
        for sx in range(7, 17):
            put(out, sx, 24, cfg["skirt_mid"] if sx % 2 == 0 else cfg["skirt_hi"])
            put(out, sx, 25, cfg["skirt_sh"] if sx in (7, 16) else cfg["skirt_mid"])
        for sx in (6, 17):
            if out.getpixel((sx, 25))[3] == 0 or out.getpixel((sx, 25)) == OUTLINE:
                put(out, sx, 25, cfg["skirt_sh"])
    else:
        flip = (dir_name == "left")
        for lx in range(8, 16):
            ax = 23 - lx if flip else lx
            put(out, ax, 24, cfg["skirt_mid"] if lx % 2 == 0 else cfg["skirt_hi"])
            put(out, ax, 25, cfg["skirt_sh"] if lx in (8, 15) else cfg["skirt_mid"])

    # Clean outer pixel outline around any newly added hair/skirt pixels
    return add_outline_to_cell(out)


def generate_style(style):
    src = Image.open(ASSETS / f"farmer-spritesheet-{style}.png").convert("RGBA")
    dst = Image.new("RGBA", src.size, (0, 0, 0, 0))
    cfg = STYLES[style]
    dirs = ["down", "up", "right", "left"]

    for row in range(28):
        state_row = row // 4
        dir_name = dirs[row % 4]
        for col in range(4):
            cx, cy = col * 24, row * 32
            if cell_is_empty(src, cx, cy):
                continue
            cell = src.crop((cx, cy, cx + 24, cy + 32))
            fcell = transform_cell(cell, dir_name, state_row, col, cfg)
            dst.paste(fcell, (cx, cy))

    out_path = ASSETS / f"farmer-f-spritesheet-{style}.png"
    dst.save(out_path)
    dst.save(ROOT.parent / "apps" / "web" / "public" / "assets" / out_path.name)  # web build's copy
    print(f"Generated {out_path.name} ({dst.size})")


def main():
    for style in STYLES:
        generate_style(style)


if __name__ == "__main__":
    main()
