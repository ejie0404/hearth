"""Gives villagers their own sprite rows in assets/npcs.png, drawn to match their portraits.

Run from anywhere:  py MineralTown2D/tools/gen_villagers.py
Keeps the original rows (mei, bram) and rebuilds every row after them, so it is safe to re-run.
Each villager starts from a base villager's frames (same body, same walk cycle), gets a palette
swap, then hand-placed pixel overlays (hair, accessories). Left frames are mirrors of right ones,
like the originals. Writes both copies of the game assets (MineralTown2D and apps/web).
"""
import json
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
ASSET_DIRS = [ROOT / "MineralTown2D" / "assets", ROOT / "apps" / "web" / "public" / "assets"]
W, H = 24, 32
BASE_ROWS = 2  # mei, bram (originals)
BASE_PREFIX = {"mei": 0, "bram": 1}
ORDER = ["down-idle-a", "down-idle-b", "down-walk-a", "down-walk-b",
         "right-idle", "right-walk-a", "right-walk-b", "left-idle", "left-walk-a", "left-walk-b"]
HEAD_TOP = 3  # top row of the hair in the idle-a frames; other frames bob down by 1


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


def paint(frame, rows, x0, y0, pal, behind=False):
    """Stamp ASCII art: '.' skips, any other char is a palette key. behind=True only fills empty pixels."""
    for dy, line in enumerate(rows):
        for dx, ch in enumerate(line):
            x, y = x0 + dx, y0 + dy
            if ch == "." or not (0 <= x < W and 0 <= y < H):
                continue
            if behind and frame.getpixel((x, y))[3]:
                continue
            frame.putpixel((x, y), rgb(pal[ch]))


def swap(frame, colors, head_colors, head_rows):
    """Palette swap; head_colors win over colors above head_rows (Mei's bandana shares the shirt colors)."""
    px = frame.load()
    for y in range(H):
        for x in range(W):
            p = px[x, y]
            if not p[3]:
                continue
            key = "#%02x%02x%02x" % p[:3]
            to = head_colors.get(key) if y < head_rows else None
            to = to or colors.get(key)
            if to:
                px[x, y] = rgb(to)


# ---------------------------------------------------------------- Poppy
# Portrait: long wavy pink hair past the shoulders, pink sakura clip on her left side (viewer's
# right), pink eyes, lavender puff-sleeve dress, white apron.
POPPY_PAL = {
    "o": "#7a2f52", "I": "#ffd8e8", "H": "#f5a3c6", "h": "#d6739f",  # hair outline / hi / main / shade
    "W": "#faf4e6", "w": "#d6ccb8",  # apron
    "F": "#ff9ec8", "f": "#ffd6e8", "y": "#ffe36e", "k": "#c2457e",  # flower petals / center / edge
}
POPPY_COLORS = {
    "#2e1918": POPPY_PAL["o"], "#7d4f49": POPPY_PAL["I"], "#523030": POPPY_PAL["H"], "#361d22": POPPY_PAL["h"],
    "#f28598": "#dcc8f7", "#c44f6b": "#b394e6", "#8a2944": "#8064c2",  # shirt + skirt -> lavender
    "#5e1915": "#4a2c5c",  # clothing outline -> plum
    "#734ba8": "#d14d8b",  # eyes -> pink
    "#f2c44e": "#ff8fbf",  # belt buckle -> pink apron bow
}
POPPY_HEAD = {"#f28598": POPPY_PAL["H"], "#c44f6b": POPPY_PAL["H"], "#8a2944": POPPY_PAL["h"]}  # drop the bandana

FLOWER = [
    ".kFk.",
    "kFfFk",
    "FfyfF",
    "kFfFk",
    ".k.k.",
]

# Front view: locks fall over both shoulders (left side drawn, right side mirrored).
POPPY_DOWN_LOCK = [  # x 2..6, starting at hair-top + 11; the outer edge waves in and out
    ".ohH.",
    ".ohH.",
    ".ohHh",
    "ohHhH",
    "ohHhh",
    ".ohHh",
    ".ohH.",
    "ohHo.",
    ".oo..",
]
HAIR_PART = [  # x 6..13, starting at hair-top + 3: shine on the left, a parting near the middle
    ".IIh.h..",
    "II..h.h.",
    "...h...h",
]
# Side view (facing right): hair runs down her back, over the back of the shoulder.
POPPY_SIDE_HAIR = [  # x 2..7, starting at hair-top + 10
    ".ohH..",
    ".ohH..",
    ".ohHH.",
    ".ohHHh",
    "ohHhh.",
    "ohHh..",
    ".ohHh.",
    ".ohHh.",
    "ohHho.",
    ".oo...",
]
APRON_BIB = ["wWWWWw", "wWWWWw"]  # front view, x 9..14 at hair-top + 15


def poppy(frame, name):
    top = frame.getbbox()[1]
    swap(frame, POPPY_COLORS, POPPY_HEAD, top + 9)
    if name.startswith("down"):
        paint(frame, POPPY_DOWN_LOCK, 2, top + 11, POPPY_PAL)
        paint(frame, [r[::-1] for r in POPPY_DOWN_LOCK], W - 2 - 5, top + 11, POPPY_PAL)
        paint(frame, HAIR_PART, 6, top + 3, POPPY_PAL)
        paint(frame, APRON_BIB, 9, top + 15, POPPY_PAL)
        paint(frame, FLOWER, 15, top + 1, POPPY_PAL)
    else:  # right; left frames are mirrored afterwards
        paint(frame, POPPY_SIDE_HAIR, 2, top + 10, POPPY_PAL)


