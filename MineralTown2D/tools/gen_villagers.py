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


# ---------------------------------------------------------------- everyone else
# Same recipe as Poppy and Mei, written as data: a palette swap of a base body, then pixel overlays.
# Overlay rows are placed relative to the top of the frame's sprite (so they follow the walk bob).
# An op is (rows, x, dy) plus optional flags: "m" also draws it mirrored on the other side (front view
# only), "b" only fills empty pixels (sits behind the body, e.g. a bun or ponytail).
# Base colours, by body:
#   mei  hair #2e1918 outline, #7d4f49 hi, #523030 main, #361d22 shade; bandana/dress #f28598 #c44f6b #8a2944;
#        dress outline #5e1915; apron #faf4e6 #d6ccb8 #9e9280; belt #f2c44e; eyes #734ba8; skin #f5c698 #c98863 #ffe2bf
#   bram hair #edd077 hi, #c99a44 main, #8f6528 shade; shirt #628f42 #3a5e29; apron #b57441 #7d4623; trousers #475978
#        #2b364d; eyes #5e8c3a
#   kid_* / elder_*  hair #8c5e42 #5a3828 #362018 (elders #edf0f7 #c8cdd8 #8e95a6); top #7ca8e0 #4a78b8 #2d4c7a;
#        accent (kid_boy cap + shirt, kid_girl bows, elder scarf/tie) #f29898 #d86464 #9c3a3a; lower #5a5248 #38322c;
#        elder glasses #c8a658; kid_boy collar / elder_m collar #f2ede4; eyes #3e5c76
TAN = {"#f5c698": "#d9a070", "#c98863": "#a8704a", "#ffe2bf": "#ecc090", "#592c22": "#4a2414"}
NO_BANDANA = {"#f28598": "H", "#c44f6b": "H", "#8a2944": "h"}  # head-row map values may be palette keys


def female(o, I, H, h, dress, apron=None, eye=None, belt=None, skin=None, bandana=None):
    """Colours for the mei body. dress = (light, mid, dark); apron = (light, shade) or None to keep white."""
    c = {"#2e1918": o, "#7d4f49": I, "#523030": H, "#361d22": h,
         "#f28598": dress[0], "#c44f6b": dress[1], "#8a2944": dress[2], "#5e1915": dress[3] if len(dress) > 3 else o}
    if apron:
        c.update({"#faf4e6": apron[0], "#d6ccb8": apron[1], "#9e9280": apron[1]})
    if eye:
        c["#734ba8"] = eye
    c["#f2c44e"] = belt or dress[0]
    c.update(skin or {})
    head = {k: {"H": H, "h": h}[v] for k, v in NO_BANDANA.items()} if bandana is None else dict(zip(NO_BANDANA, bandana))
    return c, head, {"o": o, "I": I, "H": H, "h": h}


def male(hair, shirt, apron=None, eye=None, trousers=None, skin=None):
    """Colours for the bram body. hair = (hi, main, shade); shirt = (light, dark)."""
    c = {"#edd077": hair[0], "#c99a44": hair[1], "#8f6528": hair[2], "#628f42": shirt[0], "#3a5e29": shirt[1]}
    if apron:
        c.update({"#b57441": apron[0], "#7d4623": apron[1]})
    if trousers:
        c.update({"#475978": trousers[0], "#2b364d": trousers[1]})
    if eye:
        c["#5e8c3a"] = eye
    c.update(skin or {})
    return c, {}, {"o": "#2e1918", "I": hair[0], "H": hair[1], "h": hair[2]}


def kid(hair, top, accent=None, lower=None, eye=None):
    """Colours for kid_boy / kid_girl. hair = (hi, main, shade); top/accent = (light, mid, dark)."""
    c = {"#8c5e42": hair[0], "#5a3828": hair[1], "#362018": hair[2],
         "#7ca8e0": top[0], "#4a78b8": top[1], "#2d4c7a": top[2]}
    if accent:
        c.update({"#f29898": accent[0], "#d86464": accent[1], "#9c3a3a": accent[2]})
    if lower:
        c.update({"#5a5248": lower[0], "#38322c": lower[1]})
    if eye:
        c["#3e5c76"] = eye
    return c, {}, {"o": "#1c1420", "I": hair[0], "H": hair[1], "h": hair[2]}


