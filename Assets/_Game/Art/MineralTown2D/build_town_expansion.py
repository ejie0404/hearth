r"""Generate MineralTown2D expansion pixel-art sprite sheets and catalog JSON.

Code-drawn 16-bit SNES/GBA Harvest Moon: Friends of Mineral Town style sprites:
- buildings_exp.png (20 variable-size building sprites with exact 16x22 doorways)
- props_exp.png     (14 props including animated 64x64 grand plaza fountain)
- villagers_extra.png (7 chibi 24x32 villager archetypes x 7 frames = 49 cells,
                       strictly adhering to the shared recolor palette)
- expansion_catalog.json

Outputs are written to both:
- D:\Farm Game V2\MineralTown2D\assets\expansion\
- D:\Farm Game V2\Assets\_Game\Art\MineralTown2D\unity\expansion\
"""
from __future__ import annotations

import json
import math
from pathlib import Path
from PIL import Image

OUTLINE = "#1c1420"

OUT_DIRS = [
    Path(r"D:\Farm Game V2\MineralTown2D\assets\expansion"),
    Path(r"D:\Farm Game V2\Assets\_Game\Art\MineralTown2D\unity\expansion"),
]


def hex_rgba(h: str) -> tuple[int, int, int, int]:
    h = h.lstrip("#")
    if len(h) == 6:
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
    if len(h) == 8:
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), int(h[6:8], 16))
    raise ValueError(f"Bad hex color: {h}")


class Canvas:
    """Crisp integer pixel buffer with RGBA hex helpers and auto-outline."""

    def __init__(self, w: int, h: int) -> None:
        self.w = w
        self.h = h
        self.grid: list[list[tuple[int, int, int, int] | None]] = [
            [None for _ in range(w)] for _ in range(h)
        ]

    def px(self, x: int, y: int, col: str | tuple[int, int, int, int] | None) -> None:
        if 0 <= x < self.w and 0 <= y < self.h:
            self.grid[y][x] = hex_rgba(col) if isinstance(col, str) else col

    def get(self, x: int, y: int) -> tuple[int, int, int, int] | None:
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.grid[y][x]
        return None

    def rect(self, x0: int, y0: int, w: int, h: int, col: str) -> None:
        c = hex_rgba(col)
        for y in range(max(0, y0), min(self.h, y0 + h)):
            for x in range(max(0, x0), min(self.w, x0 + w)):
                self.grid[y][x] = c

    def hline(self, x0: int, x1: int, y: int, col: str) -> None:
        if x1 < x0:
            x0, x1 = x1, x0
        self.rect(x0, y, x1 - x0 + 1, 1, col)

    def vline(self, x: int, y0: int, y1: int, col: str) -> None:
        if y1 < y0:
            y0, y1 = y1, y0
        self.rect(x, y0, 1, y1 - y0 + 1, col)

    def ellipse(self, cx: float, cy: float, rx: float, ry: float, col: str) -> None:
        c = hex_rgba(col)
        for y in range(self.h):
            for x in range(self.w):
                dx = (x + 0.5 - cx) / rx
                dy = (y + 0.5 - cy) / ry
                if dx * dx + dy * dy <= 1.0:
                    self.grid[y][x] = c

    def circle(self, cx: float, cy: float, r: float, col: str) -> None:
        self.ellipse(cx, cy, r, r, col)

    def outline(self, col: str = OUTLINE, skip_bottom_row: bool = False) -> None:
        """Add 1px dark outline to transparent pixels 4-adjacent to opaque pixels."""
        oc = hex_rgba(col)
        to_mark: list[tuple[int, int]] = []
        for y in range(self.h):
            if skip_bottom_row and y == self.h - 1:
                continue
            for x in range(self.w):
                if self.grid[y][x] is not None:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < self.w and 0 <= ny < self.h:
                        if self.grid[ny][nx] is not None:
                            to_mark.append((x, y))
                            break
        for x, y in to_mark:
            self.grid[y][x] = oc

    def flip_x(self) -> "Canvas":
        out = Canvas(self.w, self.h)
        for y in range(self.h):
            for x in range(self.w):
                out.grid[y][self.w - 1 - x] = self.grid[y][x]
        return out

    def to_image(self) -> Image.Image:
        img = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        pix = img.load()
        for y in range(self.h):
            for x in range(self.w):
                v = self.grid[y][x]
                if v is not None:
                    pix[x, y] = v
        return img


# ---------------------------------------------------------------------------
# Shared Building Palette & Architectural Helpers
# ---------------------------------------------------------------------------

ROOF_THEMES = {
    "terracotta": ("#f28352", "#d45335", "#9e3124", "#661c19"),
    "terracotta_night": ("#8f545c", "#6c3947", "#4c2435", "#321828"),
    "barn_red": ("#e85a4a", "#c4382c", "#8c221d", "#5c1414"),
    "slate": ("#70798c", "#4d5466", "#353a47", "#242730"),
    "teal": ("#6dc4b0", "#459c8b", "#2d6e64", "#1d4a44"),
    "royal_blue": ("#6890e0", "#4065b5", "#294485", "#1c2d5c"),
    "thatch": ("#ebd078", "#cca34b", "#96702d", "#63461a"),
    "moss_wood": ("#8cb564", "#638a42", "#42612b", "#2c401d"),
    "navy": ("#5c78ad", "#3b5485", "#25375c", "#18233d"),
    "indigo": ("#6a6cc4", "#464794", "#2d2d66", "#1d1d47"),
    "copper": ("#e08e5c", "#b86239", "#823f22", "#542715"),
}

WALL_THEMES = {
    "cream": ("#faf2de", "#ded0b4", "#b09e7e"),
    "cream_night": ("#9c9496", "#78727a", "#56525c"),
    "red_wood": ("#cf4838", "#a32e24", "#701b18"),
    "warm_wood": ("#c98a52", "#9e6234", "#6b3e1f"),
    "cedar_log": ("#b8733d", "#8a4f25", "#5c3116"),
    "honey_brick": ("#f0ba78", "#cf914e", "#996432"),
    "driftwood": ("#b8c2c7", "#8d99a1", "#647078"),
    "plum_wood": ("#b86e88", "#8c4a64", "#5c2e42"),
    "ochre": ("#f5d06e", "#d4a442", "#9e7326"),
    "limestone": ("#f2efe6", "#d4cfc2", "#9e988c"),
    "cobble": ("#b5bac9", "#838a9c", "#596070"),
}


def shingle_color(x: int, y: int, hi: str, mid: str, lo: str, deep: str, y0: int, y1: int) -> str:
    row = (y - y0) // 3
    sx = (x + (row % 2) * 2) % 4
    sy = (y - y0) % 3
    if y >= y1 - 2:
        return deep
    if sy == 2:
        return lo if sx in (0, 1) else deep
    if sy == 0:
        return hi if sx == 1 else mid
    return hi if (x % 9 == 0 and sy == 1) else mid


def draw_shingled_gable_roof(
    c: Canvas,
    x0: int,
    x1: int,
    y_top: int,
    y_eave: int,
    theme: str,
    overhang_top: int = 8,
) -> None:
    hi, mid, lo, deep = ROOF_THEMES[theme]
    cx = (x0 + x1) // 2
    half_full = (x1 - x0) // 2
    for y in range(y_top, y_eave + 1):
        t = (y - y_top) / max(1, y_eave - y_top)
        hw = int(round(overhang_top + t * (half_full - overhang_top)))
        lx = max(x0, cx - hw)
        rx = min(x1, cx + hw)
        for x in range(lx, rx + 1):
            if x <= lx + 1:
                c.px(x, y, hi)
            elif x >= rx - 1:
                c.px(x, y, deep)
            elif y == y_top:
                c.px(x, y, hi)
            elif y == y_eave:
                c.px(x, y, deep)
            else:
                c.px(x, y, shingle_color(x, y, hi, mid, lo, deep, y_top, y_eave))
        c.px(lx, y, OUTLINE)
        c.px(rx, y, OUTLINE)
    c.hline(x0, x1, y_eave, OUTLINE)
    # Ridge cap
    c.hline(cx - overhang_top, cx + overhang_top, y_top, hi)
    c.hline(cx - overhang_top, cx + overhang_top, y_top - 1, OUTLINE)


def draw_hip_roof(c: Canvas, x0: int, x1: int, y_top: int, y_eave: int, theme: str, inset: int = 12) -> None:
    hi, mid, lo, deep = ROOF_THEMES[theme]
    for y in range(y_top, y_eave + 1):
        t = (y - y_top) / max(1, y_eave - y_top)
        cur_in = int(round((1.0 - t) * inset))
        lx = x0 + cur_in
        rx = x1 - cur_in
        for x in range(lx, rx + 1):
            if x == lx or x == rx or y == y_eave:
                c.px(x, y, OUTLINE)
            elif x == lx + 1:
                c.px(x, y, hi)
            elif x == rx - 1:
                c.px(x, y, deep)
            else:
                c.px(x, y, shingle_color(x, y, hi, mid, lo, deep, y_top, y_eave))
    c.hline(x0 + inset, x1 - inset, y_top, OUTLINE)
    c.hline(x0 + inset + 1, x1 - inset - 1, y_top + 1, hi)


