"""Draws the extra crop sprites (stages 0-3) into assets/crops.png and registers them in assets/catalog.json.

Run from anywhere:  py MineralTown2D/tools/gen_crops.py
Keeps the original first 4 rows (turnip, potato, strawberry, corn) and rebuilds every row after them,
so it is safe to re-run after tweaking a crop below. Style matches the originals: 16x20 cells,
dark-green outlines, 4-step greens, auto-outlined shapes.
"""
import json
from pathlib import Path

from PIL import Image

ASSETS = Path(__file__).resolve().parent.parent / "assets"
W, H = 16, 20
BASE_ROWS = 4  # turnip, potato, strawberry, corn (hand-made originals)

LEAF = {"main": "#66b545", "shade": "#3c8032", "dark": "#275724", "hi": "#a8e36b", "line": "#1e4022"}
SOIL = {"main": "#754c29", "shade": "#382218", "dark": "#382218", "hi": "#a67546", "line": "#382218"}


def hexrgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


class Cell:
    def __init__(self):
        self.px = [[None] * W for _ in range(H)]  # (color, outline color)

    def ellipse(self, cx, cy, rx, ry, pal, light=True):
        for y in range(H):
            for x in range(W):
                dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                if dx * dx + dy * dy <= 1:
                    v = dx + dy  # upper-left lit, lower-right shaded
                    col = pal["hi"] if light and v < -0.75 else pal["shade"] if v > 0.55 else pal["main"]
                    self.px[y][x] = (col, pal["line"])

    def blob(self, cx, cy, rx, ry, pal):
        """An ellipse with its own outline ring, for fruit drawn on top of leaves."""
        ring = {"main": pal["line"], "shade": pal["line"], "hi": pal["line"], "line": pal["line"]}
        self.ellipse(cx, cy, rx + 0.9, ry + 0.9, ring, light=False)
        self.ellipse(cx, cy, rx, ry, pal)

    def dot(self, x, y, col, line):
        if 0 <= x < W and 0 <= y < H:
            self.px[y][x] = (col, line)

    def leaves(self, cx, top, spread, pal=LEAF):
        """A clump of leaf blobs fanning up from (cx, top + 4)."""
        for ox, oy, rx, ry in ((-spread, 2, 2.2, 2.6), (spread, 2, 2.2, 2.6), (0, 0, 2.4, 3)):
            self.ellipse(cx + ox, top + oy + 2.5, rx, ry, pal)
        for y in range(top + 2, top + 6):
            self.dot(int(cx), y, pal["dark"], pal["line"])

    def image(self):
        img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        filled = [[c is not None for c in row] for row in self.px]
        for y in range(H):
            for x in range(W):
                if self.px[y][x]:
                    img.putpixel((x, y), hexrgb(self.px[y][x][0]))
        # auto-outline: empty pixels touching a shape take that shape's outline color
        for y in range(H):
            for x in range(W):
                if filled[y][x]:
                    continue
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < W and 0 <= ny < H and filled[ny][nx]:
                        img.putpixel((x, y), hexrgb(self.px[ny][nx][1]))
                        break
        return img


def soil(c, cy=16.5):
    c.ellipse(8, cy, 4.5, 1.6, SOIL, light=False)


# --- growth shapes shared by crop families ---
def root_sprout(c, pal):
    soil(c)
    c.leaves(8, 7, 2)
    c.ellipse(8, 14.5, 2.2, 1.6, pal)


def root_ripe(c, pal, frosty=False):
    soil(c)
    leaf = dict(LEAF, hi="#d8f0ff") if frosty else LEAF
    c.leaves(8, 3, 3, leaf)
    c.leaves(8, 5, 2, leaf)
    c.ellipse(8, 14, 3.4, 2.6, pal)
    c.dot(6, 13, pal["hi"], pal["line"])


def head_young(c, pal):
    soil(c)
    c.ellipse(8, 13, 5, 3, LEAF)
    c.ellipse(8, 12.5, 2.6, 2, pal)


def head_ripe(c, pal, outer=LEAF):
    soil(c, 17.5)
    c.ellipse(3.5, 13.5, 3.2, 2.6, outer)
    c.ellipse(12.5, 13.5, 3.2, 2.6, outer)
    c.ellipse(8, 14.5, 5.5, 2.8, outer)
    c.blob(8, 11.5, 3.8, 3.2, pal)
    for x, y in ((8, 9), (8, 10), (7, 11), (9, 11), (6, 12), (10, 12)):
        c.dot(x, y, pal["shade"], pal["line"])


def frilly_leaves(c, pal, big):
    soil(c, 17)
    spots = ((4, 11, 2.8, 3.4), (12, 11, 2.8, 3.4), (8, 8.5, 3, 4), (6, 13, 2.6, 2.4), (10, 13, 2.6, 2.4)) if big else (
        (6, 12, 2.4, 2.8), (10, 12, 2.4, 2.8), (8, 10.5, 2.4, 3))
    for x, y, rx, ry in spots:
        c.blob(x, y, rx, ry, pal)
    for y in range(9 if big else 11, 16):
        c.dot(8, y, pal["shade"], pal["line"])


