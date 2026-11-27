"""Extend MineralTown2D/assets/expansion/props_exp.png downward with 14 new pixel-art
outdoor scenery sprites while leaving y=0..147 completely untouched, and register
their frames in expansion_catalog.json.
"""

import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PROPS_PATH = ROOT / "assets" / "expansion" / "props_exp.png"
CATALOG_PATH = ROOT / "assets" / "expansion" / "expansion_catalog.json"

OUTLINE = (28, 20, 32, 255)
TRANSPARENT = (0, 0, 0, 0)


def new_sprite(w, h):
    return Image.new("RGBA", (w, h), TRANSPARENT)


def px(im, x, y, col):
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), col)


def rect(im, x, y, w, h, col):
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            px(im, xx, yy, col)


def outline_alpha(im, outline_col=OUTLINE):
    w, h = im.size
    src = im.copy()
    for y in range(h):
        for x in range(w):
            if src.getpixel((x, y))[3] > 0:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and src.getpixel((nx, ny))[3] > 0:
                    im.putpixel((x, y), outline_col)
                    break
    return im


def make_picnic_table():
    im = new_sprite(40, 24)
    wood_d = (110, 65, 34, 255)
    wood_m = (158, 98, 52, 255)
    wood_l = (204, 140, 82, 255)
    # Legs
    rect(im, 9, 12, 3, 10, wood_d)
    rect(im, 28, 12, 3, 10, wood_d)
    rect(im, 12, 13, 2, 7, wood_m)
    rect(im, 26, 13, 2, 7, wood_m)
    # Benches (front & back)
    rect(im, 3, 4, 34, 3, wood_m)
    rect(im, 4, 4, 32, 1, wood_l)
    rect(im, 3, 15, 34, 4, wood_m)
    rect(im, 4, 15, 32, 1, wood_l)
    rect(im, 3, 18, 34, 1, wood_d)
    # Tabletop
    rect(im, 6, 7, 28, 6, wood_m)
    rect(im, 7, 8, 26, 2, wood_l)
    rect(im, 6, 12, 28, 1, wood_d)
    for sx in (13, 20, 27):
        rect(im, sx, 8, 1, 4, wood_d)
    return outline_alpha(im)


def make_flower_patch(petal_main, petal_hi, petal_sh):
    im = new_sprite(24, 16)
    g1 = (68, 138, 58, 255)
    g2 = (102, 174, 78, 255)
    g3 = (45, 96, 42, 255)
    # Leaf tufts
    for lx, ly in ((2, 9), (7, 5), (12, 10), (17, 6), (19, 11)):
        rect(im, lx, ly, 4, 3, g1)
        rect(im, lx + 1, ly, 2, 1, g2)
        px(im, lx + 1, ly + 2, g3)
    # Blossoms
    center = (255, 224, 96, 255)
    for fx, fy in ((4, 6), (9, 3), (14, 7), (19, 4), (8, 11), (16, 11)):
        px(im, fx, fy - 1, petal_hi)
        px(im, fx - 1, fy, petal_main)
        px(im, fx + 1, fy, petal_main)
        px(im, fx, fy + 1, petal_sh)
        px(im, fx, fy, center)
    return im


def make_hedge_bush():
    im = new_sprite(24, 20)
    sh = (34, 82, 38, 255)
    mid = (56, 124, 54, 255)
    hi = (98, 172, 74, 255)
    top = (132, 200, 96, 255)
    rect(im, 2, 6, 20, 12, sh)
    rect(im, 3, 4, 18, 12, mid)
    rect(im, 4, 3, 16, 6, hi)
    rect(im, 6, 3, 10, 2, top)
    for bx, by in ((6, 8), (14, 7), (10, 11), (17, 11)):
        px(im, bx, by, hi)
        px(im, bx + 1, by + 2, sh)
    # Tiny blossom accents
    for fx, fy, c in ((6, 6, (242, 130, 165, 255)), (15, 5, (255, 226, 110, 255)), (11, 9, (242, 130, 165, 255))):
        px(im, fx, fy, c)
    return outline_alpha(im)


def make_mushroom_ring():
    im = new_sprite(20, 16)
    g = (62, 130, 56, 255)
    for gx, gy in ((4, 10), (9, 4), (15, 9), (10, 12)):
        rect(im, gx, gy, 2, 2, g)
    stem = (242, 230, 202, 255)
    cap_r = (212, 68, 62, 255)
    cap_l = (242, 116, 98, 255)
    spot = (255, 246, 224, 255)
    for mx, my in ((4, 8), (9, 3), (14, 7), (9, 11)):
        rect(im, mx, my, 2, 3, stem)
        rect(im, mx - 1, my - 2, 4, 2, cap_r)
        rect(im, mx, my - 3, 2, 1, cap_l)
        px(im, mx, my - 2, spot)
    return im