def draw_wall_body(
    c: Canvas,
    x0: int,
    y0: int,
    w: int,
    h: int,
    wall_theme: str,
    style: str = "plaster",
    stone_base_h: int = 5,
    night: bool = False,
    mid_beam: bool = True,
) -> None:
    lt, mid, dk = WALL_THEMES[wall_theme]
    c.rect(x0, y0, w, h, lt)
    # Right side depth shadow
    shade_w = max(8, w // 5)
    c.rect(x0 + w - shade_w, y0, shade_w, h, mid)
    # Eave shadow strip
    c.rect(x0, y0, w, 2, dk)
    c.rect(x0, y0 + 2, w, 1, mid)

    if style == "clapboard":
        for y in range(y0 + 4, y0 + h - stone_base_h, 4):
            c.hline(x0 + 2, x0 + w - 3, y, mid)
            c.hline(x0 + w - shade_w, x0 + w - 3, y, dk)
    elif style == "logs":
        for y in range(y0 + 3, y0 + h - stone_base_h, 4):
            c.hline(x0 + 1, x0 + w - 2, y, dk)
            c.hline(x0 + 2, x0 + w - 3, y + 1, lt)
        # protruding log ends
        for y in range(y0 + 3, y0 + h - stone_base_h, 4):
            c.rect(x0 - 1, y + 1, 2, 2, dk)
            c.rect(x0 + w - 1, y + 1, 2, 2, dk)
    elif style == "brick":
        for y in range(y0 + 4, y0 + h - stone_base_h, 4):
            off = 0 if ((y // 4) % 2 == 0) else 3
            c.hline(x0 + 2, x0 + w - 3, y, mid)
            for x in range(x0 + 3 + off, x0 + w - 3, 6):
                c.vline(x, y + 1, min(y + 3, y0 + h - stone_base_h - 1), mid)
    elif style == "timber":
        # Vertical dark timber posts
        for tx in (x0 + 1, x0 + w - 4, x0 + w // 3, x0 + (2 * w) // 3):
            c.rect(tx, y0 + 2, 3, h - stone_base_h - 2, "#6b3e1f" if not night else "#40261b")
            c.vline(tx, y0 + 2, y0 + h - stone_base_h - 1, "#9e6234" if not night else "#573624")
        if mid_beam:
            c.hline(x0 + 2, x0 + w - 3, y0 + h // 2 - 2, "#6b3e1f" if not night else "#40261b")

    # Stone foundation base
    if stone_base_h > 0:
        sy = y0 + h - stone_base_h
        s_lt = "#838a9c" if night else "#b5bac9"
        s_md = "#596070" if night else "#838a9c"
        s_dk = "#383d4a" if night else "#555c6e"
        c.rect(x0, sy, w, stone_base_h, s_md)
        c.hline(x0, x0 + w - 1, sy, s_lt)
        for sx in range(x0 + 2, x0 + w - 3, 6):
            c.vline(sx, sy + 1, sy + stone_base_h - 2, s_dk)
            c.px(sx + 2, sy + 2, s_lt)
        c.hline(x0, x0 + w - 1, y0 + h - 1, OUTLINE)

    # Side borders
    c.vline(x0, y0, y0 + h - 1, OUTLINE)
    c.vline(x0 + w - 1, y0, y0 + h - 1, OUTLINE)


def draw_door_16x22(
    c: Canvas,
    dx: int,
    h_total: int,
    door_style: str = "oak",
    lit: bool = False,
) -> None:
    """Draw exact 16x22 doorway flush at bottom (x: dx..dx+15, y: h_total-22..h_total-1)."""
    dy = h_total - 22
    # Frame colors
    if door_style == "iron":
        f_dk, f_md, f_lt = "#353a47", "#596070", "#8d99a1"
        d_dk, d_md, d_lt = "#402418", "#6b3e23", "#945b36"
    elif door_style == "double_oak":
        f_dk, f_md, f_lt = "#542c17", "#8c4f26", "#bf7e45"
        d_dk, d_md, d_lt = "#472312", "#78411f", "#ad6a38"
    elif door_style == "white_trim":
        f_dk, f_md, f_lt = "#8a857c", "#d4cfc2", "#faf6ec"
        d_dk, d_md, d_lt = "#3b6b63", "#589c8f", "#7ec4b5"
    else:
        f_dk, f_md, f_lt = "#472514", "#7d4521", "#b5703c"
        d_dk, d_md, d_lt = "#5c3018", "#8f5129", "#c27a46"

    # Outer 16x22 archway frame
    c.rect(dx, dy, 16, 22, OUTLINE)
    c.rect(dx + 1, dy + 1, 14, 19, f_md)
    c.vline(dx + 1, dy + 2, dy + 19, f_lt)
    c.vline(dx + 14, dy + 2, dy + 19, f_dk)
    c.hline(dx + 2, dx + 13, dy + 1, f_lt)
    # Round off top arch corners
    c.px(dx, dy, f_dk)
    c.px(dx + 15, dy, f_dk)
    c.px(dx, dy, OUTLINE)
    c.px(dx + 15, dy, OUTLINE)

    # Inner door leaf (10x16 at dx+3..dx+12, dy+3..dy+18)
    c.rect(dx + 3, dy + 3, 10, 16, d_md)
    c.vline(dx + 3, dy + 3, dy + 18, d_lt)
    c.vline(dx + 12, dy + 3, dy + 18, d_dk)
    c.hline(dx + 3, dx + 12, dy + 3, d_dk)

    if door_style == "double_oak":
        c.vline(dx + 7, dy + 3, dy + 18, OUTLINE)
        c.vline(dx + 8, dy + 3, dy + 18, d_lt)
        # Panels
        c.rect(dx + 4, dy + 5, 2, 5, d_dk)
        c.rect(dx + 10, dy + 5, 2, 5, d_dk)
        c.rect(dx + 4, dy + 12, 2, 5, d_dk)
        c.rect(dx + 10, dy + 12, 2, 5, d_dk)
        # Brass handles
        c.px(dx + 6, dy + 11, "#f7d459")
        c.px(dx + 9, dy + 11, "#f7d459")
    elif door_style == "iron":
        # Iron cross straps & studs
        c.hline(dx + 3, dx + 12, dy + 7, f_dk)
        c.hline(dx + 3, dx + 12, dy + 13, f_dk)
        c.px(dx + 4, dy + 7, f_lt)
        c.px(dx + 11, dy + 7, f_lt)
        c.px(dx + 4, dy + 13, f_lt)
        c.px(dx + 11, dy + 13, f_lt)
        c.rect(dx + 6, dy + 4, 4, 2, "#ff8b3d")
        c.px(dx + 10, dy + 11, "#d9dfe8")
    elif door_style == "barn":
        # White cross-brace barn door
        c.rect(dx + 3, dy + 3, 10, 16, "#b53428")
        c.rect(dx + 4, dy + 4, 8, 14, "#cf4838")
        c.hline(dx + 3, dx + 12, dy + 3, "#faf2de")
        c.hline(dx + 3, dx + 12, dy + 10, "#faf2de")
        for i in range(6):
            c.px(dx + 4 + i, dy + 4 + i, "#faf2de")
            c.px(dx + 11 - i, dy + 4 + i, "#faf2de")
            c.px(dx + 4 + i, dy + 12 + i, "#faf2de")
            c.px(dx + 11 - i, dy + 12 + i, "#faf2de")
    else:
        # Cozy cottage/shop transom window + plank grooves + brass knob
        win_hi = "#ffd966" if lit else "#d9f6ff"
        win_lo = "#f59f3b" if lit else "#6db8eb"
        c.rect(dx + 5, dy + 5, 6, 4, win_lo)
        c.rect(dx + 5, dy + 5, 3, 2, win_hi)
        c.vline(dx + 7, dy + 5, dy + 8, f_dk)
        c.vline(dx + 6, dy + 11, dy + 17, d_dk)
        c.vline(dx + 9, dy + 11, dy + 17, d_dk)
        c.px(dx + 11, dy + 12, "#fae05a")

    # Flush stone threshold / welcome step (y = h_total-3 .. h_total-1)
    c.rect(dx + 1, dy + 19, 14, 2, "#c8ccd6")
    c.hline(dx + 1, dx + 14, dy + 20, "#8d95a8")
    c.hline(dx, dx + 15, dy + 21, OUTLINE)


def draw_window(
    c: Canvas,
    wx: int,
    wy: int,
    w: int = 10,
    h: int = 10,
    lit: bool = False,
    shutter_col: tuple[str, str] | None = None,
    flowerbox: bool = False,
    arched: bool = False,
) -> None:
    if shutter_col:
        sl, sd = shutter_col
        c.rect(wx - 2, wy, 2, h, sl)
        c.vline(wx - 2, wy, wy + h - 1, OUTLINE)
        c.rect(wx + w, wy, 2, h, sd)
        c.vline(wx + w + 1, wy, wy + h - 1, OUTLINE)

    c.rect(wx, wy, w, h, OUTLINE)
    c.rect(wx + 1, wy + 1, w - 2, h - 2, "#bf7e45")
    g_hi = "#ffd966" if lit else "#d9f6ff"
    g_md = "#f5b842" if lit else "#6db8eb"
    g_dk = "#d47328" if lit else "#386ba3"
    c.rect(wx + 2, wy + 2, w - 4, h - 4, g_md)
    c.rect(wx + 2, wy + 2, max(2, (w - 4) // 2), max(2, (h - 4) // 2), g_hi)
    c.px(wx + w - 3, wy + h - 3, g_dk)
    # Mullions
    c.vline(wx + w // 2, wy + 2, wy + h - 3, "#6b3e1f")
    c.hline(wx + 2, wx + w - 3, wy + h // 2, "#6b3e1f")
    if arched:
        c.px(wx, wy, OUTLINE)
        c.px(wx + w - 1, wy, OUTLINE)

    if flowerbox:
        by = wy + h
        c.rect(wx - 1, by, w + 2, 4, OUTLINE)
        c.rect(wx, by + 1, w, 2, "#8c4f26")
        c.hline(wx, wx + w - 1, by, "#4f8c3a")
        for fx in range(wx + 1, wx + w - 1, 2):
            c.px(fx, by - 1, "#f26b8a" if (fx % 4 == 1) else "#fae05a")
            c.px(fx + 1, by, "#5eb042")


def draw_awning(c: Canvas, x0: int, y0: int, w: int, h: int, c1: str, c2: str, c1_dk: str, c2_dk: str) -> None:
    c.rect(x0 - 1, y0 - 1, w + 2, h + 2, OUTLINE)
    for x in range(x0, x0 + w):
        stripe = ((x - x0) // 4) % 2 == 0
        col = c1 if stripe else c2
        dk = c1_dk if stripe else c2_dk
        for y in range(y0, y0 + h - 1):
            c.px(x, y, col)
        # scalloped bottom fringe
        c.px(x, y0 + h - 1, dk)
        if (x - x0) % 4 in (1, 2):
            c.px(x, y0 + h, dk)
            c.px(x, y0 + h + 1, OUTLINE)


def draw_chimney(c: Canvas, cx: int, y0: int, w: int, h: int, stone: bool = True, ember: bool = False) -> None:
    c.rect(cx, y0, w, h, OUTLINE)
    lt, md, dk = ("#b5bac9", "#7d8499", "#50566b") if stone else ("#cf5d42", "#9e3b28", "#692017")
    c.rect(cx + 1, y0 + 1, w - 2, h - 2, md)
    c.vline(cx + 1, y0 + 1, y0 + h - 2, lt)
    c.vline(cx + w - 2, y0 + 1, y0 + h - 2, dk)
    for y in range(y0 + 3, y0 + h - 2, 3):
        c.hline(cx + 1, cx + w - 2, y, dk)
    # Chimney cap
    c.rect(cx - 1, y0, w + 2, 3, OUTLINE)
    c.rect(cx, y0 + 1, w, 1, lt)
    if ember:
        c.rect(cx + 2, y0 - 2, w - 4, 2, "#ff9f38")
        c.px(cx + w // 2, y0 - 3, "#ffe066")
        c.px(cx + 1, y0 - 4, "#9ea6b8")
        c.px(cx + 3, y0 - 6, "#c8cdd8")


def draw_floor_belt(c: Canvas, x0: int, w: int, y: int, style: str = "timber") -> None:
    """Draw a 4px horizontal floor division belt separating 2F and 1F stories."""
    if style == "stone":
        lt, md, dk = "#f2efe6", "#d4cfc2", "#9e988c"
    else:
        lt, md, dk = "#9e6234", "#6b3e1f", "#472514"
    c.hline(x0, x0 + w - 1, y, lt)
    c.hline(x0, x0 + w - 1, y + 1, md)
    c.hline(x0, x0 + w - 1, y + 2, dk)
    c.hline(x0, x0 + w - 1, y + 3, OUTLINE)
    for jx in range(x0 + 6, x0 + w - 4, 12):
        c.px(jx, y + 1, lt if style == "timber" else dk)


# ---------------------------------------------------------------------------
# 1. Buildings (20 frames)
# ---------------------------------------------------------------------------

def build_buildings() -> dict[str, tuple[Image.Image, int]]:
    out: dict[str, tuple[Image.Image, int]] = {}

    # 1 & 2: farmhouse (96x80, door at 48..64) & farmhouse-night
    for night in (False, True):
        key = "farmhouse-night" if night else "farmhouse"
        c = Canvas(96, 80)
        draw_chimney(c, 16, 4, 10, 20, stone=False)
        draw_wall_body(c, 6, 36, 84, 43, "cream_night" if night else "cream", "timber", 6, night=night)
        draw_shingled_gable_roof(c, 3, 92, 8, 37, "terracotta_night" if night else "terracotta", 14)
        # Front attic gable dormer above porch
        for y in range(14, 30):
            hw = int((y - 14) * 0.85) + 2
            c.hline(56 - hw, 56 + hw, y, "#9c9496" if night else "#faf2de")
            c.px(56 - hw, y, "#6c3947" if night else "#d45335")
            c.px(56 + hw, y, OUTLINE)
        draw_window(c, 52, 21, 8, 7, lit=night)
        # Porch awning over left side & door
        draw_awning(c, 42, 46, 28, 6, "#d45335", "#faf2de", "#9e3124", "#b09e7e")
        # Windows with flowerboxes
        draw_window(c, 14, 46, 12, 11, lit=night, shutter_col=("#8c4f26", "#542c17"), flowerbox=True)
        draw_window(c, 72, 46, 12, 11, lit=night, shutter_col=("#8c4f26", "#542c17"), flowerbox=True)
        draw_door_16x22(c, 48, 80, "oak", lit=night)
        c.outline(skip_bottom_row=True)
        out[key] = (c.to_image(), 48)

    # 3: barn (96x80, door at 48..64)
    c = Canvas(96, 80)
    draw_wall_body(c, 6, 38, 84, 41, "red_wood", "clapboard", 7)
    # Gambrel roof (two-slope barn silhouette)
    hi, mid, lo, deep = ROOF_THEMES["slate"]
    for y in range(8, 39):
        if y < 18:
            hw = 10 + int((y - 8) * 2.2)
        else:
            hw = 32 + int((y - 18) * 0.65)
        lx, rx = max(3, 48 - hw), min(92, 48 + hw)
        for x in range(lx, rx + 1):
            c.px(x, y, hi if x <= lx + 1 else (deep if x >= rx - 1 else shingle_color(x, y, hi, mid, lo, deep, 8, 39)))
        c.px(lx, y, OUTLINE)
        c.px(rx, y, OUTLINE)
    c.hline(3, 92, 39, OUTLINE)
    # White hayloft double doors centered on upper gable
    c.rect(40, 21, 16, 14, OUTLINE)
    c.rect(41, 22, 14, 12, "#faf2de")
    c.rect(42, 23, 12, 10, "#9e6234")
    c.vline(47, 23, 32, "#faf2de")
    for i in range(5):
        c.px(42 + i, 23 + i, "#faf2de")
        c.px(53 - i, 23 + i, "#faf2de")
    # Barn side windows
    draw_window(c, 15, 48, 12, 10, lit=False, shutter_col=("#faf2de", "#ded0b4"))
    draw_window(c, 70, 48, 12, 10, lit=False, shutter_col=("#faf2de", "#ded0b4"))
    # Silo-stone pillar on left
    c.rect(8, 40, 5, 38, "#838a9c")
    c.vline(8, 40, 77, "#b5bac9")
    draw_door_16x22(c, 48, 80, "barn")
    c.outline(skip_bottom_row=True)
    out["barn"] = (c.to_image(), 48)

    # 4: coop (80x64, door at 32..48)
    c = Canvas(80, 64)
    draw_wall_body(c, 6, 30, 68, 33, "warm_wood", "clapboard", 4)
    draw_shingled_gable_roof(c, 3, 76, 8, 31, "barn_red", 10)
    # Cute hen emblem plaque on gable
    c.rect(34, 17, 12, 9, OUTLINE)
    c.rect(35, 18, 10, 7, "#faf2de")
    c.rect(38, 20, 4, 3, "#e85a4a")
    c.px(42, 20, "#fae05a")
    # Nest box side window
    draw_window(c, 12, 38, 12, 9, lit=False, flowerbox=False)
    c.rect(54, 41, 14, 10, OUTLINE)
    c.rect(55, 42, 12, 8, "#6b3e1f")
    c.rect(56, 44, 10, 5, "#f5d06e")  # golden straw
    c.px(59, 44, "#fffaf0")
    c.px(62, 44, "#fffaf0")
    draw_door_16x22(c, 32, 64, "oak")
    c.outline(skip_bottom_row=True)
    out["coop"] = (c.to_image(), 32)

    # 5: grocery (96x104, 2-story, door at 48..64)
    c = Canvas(96, 104)
    # 2F cream clapboard apartment above, 1F warm brick/cream store below
    draw_wall_body(c, 6, 34, 84, 24, "cream", "clapboard", 0)
    draw_wall_body(c, 6, 58, 84, 45, "cream", "brick", 6)
    draw_hip_roof(c, 3, 92, 8, 34, "teal", 14)
    # Vegetable signboard on roof peak
    c.rect(34, 19, 28, 11, OUTLINE)
    c.rect(35, 20, 26, 9, "#6b3e1f")
    c.rect(37, 22, 22, 5, "#faf2de")
    c.rect(40, 23, 4, 3, "#e84a3c")  # tomato
    c.px(41, 22, "#5eb042")
    c.rect(47, 23, 4, 3, "#f59f3b")  # carrot
    c.px(51, 23, "#5eb042")
    c.rect(54, 23, 3, 3, "#9c62cc")  # turnip
    # 2F apartment windows & flowerboxes
    draw_window(c, 15, 39, 12, 10, lit=True, shutter_col=("#459c8b", "#2d6e64"), flowerbox=True)
    draw_window(c, 42, 39, 12, 10, lit=True, shutter_col=("#459c8b", "#2d6e64"), flowerbox=True)
    draw_window(c, 69, 39, 12, 10, lit=True, shutter_col=("#459c8b", "#2d6e64"), flowerbox=True)
    # Horizontal timber floor belt separating 2F & 1F
    draw_floor_belt(c, 6, 84, 56, "timber")
    # Emerald & cream striped awning across 1F shopfront
    draw_awning(c, 10, 61, 76, 7, "#459c8b", "#faf2de", "#2d6e64", "#b09e7e")
    # 1F crate display window on left
    draw_window(c, 14, 72, 24, 13, lit=True)
    c.rect(12, 87, 13, 10, OUTLINE)
    c.rect(13, 88, 11, 8, "#9e6234")
    c.px(15, 88, "#e84a3c")
    c.px(18, 88, "#5eb042")
    c.px(21, 88, "#fae05a")
    draw_window(c, 70, 72, 14, 12, lit=True)
    draw_door_16x22(c, 48, 104, "oak", lit=True)
    c.outline(skip_bottom_row=True)
    out["grocery"] = (c.to_image(), 48)

    # 6: smithy (96x84, door at 48..64, with lower-left cellar bulkhead)
    c = Canvas(96, 84)
    draw_chimney(c, 70, 5, 16, 37, stone=True, ember=True)
    draw_wall_body(c, 6, 40, 84, 43, "cobble", "brick", 8)
    draw_shingled_gable_roof(c, 3, 92, 12, 40, "slate", 12)
    # Anvil emblem sign above door
    c.rect(46, 25, 20, 12, OUTLINE)
    c.rect(47, 26, 18, 10, "#4d5466")
    c.rect(50, 29, 12, 2, "#d9dfe8")  # anvil top
    c.rect(53, 31, 6, 3, "#b5bac9")
    c.rect(51, 33, 10, 2, "#d9dfe8")
    # Warm glowing forge window
    draw_window(c, 15, 48, 16, 12, lit=True)
    # Angled iron-strapped cellar bulkhead door on lower-left stone foundation (x=8..24, y=64..82)
    c.rect(8, 64, 17, 19, OUTLINE)
    c.rect(9, 65, 15, 17, "#596070")  # stone cheek wall
    for row in range(16):
        y = 65 + row
        lx = 10 - (row // 8)
        rx = 22 + (row // 8)
        c.hline(lx, rx, y, "#8f5129" if row % 3 != 0 else "#6b3e1f")
        c.px(lx, y, OUTLINE)
        c.px(rx, y, OUTLINE)
        c.px(lx + 1, y, "#b5703c")
        c.px(16, y, OUTLINE)  # center double-leaf split
    c.hline(10, 22, 65, OUTLINE)
    c.hline(8, 24, 81, "#353a47")
    c.hline(8, 24, 82, OUTLINE)
    # Iron straps & rivets across angled hatch
    for sy in (69, 75):
        c.hline(10, 22, sy, "#353a47")
        c.hline(10, 22, sy + 1, "#8d99a1")
        c.px(11, sy, "#d9dfe8")
        c.px(21, sy, "#d9dfe8")
    c.px(14, 78, "#d9dfe8")  # iron pull ring
    # Stone furnace hearth alcove right
    c.rect(71, 54, 15, 22, OUTLINE)
    c.rect(72, 55, 13, 20, "#50566b")
    c.rect(74, 60, 9, 10, "#ff7a29")
    c.rect(76, 63, 5, 6, "#ffe066")
    draw_door_16x22(c, 48, 84, "iron", lit=True)
    c.outline(skip_bottom_row=True)
    out["smithy"] = (c.to_image(), 48)

    # 7: clinic (96x100, 2-story, door at 48..64)
    c = Canvas(96, 100)
    draw_wall_body(c, 6, 34, 84, 65, "limestone", "plaster", 6)
    draw_hip_roof(c, 3, 92, 8, 34, "teal", 12)
    # Crimson cross medical crest in pediment
    c.rect(47, 19, 18, 15, OUTLINE)
    c.rect(48, 20, 16, 13, "#faf6ec")
    c.rect(54, 22, 4, 9, "#d93636")
    c.rect(51, 25, 10, 3, "#d93636")
    # 2F doctor quarters windows with teal shutters
    draw_window(c, 15, 39, 12, 10, lit=True, shutter_col=("#6dc4b0", "#459c8b"), flowerbox=True)
    draw_window(c, 42, 39, 12, 10, lit=True, shutter_col=("#6dc4b0", "#459c8b"))
    draw_window(c, 69, 39, 12, 10, lit=True, shutter_col=("#6dc4b0", "#459c8b"), flowerbox=True)
    # Horizontal stone belt separating 2F & 1F
    draw_floor_belt(c, 6, 84, 54, "stone")
    # 1F clean arched clinic windows
    draw_window(c, 14, 63, 12, 14, lit=False, shutter_col=("#6dc4b0", "#459c8b"), flowerbox=True, arched=True)
    draw_window(c, 30, 63, 12, 14, lit=False, shutter_col=("#6dc4b0", "#459c8b"), arched=True)
    draw_window(c, 71, 63, 12, 14, lit=False, shutter_col=("#6dc4b0", "#459c8b"), flowerbox=True, arched=True)
    draw_door_16x22(c, 48, 100, "white_trim")
    c.outline(skip_bottom_row=True)
    out["clinic"] = (c.to_image(), 48)

    # 8: library (96x104, 2-story, door at 48..64)
    c = Canvas(96, 104)
    draw_wall_body(c, 6, 36, 84, 67, "cream", "brick", 7)
    draw_shingled_gable_roof(c, 3, 92, 6, 36, "royal_blue", 12)
    # Distinct 2F residential gable dormer rising into the roof
    c.rect(35, 19, 26, 17, OUTLINE)
    c.rect(36, 20, 24, 16, "#faf2de")
    draw_shingled_gable_roof(c, 32, 63, 11, 21, "royal_blue", 4)
    draw_window(c, 43, 24, 10, 9, lit=True, arched=True)
    # 2F residential windows flanking open-book emblem sign
    draw_window(c, 14, 40, 12, 11, lit=True, flowerbox=True)
    draw_window(c, 70, 40, 12, 11, lit=True, flowerbox=True)
    # Open-book emblem sign centered on 2F facade above doorway
    c.rect(37, 40, 22, 13, OUTLINE)
    c.rect(38, 41, 20, 11, "#6b3e1f")
    c.rect(40, 43, 7, 7, "#faf2de")
    c.rect(49, 43, 7, 7, "#faf2de")
    c.vline(47, 43, 49, "#4065b5")
    c.vline(48, 43, 49, "#4065b5")
    # Horizontal stone floor belt separating 2F & 1F
    draw_floor_belt(c, 6, 84, 57, "stone")
    # 1F tall grand reading-hall arched windows
    draw_window(c, 13, 64, 12, 24, lit=True, arched=True)
    draw_window(c, 29, 64, 12, 24, lit=True, arched=True)
    draw_window(c, 72, 64, 12, 24, lit=True, arched=True)
    draw_door_16x22(c, 48, 104, "double_oak", lit=True)
    c.outline(skip_bottom_row=True)
    out["library"] = (c.to_image(), 48)

    # 9: bakery (96x104, 2-story, door at 48..64)
    c = Canvas(96, 104)
    draw_chimney(c, 14, 4, 12, 26, stone=True, ember=True)
    # 2F timber loft above, 1F honey-brick bakery shop below
    draw_wall_body(c, 6, 35, 84, 23, "cream", "timber", 0, mid_beam=False)
    draw_wall_body(c, 6, 58, 84, 45, "honey_brick", "brick", 6)
    draw_shingled_gable_roof(c, 3, 92, 9, 35, "terracotta", 14)
    # Croissant / wheat golden sign on roof gable
    c.rect(46, 20, 20, 12, OUTLINE)
    c.rect(47, 21, 18, 10, "#5c3116")
    c.rect(51, 24, 10, 4, "#fae05a")
    c.px(50, 26, "#f0a830")
    c.px(61, 26, "#f0a830")
    # 2F timber loft windows & terracotta shutters
    draw_window(c, 16, 40, 12, 10, lit=True, shutter_col=("#d45335", "#9e3124"), flowerbox=True)
    draw_window(c, 42, 40, 12, 10, lit=True, shutter_col=("#d45335", "#9e3124"))
    draw_window(c, 68, 40, 12, 10, lit=True, shutter_col=("#d45335", "#9e3124"), flowerbox=True)
    # Horizontal timber floor belt separating 2F & 1F
    draw_floor_belt(c, 6, 84, 56, "timber")
    # Cinnamon-orange awning on 1F shopfront
    draw_awning(c, 12, 61, 72, 6, "#e87838", "#fff0cf", "#a84c1d", "#cfa970")
    # 1F bakery display windows
    draw_window(c, 15, 72, 22, 13, lit=True, flowerbox=True)
    c.rect(19, 81, 5, 2, "#d47328")  # golden bread loaf display
    c.rect(20, 80, 3, 1, "#ffd966")
    c.rect(28, 81, 5, 2, "#d47328")
    c.rect(29, 80, 3, 1, "#ffd966")
    draw_window(c, 70, 72, 13, 12, lit=True, flowerbox=True)
    draw_door_16x22(c, 48, 104, "oak", lit=True)
    c.outline(skip_bottom_row=True)
    out["bakery"] = (c.to_image(), 48)

    # 10: carpenter (96x80, door at 48..64)
    c = Canvas(96, 80)
    draw_wall_body(c, 6, 38, 84, 41, "cedar_log", "logs", 6)
    draw_shingled_gable_roof(c, 3, 92, 10, 38, "moss_wood", 12)
    # Saw & hammer sign
    c.rect(46, 22, 20, 12, OUTLINE)
    c.rect(47, 23, 18, 10, "#deb887")
    c.hline(49, 60, 27, "#8d99a1")  # saw blade
    c.rect(60, 26, 3, 4, "#8c4f26")  # saw handle
    c.rect(52, 29, 7, 2, "#8c4f26")
    # Stacked planks under eaves / side porch
    for i in range(4):
        c.rect(10, 62 + i * 3, 22, 2, "#d9a268" if i % 2 == 0 else "#b8733d")
        c.hline(10, 31, 64 + i * 3, OUTLINE)
    draw_window(c, 14, 46, 14, 11, lit=False)
    draw_window(c, 71, 46, 13, 11, lit=False)
    draw_door_16x22(c, 48, 80, "oak")
    c.outline(skip_bottom_row=True)
    out["carpenter"] = (c.to_image(), 48)

    # 11: boathouse (96x80, door at 48..64)
    c = Canvas(96, 80)
    draw_wall_body(c, 6, 38, 84, 41, "driftwood", "clapboard", 6)
    draw_shingled_gable_roof(c, 3, 92, 10, 38, "navy", 13)
    # Life-preserver ring & anchor emblem
    c.circle(56, 28, 6, "#faf2de")
    c.circle(56, 28, 3, "#3b5485")
    c.rect(50, 27, 3, 2, "#e84a3c")
    c.rect(59, 27, 3, 2, "#e84a3c")
    c.rect(55, 22, 2, 3, "#e84a3c")
    c.rect(55, 31, 2, 3, "#e84a3c")
    # Porthole & harbor windows
    c.circle(22, 54, 7, "#6b3e1f")
    c.circle(22, 54, 5, "#6db8eb")
    c.circle(21, 53, 2, "#d9f6ff")
    draw_window(c, 70, 48, 14, 12, lit=True, shutter_col=("#3b5485", "#25375c"))
    draw_door_16x22(c, 48, 80, "oak", lit=True)
    c.outline(skip_bottom_row=True)
    out["boathouse"] = (c.to_image(), 48)

    # 12: inn (112x104, 2-story, door at 48..64)
    c = Canvas(112, 104)
    draw_chimney(c, 90, 4, 10, 22, stone=True)
    draw_wall_body(c, 6, 34, 100, 69, "plum_wood", "timber", 6, mid_beam=False)
    draw_hip_roof(c, 3, 108, 8, 34, "slate", 16)
    # Twin roof dormers
    for dx in (24, 72):
        c.rect(dx, 14, 14, 17, OUTLINE)
        c.rect(dx + 1, 15, 12, 15, "#faf2de")
        c.hline(dx - 1, dx + 14, 13, OUTLINE)
        c.hline(dx, dx + 13, 14, "#70798c")
        draw_window(c, dx + 3, 18, 8, 10, lit=True)
    # Rich 2F guest-room windows & flowerboxes
    draw_window(c, 14, 39, 12, 11, lit=True, flowerbox=True)
    draw_window(c, 49, 39, 14, 11, lit=True, flowerbox=True)
    draw_window(c, 84, 39, 12, 11, lit=True, flowerbox=True)
    # Horizontal timber floor belt separating 2F & 1F
    draw_floor_belt(c, 6, 100, 56, "timber")
    # Striped veranda awning across 1F
    draw_awning(c, 12, 61, 88, 6, "#8c4a64", "#faf2de", "#5c2e42", "#b09e7e")
    # Hanging lantern sign beside door
    c.hline(66, 73, 73, OUTLINE)
    c.rect(68, 74, 6, 8, OUTLINE)
    c.rect(69, 75, 4, 6, "#ffd966")
    c.px(70, 76, "#fffaf0")
    # 1F glowing tavern windows
    draw_window(c, 15, 72, 16, 12, lit=True)
    draw_window(c, 81, 72, 16, 12, lit=True)
    draw_door_16x22(c, 48, 104, "double_oak", lit=True)
    c.outline(skip_bottom_row=True)
    out["inn"] = (c.to_image(), 48)

    # 13: winery (112x100, 2-story, door at 48..64)
    c = Canvas(112, 100)
    draw_wall_body(c, 6, 34, 100, 65, "cream", "timber", 7, mid_beam=False)
    draw_hip_roof(c, 3, 108, 8, 34, "terracotta", 15)
    # Draped ivy / grapevine border along eaves
    for x in range(10, 102, 3):
        c.rect(x, 34, 4, 3, "#4f8c3a")
        if x % 9 == 0:
            c.rect(x + 1, 37, 3, 4, "#7a3b96")
            c.px(x + 1, 38, "#a35ec4")
    # Grape-cluster & barrel sign on roof pediment
    c.rect(46, 19, 20, 13, OUTLINE)
    c.rect(47, 20, 18, 11, "#faf2de")
    c.rect(50, 23, 5, 6, "#8c4f26")  # barrel
    c.rect(58, 23, 4, 5, "#7a3b96")  # grapes
    c.px(59, 22, "#5eb042")
    # 2F shuttered villa windows & sunlit central balcony
    draw_window(c, 15, 39, 13, 11, lit=False, shutter_col=("#5eb042", "#367330"))
    draw_window(c, 84, 39, 13, 11, lit=False, shutter_col=("#5eb042", "#367330"))
    draw_window(c, 49, 39, 14, 11, lit=True, shutter_col=("#5eb042", "#367330"), arched=True)
    # Sunlit 2F balcony railing (x=42..70, y=49..54)
    c.rect(42, 49, 28, 6, OUTLINE)
    c.rect(43, 50, 26, 1, "#9e6234")
    c.rect(43, 51, 26, 3, "#6b3e1f")
    for bx in range(45, 68, 3):
        c.vline(bx, 51, 53, "#d4cfc2")
    # Horizontal timber floor belt separating 2F & 1F
    draw_floor_belt(c, 6, 100, 54, "timber")
    # 1F shuttered windows & flowerboxes
    draw_window(c, 15, 63, 13, 12, lit=False, shutter_col=("#5eb042", "#367330"), flowerbox=True)
    draw_window(c, 84, 63, 13, 12, lit=False, shutter_col=("#5eb042", "#367330"), flowerbox=True)
    # Side wine barrels flanking doorway
    for bx in (34, 68):
        c.rect(bx, 81, 10, 13, OUTLINE)
        c.rect(bx + 1, 82, 8, 11, "#8c4f26")
        c.hline(bx + 1, bx + 8, 85, "#50566b")
        c.hline(bx + 1, bx + 8, 90, "#50566b")
    draw_door_16x22(c, 48, 100, "double_oak")
    c.outline(skip_bottom_row=True)
    out["winery"] = (c.to_image(), 48)

    # 14: poultry (112x100, 2-story, door at 48..64)
    c = Canvas(112, 100)
    draw_wall_body(c, 6, 35, 100, 64, "ochre", "clapboard", 6)
    draw_shingled_gable_roof(c, 3, 108, 9, 35, "barn_red", 16)
    # Rooster sign/weathervane at peak
    c.vline(56, 2, 9, OUTLINE)
    c.rect(52, 3, 6, 4, "#e84a3c")
    c.px(58, 4, "#fae05a")
    # Egg/chick signboard on gable
    c.rect(44, 20, 24, 12, OUTLINE)
    c.rect(45, 21, 22, 10, "#faf2de")
    c.rect(49, 23, 5, 6, "#fff5d6")  # egg
    c.rect(57, 24, 6, 5, "#f5d06e")  # hen
    c.px(63, 24, "#e84a3c")
    # 2F loft windows
    draw_window(c, 16, 39, 12, 10, lit=True, shutter_col=("#c4382c", "#8c221d"), flowerbox=True)
    draw_window(c, 50, 39, 12, 10, lit=False, shutter_col=("#faf2de", "#ded0b4"))
    draw_window(c, 84, 39, 12, 10, lit=True, shutter_col=("#c4382c", "#8c221d"), flowerbox=True)
    # Horizontal timber floor belt separating 2F & 1F
    draw_floor_belt(c, 6, 100, 54, "timber")
    # 1F straw & egg display window + egg crate
    draw_window(c, 15, 62, 22, 14, lit=True, shutter_col=("#c4382c", "#8c221d"))
    c.hline(17, 34, 73, "#f5d06e")
    c.px(21, 72, "#fffaf0")
    c.px(26, 72, "#fffaf0")
    c.rect(14, 83, 14, 10, OUTLINE)
    c.rect(15, 84, 12, 8, "#9e6234")
    c.rect(16, 85, 10, 3, "#f5d06e")
    c.px(18, 84, "#fffaf0")
    c.px(21, 84, "#fffaf0")
    c.px(24, 84, "#fffaf0")
    draw_window(c, 82, 62, 14, 12, lit=False, shutter_col=("#c4382c", "#8c221d"), flowerbox=True)
    draw_door_16x22(c, 48, 100, "oak")
    c.outline(skip_bottom_row=True)
    out["poultry"] = (c.to_image(), 48)

    # 15: townhall (128x116, 2-story municipal building, door at 64..80)
    c = Canvas(128, 116)
    draw_wall_body(c, 8, 44, 112, 71, "limestone", "plaster", 8)
    draw_hip_roof(c, 4, 123, 20, 44, "royal_blue", 18)
    # Center Clocktower Pediment (x: 50..78, y: 2..44)
    c.rect(50, 12, 28, 32, OUTLINE)
    c.rect(51, 13, 26, 30, "#f2efe6")
    draw_shingled_gable_roof(c, 46, 81, 2, 14, "royal_blue", 4)
    # Clock face at center top
    c.circle(64, 25, 7, OUTLINE)
    c.circle(64, 25, 6, "#fffaf0")
    c.vline(64, 21, 25, OUTLINE)
    c.hline(64, 68, 25, OUTLINE)
    # Horizontal stone belt separating 2F & 1F
    draw_floor_belt(c, 8, 112, 69, "stone")
    # Grand 2-story limestone columns spanning both stories
    for cx in (12, 34, 57, 85, 109):
        c.rect(cx, 45, 6, 63, OUTLINE)
        c.rect(cx + 1, 46, 4, 61, "#f2efe6")
        c.vline(cx + 4, 46, 106, "#d4cfc2")
        c.rect(cx - 1, 45, 8, 3, "#d4cfc2")
        c.rect(cx - 1, 69, 8, 3, "#d4cfc2")  # mid-story column collar
        c.rect(cx - 1, 106, 8, 3, "#d4cfc2")
    # Taller 2F municipal tall arched windows
    draw_window(c, 21, 48, 10, 18, lit=True, arched=True)
    draw_window(c, 43, 48, 11, 18, lit=True, arched=True)
    draw_window(c, 68, 48, 12, 18, lit=True, arched=True)
    draw_window(c, 95, 48, 11, 18, lit=True, arched=True)
    # Twin crimson & gold banner pennants on 1F flanking wings
    for bx in (22, 97):
        c.rect(bx, 76, 8, 19, OUTLINE)
        c.rect(bx + 1, 77, 6, 17, "#d93636")
        c.vline(bx + 4, 79, 91, "#fae05a")
    # 1F arched window & municipal notice board
    draw_window(c, 43, 77, 11, 16, lit=True, arched=True)
    draw_door_16x22(c, 64, 116, "double_oak", lit=True)
    c.outline(skip_bottom_row=True)
    out["townhall"] = (c.to_image(), 64)

    # 16: cottage-elders (80x72, door at 32..48)
    c = Canvas(80, 72)
    draw_chimney(c, 58, 5, 9, 18, stone=True)
    draw_wall_body(c, 6, 36, 68, 35, "cream", "timber", 7)
    draw_shingled_gable_roof(c, 3, 76, 10, 36, "moss_wood", 11)
    # Rose trellis on left wall
    c.rect(10, 42, 8, 22, "#6b3e1f")
    for ry in range(44, 62, 4):
        c.rect(11, ry, 6, 3, "#4f8c3a")
        c.px(12 + (ry % 3), ry + 1, "#f26b8a")
    # Bay window on right
    draw_window(c, 54, 44, 14, 12, lit=True, flowerbox=True)
    draw_window(c, 19, 44, 10, 10, lit=True, flowerbox=True)
    draw_door_16x22(c, 32, 72, "oak", lit=True)
    c.outline(skip_bottom_row=True)
    out["cottage-elders"] = (c.to_image(), 32)

    # 17: cottage-willow (80x72, door at 32..48)
    c = Canvas(80, 72)
    draw_chimney(c, 14, 6, 8, 17, stone=False)
    draw_wall_body(c, 6, 36, 68, 35, "cream", "plaster", 6)
    draw_shingled_gable_roof(c, 3, 76, 10, 36, "terracotta", 11)
    # Lavender-teal shutters & flowerboxes
    draw_window(c, 14, 44, 12, 11, lit=False, shutter_col=("#8e7cc3", "#459c8b"), flowerbox=True)
    draw_window(c, 54, 44, 12, 11, lit=False, shutter_col=("#8e7cc3", "#459c8b"), flowerbox=True)
    # Hanging herb bundles under eaves
    for hx in (26, 52):
        c.rect(hx, 38, 3, 5, "#5eb042")
        c.px(hx + 1, 41, "#b48ce0")
    draw_door_16x22(c, 32, 72, "oak")
    c.outline(skip_bottom_row=True)
    out["cottage-willow"] = (c.to_image(), 32)

    # 18: cottage-stargazer (80x72, door at 32..48)
    c = Canvas(80, 72)
    draw_wall_body(c, 6, 36, 68, 35, "warm_wood", "logs", 6)
    draw_shingled_gable_roof(c, 3, 76, 10, 36, "indigo", 11)
    # Brass rooftop dome / telescope turret on right roof slope
    c.circle(58, 14, 8, "#d4a442")
    c.circle(57, 13, 6, "#f5d06e")
    c.hline(50, 66, 18, OUTLINE)
    # Telescope barrel poking out
    c.rect(62, 8, 8, 3, "#f5d06e")
    c.rect(69, 7, 2, 4, "#fae05a")
    # Crescent moon emblem in gable
    c.circle(40, 24, 4, "#fae05a")
    c.circle(42, 23, 3, "#464794")
    draw_window(c, 13, 44, 12, 11, lit=True, shutter_col=("#464794", "#2d2d66"))
    draw_window(c, 54, 44, 12, 11, lit=True, shutter_col=("#464794", "#2d2d66"))
    draw_door_16x22(c, 32, 72, "oak", lit=True)
    c.outline(skip_bottom_row=True)
    out["cottage-stargazer"] = (c.to_image(), 32)

    # 19: cottage-garrick (80x72, door at 32..48)
    c = Canvas(80, 72)
    draw_chimney(c, 13, 5, 10, 19, stone=True)
    draw_wall_body(c, 6, 36, 68, 35, "driftwood", "clapboard", 12)
    draw_shingled_gable_roof(c, 3, 76, 10, 36, "copper", 11)
    # Pickaxe plaque on gable
    c.rect(33, 20, 14, 10, OUTLINE)
    c.rect(34, 21, 12, 8, "#6b3e1f")
    c.hline(36, 43, 24, "#d9dfe8")  # pick head
    c.vline(40, 24, 28, "#bf7e45")  # handle
    draw_window(c, 13, 44, 12, 11, lit=False, shutter_col=("#823f22", "#542715"))
    draw_window(c, 54, 44, 12, 11, lit=False, shutter_col=("#823f22", "#542715"))
    draw_door_16x22(c, 32, 72, "iron")
    c.outline(skip_bottom_row=True)
    out["cottage-garrick"] = (c.to_image(), 32)

    # 20: cottage-craftsmen (80x72, door at 32..48) - Bram & Oden's cedar & cobblestone lodge
    c = Canvas(80, 72)
    draw_chimney(c, 58, 5, 10, 19, stone=True)
    # Soft chimney smoke puffs
    c.rect(61, 2, 3, 2, "#c8cdd8")
    c.px(63, 1, "#e3e7f0")
    draw_wall_body(c, 6, 36, 68, 35, "cedar_log", "logs", 12)
    # Extra cobblestone block highlights along lower wainscot
    for cx_b in range(8, 70, 7):
        c.px(cx_b, 61, "#cfd5e3")
        c.px(cx_b + 3, 65, "#555c6e")
    draw_shingled_gable_roof(c, 3, 76, 10, 36, "moss_wood", 11)
    # Craftsmen timber & hammer emblem plaque on gable
    c.rect(33, 20, 14, 10, OUTLINE)
    c.rect(34, 21, 12, 8, "#deb887")
    c.rect(36, 23, 5, 2, "#596070")  # mallet head
    c.vline(38, 25, 28, "#6b3e1f")  # handle
    c.hline(41, 44, 26, "#8c4f26")  # chisel/timber accent
    # Warm lit windows
    draw_window(c, 13, 43, 12, 11, lit=True, shutter_col=("#6b3e1f", "#472514"), flowerbox=True)
    draw_window(c, 54, 43, 12, 11, lit=True, shutter_col=("#6b3e1f", "#472514"), flowerbox=True)
    # Stout iron-hinged oak door centered at x=32..48
    draw_door_16x22(c, 32, 72, "oak", lit=True)
    # Iron hinge straps & rivets on the oak door leaf (x=35..44, y=53..68)
    for hy in (58, 64):
        c.hline(35, 39, hy, "#353a47")
        c.px(36, hy, "#8d99a1")
        c.px(38, hy, "#d9dfe8")
    c.outline(skip_bottom_row=True)
    out["cottage-craftsmen"] = (c.to_image(), 32)

    # 21: stable (80x64, 5x4 tiles, Dutch barn doors centered at x=32..48, y=42..62)
    c = Canvas(80, 64)
    draw_wall_body(c, 6, 28, 68, 35, "warm_wood", "timber", 8, mid_beam=False)
    # Horizontal plank accents on upper wood wall
    for py in range(32, 54, 4):
        c.hline(8, 71, py, "#9e6234")
    # Warm terracotta/red shingled gambrel roof (y=5..29)
    hi, mid, lo, deep = ROOF_THEMES["terracotta"]
    for y in range(5, 30):
        if y < 14:
            hw = 10 + int((y - 5) * 1.8)
        else:
            hw = 26 + int((y - 14) * 0.72)
        lx, rx = max(3, 40 - hw), min(76, 40 + hw)
        for x in range(lx, rx + 1):
            if x <= lx + 1:
                c.px(x, y, hi)
            elif x >= rx - 1:
                c.px(x, y, deep)
            else:
                c.px(x, y, shingle_color(x, y, hi, mid, lo, deep, 5, 30))
        c.px(lx, y, OUTLINE)
        c.px(rx, y, OUTLINE)
    c.hline(3, 76, 29, OUTLINE)
    c.hline(30, 50, 4, OUTLINE)
    c.hline(30, 50, 5, hi)

    # Hay-loft shutter window in gable (x=33..46, y=13..23)
    c.rect(31, 14, 2, 9, "#8c4f26")
    c.vline(31, 14, 22, OUTLINE)
    c.rect(47, 14, 2, 9, "#542c17")
    c.vline(48, 14, 22, OUTLINE)
    c.rect(33, 13, 14, 11, OUTLINE)
    c.rect(34, 14, 12, 9, "#3b2016")
    c.rect(35, 17, 10, 6, "#cca34b")
    c.rect(36, 18, 8, 4, "#f5d06e")
    c.px(37, 16, "#fae89c")
    c.px(42, 16, "#fae89c")

    # Golden horseshoe emblem centered above entrance (x=34..45, y=30..40)
    c.rect(34, 30, 12, 10, OUTLINE)
    c.rect(35, 31, 10, 8, "#5c3116")
    for hx, hy in (
        (37, 37), (37, 36), (37, 35), (37, 34),
        (38, 33), (39, 32), (40, 32), (41, 33),
        (42, 34), (42, 35), (42, 36), (42, 37),
    ):
        c.px(hx, hy, "#ffd559")
    for hx, hy in ((38, 37), (38, 36), (38, 34), (41, 34), (41, 36), (41, 37)):
        c.px(hx, hy, "#d4a442")
    c.px(37, 36, "#472514")
    c.px(42, 36, "#472514")

    # Left barred stall window (x=13..24, y=40..50)
    c.rect(13, 40, 12, 10, OUTLINE)
    c.rect(14, 41, 10, 8, "#8c4f26")
    c.rect(15, 42, 8, 6, "#2b1a14")
    for bx in (17, 20):
        c.vline(bx, 42, 47, "#8d99a1")
    c.hline(15, 22, 47, "#cca34b")

    # Double open-top Dutch barn doors centered at x=32..48, y=42..62
    c.rect(32, 42, 16, 22, OUTLINE)
    c.rect(33, 43, 14, 19, "#8c4f26")
    c.vline(33, 43, 60, "#bf7e45")
    c.vline(46, 43, 60, "#542c17")
    c.hline(33, 46, 43, "#bf7e45")
    # Upper open-top Dutch stall opening (x=35..44, y=45..51)
    c.rect(35, 45, 10, 7, "#261612")
    c.hline(35, 44, 48, "#472514")
    c.rect(36, 49, 4, 3, "#cca34b")  # hay inside stall
    c.px(37, 49, "#f5d06e")
    # Open upper Dutch door leaf edges peeking at sides
    c.vline(34, 45, 51, "#6b3e1f")
    c.vline(45, 45, 51, "#6b3e1f")
    # Mid Dutch door ledge
    c.hline(34, 45, 52, "#bf7e45")
    c.hline(34, 45, 53, OUTLINE)
    # Lower double Dutch doors (x=35..44, y=54..60)
    c.rect(35, 54, 10, 7, "#9e6234")
    c.vline(35, 54, 60, "#bf7e45")
    c.vline(44, 54, 60, "#78411f")
    c.vline(39, 54, 60, OUTLINE)
    c.vline(40, 54, 60, "#bf7e45")
    # Iron strap hinges on lower Dutch doors
    c.hline(35, 37, 56, "#596070")
    c.hline(42, 44, 56, "#596070")
    c.px(36, 56, "#d9dfe8")
    c.px(43, 56, "#d9dfe8")
    # Stone threshold
    c.rect(33, 61, 14, 2, "#c8ccd6")
    c.hline(33, 46, 62, "#8d95a8")
    c.hline(32, 47, 63, OUTLINE)

    # Right side hitching rail & plump feed sack (x=53..71, y=46..62)
    c.rect(54, 47, 17, 2, "#bf7e45")
    c.hline(54, 70, 48, "#6b3e1f")
    c.rect(55, 46, 2, 16, "#6b3e1f")
    c.vline(55, 46, 61, "#9e6234")
    c.rect(68, 46, 2, 16, "#6b3e1f")
    c.vline(68, 46, 61, "#9e6234")
    # Tied rope coil on hitching rail
    c.rect(65, 47, 2, 4, "#ebd078")
    c.px(66, 50, "#96702d")
    # Plump burlap feed sack resting below rail
    c.rect(58, 55, 7, 7, "#d4b886")
    c.rect(59, 56, 5, 5, "#a6895b")
    c.rect(59, 55, 4, 3, "#d4b886")
    c.hline(59, 63, 61, "#7a623c")
    c.rect(60, 53, 3, 2, "#d4b886")
    c.hline(60, 62, 54, "#9e3124")
    c.px(57, 61, "#f5d06e")
    c.px(65, 61, "#f5d06e")

    c.outline(skip_bottom_row=True)
    out["stable"] = (c.to_image(), 32)

    return out


# ---------------------------------------------------------------------------
# 2. Props (14 frames)
# ---------------------------------------------------------------------------

def draw_fountain(frame_b: bool) -> Image.Image:
    c = Canvas(64, 64)
    # Octagonal stepped stone plinth + outer basin (centered at 32, 36)
    c.ellipse(32, 41, 29, 17, "#646c7d")
    c.ellipse(32, 39, 28, 16, "#9aa2b5")
    c.ellipse(32, 37, 25, 14, "#cfd5e3")
    c.ellipse(32, 37, 22, 11.5, "#3d7fb8")
    c.ellipse(32, 37, 20, 10, "#5baae8")
    # Shimmering concentric ripples
    r1 = 15 if not frame_b else 17
    r2 = 9 if not frame_b else 11
    for a in range(0, 360, 10):
        rad = math.radians(a)
        rx = int(round(32 + math.cos(rad) * r1))
        ry = int(round(37 + math.sin(rad) * (r1 * 0.52)))
        c.px(rx, ry, "#84d4ff" if (a // 10) % 2 == 0 else "#e8fbff")
        rx2 = int(round(32 + math.cos(rad) * r2))
        ry2 = int(round(37 + math.sin(rad) * (r2 * 0.52)))
        c.px(rx2, ry2, "#84d4ff")

    # Carved lower stone pedestal
    c.rect(28, 25, 8, 14, "#9aa2b5")
    c.vline(28, 25, 38, "#cfd5e3")
    c.vline(35, 25, 38, "#646c7d")

    # Wide fluted lower water bowl
    c.ellipse(32, 26, 13, 6, "#646c7d")
    c.ellipse(32, 24, 13, 5.5, "#cfd5e3")
    c.ellipse(32, 24, 11, 4, "#5baae8")
    c.ellipse(32, 24, 8, 2.5, "#84d4ff")

    # Upper pedestal + scallop bowl
    c.rect(30, 15, 4, 9, "#cfd5e3")
    c.vline(33, 15, 23, "#646c7d")
    c.ellipse(32, 16, 7, 3.2, "#9aa2b5")
    c.ellipse(32, 15, 7, 2.8, "#e3e7f0")
    c.ellipse(32, 15, 5, 1.8, "#84d4ff")

    # Ornate finial spout
    c.rect(31, 9, 2, 6, "#cfd5e3")
    c.px(31, 9, "#e8fbff")

    # Animated water arcs, jets, droplets, and cresting foam
    shift = 1 if frame_b else 0
    # Top spray plume
    for dy in range(4):
        c.px(31, 5 + dy + (shift if dy % 2 == 0 else 0), "#e8fbff")
        c.px(32, 4 + dy + ((1 - shift) if dy % 2 == 0 else 0), "#84d4ff")
    for sx in (-1, 1):
        for step in range(1, 7):
            px_x = 32 + sx * step
            px_y = 6 + (step * step) // 4 + shift
            c.px(px_x, px_y, "#e8fbff" if step % 2 == shift else "#84d4ff")
        # Cascade from upper bowl to lower bowl
        for step in range(6):
            c.px(32 + sx * (5 + step // 2), 16 + step + (shift if step % 2 == 0 else 0), "#e8fbff" if step % 2 == 0 else "#84d4ff")
        # Cascade from lower bowl into main basin
        for step in range(10):
            c.px(32 + sx * (10 + step // 3), 25 + step, "#e8fbff" if (step + shift) % 2 == 0 else "#84d4ff")
            # Foam splash at water surface
            c.px(32 + sx * (12 + shift), 34, "#e8fbff")
            c.px(32 + sx * (13 - shift), 35, "#84d4ff")

    c.outline()
    return c.to_image()


def _paint_leaf_cluster(
    c: Canvas,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    col_main: str,
    col_hi: str | None = None,
    col_lo: str | None = None,
    seed: int = 0,
) -> None:
    """Paint an organic irregular pixel-art leaf cluster with notched/tufted edge."""
    for y in range(max(2, int(math.floor(cy - ry - 2))), min(c.h - 2, int(math.ceil(cy + ry + 3)))):
        for x in range(max(2, int(math.floor(cx - rx - 2))), min(c.w - 2, int(math.ceil(cx + rx + 3)))):
            dx = (x + 0.5 - cx) / max(1.0, rx)
            dy = (y + 0.5 - cy) / max(1.0, ry)
            dist = math.sqrt(dx * dx + dy * dy)
            ang = math.atan2(dy, dx)
            # Multi-frequency harmonic wobble + deterministic pixel leaf-tuft jitter
            wobble = (
                0.13 * math.sin(ang * 5.0 + seed * 1.3)
                + 0.08 * math.cos(ang * 9.0 - seed * 0.7)
            )
            px_noise = (((x * 7 + y * 13 + seed * 19) & 3) - 1.5) * 0.045
            if dist <= 1.0 + wobble + px_noise:
                if col_hi and dx + dy < -0.55 and dist > 0.35:
                    c.px(x, y, col_hi)
                elif col_lo and (dy > 0.45 or dx > 0.58):
                    c.px(x, y, col_lo)
                else:
                    c.px(x, y, col_main)


def _draw_tree_ground_shadow(c: Canvas, cx: float = 28.0, cy: float = 63.0, rx: float = 16.0, ry: float = 3.5) -> None:
    """Paint soft semi-transparent elliptical drop shadow on transparent base pixels."""
    core = hex_rgba("#121a188c")
    soft = hex_rgba("#121a1852")
    for y in range(int(cy - ry - 1), min(c.h, int(cy + ry + 2))):
        for x in range(int(cx - rx - 1), min(c.w, int(cx + rx + 2))):
            if c.get(x, y) is not None:
                continue
            dx = (x + 0.5 - cx) / rx
            dy = (y + 0.5 - cy) / ry
            d2 = dx * dx + dy * dy
            if d2 <= 0.52:
                c.px(x, y, core)
            elif d2 <= 1.0:
                c.px(x, y, soft)


def _draw_gnarled_trunk(c: Canvas, dark: str, mid: str, light: str, root_shadow: str) -> None:
    """Draw flared roots and gnarled bark trunk centered at x=28."""
    # Main trunk body (y=34..62)
    for y in range(34, 62):
        # Slight organic curve and flare toward base
        t = max(0.0, (y - 46) / 15.0)
        hw_l = int(round(3.5 + t * 2.5))
        hw_r = int(round(3.5 + t * 2.5))
        if 40 <= y <= 45:
            hw_l += 1
        for x in range(28 - hw_l, 28 + hw_r + 1):
            if x <= 28 - hw_l + 1:
                c.px(x, y, light)
            elif x >= 28 + hw_r - 1:
                c.px(x, y, dark)
            elif (x + y // 3) % 4 == 0:
                c.px(x, y, dark)
            elif x < 28 and (y % 5 != 0):
                c.px(x, y, light if x == 26 else mid)
            else:
                c.px(x, y, mid)
    # Flared left, center, and right roots (y=56..63)
    for rx, ry, w, h in ((19, 59, 6, 4), (25, 58, 6, 5), (31, 59, 6, 4)):
        c.rect(rx, ry, w, h, mid)
        c.hline(rx, rx + w - 2, ry, light)
        c.hline(rx + 1, rx + w - 1, ry + h - 1, root_shadow)
    c.px(18, 61, dark)
    c.px(18, 62, root_shadow)
    c.px(37, 61, dark)
    c.px(37, 62, root_shadow)
    # Bark knot & crevices
    c.rect(26, 46, 2, 3, dark)
    c.px(26, 47, root_shadow)
    c.vline(30, 39, 55, dark)
    c.vline(25, 41, 57, light)


def draw_tree(kind: str) -> Image.Image:
    c = Canvas(56, 68)

    if kind == "pine":
        # Reddish-brown sturdy trunk with flared roots
        _draw_gnarled_trunk(c, "#54291c", "#7d4029", "#a85c3b", "#361710")

        # 5 stacked scalloped evergreen bough tiers (5 hue-shifted blue-green pine shades)
        p0, p1, p2, p3, p4 = "#183a36", "#245749", "#357a5b", "#52a36c", "#82c987"
        tiers = [
            (4, 14, 1, 9),
            (11, 23, 3, 13),
            (20, 33, 5, 17),
            (29, 43, 7, 20),
            (39, 54, 9, 23),
        ]
        scallop_pattern = (0, 1, 2, 1, 0, -1, 0, 2, 1, 0)
        for ti, (y0, y1, hw0, hw1) in enumerate(tiers):
            span = max(1, y1 - y0)
            for y in range(y0, y1 + 3):
                t = min(1.0, (y - y0) / span)
                hw = int(round(hw0 + t * (hw1 - hw0)))
                # Feathered needle edge tufts along sides
                edge_jagged = ((y + ti) % 3 == 0)
                lx = 28 - hw - (1 if edge_jagged and y > y0 + 2 else 0)
                rx = 28 + hw + (1 if edge_jagged and y > y0 + 2 else 0)
                for x in range(lx, rx + 1):
                    drop = scallop_pattern[(abs(x - 28) + ti * 3) % len(scallop_pattern)]
                    if y > y1 + drop:
                        continue
                    is_bottom = y >= y1 + drop - 1
                    if is_bottom:
                        col = p0
                    elif y >= y1 + drop - 3 or x > 28 + int(hw * 0.48):
                        col = p1
                    elif x < 28 - 1 and y < y0 + int(span * 0.42):
                        col = p4 if (x + y) % 2 == 0 or x < 28 - int(hw * 0.45) else p3
                    elif (x + ti) % 4 == 0 and y < y1 - 2:
                        col = p3
                    elif (x - y) % 5 == 0:
                        col = p1
                    else:
                        col = p2
                    c.px(x, y, col)
            # Highlight top spire needles on tier crest
            if ti == 0:
                c.px(27, 4, p4)
                c.px(28, 3, p4)
                c.px(28, 4, p3)
    else:
        # Oak or Apple tree: warm gnarled trunk + lush organic multi-cluster canopy
        _draw_gnarled_trunk(c, "#5e3820", "#875432", "#ad7449", "#3d2112")
        g0, g1, g2, g3, g4 = "#1c4f35", "#2c7542", "#449e46", "#6ec44f", "#a8e06c"

        # Deep under-canopy shadow directly over trunk/branches
        for cx, cy, rx, ry, sd in (
            (28, 36, 20, 10, 1),
            (17, 35, 11, 8, 2),
            (39, 36, 11, 8, 3),
        ):
            _paint_leaf_cluster(c, cx, cy, rx, ry, g0, seed=sd)

        # Lower & right shaded clusters (G1/G0)
        for cx, cy, rx, ry, sd in (
            (12, 29, 9, 8, 4),
            (44, 30, 9, 8, 5),
            (28, 33, 15, 8, 6),
            (38, 22, 10, 9, 7),
        ):
            _paint_leaf_cluster(c, cx, cy, rx, ry, g1, col_lo=g0, seed=sd)

        # Midtone billowing foliage clusters (14+ total overlapping clusters)
        for cx, cy, rx, ry, sd in (
            (17, 23, 10, 8, 8),
            (28, 25, 12, 9, 9),
            (35, 29, 9, 7, 10),
            (21, 31, 9, 6, 11),
            (33, 16, 10, 8, 12),
            (41, 25, 7, 6, 13),
        ):
            _paint_leaf_cluster(c, cx, cy, rx, ry, g2, col_hi=g3, col_lo=g1, seed=sd)

        # Sunlit top-left foliage clusters
        for cx, cy, rx, ry, sd in (
            (24, 13, 11, 8, 14),
            (15, 18, 8, 7, 15),
            (29, 18, 9, 7, 16),
            (19, 25, 7, 5, 17),
        ):
            _paint_leaf_cluster(c, cx, cy, rx, ry, g3, col_hi=g4, col_lo=g2, seed=sd)

        # Sunlit top-left dapple crown puffs & leaf-tuft highlights
        for cx, cy, rx, ry, sd in (
            (19, 10, 5.5, 4.0, 18),
            (26, 9, 4.8, 3.5, 19),
            (13, 16, 4.2, 3.2, 20),
            (22, 17, 4.5, 3.2, 21),
        ):
            _paint_leaf_cluster(c, cx, cy, rx, ry, g4, seed=sd)

        # Crisp 1-2px leaf-tuft dapple & crevice texture across canopy
        for lx, ly in (
            (15, 12), (22, 11), (28, 13), (12, 21), (19, 20),
            (26, 20), (33, 14), (16, 27), (25, 27), (31, 23),
        ):
            c.px(lx, ly, g4)
            c.px(lx + 1, ly, g4)
            c.px(lx, ly + 1, g3)
        for sx, sy in ((22, 24), (32, 26), (17, 32), (37, 29), (28, 32), (41, 24)):
            c.px(sx, sy, g0)
            c.px(sx + 1, sy, g1)

        if kind == "apple":
            # 7 glossy shaded red apples distributed evenly across orchard canopy
            apples = [
                (14, 21),
                (24, 12),
                (35, 17),
                (18, 30),
                (28, 24),
                (39, 27),
                (31, 33),
            ]
            for ax, ay in apples:
                c.rect(ax, ay, 3, 3, "#ee4842")
                c.px(ax + 2, ay + 1, "#b8252f")
                c.px(ax, ay + 2, "#b8252f")
                c.px(ax + 1, ay + 2, "#b8252f")
                c.px(ax + 2, ay + 2, "#b8252f")
                c.px(ax, ay, "#ff9b8a")
                c.px(ax + 1, ay - 1, g0)
                c.px(ax + 2, ay - 1, g3)

    c.outline()
    _draw_tree_ground_shadow(c)
    return c.to_image()


def _draw_lamp_post(night: bool) -> Image.Image:
    """Draw ornate 20x48 wrought-iron streetlight (unlit cool day glass vs warm glowing night)."""
    c = Canvas(20, 48)
    # Stepped wrought-iron pedestal base
    c.rect(6, 44, 8, 2, "#353a47")
    c.hline(6, 13, 44, "#596070")
    c.rect(7, 40, 6, 4, "#4d5466")
    c.vline(7, 40, 43, "#8d99a1")
    c.rect(8, 36, 4, 4, "#596070")
    c.hline(7, 12, 36, "#8d99a1")
    # Fluted column + mid collar
    c.rect(9, 15, 2, 21, "#4d5466")
    c.vline(9, 15, 35, "#8d99a1")
    c.hline(8, 11, 25, "#70798c")
    # Ornate scrolled cross-arm
    c.hline(4, 15, 15, "#4d5466")
    c.px(4, 16, "#8d99a1")
    c.px(5, 17, "#4d5466")
    c.px(6, 16, "#353a47")
    c.px(15, 16, "#8d99a1")
    c.px(14, 17, "#4d5466")
    c.px(13, 16, "#353a47")

    # Ornate lantern housing (x=5..14, y=4..14)
    c.rect(6, 13, 8, 2, "#353a47")
    c.hline(6, 13, 13, "#70798c")
    c.rect(5, 5, 10, 8, "#353a47")
    # Glass chamber (x=6..13, y=6..12)
    if night:
        c.rect(6, 6, 8, 7, "#ff9e22")
        c.rect(7, 6, 6, 6, "#ffd559")
        c.rect(8, 7, 4, 4, "#fff6bd")
        # Warm golden glint on cross-arm tips & lantern rim
        c.px(4, 15, "#ffd559")
        c.px(15, 15, "#ffd559")
        c.px(6, 5, "#ff9e22")
        c.px(13, 5, "#ff9e22")
    else:
        # Cool sky-reflective unlit glass panes
        c.rect(6, 6, 8, 7, "#7898b2")
        c.rect(6, 6, 5, 5, "#a6c8de")
        for gx, gy in ((7, 7), (8, 7), (7, 8), (8, 8), (9, 8), (9, 9)):
            c.px(gx, gy, "#d6ecf7")
        c.hline(6, 13, 12, "#5b7791")
    # Iron cage corner brackets
    for cx, cy in ((6, 6), (13, 6), (6, 12), (13, 12)):
        c.px(cx, cy, "#353a47")
    # Peaked lantern cap + finial
    c.hline(5, 14, 5, "#4d5466")
    c.hline(6, 13, 4, "#70798c")
    c.hline(7, 12, 3, "#4d5466")
    c.rect(9, 1, 2, 2, "#ffd559" if night else "#8d99a1")
    if night:
        c.px(9, 1, "#fff6bd")

    c.outline()
    return c.to_image()


def _draw_town_fence_piece(kind: str) -> Image.Image:
    """Draw modular 16x16 warm-ivory & stone-curbed manor garden fences."""
    c = Canvas(16, 16)
    # Warm ivory rails & timber posts with chamfered cedar caps & cobblestone curb
    hi, md, dk = "#faf2de", "#e2d6bc", "#a89a7e"
    cap_hi, cap_md, cap_dk = "#e8b87d", "#c98a52", "#6b3e1f"
    st_hi, st_md, st_dk = "#b5bac9", "#838a9c", "#596070"
    gr_dk, gr_md, gr_lt = "#337d3d", "#57ab48", "#84d45b"

    def stone_curb(x0: int, x1: int) -> None:
        c.rect(x0, 13, x1 - x0 + 1, 2, st_md)
        c.hline(x0, x1, 13, st_hi)
        c.hline(x0, x1, 15, st_dk)
        for sx in range(x0 + 2, x1, 4):
            c.px(sx, 14, st_dk)
            c.px(sx + 1, 13, st_hi)

    def grass_tuft(gx: int) -> None:
        c.px(gx, 14, gr_dk)
        c.px(gx + 1, 13, gr_md)
        c.px(gx + 1, 14, gr_dk)
        c.px(gx + 2, 14, gr_lt)

    def picket(px: int, top_y: int = 2, bot_y: int = 12) -> None:
        c.px(px + 1, top_y, hi)
        c.rect(px, top_y + 1, 3, bot_y - top_y, md)
        c.vline(px, top_y + 1, bot_y - 1, hi)
        c.vline(px + 2, top_y + 1, bot_y, dk)
        c.hline(px, px + 2, bot_y, dk)

    def post(px: int = 6, top_y: int = 1, bot_y: int = 13) -> None:
        # Warm chamfered cedar cap
        c.hline(px + 1, px + 2, top_y, cap_hi)
        c.hline(px, px + 3, top_y + 1, cap_md)
        c.px(px, top_y + 1, cap_hi)
        c.px(px + 3, top_y + 1, cap_dk)
        c.hline(px, px + 3, top_y + 2, cap_dk)
        # Carved ivory timber shaft
        c.rect(px, top_y + 3, 4, bot_y - (top_y + 2), md)
        c.vline(px, top_y + 3, bot_y - 1, hi)
        c.vline(px + 3, top_y + 3, bot_y, dk)
        c.hline(px, px + 3, bot_y, dk)
        # Stone plinth base
        c.rect(px, 13, 4, 2, st_md)
        c.hline(px, px + 3, 13, st_hi)

    def h_rail(x0: int, x1: int) -> None:
        for ry in (5, 10):
            c.hline(x0, x1, ry, hi)
            c.hline(x0, x1, ry + 1, md)
            c.hline(x0, x1, ry + 2, dk)

    def v_rail(y0: int, y1: int) -> None:
        c.rect(6, y0, 4, y1 - y0 + 1, md)
        c.vline(6, y0, y1, hi)
        c.vline(9, y0, y1, dk)

    if kind == "h":
        stone_curb(0, 15)
        h_rail(0, 15)
        for px in (1, 6, 11):
            picket(px, 2, 12)
        grass_tuft(3)
        grass_tuft(12)
    elif kind == "v":
        v_rail(0, 15)
        # Centered cedar-capped finial accent along vertical span
        c.hline(7, 8, 3, cap_hi)
        c.hline(6, 9, 4, cap_md)
        c.hline(6, 9, 5, cap_dk)
        c.hline(6, 9, 10, dk)
        c.px(5, 13, gr_md)
        c.px(10, 14, gr_dk)
    elif kind == "tl":
        stone_curb(6, 15)
        v_rail(8, 15)
        h_rail(8, 15)
        post(6, 1, 12)
        picket(12, 2, 12)
        grass_tuft(11)
    elif kind == "tr":
        stone_curb(0, 9)
        v_rail(8, 15)
        h_rail(0, 8)
        post(6, 1, 12)
        picket(1, 2, 12)
        grass_tuft(2)
    elif kind == "bl":
        stone_curb(6, 15)
        v_rail(0, 9)
        h_rail(8, 15)
        post(6, 1, 12)
        picket(12, 2, 12)
        grass_tuft(11)
    elif kind == "br":
        stone_curb(0, 9)
        v_rail(0, 9)
        h_rail(0, 8)
        post(6, 1, 12)
        picket(1, 2, 12)
        grass_tuft(2)
    elif kind == "post":
        stone_curb(5, 10)
        post(6, 1, 12)
        grass_tuft(4)
        grass_tuft(10)

    c.outline()
    return c.to_image()


def build_fences_retro() -> Image.Image:
    """Generate crisp 16-bit 224x32 fences_retro.png (7 x 32x32 frames at native 2x pixel art)."""
    # Exact frame order matching retro_catalog.json sheets.fences_retro.names:
    # 0: fence-h, 1: fence-v, 2: fence-corner-bl, 3: fence-corner-br,
    # 4: fence-cap-top, 5: fence-gate-l, 6: fence-gate-r
    cap_hi, cap_md = "#f0c482", "#d99b56"
    wood_lt, wood_md, wood_dk = "#d99b56", "#b5703c", "#693718"
    wood_mid_sh = "#945428"
    iron_dk, iron_md, iron_hi = "#353a47", "#70798c", "#d9dfe8"
    gr_dk, gr_md, gr_lt = "#337d3d", "#57ab48", "#84d45b"

    def draw_h_rails(c: Canvas, x0: int, x1: int) -> None:
        for ry in (4, 9):
            c.hline(x0, x1, ry, OUTLINE)
            c.hline(x0, x1, ry + 1, wood_lt)
            c.hline(x0, x1, ry + 2, wood_md)
            c.hline(x0, x1, ry + 3, wood_dk)
            # Subtle wood grain knot
            for gx in range(x0 + 1, x1, 4):
                c.px(gx, ry + 2, wood_mid_sh)

    def draw_post(c: Canvas, px0: int, y0: int, y1: int, has_cap: bool = True) -> None:
        c.rect(px0, y0, 6, y1 - y0 + 1, OUTLINE)
        c.rect(px0 + 1, y0 + 1, 4, max(1, y1 - y0 - 1), wood_md)
        c.vline(px0 + 1, y0 + 1, y1 - 1, wood_lt)
        c.vline(px0 + 4, y0 + 1, y1 - 1, wood_mid_sh)
        c.hline(px0 + 1, px0 + 4, y1 - 1, wood_dk)
        if has_cap:
            c.hline(px0 + 1, px0 + 4, y0, OUTLINE)
            c.px(px0, y0, None)
            c.px(px0 + 5, y0, None)
            c.hline(px0 + 1, px0 + 4, y0 + 1, cap_hi)
            c.hline(px0 + 1, px0 + 4, y0 + 2, cap_md)
            c.px(px0 + 4, y0 + 2, wood_mid_sh)
            c.hline(px0 + 1, px0 + 4, y0 + 3, wood_dk)
        # Wood grain accents on shaft
        if y0 + 6 < y1 - 1:
            c.px(px0 + 2, y0 + 6, wood_mid_sh)
        if y0 + 10 < y1 - 1:
            c.px(px0 + 3, y0 + 10, wood_mid_sh)

    def draw_grass_base(c: Canvas, lx: int, rx: int, by: int = 14) -> None:
        c.px(lx, by, gr_dk)
        c.px(lx, by - 1, gr_md)
        c.px(lx - 1, by, gr_lt)
        c.px(rx, by, gr_dk)
        c.px(rx, by - 1, gr_md)
        c.px(rx + 1, by, gr_lt)

    frames: list[Canvas] = []

    # 0: fence-h
    c = Canvas(16, 16)
    draw_h_rails(c, 0, 15)
    draw_post(c, 5, 1, 15, has_cap=True)
    draw_grass_base(c, 4, 11, 14)
    frames.append(c)

    # 1: fence-v
    c = Canvas(16, 16)
    c.rect(5, 0, 6, 16, OUTLINE)
    c.rect(6, 0, 4, 16, wood_md)
    c.vline(6, 0, 15, wood_lt)
    c.vline(9, 0, 15, wood_mid_sh)
    for gy in (4, 11):
        c.hline(6, 9, gy, wood_dk)
        c.hline(6, 9, gy + 1, cap_hi)
    c.px(7, 7, wood_mid_sh)
    c.px(8, 14, wood_mid_sh)
    c.px(4, 6, gr_md)
    c.px(11, 13, gr_dk)
    frames.append(c)

    # 2: fence-corner-bl
    c = Canvas(16, 16)
    c.rect(5, 0, 6, 15, OUTLINE)
    c.rect(6, 0, 4, 14, wood_md)
    c.vline(6, 0, 13, wood_lt)
    c.vline(9, 0, 13, wood_mid_sh)
    draw_h_rails(c, 10, 15)
    c.hline(6, 9, 2, cap_hi)
    c.hline(6, 9, 3, wood_dk)
    c.hline(6, 9, 13, wood_dk)
    c.hline(6, 9, 14, wood_dk)
    c.hline(6, 9, 15, OUTLINE)
    draw_grass_base(c, 4, 11, 14)
    frames.append(c)

    # 3: fence-corner-br
    c = Canvas(16, 16)
    c.rect(5, 0, 6, 15, OUTLINE)
    c.rect(6, 0, 4, 14, wood_md)
    c.vline(6, 0, 13, wood_lt)
    c.vline(9, 0, 13, wood_mid_sh)
    draw_h_rails(c, 0, 5)
    c.hline(6, 9, 2, cap_hi)
    c.hline(6, 9, 3, wood_dk)
    c.hline(6, 9, 13, wood_dk)
    c.hline(6, 9, 14, wood_dk)
    c.hline(6, 9, 15, OUTLINE)
    draw_grass_base(c, 4, 11, 14)
    frames.append(c)

    # 4: fence-cap-top
    c = Canvas(16, 16)
    c.rect(5, 2, 6, 14, OUTLINE)
    c.rect(6, 3, 4, 13, wood_md)
    c.vline(6, 3, 15, wood_lt)
    c.vline(9, 3, 15, wood_mid_sh)
    c.px(5, 2, None)
    c.px(10, 2, None)
    c.hline(6, 9, 2, OUTLINE)
    c.hline(6, 9, 3, cap_hi)
    c.hline(6, 9, 4, cap_md)
    c.hline(6, 9, 5, wood_dk)
    c.hline(6, 9, 11, wood_dk)
    c.px(4, 14, gr_md)
    c.px(11, 14, gr_dk)
    frames.append(c)

    # 5: fence-gate-l
    c = Canvas(16, 16)
    draw_h_rails(c, 0, 7)
    draw_post(c, 7, 0, 15, has_cap=True)
    # Iron gate hinges & latch ring on inner right edge
    for hy in (5, 10):
        c.hline(9, 11, hy, iron_dk)
        c.px(10, hy, iron_hi)
        c.px(11, hy + 1, iron_md)
        c.px(12, hy + 1, iron_dk)
    c.px(13, 8, iron_hi)  # latch ring gleam
    c.px(13, 9, iron_md)
    draw_grass_base(c, 6, 13, 14)
    frames.append(c)

    # 6: fence-gate-r
    frames.append(frames[-1].flip_x())

    sheet_1x = Image.new("RGBA", (112, 16), (0, 0, 0, 0))
    for idx, fc in enumerate(frames):
        sheet_1x.paste(fc.to_image(), (idx * 16, 0))
    return sheet_1x.resize((224, 32), Image.Resampling.NEAREST)


def build_props() -> dict[str, Image.Image]:
    props: dict[str, Image.Image] = {}
    props["fountain-grand-a"] = draw_fountain(False)
    props["fountain-grand-b"] = draw_fountain(True)
    props["tree-oak-lg"] = draw_tree("oak")
    props["tree-pine-lg"] = draw_tree("pine")
    props["tree-apple-lg"] = draw_tree("apple")

    # Auto day/night streetlights (20x48)
    props["lamp-post-tall-day"] = _draw_lamp_post(night=False)
    props["lamp-post-tall-night"] = _draw_lamp_post(night=True)
    props["lamp-post-tall"] = props["lamp-post-tall-day"]

    # Modular town garden picket fences (16x16 each)
    for fkind in ("h", "v", "tl", "tr", "bl", "br", "post"):
        props[f"town-fence-{fkind}"] = _draw_town_fence_piece(fkind)

    # pig-trough (24x16): rustic cedar trough filled with golden mash & chopped apples
    c = Canvas(24, 16)
    # Trough legs/cross-supports
    c.rect(3, 6, 2, 8, "#5c3116")
    c.rect(19, 6, 2, 8, "#5c3116")
    # Cedar trough basin
    c.rect(2, 5, 20, 8, "#8a4f25")
    c.hline(2, 21, 5, "#b8733d")
    c.hline(3, 20, 12, "#5c3116")
    c.vline(2, 5, 12, "#b8733d")
    c.vline(21, 5, 12, "#5c3116")
    # Recessed inner trough & golden mash
    c.rect(4, 4, 16, 4, "#5c3116")
    c.rect(4, 5, 16, 3, "#d4a442")
    c.rect(5, 4, 14, 3, "#f5d06e")
    c.hline(6, 17, 4, "#fae89c")
    # Chopped apple bits & leaf garnish
    for ax, ay in ((7, 4), (12, 5), (16, 4)):
        c.rect(ax, ay, 2, 2, "#e84a3c")
        c.px(ax, ay, "#ff8773")
    c.px(10, 4, "#5eb042")
    c.px(15, 5, "#5eb042")
    # Front cedar plank seam
    c.hline(3, 20, 9, "#5c3116")
    c.hline(3, 20, 8, "#b8733d")
    c.outline()
    props["pig-trough"] = c.to_image()

    # mud-puddle (32x20): soft organic mud wallow, NO black outer box outline
    c = Canvas(32, 20)
    # Outer soft dark-mud edge blobs
    c.ellipse(16, 10.5, 13.5, 7.2, "#4d311e")
    c.ellipse(8.5, 11.5, 6.2, 4.5, "#4d311e")
    c.ellipse(23.0, 9.5, 6.5, 4.6, "#4d311e")
    c.ellipse(18.5, 13.5, 7.0, 4.2, "#4d311e")
    # Medium mud body
    c.ellipse(16, 10.0, 12.2, 6.2, "#6b472e")
    c.ellipse(8.8, 11.2, 5.2, 3.6, "#6b472e")
    c.ellipse(22.8, 9.5, 5.3, 3.6, "#6b472e")
    c.ellipse(18.5, 13.0, 5.8, 3.3, "#6b472e")
    # Richer wet center
    c.ellipse(15.5, 9.8, 9.5, 4.4, "#8a5f3e")
    c.ellipse(10.5, 10.8, 3.5, 2.2, "#8a5f3e")
    # Glossy ripple highlights
    c.hline(10, 15, 8, "#a67a56")
    c.px(11, 7, "#a67a56")
    c.hline(18, 22, 11, "#a67a56")
    c.px(19, 12, "#a67a56")
    # 2 straw wisps floating/resting on puddle
    c.hline(7, 10, 12, "#ebd078")
    c.px(10, 11, "#cca34b")
    c.hline(21, 24, 8, "#ebd078")
    c.px(24, 9, "#cca34b")
    props["mud-puddle"] = c.to_image()

    # bench-lg (32x20)
    c = Canvas(32, 20)
    # Iron armrests & legs
    for lx in (3, 27):
        c.rect(lx, 8, 2, 10, "#353a47")
        c.px(lx, 7, "#70798c")
    # Slatted backrest & seat
    for y in (5, 8):
        c.rect(5, y, 22, 2, "#b5703c")
        c.hline(5, 26, y + 1, "#7d4521")
    c.rect(4, 12, 24, 3, "#cf8a4e")
    c.hline(4, 27, 14, "#7d4521")
    c.outline()
    props["bench-lg"] = c.to_image()

    # chair-outdoor (16x19)
    c = Canvas(16, 19)
    c.rect(4, 3, 2, 14, "#6b3e1f")
    c.rect(10, 3, 2, 14, "#6b3e1f")
    c.rect(5, 4, 6, 2, "#bf7e45")
    c.rect(5, 7, 6, 2, "#bf7e45")
    c.rect(3, 11, 10, 2, "#d9a268")
    c.rect(4, 13, 2, 4, "#542c17")
    c.rect(10, 13, 2, 4, "#542c17")
    c.outline()
    props["chair-outdoor"] = c.to_image()

    # flower-bed-lg (32x18)
    c = Canvas(32, 18)
    c.rect(2, 11, 28, 5, "#838a9c")
    c.hline(2, 29, 11, "#cfd5e3")
    c.rect(3, 7, 26, 4, "#4f3222")
    for x in range(4, 28, 3):
        c.rect(x, 4, 3, 5, "#4fad4b")
        col = ("#f26b8a", "#fae05a", "#6db8eb")[(x // 3) % 3]
        c.rect(x, 3, 2, 2, col)
    c.outline()
    props["flower-bed-lg"] = c.to_image()

    # grape-trellis (32x32): rustic cedar arbor on tilled soil trough with 4-tone canopy & 4 plump grape clusters
    c = Canvas(32, 32)
    # Tilled soil trough base (y=25..30, x=2..29)
    c.rect(2, 26, 28, 5, "#4f3222")
    c.hline(3, 28, 25, "#6e472d")
    c.hline(3, 28, 26, "#6e472d")
    for rx in range(5, 27, 4):
        c.hline(rx, rx + 2, 27, "#6e472d")
        c.hline(rx, rx + 2, 29, "#6e472d")
    c.hline(2, 29, 30, "#3b2316")
    # Cedar lattice posts & overhead arbor beams
    c.rect(4, 4, 3, 23, "#9e6234")
    c.vline(4, 4, 26, "#c98a52")
    c.vline(6, 4, 26, "#6b3e1f")
    c.rect(25, 4, 3, 23, "#9e6234")
    c.vline(25, 4, 26, "#c98a52")
    c.vline(27, 4, 26, "#6b3e1f")
    # Lattice back slats
    for lx in (10, 15, 21):
        c.vline(lx, 6, 12, "#6b3e1f")
        c.vline(lx + 1, 6, 12, "#9e6234")
    c.hline(2, 29, 4, "#c98a52")
    c.hline(2, 29, 5, "#9e6234")
    c.hline(2, 29, 11, "#9e6234")
    c.hline(2, 29, 12, "#6b3e1f")
    # Twining vine stems climbing posts
    for vy in range(13, 25, 2):
        c.px(5 + (vy % 3 == 0), vy, "#337d3d")
        c.px(26 - (vy % 3 == 0), vy, "#337d3d")
        c.px(4, vy + 1, "#57ab48")
        c.px(27, vy + 1, "#57ab48")
    # Lush layered 4-tone shaded green grapevine canopy
    for cx, cy, rx, ry, col in (
        (16, 8, 14, 5.5, "#1d4f2e"),
        (7, 8, 5.5, 4.5, "#1d4f2e"),
        (25, 8, 5.5, 4.5, "#1d4f2e"),
        (16, 7, 13, 4.8, "#337d3d"),
        (8, 7, 4.8, 3.8, "#337d3d"),
        (24, 7, 4.8, 3.8, "#337d3d"),
        (12, 6, 7, 3.6, "#57ab48"),
        (21, 6, 6.5, 3.4, "#57ab48"),
        (16, 5, 5.5, 2.8, "#57ab48"),
        (10, 4.5, 3.5, 2.0, "#84d45b"),
        (16, 4.0, 3.5, 1.8, "#84d45b"),
        (22, 4.8, 3.0, 1.8, "#84d45b"),
    ):
        c.ellipse(cx, cy, rx, ry, col)
    # Curling leaf tendrils & dapple highlights
    for tx, ty in ((2, 9), (2, 10), (29, 9), (29, 10), (13, 12), (20, 12)):
        c.px(tx, ty, "#57ab48")
    c.px(1, 10, "#84d45b")
    c.px(30, 10, "#84d45b")
    c.px(9, 4, "#84d45b")
    c.px(15, 3, "#84d45b")
    c.px(21, 4, "#84d45b")
    # 4 plump multi-berry deep purple grape clusters hanging beneath crossbar
    for gx, gy in ((8, 13), (13, 12), (19, 13), (24, 12)):
        c.px(gx + 1, gy - 1, "#337d3d")
        # Cluster body (5w tapering to 1w)
        c.rect(gx, gy, 4, 2, "#7e389e")
        c.rect(gx, gy + 2, 4, 2, "#4c1d63")
        c.rect(gx + 1, gy + 4, 2, 2, "#4c1d63")
        c.px(gx + 1, gy + 6, "#4c1d63")
        # Individual plump berry highlights & specular gleam
        c.px(gx, gy, "#b46ee0")
        c.px(gx + 2, gy, "#b46ee0")
        c.px(gx + 1, gy + 2, "#b46ee0")
        c.px(gx + 3, gy + 1, "#7e389e")
        c.px(gx + 1, gy + 4, "#7e389e")
        c.px(gx, gy, "#f2d6ff")
        c.px(gx + 2, gy + 1, "#f2d6ff")
        c.px(gx + 1, gy + 3, "#b46ee0")
    c.outline()
    props["grape-trellis"] = c.to_image()

    # wine-barrel (18x22): rich coopered curved oak cask with riveted iron hoops & brass spigot
    c = Canvas(18, 22)
    # Curved oak cask silhouette (wider belly, tapered top/bottom)
    for y in range(3, 20):
        dy = (y - 11.0) / 8.5
        hw = int(round(7.4 - 1.9 * (dy * dy)))
        lx, rx = 9 - hw, 8 + hw
        for x in range(lx, rx + 1):
            t = (x - lx) / max(1, rx - lx)
            if t < 0.22:
                col = "#c98a52"
            elif t < 0.42:
                col = "#e8b87d"
            elif t < 0.68:
                col = "#9e6234"
            else:
                col = "#6b3e1f"
            # Curved stave seams
            if x in (lx + 3, 9, rx - 3):
                col = "#6b3e1f"
            c.px(x, y, col)
    # Concave top lid with raised oak rim, recessed plank face & brass bung stopper
    c.ellipse(9, 4.0, 5.5, 2.0, "#c98a52")
    c.ellipse(9, 4.2, 4.2, 1.3, "#6b3e1f")
    c.hline(6, 11, 4, "#9e6234")
    c.px(8, 4, "#e6b34e")  # brass bung stopper
    c.px(9, 4, "#fff2a6")
    # Two riveted wrought-iron hoops
    for hy in (8, 15):
        dy = (hy - 11.0) / 8.5
        hw = int(round(7.4 - 1.9 * (dy * dy)))
        lx, rx = 9 - hw, 8 + hw
        c.hline(lx, rx, hy, "#70798c")
        c.hline(lx, rx, hy + 1, "#353a47")
        for rx_stud in (lx + 2, lx + 5, 9, rx - 2):
            c.px(rx_stud, hy, "#d9dfe8")
            c.px(rx_stud, hy + 1, "#70798c")
    # Golden brass front spigot tap
    c.rect(8, 12, 2, 2, "#e6b34e")
    c.px(8, 12, "#fff2a6")
    c.px(9, 13, "#9c6821")
    c.px(9, 14, "#353a47")  # spout opening
    c.outline()
    props["wine-barrel"] = c.to_image()

    # scarecrow (20x34): charming straw-hatted crop field scarecrow with flannel coat & cheerful grin
    c = Canvas(20, 34)
    # Wooden cross-post
    c.rect(9, 14, 2, 19, "#9e6234")
    c.vline(9, 14, 32, "#c98a52")
    c.vline(10, 14, 32, "#6b3e1f")
    c.hline(2, 17, 15, "#9e6234")
    c.hline(2, 17, 16, "#6b3e1f")
    # Straw wisps from sleeves & hem
    for sx, sy in ((1, 15), (1, 16), (18, 15), (18, 16), (7, 25), (12, 25)):
        c.px(sx, sy, "#f5d06e")
    c.px(0, 16, "#cca34b")
    c.px(19, 16, "#cca34b")
    # Flannel coat & blue denim overalls patch
    c.rect(4, 14, 12, 4, "#c4382c")
    c.rect(6, 14, 8, 11, "#c4382c")
    c.vline(6, 15, 24, "#e85a4a")
    c.vline(13, 15, 24, "#8c221d")
    # Flannel plaid pattern
    for py in (16, 20, 23):
        c.hline(6, 13, py, "#8c221d")
    c.vline(9, 14, 24, "#8c221d")
    # Denim patch & rope belt
    c.rect(7, 19, 6, 6, "#4065b5")
    c.vline(7, 19, 24, "#6890e0")
    c.hline(6, 13, 21, "#c98a52")  # rope belt
    c.px(9, 21, "#f5d06e")
    # Burlap sack head (x=6..13, y=6..13)
    c.rect(6, 7, 8, 7, "#ebd078")
    c.vline(13, 7, 13, "#cca34b")
    c.hline(6, 13, 13, "#cca34b")
    # Button eyes, rosy cheeks & cheerful grin
    c.px(8, 9, OUTLINE)
    c.px(11, 9, OUTLINE)
    c.px(7, 11, "#f26b8a")
    c.px(12, 11, "#f26b8a")
    c.hline(9, 10, 11, "#5c3116")
    c.px(8, 11, "#5c3116")
    c.px(11, 11, "#5c3116")
    # Straw hair tufts peeking under hat
    c.px(5, 7, "#f5d06e")
    c.px(14, 7, "#cca34b")
    # Jaunty golden straw hat
    c.hline(3, 16, 6, "#cca34b")
    c.hline(4, 15, 5, "#f5d06e")
    c.rect(6, 2, 8, 3, "#f5d06e")
    c.vline(13, 2, 4, "#cca34b")
    c.hline(7, 12, 1, "#fae89c")
    c.hline(6, 13, 4, "#d45335")  # red hatband
    c.outline()
    props["scarecrow"] = c.to_image()

    # hay-bale-lg (24x18): stacked golden-straw tied hay bales with twine bindings
    c = Canvas(24, 18)
    # Bottom wide bale (x=2..21, y=8..16)
    c.rect(2, 8, 20, 8, "#d49a35")
    c.hline(2, 21, 8, "#f0c456")
    c.hline(2, 21, 9, "#fae078")
    c.hline(2, 21, 15, "#9c6821")
    # Top stacked bale (x=5..18, y=2..9)
    c.rect(5, 2, 14, 7, "#f0c456")
    c.hline(5, 18, 2, "#fae078")
    c.hline(5, 18, 8, "#9c6821")
    # Straw grain texture & protruding wisps
    for sx, sy in ((4, 11), (8, 13), (13, 11), (18, 12), (7, 5), (12, 4), (15, 6)):
        c.hline(sx, sx + 2, sy, "#fae078")
        c.px(sx + 1, sy + 1, "#9c6821")
    for wx, wy in ((1, 11), (1, 13), (22, 10), (22, 13), (4, 4), (19, 5)):
        c.px(wx, wy, "#f0c456")
    # Twine bindings
    for tx in (7, 16):
        c.vline(tx, 8, 15, "#6b3e1f")
        c.vline(tx + 1, 9, 14, "#9e3124")
    for tx in (9, 14):
        c.vline(tx, 2, 8, "#6b3e1f")
        c.vline(tx + 1, 3, 7, "#9e3124")
    c.outline()
    props["hay-bale-lg"] = c.to_image()

    # pig-shelter (36x28): cozy cedar A-frame pigpen lean-to shelter with straw bedding
    c = Canvas(36, 28)
    # Wooden side walls behind gable overhang (x=4..31, y=13..25)
    c.rect(5, 13, 26, 13, "#8a4f25")
    c.vline(5, 13, 25, "#b8733d")
    c.vline(30, 13, 25, "#5c3116")
    for y in (16, 20, 23):
        c.hline(5, 30, y, "#5c3116")
    # Shingled A-frame cedar gable roof (y=2..15)
    for y in range(2, 16):
        hw = 3 + int(round((y - 2) * 1.08))
        lx, rx = max(1, 18 - hw), min(34, 17 + hw)
        for x in range(lx, rx + 1):
            if x <= lx + 2:
                col = "#e8b87d"
            elif x >= rx - 2:
                col = "#5c3116"
            elif y % 3 == 0:
                col = "#6b3e1f"
            elif x < 18:
                col = "#c98a52"
            else:
                col = "#9e6234"
            c.px(x, y, col)
    # Front gable timber trim
    for y in range(5, 15):
        hw = max(1, int(round((y - 5) * 1.1)))
        c.hline(18 - hw, 17 + hw, y, "#b8733d" if y < 11 else "#8a4f25")
    # Shadowed doorway opening (x=11..24, y=14..25)
    c.rect(11, 14, 14, 12, "#1c1420")
    c.rect(12, 13, 12, 2, "#2c1d18")
    c.vline(10, 14, 25, "#c98a52")
    c.vline(25, 14, 25, "#6b3e1f")
    # Golden straw bedding peeking warmly out front (y=22..26)
    c.rect(11, 23, 14, 3, "#d49a35")
    c.rect(12, 22, 12, 3, "#f0c456")
    c.hline(13, 21, 22, "#fae078")
    for wx, wy in ((9, 25), (10, 24), (15, 26), (20, 26), (25, 25), (26, 24)):
        c.px(wx, wy, "#f0c456")
    c.outline()
    props["pig-shelter"] = c.to_image()

    # lumber-stack (32x20)
    c = Canvas(32, 20)
    for row in range(3):
        y = 14 - row * 4
        c.rect(3 + row * 2, y, 26 - row * 4, 4, "#c98a52")
        c.hline(3 + row * 2, 28 - row * 2, y, "#e8b87d")
        c.rect(24 - row * 2, y + 1, 4, 2, "#7d4521")
    c.outline()
    props["lumber-stack"] = c.to_image()

    # crate-produce (20x18)
    c = Canvas(20, 18)
    c.rect(2, 7, 16, 9, "#9e6234")
    c.hline(2, 17, 11, "#6b3e1f")
    c.vline(6, 7, 15, "#c98a52")
    c.vline(13, 7, 15, "#c98a52")
    # Apples & turnips
    for px, py, col in ((5, 5, "#e84a3c"), (9, 4, "#e84a3c"), (13, 5, "#b46be0"), (7, 6, "#5eb042"), (11, 6, "#fffaf0")):
        c.rect(px, py, 3, 3, col)
    c.outline()
    props["crate-produce"] = c.to_image()

    # poultry-sign (20x22)
    c = Canvas(20, 22)
    c.rect(9, 10, 2, 10, "#7d4521")
    c.rect(3, 3, 14, 10, "#b5703c")
    c.rect(4, 4, 12, 8, "#faf2de")
    c.rect(7, 6, 5, 4, "#f5d06e")  # hen body
    c.px(12, 6, "#e84a3c")  # comb
    c.px(6, 8, "#fffaf0")   # egg
    c.outline()
    props["poultry-sign"] = c.to_image()

    return props


# ---------------------------------------------------------------------------
# 3. Villagers (7 archetypes x 7 frames = 49 x 24x32)
# STRICT SHARED PALETTE FOR RECOLORING
# ---------------------------------------------------------------------------

VPAL = {
    "k": OUTLINE,
    "s": "#f7d0b2",
    "S": "#e0ad8c",
    # Hair (normal)
    "h": "#5a3828",
    "H": "#362018",
    "1": "#8c5e42",
    # Hair (elder)
    "z": "#c8cdd8",
    "Z": "#8e95a6",
    "w": "#edf0f7",
    # Primary outfit / top
    "t": "#4a78b8",
    "T": "#2d4c7a",
    "l": "#7ca8e0",
    # Accent / apron / ribbon / shawl
    "a": "#d86464",
    "A": "#9c3a3a",
    "p": "#f29898",
    # Pants / skirt
    "b": "#5a5248",
    "B": "#38322c",
    # Non-colliding details (eyes, boots, glasses rim, cane, shirt collar)
    "e": "#fffaf0",   # eye white
    "i": "#3e5c76",   # eye iris
    "c": "#f2ede4",   # inner shirt collar
    "o": "#6e472b",   # boots / wood cane
    "O": "#422817",   # boots dark
    "g": "#c8a658",   # glasses rim
}


def stamp_rows(c: Canvas, ox: int, oy: int, rows: list[str]) -> None:
    for ry, row in enumerate(rows):
        for rx, ch in enumerate(row):
            if ch != ".":
                c.px(ox + rx, oy + ry, VPAL[ch])


def build_villager_archetype(kind: str) -> list[tuple[str, Image.Image]]:
    is_elder = kind in ("elder_m", "elder_f")
    is_kid = kind in ("kid_boy", "kid_girl")

    hc_l, hc_m, hc_d = ("w", "z", "Z") if is_elder else ("1", "h", "H")

    # Head front (16x14 for adults, 16x12 for kids)
    def head_front() -> list[str]:
        if kind == "elder_m":
            return [
                "....wwwwwwww....",
                "..wwzzzzzzzzZZ..",
                ".wwzzzzzzzzzzZZ.",
                ".ZZzzzzzzzzzzZZ.",
                ".ZZSSSSSSSSSSZZ.",
                ".ZsswwwwsswwwwZ.",
                ".ZssgessssgesSZ.",
                ".ZssgkksssgkkSZ.",
                ".ZssgiksssgikSZ.",
                "..SsswwwwwwssS..",
                "..SwwwwzzzzwwS..",
                "...ZZzzzzzzZZ...",
                "....SSssssSS....",
                "....ccaaaaAc....",
            ]
        if kind == "elder_f":
            return [
                ".....wwwwww.....",
                "...wwzzzzzzZZ...",
                "..wwzzzzzzzzZZ..",
                ".wwzzzzzzzzzzZZ.",
                ".ZZzzzzzzzzzzZZ.",
                ".ZZSSssssssSSZZ.",
                ".ZssggssssggssZ.",
                ".ZssgessssgessZ.",
                ".ZssgkksssgkksZ.",
                "..Sssiksssikss..",
                "..SssssssssssS..",
                "...SSssssssSS...",
                "....SSssssSS....",
                "....ppaaaaAp....",
            ]
        if kind == "kid_boy":
            return [
                "...aaaaaaaaaa...",
                "..aaappppaaaaA..",
                ".AAaaaaaaaaaaAA.",
                ".11hhhhhhhhhhHH.",
                ".1hhSSssssSShhH.",
                ".HhsseesssseesH.",
                "..ssskkssskkss..",
                "..sssiksssikss..",
                "..SssssssssssS..",
                "...SSssssssSS...",
                "....SSssssSS....",
                "....ccaaaaAc....",
            ]
        if kind == "kid_girl":
            return [
                "....11111111....",
                "..pa1hhhhhh1ap..",
                ".paa1hhhhhh1aap.",
                ".AA1hhhhhhhh1AA.",
                ".hhSSssssssSShh.",
                ".hhssseessseesh.",
                ".Hhssskkssskksh.",
                "..Hsssiksssiks..",
                "..SssssssssssS..",
                "...SSssssssSS...",
                "....SSssssSS....",
                "....ppaaaaAp....",
            ]
        if kind == "woman_apron":
            return [
                "....11111111....",
                "..11hhhhhhhhHH..",
                ".11hhhhhhhhhhHH.",
                ".1hhhhhhhhhhhhH.",
                ".hhHHHHHHHHHHhh.",
                ".hhSShSSSShSShh.",
                ".hssssssssssssh.",
                ".hssseessseessh.",
                ".HssskkssskkssH.",
                ".HsssiksssikssH.",
                "..hSssssssssSh..",
                "..1hSSssssSSHh..",
                "..hh.SSssSS..H..",
                "..Hh.ccaaaaAc...",
            ]
        if kind == "librarian":
            return [
                ".....111111.....",
                "....1hhhhhhH....",
                "..11hhhhhhhhHH..",
                ".11hhhhhhhhhhHH.",
                ".hhHHHHHHHHHHhh.",
                ".hhSSssssssSShh.",
                ".hssggssssggssh.",
                ".hssgessssgessh.",
                ".HssgkksssgkksH.",
                ".HssgiksssgiksH.",
                "..SSssssssssSS..",
                "...SSssssssSS...",
                "....SSssssSS....",
                "....ccaaaaAc....",
            ]
        # man_vest
        return [
            "....11111111....",
            "..111hhhhhhHHH..",
            ".11hhhhhhhhhhHH.",
            ".1hhhhhhhhhhhhH.",
            ".HhHHHHHHHHHHhH.",
            ".HhSSssssssSShH.",
            ".HssseessseessH.",
            ".HssskkssskkssH.",
            "..sssiksssikss..",
            "..SssssssssssS..",
            "...SSssssssSS...",
            "...SSssssssSS...",
            "....SSssssSS....",
            "....ccaaaaAc....",
        ]

    # Head side (16x14 for adults, 16x12 for kids) facing right
    def head_side() -> list[str]:
        if kind == "elder_m":
            return [
                "....wwwwwww.....",
                "..wwzzzzzzZZ....",
                ".wwzzzzzzzzZZ...",
                ".ZZZzzzzzzzzZ...",
                ".ZZZzzzzzzzzZ...",
                ".ZZZSSssssssZ...",
                ".ZZZsswwwwss....",
                ".ZZZssgesss.....",
                ".ZZZssgkksSs....",
                "..ZZssgiksS.....",
                "...Ssswwwwss....",
                "...SzzzzzzZZ....",
                "....SSssssS.....",
                "....ccaaaaAc....",
            ]
        if kind == "elder_f":
            return [
                "...wwwwww.......",
                "..wwzzzzzzZZ....",
                ".wwzzzzzzzzZZ...",
                ".ZZZzzzzzzzzZZ..",
                ".ZZZzzzzzzzzZZ..",
                ".ZZZSSssssssZ...",
                ".ZZZssggssss....",
                ".ZZZssgesss.....",
                ".ZZZssgkksSs....",
                "..ZZssgiksS.....",
                "...Sssssssss....",
                "...SSssssssS....",
                "....SSssssS.....",
                "....ppaaaaAp....",
            ]
        if kind == "kid_boy":
            return [
                "...aaaaaaaaa....",
                "..aaapppaaaaaa..",
                ".AAaaaaaaaaaaA..",
                ".11hhhhhhhhhhH..",
                ".1hhhSSssssss...",
                ".1hhhsssekss....",
                ".HhhhssskksSs...",
                "..hhhsssiksS....",
                "..SSssssssss....",
                "...SSssssss.....",
                "....SSssssS.....",
                "....ccaaaaAc....",
            ]
        if kind == "kid_girl":
            return [
                "....1111111.....",
                "..pa1hhhhhhH....",
                ".aa1hhhhhhhhH...",
                ".11hhhhhhhhhH...",
                ".1hhhSSsssss....",
                ".hhhssseksSs....",
                ".hhhssskksSs....",
                "..hhsssiksSs....",
                "..SSssssssss....",
                "...SSssssss.....",
                "....SSssssS.....",
                "....ppaaaaAp....",
            ]
        if kind == "librarian":
            return [
                ".1111...........",
                "1hhhh11111......",
                ".HhhhhhhhhHH....",
                ".1hhhhhhhhhhH...",
                ".1hhhhhhhhhhH...",
                "..hhhhSSsssss...",
                "..hhhssggssss...",
                "..hhhssgesss....",
                "..HhhssgkksSs...",
                "...HhssgiksS....",
                "...SSsssssss....",
                "...SSssssss.....",
                "....SSssssS.....",
                "....ccaaaaAc....",
            ]
        if kind == "woman_apron":
            return [
                "....1111111.....",
                "..11hhhhhhHH....",
                ".11hhhhhhhhHH...",
                ".1hhhhhhhhhhH...",
                ".1hhhhhhhhhhH...",
                ".hhhhhSSsssss...",
                ".hhhhssseksss...",
                ".1hhhssskksSs...",
                ".hhHhsssiksS....",
                ".1h.SSssssss....",
                ".Hh..SSssssS....",
                ".hh..SSsssS.....",
                ".....SSssS......",
                "....ccaaaaAc....",
            ]
        return [
            "....1111111.....",
            "..11hhhhhhHH....",
            ".11hhhhhhhhHH...",
            ".1hhhhhhhhhhH...",
            ".1hhhhhhhhhhH...",
            ".hhhhhSSsssss...",
            ".hhhhssseksss...",
            ".HhhhssskksSs...",
            "..hhhsssiksS....",
            "..SSssssssss....",
            "...SSssssss.....",
            "...SSsssssS.....",
            "....SSssssS.....",
            "....ccaaaaAc....",
        ]

    def head_back() -> list[str]:
        if is_kid:
            rows = [
                f"....{hc_l*8}....",
                f"..{hc_l*2}{hc_m*8}{hc_d*2}..",
                f".{hc_l*2}{hc_m*10}{hc_d*2}.",
                f".{hc_l}{hc_m*11}{hc_d*2}.",
                f".{hc_m*12}{hc_d*2}.",
                f".{hc_m*12}{hc_d*2}.",
                f".{hc_m*11}{hc_d*3}.",
                f"..{hc_m*10}{hc_d*2}..",
                f"..{hc_d*10}..",
                f"...{hc_d*8}...",
                "....SSssssSS....",
                "....ccaaaaAc....",
            ]
            if kind == "kid_boy":
                rows[0] = "...aaaaaaaaaa..."
                rows[1] = "..aaapppaaaaaA.."
                rows[2] = ".AAaaaaaaaaaaAA."
            elif kind == "kid_girl":
                rows[1] = "..pa1hhhhhh1ap.."
                rows[2] = ".paa1hhhhhh1aap."
                rows[3] = ".AA1hhhhhhhh1AA."
                rows[11] = "....ppaaaaAp...."
            return rows

        rows = [
            f"....{hc_l*8}....",
            f"..{hc_l*2}{hc_m*8}{hc_d*2}..",
            f".{hc_l*2}{hc_m*10}{hc_d*2}.",
            f".{hc_l}{hc_m*11}{hc_d*2}.",
            f".{hc_m*12}{hc_d*2}.",
            f".{hc_m*12}{hc_d*2}.",
            f".{hc_m*12}{hc_d*2}.",
            f".{hc_m*11}{hc_d*3}.",
            f"..{hc_m*10}{hc_d*2}..",
            f"..{hc_d*10}..",
            f"...{hc_d*8}...",
            "....SSssssSS....",
            "....SSssssSS....",
            "....ccaaaaAc....",
        ]
        if kind == "librarian":
            rows[0] = ".....111111....."
            rows[1] = "....1hhhhhhH...."
        elif kind == "elder_f":
            rows[0] = ".....wwwwww....."
            rows[1] = "...wwzzzzzzZZ..."
            rows[13] = "....ppaaaaAp...."
        elif kind == "woman_apron":
            rows[10] = ".....1hhHH......"
            rows[11] = ".....hhHH......."
            rows[12] = ".....hHH........"
        return rows

    def body_front() -> list[str]:
        if kind == "elder_m":
            return [
                "..lttccaaTTl..",
                ".ltllccaaTTtT.",
                ".sTttccaaTTTs.",
                ".o.TTTTTTT..S.",
                ".o.TTTTTTT....",
                ".o.bbbbbbb....",
            ]
        if kind == "elder_f":
            return [
                "..aaattllaaa..",
                ".paapttttppAA.",
                ".sAttttttttAs.",
                ".S.bbbbbbbb.S.",
                "...bBBBBBBb...",
                "...bbbbbbbb...",
            ]
        if kind == "kid_boy":
            return [
                "..tttccccttt..",
                ".stttttttttTs.",
                ".S.TattttaT.S.",
                "...TTTTTTTT...",
                "...bbbbbbbb...",
            ]
        if kind == "kid_girl":
            return [
                "..lltaaaatll..",
                ".sttttppptTTs.",
                ".S.ttTTTTtt.S.",
                "...bbbbbbbb...",
                "...bBBBBBBb...",
            ]
        if kind == "woman_apron":
            return [
                "..lttccaaTTl..",
                ".stttaaaatTTs.",
                ".S.pppppppp.S.",
                "...aaaaaaaa...",
                "...bbbbbbbb...",
                "...bBBBBBBb...",
            ]
        if kind == "librarian":
            return [
                "..lttccaaTTl..",
                ".stttTTTTtTTs.",
                ".S.tttttttt.S.",
                "...tTTTTTTt...",
                "...bbbbbbbb...",
                "...bBBBBBBb...",
            ]
        # man_vest
        return [
            "..lttccaaTTl..",
            ".sttttccctTTs.",
            ".S.ttTTTTtt.S.",
            "...tTTTTTTt...",
            "...bbbbbbbb...",
            "...bBBBBBBb...",
        ]

    def body_side(walk_phase: int) -> list[str]:
        if kind == "elder_m":
            return [
                "....lttcaT....",
                "...stttttTs..." if walk_phase == 0 else "....tttttTs...",
                "....TTTTTTs..." if walk_phase == 0 else "....TTTTTTso..",
                "....TTTTTT.o..",
                "....bbbbbb.o..",
                "....bBBBBb.o..",
            ]
        if kind == "elder_f":
            return [
                "....aaattA....",
                "...saattpTs..." if walk_phase == 0 else "....attttts...",
                "....ttttTTT...",
                "....bbbbbbb...",
                "....bBBBBBb...",
                "....bbbbbbb...",
            ]
        if kind == "kid_boy":
            return [
                "....ttcctT....",
                "...stttttTs..." if walk_phase == 0 else "....tttttTs...",
                "....atttta....",
                "....TTTTTT....",
                "....bbbbbb....",
            ]
        if kind == "kid_girl":
            return [
                "....ttaatT....",
                "...stttpTTs..." if walk_phase == 0 else "....tttpTTs...",
                "....tTTTTT....",
                "....bbbbbb....",
                "....bBBBBb....",
            ]
        if kind == "woman_apron":
            return [
                "....lttcaT....",
                "...staaaatTs.." if walk_phase == 0 else "....taaatTs...",
                "....ppppppp...",
                "....aaaaaaa...",
                "....bbbbbbb...",
                "....bBBBBBb...",
            ]
        return [
            "....lttcaT....",
            "...stttttTs..." if walk_phase == 0 else "....tttttTs...",
            "....tTTTTTT...",
            "....tTTTTTT...",
            "....bbbbbbb...",
            "....bBBBBBb...",
        ]

    def legs_front() -> list[str]:
        if kind == "elder_m":
            return [
                ".o.bbb..bbb...",
                ".o.BBB..BBB...",
                ".o.ooo..ooo...",
                ".o.oOO..OOo...",
                ".O.OOO..OOO...",
            ]
        if kind in ("elder_f", "woman_apron", "librarian"):
            return [
                "...bbbbbbbb...",
                "...bBBBBBBb...",
                "...ooo..ooo...",
                "...oOO..OOo...",
                "..OOOO..OOOO..",
            ]
        if is_kid:
            return [
                "...bbb..bbb...",
                "...oOO..OOo...",
                "..OOOO..OOOO..",
                "..OOOO..OOOO..",
            ]
        return [
            "...bbb..bbb...",
            "...BBB..BBB...",
            "...ooo..ooo...",
            "...oOO..OOo...",
            "..OOOO..OOOO..",
        ]

    def legs_side(walk_phase: int) -> list[str]:
        if kind == "elder_m":
            if walk_phase == 0:
                return [
                    "....bbbbbb.o..",
                    "...BBB..bb.o..",
                    "..ooo....ooo..",
                    "..OOOO..OOOOo.",
                    "..OOOO..OOOOO.",
                ]
            return [
                "....bbbbbb.o..",
                "...bbb..BB.o..",
                "..ooo....ooo..",
                "..OOOO..OOOOo.",
                "..OOOO..OOOOO.",
            ]
        if kind in ("elder_f", "woman_apron", "librarian"):
            if walk_phase == 0:
                return [
                    "....bbbbbbb...",
                    "...bBB...BBb..",
                    "...oOO....Oo..",
                    "..OOOO...OOOO.",
                    "..OOOO...OOOO.",
                ]
            return [
                "....bbbbbbb...",
                "...BBb...bBB..",
                "...oO....OOo..",
                "..OOOO...OOOO.",
                "..OOOO...OOOO.",
            ]
        if is_kid:
            if walk_phase == 0:
                return [
                    "...bbb..bbb...",
                    "..oOO....OOo..",
                    "..OOOO..OOOO..",
                    "..OOOO..OOOO..",
                ]
            return [
                "...bbb..bbb...",
                "...Oo....oO...",
                "..OOO....OOO..",
                "..OOO....OOO..",
            ]
        if walk_phase == 0:
            return [
                "....bbbbbbb...",
                "...BBB...bbb..",
                "..ooo.....ooo.",
                "..OOOO...OOOO.",
                "..OOOO...OOOO.",
            ]
        return [
            "....bbbbbbb...",
            "...bbb...BBB..",
            "..ooo.....ooo.",
            "..OOOO...OOOO.",
            "..OOOO...OOOO.",
        ]

    def render_pose(facing: str, bob_y: int = 0, walk_phase: int = 0) -> Image.Image:
        c = Canvas(24, 32)
        if facing == "down":
            lf = legs_front()
            bf = body_front()
            hf = head_front()
            ly = 30 - len(lf)
            by = ly - len(bf) + bob_y
            hy = by - len(hf) + 1
            stamp_rows(c, 5, ly, lf)
            stamp_rows(c, 5, by, bf)
            stamp_rows(c, 4, hy, hf)
        elif facing == "up":
            lf = legs_front()
            bf = body_front()
            hb = head_back()
            ly = 30 - len(lf)
            by = ly - len(bf) + bob_y
            hy = by - len(hb) + 1
            stamp_rows(c, 5, ly, lf)
            stamp_rows(c, 5, by, bf)
            stamp_rows(c, 4, hy, hb)
        else:
            ls = legs_side(walk_phase)
            bs = body_side(walk_phase)
            hs = head_side()
            ly = 30 - len(ls)
            by = ly - len(bs) + bob_y
            hy = by - len(hs) + 1
            stamp_rows(c, 5, ly, ls)
            stamp_rows(c, 5, by, bs)
            stamp_rows(c, 4, hy, hs)
            if facing == "left":
                c = c.flip_x()
        c.outline()
        return c.to_image()

    frames = [
        (f"{kind}-down-idle-a", render_pose("down", bob_y=0)),
        (f"{kind}-down-idle-b", render_pose("down", bob_y=1)),
        (f"{kind}-left-walk-a", render_pose("left", bob_y=0, walk_phase=0)),
        (f"{kind}-left-walk-b", render_pose("left", bob_y=1, walk_phase=1)),
        (f"{kind}-right-walk-a", render_pose("right", bob_y=0, walk_phase=0)),
        (f"{kind}-right-walk-b", render_pose("right", bob_y=1, walk_phase=1)),
        (f"{kind}-up-idle-a", render_pose("up", bob_y=0)),
    ]
    return frames


# ---------------------------------------------------------------------------
# ---------------------------------------------------------------------------
# 4. Animals (animals_exp.png: 24x24 pink pig + 32x32 chestnut horse)
# ---------------------------------------------------------------------------

APAL = {
    "k": OUTLINE,
    "w": "#fffaf0",
    # Pink Pig
    "h": "#ffc7d4",
    "p": "#f59eb3",
    "s": "#d9758d",
    "n": "#e86b86",
    "N": "#9e3b52",
    "q": "#783d4d",
    # Chestnut Horse
    "c": "#a6552c",
    "d": "#783819",
    "l": "#cf7344",
    "z": "#f2dec4",
    "Z": "#ccb293",
    "m": "#3b2016",
    "M": "#5c3526",
    "v": "#2b1a14",
}


def _stamp_animal_rows(c: Canvas, ox: int, oy: int, rows: list[str]) -> None:
    for ry, row in enumerate(rows):
        for rx, ch in enumerate(row):
            if ch != ".":
                c.px(ox + rx, oy + ry, APAL[ch])


def _draw_pig_left(pose: str) -> Canvas:
    """Draw a 24x24 plump retro chibi pink pig facing left."""
    c = Canvas(24, 24)
    if pose == "idle_a":
        rows = [
            "......................",
            "......................",
            "......................",
            "......................",
            ".....hh...............",
            "....hpphhh............",
            "...hppphhhpp..........",
            "...hpphppppppph.......",
            "..hpkwppppppppph.pp...",
            "..hppppppppppppps..p..",
            ".nnpppppppppppppsp....",
            ".NnNpppppppppppps.....",
            "..nnpsssssssssssp.....",
            "...sssssssssssss......",
            "....qq.qq...qq.qq.....",
            "....qq.qq...qq.qq.....",
        ]
        _stamp_animal_rows(c, 1, 4, rows)
    elif pose == "idle_b":
        rows = [
            "......................",
            "......................",
            "......................",
            "......................",
            "......................",
            ".....hh...............",
            "....hpphhh............",
            "...hppphhhpp..........",
            "...hpphppppppph.......",
            "..hpkwppppppppph..p...",
            "..hpppppppppppppsp....",
            ".nnppppppppppppps.p...",
            ".NnNpppppppppppps.....",
            "..nnpsssssssssssp.....",
            "....qq.qq...qq.qq.....",
            "....qq.qq...qq.qq.....",
        ]
        _stamp_animal_rows(c, 1, 4, rows)
    elif pose == "walk_a":
        rows = [
            "......................",
            "......................",
            "......................",
            ".....hh...............",
            "....hpphhh............",
            "...hppphhhpp..........",
            "...hpphppppppph.......",
            "..hpkwppppppppph.pp...",
            "..hppppppppppppps..p..",
            ".nnpppppppppppppsp....",
            ".NnNpppppppppppps.....",
            "..nnpsssssssssssp.....",
            "...qq.ssssssssss.qq...",
            "..qq...qq...qq....qq..",
            ".......qq...qq........",
        ]
        _stamp_animal_rows(c, 1, 4, rows)
    else:  # walk_b
        rows = [
            "......................",
            "......................",
            "......................",
            ".....hh...............",
            "....hpphhh............",
            "...hppphhhpp..........",
            "...hpphppppppph.......",
            "..hpkwppppppppph..p...",
            "..hpppppppppppppsp....",
            ".nnppppppppppppps.p...",
            ".NnNpppppppppppps.....",
            "..nnpsssssssssssp.....",
            ".....qqssssssssqq.....",
            "....qq..qq..qq........",
            "........qq..qq........",
        ]
        _stamp_animal_rows(c, 1, 4, rows)
    c.outline()
    return c


def _draw_horse_left(pose: str) -> Canvas:
    """Draw a 32x32 Harvest Moon chestnut horse facing left."""
    c = Canvas(32, 32)
    if pose == "idle_a":
        rows = [
            ".......cc.m...................",
            "......lcclm...................",
            ".....mzcclmM..................",
            "....mzzccclmM.................",
            "...zzckwcccmMm................",
            "..zzzcclcccmMm................",
            "..ZZZcccccmmMm................",
            "....ddccccmMm.................",
            ".....dccccmmllllllcc..........",
            ".....dcccccccllccccccm........",
            ".....dcccccclcccccccccmMm.....",
            "......dcccccccccccccccdmMm....",
            "......dcccccccccccccccd.mMm...",
            ".......ddddddddddddddd...mMm..",
            "........cc.cc...cc.cc.....mM..",
            "........cc.cc...cc.cc......m..",
            "........dd.dd...dd.dd.........",
            "........dd.dd...dd.dd.........",
            "........vv.vv...vv.vv.........",
        ]
        _stamp_animal_rows(c, 1, 7, rows)
    elif pose == "idle_b":
        rows = [
            "..............................",
            ".......cc.m...................",
            "......lcclm...................",
            ".....mzcclmM..................",
            "....mzzccclmM.................",
            "...zzckwcccmMm................",
            "..zzzcclcccmMm................",
            "..ZZZcccccmmMm................",
            "....ddccccmMm.................",
            ".....dccccmmllllllcc..........",
            ".....dcccccccllccccccm........",
            ".....dcccccclcccccccccmM......",
            "......dcccccccccccccccdmMm....",
            "......dcccccccccccccccd..mMm..",
            ".......ddddddddddddddd....mM..",
            "........cc.cc...cc.cc......m..",
            "........cc.cc...cc.cc.........",
            "........dd.dd...dd.dd.........",
            "........vv.vv...vv.vv.........",
        ]
        _stamp_animal_rows(c, 1, 7, rows)
    elif pose == "walk_a":
        rows = [
            ".......cc.m...................",
            "......lcclm...................",
            ".....mzcclmM..................",
            "....mzzccclmM.................",
            "...zzckwcccmMm................",
            "..zzzcclcccmMm................",
            "..ZZZcccccmmMm................",
            "....ddccccmMm.................",
            ".....dccccmmllllllcc..........",
            ".....dcccccccllccccccmMm......",
            ".....dcccccclcccccccccmMmMm...",
            "......dcccccccccccccccd..mMm..",
            "......dcccccccccccccccd....m..",
            ".......ddddddddddddddd........",
            "......cc...cc...cc...cc.......",
            ".....cc....cc...cc....cc......",
            ".....dd....dd...dd....dd......",
            ".....vv....dd...vv....dd......",
            "...........vv.........vv......",
        ]
        _stamp_animal_rows(c, 1, 6, rows)
    else:  # walk_b
        rows = [
            ".......cc.m...................",
            "......lcclm...................",
            ".....mzcclmM..................",
            "....mzzccclmM.................",
            "...zzckwcccmMm................",
            "..zzzcclcccmMm................",
            "..ZZZcccccmmMm................",
            "....ddccccmMm.................",
            ".....dccccmmllllllcc..........",
            ".....dcccccccllccccccmMm......",
            ".....dcccccclcccccccccmMm.....",
            "......dcccccccccccccccd.mMm...",
            "......dcccccccccccccccd...mM..",
            ".......ddddddddddddddd........",
            ".......cc..cc....cc..cc.......",
            "........cc.cc....cc..cc.......",
            "........dd.dd...dd...dd.......",
            "........dd.vv...dd...vv.......",
            "........vv......vv............",
        ]
        _stamp_animal_rows(c, 1, 6, rows)
    c.outline()
    return c


def build_animals_exp() -> list[tuple[str, Image.Image]]:
    """Build 8 pink pig (24x24) + 8 chestnut horse (32x32) frames."""
    items: list[tuple[str, Image.Image]] = []
    poses = [
        ("idle-a", "idle_a"),
        ("idle-b", "idle_b"),
        ("walk-a", "walk_a"),
        ("walk-b", "walk_b"),
    ]
    # Pig left & right
    pig_left: list[tuple[str, Canvas]] = []
    for label, pkey in poses:
        canv = _draw_pig_left(pkey)
        pig_left.append((label, canv))
        items.append((f"pig-left-{label}", canv.to_image()))
    for label, canv in pig_left:
        items.append((f"pig-right-{label}", canv.flip_x().to_image()))

    # Horse left & right
    horse_left: list[tuple[str, Canvas]] = []
    for label, pkey in poses:
        canv = _draw_horse_left(pkey)
        horse_left.append((label, canv))
        items.append((f"horse-left-{label}", canv.to_image()))
    for label, canv in horse_left:
        items.append((f"horse-right-{label}", canv.flip_x().to_image()))

    return items


# ---------------------------------------------------------------------------
# Sheet Packing & Export
# ---------------------------------------------------------------------------

def pack_variable_sheet(
    items: list[tuple[str, Image.Image]],
    max_width: int = 512,
    pad: int = 2,
) -> tuple[Image.Image, dict[str, dict[str, int]]]:
    x = 0
    y = 0
    row_h = 0
    placed: list[tuple[str, Image.Image, int, int]] = []
    sheet_w = 0

    for name, img in items:
        w, h = img.size
        if x > 0 and x + w > max_width:
            x = 0
            y += row_h + pad
            row_h = 0
        placed.append((name, img, x, y))
        sheet_w = max(sheet_w, x + w)
        x += w + pad
        row_h = max(row_h, h)

    sheet_h = y + row_h
    sheet = Image.new("RGBA", (sheet_w, sheet_h), (0, 0, 0, 0))
    frames: dict[str, dict[str, int]] = {}
    for name, img, px, py in placed:
        sheet.paste(img, (px, py))
        w, h = img.size
        frames[name] = {"x": px, "y": py, "w": w, "h": h}
    return sheet, frames


def pack_villagers_sheet(
    rows: list[list[tuple[str, Image.Image]]],
) -> tuple[Image.Image, dict[str, dict[str, int]]]:
    cols = 7
    cw, ch = 24, 32
    sheet = Image.new("RGBA", (cols * cw, len(rows) * ch), (0, 0, 0, 0))
    frames: dict[str, dict[str, int]] = {}
    for r_idx, row_frames in enumerate(rows):
        for c_idx, (name, img) in enumerate(row_frames):
            x, y = c_idx * cw, r_idx * ch
            sheet.paste(img, (x, y))
            frames[name] = {
                "col": c_idx,
                "row": r_idx,
                "x": x,
                "y": y,
                "w": cw,
                "h": ch,
            }
    return sheet, frames


def main() -> None:
    buildings_dict = build_buildings()
    building_items = [(name, pair[0]) for name, pair in buildings_dict.items()]
    buildings_img, buildings_frames = pack_variable_sheet(building_items, max_width=512, pad=2)

    props_dict = build_props()
    props_items = list(props_dict.items())
    props_img, props_frames = pack_variable_sheet(props_items, max_width=320, pad=2)

    archetypes = [
        "elder_m",
        "elder_f",
        "kid_boy",
        "kid_girl",
        "woman_apron",
        "man_vest",
        "librarian",
    ]
    villager_rows = [build_villager_archetype(k) for k in archetypes]
    villagers_img, villagers_frames = pack_villagers_sheet(villager_rows)

    animal_items = build_animals_exp()
    animals_img, animals_frames = pack_variable_sheet(animal_items, max_width=256, pad=2)

    catalog = {
        "art_source": "code",
        "disclosure": "code-drawn, no image model",
        "sheets": {
            "buildings_exp": {
                "file": "buildings_exp.png",
                "frames": buildings_frames,
            },
            "props_exp": {
                "file": "props_exp.png",
                "frames": props_frames,
            },
            "villagers_extra": {
                "file": "villagers_extra.png",
                "cellSize": [24, 32],
                "columns": 7,
                "rows": 7,
                "frames": villagers_frames,
            },
            "animals_exp": {
                "file": "animals_exp.png",
                "frames": animals_frames,
            },
        },
    }

    for out_dir in OUT_DIRS:
        out_dir.mkdir(parents=True, exist_ok=True)
        buildings_img.save(out_dir / "buildings_exp.png")
        props_img.save(out_dir / "props_exp.png")
        villagers_img.save(out_dir / "villagers_extra.png")
        animals_img.save(out_dir / "animals_exp.png")
        (out_dir / "expansion_catalog.json").write_text(
            json.dumps(catalog, indent=2) + "\n", encoding="utf-8"
        )

    fences_retro_img = build_fences_retro()
    fences_retro_targets = [
        Path(r"D:\Farm Game V2\MineralTown2D\assets_retro\fences_retro.png"),
        Path(r"D:\Farm Game V2\Assets\_Game\Art\MineralTown2D_Retro\out\fences_retro.png"),
    ]
    for fpath in fences_retro_targets:
        if fpath.parent.is_dir():
            fences_retro_img.save(fpath)

    print(
        f"Generated buildings_exp={len(buildings_frames)} ({buildings_img.size}), "
        f"props_exp={len(props_frames)} ({props_img.size}), "
        f"villagers_extra={len(villagers_frames)} ({villagers_img.size}), "
        f"animals_exp={len(animals_frames)} ({animals_img.size}), "
        f"fences_retro={fences_retro_img.size} "
        f"to {len(OUT_DIRS)} directories."
    )


if __name__ == "__main__":
    main()