def poppy_left(frame):
    # The clip is on her left side, so it only shows when she faces left.
    paint(frame, FLOWER, 11, frame.getbbox()[1] + 1, POPPY_PAL)


# ---------------------------------------------------------------- Mei
# Portrait: warm brown chin-length bob, pink ribbon bow on her left side (viewer's right), purple
# eyes, rose-pink puff-sleeve dress with a white collar, white apron. Her old row ("mei") stays as
# the shared base body that Iris and Sable recolor, so her own row is "mei2".
MEI_PAL = {
    "o": "#2e1918", "I": "#8c5c45", "H": "#5e3a2c", "h": "#3f2219",  # hair
    "W": "#faf4e6", "w": "#d6ccb8",  # collar / apron
    "B": "#f58aa3", "b": "#c94a6c",  # ribbon
}
MEI_COLORS = {
    "#7d4f49": MEI_PAL["I"], "#523030": MEI_PAL["H"], "#361d22": MEI_PAL["h"],
    "#f28598": "#f5a5b2", "#c44f6b": "#de6d85", "#8a2944": "#a8445f",  # dress -> rose pink
    "#f2c44e": "#f5a5b2",  # belt buckle -> pink apron tie
}
MEI_HEAD = {"#f28598": MEI_PAL["H"], "#c44f6b": MEI_PAL["H"], "#8a2944": MEI_PAL["h"]}  # drop the bandana
BOW = [
    "BB.BB",
    "BbBbB",
    ".b.b.",
]
MEI_DOWN_BOB = [  # x 3..5, at hair-top + 11: the bob flicks out at the jaw (left side; right is mirrored)
    "oh.",
    "ohh",
    "ohh",
    ".oo",
]
MEI_SIDE_BOB = [  # x 3..6, at hair-top + 10: back of the bob, flicking out at the nape
    "oh..",
    "oh..",
    "ohHh",
    ".ohh",
    "..oo",
]


def mei(frame, name):
    top = frame.getbbox()[1]
    swap(frame, MEI_COLORS, MEI_HEAD, top + 9)
    if name.startswith("down"):
        paint(frame, MEI_DOWN_BOB, 3, top + 11, MEI_PAL)
        paint(frame, [r[::-1] for r in MEI_DOWN_BOB], W - 3 - 3, top + 11, MEI_PAL)
        paint(frame, ["wWWWWWWw"], 8, top + 14, MEI_PAL)  # collar
        paint(frame, APRON_BIB[:1], 9, top + 16, MEI_PAL)
        paint(frame, BOW, 17, top + 2, MEI_PAL)
        paint(frame, [r.replace("h", ".") for r in HAIR_PART], 6, top + 3, MEI_PAL)  # shine only; the parting speckles on dark hair
    else:
        paint(frame, MEI_SIDE_BOB, 3, top + 10, MEI_PAL)
        paint(frame, ["wWW"], 12, top + 14, MEI_PAL)  # collar


def mei_left(frame):
    paint(frame, BOW, 15, frame.getbbox()[1] + 1, MEI_PAL)


# prefix: (base villager, per-frame painter, extra painter for left frames)
VILLAGERS = {"poppy": ("mei", poppy, poppy_left), "mei2": ("mei", mei, mei_left)}


def build_row(base_sheet, base_row, painter, left_painter):
    frames = {}
    for i, name in enumerate(ORDER):
        if name.startswith("left"):
            continue
        f = base_sheet.crop((i * W, base_row * H, (i + 1) * W, (base_row + 1) * H))
        painter(f, name)
        frames[name] = f
    for name in [n for n in ORDER if n.startswith("left")]:
        f = ImageOps.mirror(frames[name.replace("left", "right")])
        left_painter(f)
        frames[name] = f
    return [frames[n] for n in ORDER]


def main():
    src_dir = ASSET_DIRS[0]
    src = Image.open(src_dir / "npcs.png").convert("RGBA")
    base = src.crop((0, 0, len(ORDER) * W, BASE_ROWS * H))
    out = Image.new("RGBA", (len(ORDER) * W, (BASE_ROWS + len(VILLAGERS)) * H), (0, 0, 0, 0))
    out.paste(base, (0, 0))

    catalog = json.loads((src_dir / "catalog.json").read_text(encoding="utf-8"))
    sheet = catalog["sheets"]["npcs"]
    frames = {k: v for k, v in sheet["frames"].items() if v["row"] < BASE_ROWS}

    for r, (prefix, (base_prefix, painter, left_painter)) in enumerate(VILLAGERS.items(), start=BASE_ROWS):
        for c, img in enumerate(build_row(base, BASE_PREFIX[base_prefix], painter, left_painter)):
            out.paste(img, (c * W, r * H))
            frames[f"{prefix}-{ORDER[c]}"] = {"col": c, "row": r, "x": c * W, "y": r * H, "w": W, "h": H}

    sheet["rows"] = BASE_ROWS + len(VILLAGERS)
    sheet["frames"] = frames
    for d in ASSET_DIRS:
        out.save(d / "npcs.png")
        (d / "catalog.json").write_text(json.dumps(catalog, indent=2) + "\n", encoding="utf-8")
    print(f"npcs.png: {out.size[0]}x{out.size[1]}, {len(frames)} frames -> {len(ASSET_DIRS)} asset dirs")


if __name__ == "__main__":
    main()