def make_fallen_log():
    im = new_sprite(36, 16)
    bark_d = (82, 48, 26, 255)
    bark_m = (122, 76, 42, 255)
    bark_l = (156, 102, 58, 255)
    ring = (218, 178, 120, 255)
    moss = (86, 158, 66, 255)
    moss_l = (134, 198, 92, 255)
    rect(im, 3, 5, 29, 8, bark_d)
    rect(im, 4, 5, 27, 6, bark_m)
    rect(im, 5, 5, 25, 2, bark_l)
    # Cut log end
    rect(im, 28, 6, 4, 6, ring)
    rect(im, 29, 7, 2, 4, bark_l)
    # Moss patches
    rect(im, 8, 4, 6, 3, moss)
    rect(im, 9, 4, 4, 1, moss_l)
    rect(im, 19, 5, 5, 2, moss)
    px(im, 20, 5, moss_l)
    return outline_alpha(im)


def make_hay_bale():
    im = new_sprite(24, 20)
    hd = (176, 126, 38, 255)
    hm = (224, 172, 62, 255)
    hl = (248, 212, 104, 255)
    rope = (138, 72, 34, 255)
    rect(im, 3, 6, 18, 11, hd)
    rect(im, 3, 4, 18, 10, hm)
    rect(im, 4, 4, 16, 4, hl)
    for sx in (6, 10, 14, 17):
        rect(im, sx, 6, 1, 8, hd)
    # Twine bands
    rect(im, 7, 4, 2, 13, rope)
    rect(im, 15, 4, 2, 13, rope)
    return outline_alpha(im)


def make_stone_lantern():
    im = new_sprite(16, 28)
    sd = (96, 100, 112, 255)
    sm = (144, 150, 164, 255)
    sl = (188, 194, 208, 255)
    glow = (255, 214, 98, 255)
    glow_hi = (255, 248, 188, 255)
    # Base & post
    rect(im, 3, 23, 10, 3, sd)
    rect(im, 4, 22, 8, 2, sm)
    rect(im, 6, 14, 4, 9, sm)
    rect(im, 6, 14, 2, 8, sl)
    # Firebox
    rect(im, 3, 7, 10, 7, sd)
    rect(im, 5, 8, 6, 5, glow)
    rect(im, 6, 9, 4, 3, glow_hi)
    # Roof cap
    rect(im, 2, 5, 12, 3, sm)
    rect(im, 4, 3, 8, 2, sl)
    rect(im, 7, 1, 2, 2, sl)
    return outline_alpha(im)