def elder(hair, top, accent, lower=None, glasses=None):
    """Colours for elder_m / elder_f. glasses=None removes the gold rims (painted over in skin)."""
    c = {"#edf0f7": hair[0], "#c8cdd8": hair[1], "#8e95a6": hair[2],
         "#7ca8e0": top[0], "#4a78b8": top[1], "#2d4c7a": top[2],
         "#f29898": accent[0], "#d86464": accent[1], "#9c3a3a": accent[2],
         "#c8a658": glasses or "#f7d0b2"}
    if lower:
        c.update({"#5a5248": lower[0], "#38322c": lower[1]})
    return c, {}, {"o": "#1c1420", "I": hair[0], "H": hair[1], "h": hair[2]}


# Shapes. Hair keys o/I/H/h come from the villager's hair; the rest from its extra palette.
BUN = [".oooo.", "oIHHho", "oHHhho"]  # on top of the head, behind
BUN_SIDE = [".ooo.", "oIHho", "oHhho", ".oho."]
PONYTAIL_SIDE = [".oo..", "oHHo.", "oHIHo", ".oHHo", ".oHho", "..oHo", "..oho", "...o."]
BRAID = [".o.", "oHo", "ohH", "oHo", "ohH", "oHo", ".k."]  # front view, over the shoulder
KID_BRAID = [".o", "oH", "oh", "oH", "oh", "oH", ".k"]
GLASSES = ["gggg..gggg", "g..gggg..g", "g..g..g..g", "gggg..gggg"]  # front, x 7..16
GLASSES_SIDE = ["...gggg", "gggg..g", "...g..g", "...gggg"]  # facing right, x 10..16
MUSTACHE = ["mmmmmm", "m....m"]
BEARD = ["d............d", "bd..........db", "bbd.bbbbbb.dbb", ".bbbbBBbbbbbb.", "..dbbbbbbbbd..", "....dbbbbd...."]
BEARD_SIDE = ["d.......", "bd......", "bbbbbbb.", ".bbbBbbd", "..dbbbd."]
SCARF = ["ssssssss", ".sSSSSs.", "...ss...", "...s...."]
SCARF_SIDE = ["sssss", ".sSs.", "..s.."]
HEADBAND = ["RRRRRRRRRRRRRRRR", "rrrrrrrrrrrrrrrr"]
HEADBAND_SIDE = ["RRRRRRRRRRRRRR", "rrrrrrrrrrrrrr"]
HEADBAND_TAILS = ["rr", "r.", "rr"]
TIE = ["tt", "tt", "Tt"]
FLOWER3 = [".F.", "FyF", ".F."]