def vine_young(c, pal):
    soil(c, 17)
    c.ellipse(6, 11, 3.4, 3, LEAF)
    c.ellipse(11, 12, 3, 2.6, LEAF)
    c.ellipse(9, 15, 2, 1.6, pal)


def ground_fruit(c, pal, ribs, stem="#754c29"):
    soil(c, 17.5)
    c.ellipse(4, 9, 3, 2.6, LEAF)
    c.ellipse(12, 9, 3, 2.6, LEAF)
    c.ellipse(8, 13.5, 6.6, 4, pal)
    for x in ribs:
        for y in range(11, 17):
            c.dot(x, y, pal["shade"], pal["line"])
    c.dot(8, 9, stem, "#382218")
    c.dot(8, 8, stem, "#382218")


def bush_fruit(c, pal, spots, long=False):
    soil(c, 17)
    c.ellipse(8, 9.5, 6, 6, LEAF)
    for x, y in spots:
        if long:
            c.blob(x, y, 1.1, 2.5, pal)
        else:
            c.blob(x, y, 1.6, 1.6, pal)


def pal(main, shade, hi, line):
    return {"main": main, "shade": shade, "hi": hi, "line": line, "dark": shade}


CARROT = pal("#f28a2e", "#c25a18", "#ffc27a", "#6b2a10")
RADISH = pal("#e0507a", "#a82a52", "#ffb0c8", "#5e1830")
CABBAGE = pal("#c9ee9a", "#8fcf5a", "#eefadc", "#1e4022")
KALE = pal("#8a6cc0", "#5a428a", "#c4b0e8", "#2a1d42")
TOMATO = pal("#e8473c", "#a8242a", "#ffb3a0", "#5e1820")
CUKE = pal("#3f8f34", "#25591f", "#b8e87a", "#0d1f0c")
MELON = pal("#7ac25a", "#2f6b2a", "#c6f09a", "#16301a")
PUMPKIN = pal("#f0902a", "#c4601a", "#ffc069", "#6b2a10")

# Stage 0 (seed mound) and stage 1 (sprout) reuse an original crop's frames; stages 2-3 are drawn here.
# (id, borrow stages 0-1 from original row, stage-2 painter, stage-3 painter)
CROP_ROWS = [
    ("cabbage", 0, lambda c: head_young(c, CABBAGE), lambda c: head_ripe(c, CABBAGE)),
    ("cucumber", 2, lambda c: vine_young(c, CUKE), lambda c: bush_fruit(c, CUKE, [(5, 12), (11, 11), (8, 14)], long=True)),
    ("tomato", 2, lambda c: vine_young(c, TOMATO), lambda c: bush_fruit(c, TOMATO, [(5, 9), (11, 8), (8, 12), (12, 13)])),
    ("melon", 1, lambda c: vine_young(c, MELON), lambda c: ground_fruit(c, MELON, [5, 8, 11])),
    ("carrot", 0, lambda c: root_sprout(c, CARROT), lambda c: root_ripe(c, CARROT)),
    ("pumpkin", 1, lambda c: vine_young(c, PUMPKIN), lambda c: ground_fruit(c, PUMPKIN, [4, 8, 12])),
    ("radish", 0, lambda c: root_sprout(c, RADISH), lambda c: root_ripe(c, RADISH, frosty=True)),
    ("kale", 0, lambda c: frilly_leaves(c, KALE, False), lambda c: frilly_leaves(c, KALE, True)),
]


def main():
    src = Image.open(ASSETS / "crops.png").convert("RGBA")
    base = src.crop((0, 0, 4 * W, BASE_ROWS * H))
    out = Image.new("RGBA", (4 * W, (BASE_ROWS + len(CROP_ROWS)) * H), (0, 0, 0, 0))
    out.paste(base, (0, 0))

    catalog_path = ASSETS / "catalog.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    sheet = catalog["sheets"]["crops"]
    frames = {k: v for k, v in sheet["frames"].items() if v["row"] < BASE_ROWS}

    for i, (crop_id, borrow_row, young, ripe) in enumerate(CROP_ROWS):
        row = BASE_ROWS + i
        for stage in (0, 1):
            out.paste(base.crop((stage * W, borrow_row * H, (stage + 1) * W, (borrow_row + 1) * H)), (stage * W, row * H))
        for stage, painter in ((2, young), (3, ripe)):
            cell = Cell()
            painter(cell)
            out.paste(cell.image(), (stage * W, row * H))
        for stage in range(4):
            frames[f"{crop_id}-{stage}"] = {"col": stage, "row": row, "x": stage * W, "y": row * H, "w": W, "h": H}

    out.save(ASSETS / "crops.png")
    sheet["rows"] = BASE_ROWS + len(CROP_ROWS)
    sheet["frames"] = frames
    catalog_path.write_text(json.dumps(catalog, indent=2) + "\n", encoding="utf-8")
    print(f"crops.png: {out.size[0]}x{out.size[1]}, {len(frames)} frames")


if __name__ == "__main__":
    main()