def make_market_cart():
    im = new_sprite(36, 26)
    wood_d = (104, 60, 30, 255)
    wood_m = (156, 96, 48, 255)
    wood_l = (206, 142, 84, 255)
    awning_r = (204, 62, 62, 255)
    awning_w = (248, 238, 216, 255)
    # Posts & striped awning
    rect(im, 5, 6, 2, 10, wood_d)
    rect(im, 29, 6, 2, 10, wood_d)
    for x in range(3, 33):
        col = awning_r if ((x - 3) // 5) % 2 == 0 else awning_w
        rect(im, x, 2, 1, 5, col)
    rect(im, 3, 7, 30, 1, (150, 42, 42, 255))
    # Produce inside bin
    for fx, fy, c in ((8, 11, (226, 68, 62, 255)), (11, 10, (244, 174, 44, 255)),
                      (15, 11, (108, 184, 68, 255)), (19, 10, (238, 92, 134, 255)),
                      (23, 11, (244, 206, 64, 255)), (26, 10, (148, 94, 188, 255))):
        rect(im, fx, fy, 3, 3, c)
    # Cart body & wheels
    rect(im, 5, 13, 26, 8, wood_m)
    rect(im, 6, 13, 24, 2, wood_l)
    rect(im, 5, 19, 26, 2, wood_d)
    for wx in (8, 24):
        rect(im, wx, 20, 5, 5, (74, 52, 40, 255))
        rect(im, wx + 1, 21, 3, 3, wood_l)
    return outline_alpha(im)


def make_birdbath():
    im = new_sprite(20, 24)
    sd = (128, 134, 148, 255)
    sm = (176, 182, 196, 255)
    sl = (218, 224, 236, 255)
    water = (98, 178, 232, 255)
    water_l = (178, 232, 255, 255)
    rect(im, 5, 19, 10, 3, sd)
    rect(im, 6, 18, 8, 2, sm)
    rect(im, 8, 10, 4, 9, sm)
    rect(im, 8, 10, 2, 8, sl)
    rect(im, 2, 6, 16, 5, sd)
    rect(im, 3, 5, 14, 4, sm)
    rect(im, 4, 5, 12, 2, water)
    rect(im, 6, 5, 5, 1, water_l)
    # Little perched songbird
    rect(im, 13, 2, 3, 3, (96, 164, 224, 255))
    px(im, 16, 3, (244, 192, 62, 255))
    return outline_alpha(im)


def make_boat_docked():
    im = new_sprite(40, 24)
    wd = (114, 68, 36, 255)
    wm = (164, 102, 54, 255)
    wl = (214, 152, 92, 255)
    # Hull
    rect(im, 4, 10, 30, 8, wd)
    rect(im, 6, 8, 28, 7, wm)
    rect(im, 8, 7, 24, 3, wl)
    rect(im, 34, 9, 4, 5, wd)
    rect(im, 2, 11, 4, 5, wd)
    # Seats
    rect(im, 12, 9, 3, 6, wl)
    rect(im, 23, 9, 3, 6, wl)
    # Oar resting diagonally
    for i in range(10):
        px(im, 14 + i, 12 + (i // 3), (234, 200, 142, 255))
    return outline_alpha(im)


def make_anchor_post():
    im = new_sprite(16, 22)
    wd = (104, 64, 36, 255)
    wm = (152, 98, 54, 255)
    wl = (196, 138, 84, 255)
    rope = (218, 190, 122, 255)
    rope_s = (176, 144, 82, 255)
    rect(im, 5, 3, 6, 17, wm)
    rect(im, 6, 3, 2, 16, wl)
    rect(im, 9, 4, 2, 16, wd)
    rect(im, 4, 10, 8, 5, rope)
    rect(im, 4, 12, 8, 1, rope_s)
    rect(im, 5, 14, 6, 1, rope_s)
    return outline_alpha(im)


def make_driftwood_log():
    im = new_sprite(32, 16)
    dd = (128, 106, 86, 255)
    dm = (174, 150, 124, 255)
    dl = (214, 194, 168, 255)
    rect(im, 3, 6, 24, 6, dd)
    rect(im, 4, 5, 22, 5, dm)
    rect(im, 6, 5, 18, 2, dl)
    rect(im, 24, 4, 5, 3, dm)
    rect(im, 11, 3, 4, 3, dm)
    return outline_alpha(im)


def main():
    base = Image.open(PROPS_PATH).convert("RGBA")
    assert base.size == (304, 148), f"Unexpected props_exp.png size: {base.size}"

    # 2 rows below y=148 (y=150..244)
    new_sprites = [
        # Row A at y=150 (max height 28)
        ("picnic-table", 2, 150, make_picnic_table()),
        ("flower-patch-pink", 44, 154, make_flower_patch((238, 98, 146, 255), (255, 166, 200, 255), (188, 54, 102, 255))),
        ("flower-patch-blue", 70, 154, make_flower_patch((88, 156, 238, 255), (168, 214, 255, 255), (52, 104, 188, 255))),
        ("flower-patch-gold", 96, 154, make_flower_patch((244, 188, 48, 255), (255, 232, 128, 255), (194, 128, 24, 255))),
        ("hedge-bush", 122, 152, make_hedge_bush()),
        ("mushroom-ring", 148, 154, make_mushroom_ring()),
        ("fallen-log", 170, 154, make_fallen_log()),
        ("hay-bale", 208, 152, make_hay_bale()),
        ("stone-lantern", 234, 148, make_stone_lantern()),
        ("birdbath", 252, 150, make_birdbath()),
        ("anchor-post", 274, 150, make_anchor_post()),
        # Row B at y=182
        ("market-cart", 2, 182, make_market_cart()),
        ("boat-docked", 40, 184, make_boat_docked()),
        ("driftwood-log", 82, 188, make_driftwood_log()),
    ]

    canvas = Image.new("RGBA", (304, 214), TRANSPARENT)
    canvas.paste(base, (0, 0))

    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    frames = catalog["sheets"]["props_exp"]["frames"]

    for name, x, y, spr in new_sprites:
        assert x + spr.width <= canvas.width and y + spr.height <= canvas.height, (name, x, y, spr.size)
        canvas.paste(spr, (x, y))
        frames[name] = {"x": x, "y": y, "w": spr.width, "h": spr.height}

    canvas.save(PROPS_PATH)
    CATALOG_PATH.write_text(json.dumps(catalog, indent=2) + "\n", encoding="utf-8")
    print(f"Extended props_exp.png to {canvas.size} and registered {len(new_sprites)} frames.")


if __name__ == "__main__":
    main()