LONG = [(POPPY_DOWN_LOCK, 2, 11, "m")]
LONG_SIDE = [(POPPY_SIDE_HAIR, 2, 10)]
SHINE = [(HAIR_PART, 6, 3)]
SHINE_ONLY = [([r.replace("h", ".") for r in HAIR_PART], 6, 3)]
SPECS = {
    # ---- women on the mei body (top = 3 in the idle frame)
    "iris": ("mei", female("#7a5418", "#ffe9a8", "#f2c85a", "#c99a3a", ("#7fd0c4", "#3e9c90", "#2a6e66"), eye="#3e9c5a",
                           bandana=("#ffffff", "#dff2ef", "#46a89c")),  # nurse's cap
             LONG + SHINE, LONG_SIDE, [], {}),
    "lilah": ("mei", female("#4a1a10", "#e08a5a", "#b5532e", "#7a3018", ("#f2b84e", "#d18f2a", "#9a6418"), eye="#4f9a4a"),
              [(BUN, 9, -3, "b")] + SHINE_ONLY, [(BUN_SIDE, 4, -2, "b")], [], {}),
    "hana": ("mei", female("#4a1a10", "#f0905a", "#d0602e", "#9a3a1c", ("#8fbf6a", "#5e9a46", "#3e6e2e"), eye="#4f9a4a"),
             [(BUN, 9, -3, "b")] + SHINE_ONLY, [(BUN_SIDE, 4, -2, "b")], [], {}),
    "marta": ("mei", female("#3a1608", "#c9764a", "#9a4a28", "#6a2c14", ("#e86a9a", "#c23e72", "#8a2450"), eye="#7a4a2a"),
              SHINE_ONLY, [(PONYTAIL_SIDE, 0, 2, "b")], [], {}),
    "manna": ("mei", female("#3a1830", "#b87aa0", "#8a4a70", "#5e2c4c", ("#a678c8", "#7a4aa0", "#523070"), eye="#9a4a7a"),
              LONG + SHINE_ONLY, LONG_SIDE, [], {}),
    "willa": ("mei", female("#4a3060", "#efe4fa", "#c4a8e6", "#9a7ec4", ("#d8c46a", "#a89a3e", "#6e6622"),
                            apron=("#f2ead0", "#d4c8a4"), eye="#5e9a4a"),
              [(BRAID, 4, 12, "m"), (FLOWER, 15, 1)] + SHINE_ONLY, [(BRAID, 3, 11)], [(FLOWER, 11, 1)],
              {"k": "#c4a8e6", "F": "#f4eefc", "f": "#ffffff", "y": "#ffe36e"}),
    "marisol": ("mei", female("#1a0e08", "#6a4630", "#3e2618", "#2a180e", ("#f29a48", "#d8702a", "#9a4a18"),
                              apron=("#f5ecd8", "#d9ccb2"), eye="#6a3a1a", skin=TAN,
                              bandana=("#f5ecd8", "#d9ccb2", "#a8987a")),  # headscarf
                LONG, LONG_SIDE, [], {}),
    "sable": ("mei", female("#4a4a6a", "#ffffff", "#d8dce8", "#a8aec4", ("#8a7ad8", "#5e4eb0", "#3e3080"),
                            apron=("#eef0ff", "#c8c4e8"), eye="#8a6ad8", bandana=("#eef0ff", "#b8b0e8", "#8a80c8")),
              LONG + SHINE_ONLY, LONG_SIDE, [], {}),
    "freya": ("mei", female("#6a4a18", "#fff0b0", "#f0cc68", "#c89a3a", ("#6a6a72", "#4a4a52", "#2e2e36"),
                            apron=("#ece4d4", "#c8bea8"), eye="#7a5ac8", belt="#b82d38",
                            bandana=("#e8505a", "#b82d38", "#7a1820")),  # red bandana
              LONG + SHINE_ONLY, LONG_SIDE, [], {}),
    "clara": ("mei", female("#2b160f", "#8a5a40", "#5a3424", "#3e2218", ("#5da183", "#356e57", "#1e4535"),
                            apron=("#f0c678", "#d49b42"), eye="#6a4a2a"),
              [(BUN, 9, -3, "b"), (GLASSES, 7, 9)], [(BUN_SIDE, 4, -2, "b"), (GLASSES_SIDE, 10, 8)], [],
              {"g": "#c8a050"}),
    # ---- men on the bram body (top = 3 in the idle frame)
    "julian": ("bram", male(("#3a4466", "#262b3d", "#151824"), ("#f4f8f8", "#c8d4d4"), apron=("#e4ecec", "#8a9aa0"),
                            eye="#3a5a6a", trousers=("#3d464d", "#262c30")),  # white coat
               [(GLASSES, 7, 8), (TIE, 11, 14)], [(GLASSES_SIDE, 10, 8)], [], {"g": "#8a9aa8", "t": "#3e9c8f", "T": "#74cfc2"}),
    "theo": ("bram", male(("#a68056", "#785838", "#4a341e"), ("#7f9a50", "#5a7038"), eye="#6a4a2a"), [], [], [], {}),
    "kenji": ("bram", male(("#48444d", "#242226", "#141216"), ("#5a6070", "#3a404e"), apron=("#3a404e", "#2a2e38"),
                           eye="#2a2228", trousers=("#2e3036", "#1c1e22")),
              [(SCARF, 8, 14)], [(SCARF_SIDE, 12, 14)], [], {"s": "#a82e2e", "S": "#d84848"}),
    "toby": ("bram", male(("#8f6547", "#61412b", "#3b2416"), ("#f2e6cf", "#d9c7a7"), eye="#5a3a22"), [], [], [], {}),
    "duke": ("bram", male(("#5e403b", "#382522", "#211412"), ("#ad4b68", "#7d2942"), apron=("#7d2942", "#4f1627"),
                          eye="#4a2a22", trousers=("#3d3336", "#261f21")),  # burgundy waistcoat
             [(MUSTACHE, 9, 12)], [(["mmmm"], 15, 12)], [], {"m": "#3c2724"}),
    "oden": ("bram", male(("#5e4c48", "#3a3030", "#241c1c"), ("#c0463a", "#7d2a22"), eye="#4a2a1a", skin=TAN), [], [], [], {}),
    "rowan": ("bram", male(("#e0905a", "#b8642e", "#7a3c18"), ("#5e9a46", "#3e6e2e"), eye="#4f8a3a"),
              [(SCARF, 8, 14)], [(SCARF_SIDE, 12, 14)], [], {"s": "#e8b43a", "S": "#ffd86a"}),
    "kai": ("bram", male(("#3a4a7a", "#222c4e", "#141a30"), ("#3ea8a0", "#24706a"), eye="#4a2a1a", skin=TAN),
            [(HEADBAND, 4, 5)], [(HEADBAND_SIDE, 5, 5), (HEADBAND_TAILS, 3, 6)], [], {"r": "#c8482a", "R": "#f07a50"}),
    "garrick": ("bram", male(("#e8e8e8", "#b0b0b0", "#787878"), ("#a8583a", "#6e3420"), eye="#4a4a5a"),
                [(BEARD, 5, 11)], [(BEARD_SIDE, 11, 11)], [], {"b": "#c8c8c8", "B": "#eeeeee", "d": "#808080"}),
    # ---- elders
    "taro": ("elder_m", elder(("#ffffff", "#dcdde3", "#9fa4b3"), ("#86b889", "#5b8a5e", "#365938"),
                              ("#ebba7a", "#e07a2e", "#a34d1a"), glasses="#8a5a2a"), [], [], [], {}),  # orange scarf
    "arthur": ("elder_m", elder(("#f0f3fa", "#cfd4de", "#8d93a1"), ("#9c7a5c", "#6e523a", "#473322"),
                                ("#ebca73", "#c99b3b", "#87651e"), glasses="#8a6222"), [], [], [],
               {}, {"#edf0f7": "#ffe6d0", "#c8cdd8": "#f7d0b2"}),  # bald on top
    "eleanor": ("elder_f", elder(("#ffffff", "#ded6c8", "#a69c8e"), ("#e08ca8", "#b85a78", "#7a324a"),
                                 ("#faf4e8", "#e8dcc8", "#b09f84"), lower=("#6a4252", "#4a2c38")),
                [(BUN, 9, -3, "b")], [(BUN_SIDE, 4, -2, "b")], [], {}),
    "evelyn": ("elder_f", elder(("#f4f5f8", "#d0d3da", "#9a9fab"), ("#72b0b0", "#457d7d", "#284f4f"),
                                ("#c8e4e0", "#8fc4bc", "#4f8a82"), lower=("#4f5a5a", "#303838")),
               [(BUN, 9, -3, "b")], [(BUN_SIDE, 4, -2, "b")], [], {}),
    "agnes": ("elder_f", elder(("#f5f2fc", "#d8d0ea", "#9b94b0"), ("#82ab82", "#557a55", "#344f34"),
                               ("#d8cdf2", "#b9a6e0", "#8a74c0"), lower=("#4a504a", "#2a2e2a")),  # lilac shawl
              [(BUN, 9, -3, "b")], [(BUN_SIDE, 4, -2, "b")], [], {}),
    # ---- children
    "leo": ("kid_boy", kid(("#f5a25a", "#e07a2e", "#a34d1a"), ("#5f9ac0", "#3e7fa6", "#2a5878"),
                           ("#f7cf6a", "#e0a938", "#9e721b"), eye="#2e8a7a"), [], [], [],
            {}, {"#f29898": "#6fd0db", "#d86464": "#3e9ca6", "#9c3a3a": "#25666e"}),  # teal cap
    "pippin": ("kid_boy", kid(("#e8c070", "#c99f63", "#8a6a30"), ("#83cc80", "#579e54", "#366934"),
                              ("#fa9d89", "#e07058", "#9e4430")), [], [], [],
               {}, {"#f29898": "#83cc80", "#d86464": "#579e54", "#9c3a3a": "#366934"}),  # green cap
    "sammy": ("kid_boy", kid(("#f2c870", "#d8a040", "#9a6a20"), ("#5a70b0", "#3c4f8a", "#24305a"),
                             ("#ffffff", "#f4f4f0", "#c8c8c0"), eye="#3a6ab0"), [], [], [],
              {}, {"#f29898": "#5a70b0", "#d86464": "#3c4f8a", "#9c3a3a": "#24305a"}),  # navy sailor cap
    "lily": ("kid_girl", kid(("#ab7b52", "#7d5535", "#4f341e"), ("#c8aef0", "#9a7ad0", "#6a4ea0"),
                             ("#e8d8ff", "#b89ae0", "#8a6ac0"), eye="#6a4ea0"),
             [(KID_BRAID, 2, 5, "mb")], [(KID_BRAID, 2, 5, "b")], [], {"k": "#b89ae0"}),
    "rosie": ("kid_girl", kid(("#66483e", "#3b2822", "#241612"), ("#eb7575", "#c44545", "#852626"),
                              ("#ffe07d", "#ebba3f", "#ab801d"), lower=("#c44545", "#852626"), eye="#8a3030"),
              [(FLOWER3, 16, 1)], [(PONYTAIL_SIDE, 0, 1, "b")], [(FLOWER3, 5, 1)],
              {"F": "#ff9ec8", "y": "#ffe36e"}, {"#f29898": "#66483e", "#d86464": "#3b2822", "#9c3a3a": "#241612"}),
}
BASES = {"mei": ("npcs", "mei"), "bram": ("npcs", "bram"), "kid_boy": ("villagers_extra", "kid_boy"),
         "kid_girl": ("villagers_extra", "kid_girl"), "elder_m": ("villagers_extra", "elder_m"),
         "elder_f": ("villagers_extra", "elder_f")}
HEAD_ROWS = {"mei": 9, "bram": 9, "kid_boy": 5, "kid_girl": 5, "elder_m": 5, "elder_f": 5}
FALLBACK = {"down-walk-a": "down-idle-a", "down-walk-b": "down-idle-b", "right-idle": "right-walk-a"}  # 7-frame bodies


def from_spec(base, colors_head_hair, down, side, left, extra, head_override=None):
    colors, head, hair = colors_head_hair
    pal = {**hair, **extra}
    head = {k: pal.get(v, v) for k, v in {**head, **(head_override or {})}.items()}

    def ops(frame, todo, front):
        top = frame.getbbox()[1]
        for rows, x, dy, *flags in todo:
            flags = flags[0] if flags else ""
            paint(frame, rows, x, top + dy, pal, behind="b" in flags)
            if front and "m" in flags:
                paint(frame, [r[::-1] for r in rows], W - x - len(rows[0]), top + dy, pal, behind="b" in flags)

    def painter(frame, name):
        swap(frame, colors, head, frame.getbbox()[1] + HEAD_ROWS[base])
        ops(frame, down if name.startswith("down") else side, name.startswith("down"))

    return base, painter, lambda frame: ops(frame, left, False)


# prefix: (base body, per-frame painter, extra painter for left frames)
VILLAGERS = {"poppy": ("mei", poppy, poppy_left), "mei2": ("mei", mei, mei_left)}
VILLAGERS.update({vid: from_spec(*spec) for vid, spec in SPECS.items()})


def base_frame(sheets, base, name):
    sheet, prefix = BASES[base]
    img, frames = sheets[sheet]
    f = frames.get(f"{prefix}-{name}") or frames[f"{prefix}-{FALLBACK[name]}"]
    return img.crop((f["x"], f["y"], f["x"] + W, f["y"] + H))


def build_row(sheets, base, painter, left_painter):
    frames = {}
    for name in ORDER:
        if name.startswith("left"):
            continue
        f = base_frame(sheets, base, name)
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
    extra = json.loads((src_dir / "expansion" / "expansion_catalog.json").read_text(encoding="utf-8"))["sheets"]
    sheets = {"npcs": (base, frames),
              "villagers_extra": (Image.open(src_dir / "expansion" / "villagers_extra.png").convert("RGBA"),
                                  extra["villagers_extra"]["frames"])}

    for r, (prefix, (base_body, painter, left_painter)) in enumerate(VILLAGERS.items(), start=BASE_ROWS):
        for c, img in enumerate(build_row(sheets, base_body, painter, left_painter)):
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
