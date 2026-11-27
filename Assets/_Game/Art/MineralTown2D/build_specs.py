"""Generate all Harvest Moon: Friends of Mineral Town style PixelSpec JSON files.

Every asset produced from these specs is code-drawn via agent-sprite-forge's
codeart2d PixelSpec pipeline (no image model).
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SPECS_DIR = ROOT / "specs"


def pad_rows(rows: list[str], w: int, h: int) -> list[str]:
    if len(rows) > h:
        raise ValueError(f"Expected <= {h} rows, got {len(rows)}")
    out = []
    for r in rows:
        if len(r) > w:
            raise ValueError(f"Row length {len(r)} > {w}: {r!r}")
        out.append(r + "." * (w - len(r)))
    while len(out) < h:
        out.append("." * w)
    return out


def make_grid(w: int, h: int, fill: str = ".") -> list[list[str]]:
    return [[fill for _ in range(w)] for _ in range(h)]


def put(g: list[list[str]], x: int, y: int, ch: str) -> None:
    if 0 <= y < len(g) and 0 <= x < len(g[0]):
        g[y][x] = ch


def fill_rect(g: list[list[str]], x0: int, y0: int, w: int, h: int, ch: str) -> None:
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            put(g, x, y, ch)


def fill_ellipse(
    g: list[list[str]], cx: float, cy: float, rx: float, ry: float, ch: str
) -> None:
    h, w = len(g), len(g[0])
    for y in range(h):
        for x in range(w):
            dx = (x + 0.5 - cx) / rx
            dy = (y + 0.5 - cy) / ry
            if dx * dx + dy * dy <= 1.0:
                g[y][x] = ch


def grid_to_rows(g: list[list[str]]) -> list[str]:
    return ["".join(row) for row in g]


def smooth_silhouette(g: list[list[str]], iterations: int = 1) -> None:
    """Remove isolated 1px protruding spikes/notches that cause L-corner QA failures."""
    h, w = len(g), len(g[0])
    for _ in range(iterations):
        # Remove single-pixel islands or 1-neighbor spikes on outer boundary
        to_clear = []
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                if g[y][x] == ".":
                    continue
                n = sum(
                    1
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1))
                    if g[y + dy][x + dx] != "."
                )
                if n <= 1:
                    to_clear.append((x, y))
        for x, y in to_clear:
            g[y][x] = "."


def write_spec(filename: str, spec: dict) -> Path:
    SPECS_DIR.mkdir(parents=True, exist_ok=True)
    # Sanity check margins when outline is enabled
    outline_mode = spec.get("outline", {}).get("mode", "none")
    cw, ch = spec["canvas"]
    palette = spec["palette"]
    used = set()

    def check_rows(rows: list[str], ox: int, oy: int, label: str) -> None:
        for ry, row in enumerate(rows):
            for rx, c in enumerate(row):
                if c in (".", " "):
                    continue
                if c not in palette:
                    raise ValueError(f"{filename} {label}: char {c!r} missing from palette")
                used.add(c)
                if outline_mode != "none":
                    px, py = ox + rx, oy + ry
                    if px <= 0 or px >= cw - 1 or py <= 0 or py >= ch - 1:
                        raise ValueError(
                            f"{filename} {label}: pixel ({px},{py}) hits border of {cw}x{ch}"
                        )

    poses = spec.get("poses", {})
    for pname, rows in poses.items():
        if isinstance(rows, list):
            # check palette only; margin checked with layer placement
            for row in rows:
                for c in row:
                    if c not in (".", " ") and c not in palette:
                        raise ValueError(f"{filename} pose {pname}: {c!r} not in palette")
    layers = {ly["name"]: ly for ly in spec["layers"]}
    for ly in spec["layers"]:
        ox, oy = ly.get("origin", [0, 0])
        rsrc = ly.get("rows")
        if isinstance(rsrc, str):
            check_rows(poses[rsrc], ox, oy, f"layer:{ly['name']}")
        elif isinstance(rsrc, list):
            check_rows(rsrc, ox, oy, f"layer:{ly['name']}")
    for fr in spec.get("frames", []):
        for lname, ov in fr.get("layers", {}).items():
            base_ly = layers[lname]
            ox = base_ly.get("origin", [0, 0])[0] + ov.get("dx", 0)
            oy = base_ly.get("origin", [0, 0])[1] + ov.get("dy", 0)
            rsrc = ov.get("rows", base_ly.get("rows"))
            rows = poses[rsrc] if isinstance(rsrc, str) else rsrc
            if not ov.get("hidden", False):
                check_rows(rows, ox, oy, f"frame:{fr['name']}/{lname}")

    out_path = SPECS_DIR / filename
    out_path.write_text(json.dumps(spec, indent=2) + "\n", encoding="utf-8")
    return out_path


# Shared GBA Harvest Moon palette helpers
SHARED_SELOUT_PALETTE = {
    "k": "#1c1420",
    "K": "#592c22",
    "D": "#2e1918",
    "E": "#3a3626",
    "M": "#5e1915",
    "G_out": "#1e4225",
}


def build_soil_tiles() -> dict:
    pal = {
        "a": "#704726",  # dry deep trough
        "b": "#99663a",  # dry mid
        "c": "#bf8950",  # dry base
        "d": "#deb078",  # dry ridge highlight
        "A": "#361f13",  # wet deep trough
        "B": "#52311e",  # wet mid
        "C": "#6b432b",  # wet base
        "D": "#8a5c3d",  # wet highlight
        "w": "#6b4324",  # wood dark
        "W": "#9c6638",  # wood mid
        "L": "#cc9358",  # wood highlight
        "k": "#382114",  # plank seam
        "n": "#d6dce8",  # nail/blossom white
        "p": "#f28ca3",  # pink blossom
        "y": "#f2cf52",  # flower center
        "u": "#6ba6eb",  # blue blossom
        "g": "#468f3c",  # stem/leaf
        "G": "#9ed962",  # bright leaf
    }
    soil_dry = [
        "baaaabaaaabaaaab",
        "cddddcddddcddddc",
        "cccbcccbccccbccc",
        "baaaabaaaabaaaab",
        "cddddcddddcddddc",
        "cccbccccccbccccb",
        "baaaabaaaabaaaab",
        "cddddcddddcddddc",
        "cccbcccbccccbccc",
        "baaaabaaaabaaaab",
        "cddddcddddcddddc",
        "cccbcccccccbcccc",
        "baaaabaaaabaaaab",
        "cddddcddddcddddc",
        "ccccbccccbcccccc",
        "baaaabaaaabaaaab",
    ]
    soil_wet = [
        "BAAAABAAAABAAAAB",
        "CDDDDCDDDDCDDDDC",
        "CCCBCCCBCCCCBCCC",
        "BAAAABAAAABAAAAB",
        "CDDDDCDDDDCDDDDC",
        "CCCBCCCCCCBCCCCB",
        "BAAAABAAAABAAAAB",
        "CDDDDCDDDDCDDDDC",
        "CCCBCCCBCCCCBCCC",
        "BAAAABAAAABAAAAB",
        "CDDDDCDDDDCDDDDC",
        "CCCBCCCCCCCBCCCC",
        "BAAAABAAAABAAAAB",
        "CDDDDCDDDDCDDDDC",
        "CCCCBCCCCBCCCCCC",
        "BAAAABAAAABAAAAB",
    ]
    # Seamless plank decking (outer railings are drawn only on outer bridge edges at runtime)
    bridge_h = [
        "LWWwLWWwLWWwLWWw",
        "LWWkLWWkLWWkLWWk",
        "LWLkLWWkLWLkLWWk",
        "LWWkLWWkLWWkLWWk",
        "LWWkLWLkLWWkLWLk",
        "LWWkLWWkLWWkLWWk",
        "LWWkLWWkLWWkLWWk",
        "LWWkLWWkLWWkLWWk",
        "LWWkLWWkLWWkLWWk",
        "LWWkLWWkLWWkLWWk",
        "LWWkLWWkLWWkLWWk",
        "LWWkLWLkLWWkLWLk",
        "LWWkLWWkLWWkLWWk",
        "LWLkLWWkLWLkLWWk",
        "LWWkLWWkLWWkLWWk",
        "wwwwwwwwwwwwwwww",
    ]
    bridge_v = [
        "LLLLLLLLLLLLLLLL",
        "WWWWwWWWWWWwWWWW",
        "WnWWWWWWWWWWWWnW",
        "kkkkkkkkkkkkkkkk",
        "LLLLLLLLLLLLLLLL",
        "WWWWWWwWWWWwWWWW",
        "WWWWWWWWWWWWWWWW",
        "kkkkkkkkkkkkkkkk",
        "LLLLLLLLLLLLLLLL",
        "WnWWWWWWWWWWWWnW",
        "WWWWwWWWWWWwWWWW",
        "kkkkkkkkkkkkkkkk",
        "LLLLLLLLLLLLLLLL",
        "WWWWWWWWwWWWWWWW",
        "WnWWWWWWWWWWWWnW",
        "kkkkkkkkkkkkkkkk",
    ]
    flowers_a = pad_rows(
        [
            "................",
            "................",
            "...npn..........",
            "...pyp..........",
            "....g......nn...",
            "...Gg.....nyn...",
            "...........g....",
            "................",
            "......nn........",
            ".....npn........",
            "......g.........",
            "............np..",
            "...........pyp..",
            "............g...",
            "................",
            "................",
        ],
        16,
        16,
    )
    flowers_b = pad_rows(
        [
            "................",
            "................",
            "..........nu....",
            ".........uyu....",
            "..........g.....",
            "...Gg...........",
            "..gGg...........",
            "................",
            "......nu........",
            ".....uyu........",
            "......g....Gg...",
            "..........gGg...",
            "................",
            "................",
            "................",
            "................",
        ],
        16,
        16,
    )
    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "soil_tiles",
        "canvas": [16, 16],
        "anchor_px": [8, 15],
        "palette": pal,
        "outline": {"mode": "none", "color": "k"},
        "poses": {
            "soil_dry": soil_dry,
            "soil_wet": soil_wet,
            "bridge_h": bridge_h,
            "bridge_v": bridge_v,
            "flowers_a": flowers_a,
            "flowers_b": flowers_b,
        },
        "layers": [{"name": "tile", "z": 0, "origin": [0, 0], "rows": "soil_dry"}],
        "frames": [
            {"name": "soil-dry"},
            {"name": "soil-wet", "layers": {"tile": {"rows": "soil_wet"}}},
            {"name": "bridge-h", "layers": {"tile": {"rows": "bridge_h"}}},
            {"name": "bridge-v", "layers": {"tile": {"rows": "bridge_v"}}},
            {"name": "meadow-flowers-a", "layers": {"tile": {"rows": "flowers_a"}}},
            {"name": "meadow-flowers-b", "layers": {"tile": {"rows": "flowers_b"}}},
        ],
    }


def build_npcs() -> dict:
    # 24x32 GBA Harvest Moon style NPCs: Mei (Seed Shopkeeper) & Bram (Carpenter)
    pal = {
        "k": "#1c1420",
        "K": "#592c22",
        "D": "#2e1918",
        "E": "#3a3626",
        "M": "#5e1915",
        # Skin & eyes
        "q": "#ffe2bf",
        "s": "#f5c698",
        "S": "#c98863",
        "u": "#f08d8d",
        "w": "#fffaf0",
        "x": "#221826",
        "e": "#5e8c3a",
        "v": "#734ba8",  # Mei plum-violet iris
        # Hair (dark plum-brown for Mei, warm sandy-gold for Bram)
        "1": "#7d4f49",
        "h": "#523030",
        "d": "#361d22",
        "2": "#edd077",
        "j": "#c99a44",
        "J": "#8f6528",
        # Mei coral-pink dress & ribbon + cream apron
        "p": "#f28598",
        "P": "#c44f6b",
        "m": "#8a2944",
        "c": "#faf4e6",
        "C": "#d6ccb8",
        "t": "#9e9280",
        # Bram forest vest & brown leather work apron
        "g": "#628f42",
        "G": "#3a5e29",
        "l": "#b57441",
        "o": "#7d4623",
        "O": "#4a2715",
        "y": "#f2c44e",
        "b": "#475978",
        "B": "#2b364d",
    }
    outline_map = {
        "q": "K", "s": "K", "S": "K", "u": "K",
        "1": "D", "h": "D", "d": "D",
        "2": "J", "j": "J", "J": "D",
        "p": "M", "P": "M", "m": "M",
        "c": "E", "C": "E", "t": "E",
        "g": "E", "G": "E",
        "l": "D", "o": "k", "O": "k",
        "b": "k", "B": "k", "y": "D",
    }

    poses = {
        # --- MEI (Chibi Seed Shopkeeper, head 18x16 at [3,4]) ---
        "mei_head_front": [
            ".....1111111h.....",
            "...11hhhhhhppPd...",
            "..11hhhpPPppPhhd..",
            ".11hhhppPPppPhhhd.",
            ".dhhhhhhhhhhhhhhd.",
            ".dhhhddddddddhhhd.",
            ".dhhSShSSShSShhhd.",
            ".dhSqssssssssqShd.",
            ".dSsswxsssswxssSd.",
            ".dSssxxssssxxssSd.",
            "..dsuvxssssxvusd..",
            "..dsuussssssuusd..",
            "...dSSSSSSSSSSd...",
            "....pPPPPPPPPm....",
            "...pPPppppppPPm...",
            "....mmPPPPPPmm....",
        ],
        "mei_head_side": [
            "....1111111h......",
            "...11hhhhhhhd.....",
            "..11hhhhhhpPppd...",
            ".11hhhhhhhpPPphd..",
            ".dhhhhhhhhhhhhhhd.",
            ".dhhhhhdddSSShhhd.",
            ".dhhhhddhhsqSSss..",
            ".dhhhdsshsswxss...",
            ".dhhhdsshssxxss...",
            "..dhhdsshssxvsss..",
            "..dhhdssuusssss...",
            "...ddSsssssSSS....",
            "....ddSSssSSd.....",
            "...pPPPPPPmm......",
            "..ppPPPPPPmm......",
            "...mmPPPPmm.......",
        ],
        "mei_body_front": [
            "..ppmmPPPPmmpp..",
            ".ppCCccccccCCpp.",
            ".qsCccPyyPccCqs.",
            ".S..cccccccc..S.",
            "....ccCttCcc....",
            "....ppPPPPpp....",
        ],
        "mei_body_walk": [
            "..ppmmPPPPmmpp..",
            ".qsCCccccccCCpp.",
            ".SS.ccPyyPccCqs.",
            "....cccccccc..S.",
            "....ccCttCcc....",
            "....ppPPPPpp....",
        ],
        "mei_body_side": [
            ".....ppmmPp.....",
            "....pCCccccC....",
            "....pCqscccC....",
            ".....cccccc.....",
            ".....ccCtcC.....",
            ".....ppPPpp.....",
        ],
        "mei_body_side_walk_a": [
            ".....ppmmPp.....",
            "...pCCccccCS....",
            "..qsCcccccc.....",
            "..S..cccccc.....",
            ".....ccCtcC.....",
            ".....ppPPpp.....",
        ],
        "mei_body_side_walk_b": [
            ".....ppmmPp.....",
            "...pScccccCC....",
            ".....cccccqs....",
            ".....ccccccS....",
            ".....ccCtcC.....",
            ".....ppPPpp.....",
        ],
        "mei_legs_front": [
            "....pppppppp....",
            "....ppP..Ppp....",
            "....ssS..Sss....",
            "....ooO..ooO....",
            "...OOOO..OOOO...",
        ],
        "mei_legs_front_step": [
            "....pppppppp....",
            "....ssS..PPP....",
            "....ooO..SSS....",
            "...OOOO..ooO....",
            "........OOOO....",
        ],
        "mei_legs_side": [
            ".....pppppp.....",
            ".....pppPPP.....",
            ".....ssSSs......",
            ".....oooOO......",
            ".....OOOOO......",
        ],
        "mei_legs_side_walk_a": [
            ".....pppppp.....",
            "....PPP..ppp....",
            "...SSS....ssS...",
            "..OOOO....ooO...",
            "..OOOO....OOOO..",
        ],
        "mei_legs_side_walk_b": [
            ".....pppppp.....",
            "....ppp..PPP....",
            "...ssS....SSS...",
            "..ooO.....OOOO..",
            "..OOOO....OOOO..",
        ],

        # --- BRAM (Chibi Carpenter / Blacksmith, head 18x16 at [3,4]) ---
        "bram_head_front": [
            ".....2222.222.....",
            "...2222jjjjjjjJ...",
            "..22jjjj22jjjjJJ..",
            ".22jjjjjjjjjjjjJJ.",
            ".JjjjJJjjjjJJjjjJ.",
            ".JjjSSSjSSSjSSSjJ.",
            ".JjSqSSssssssSSqJ.",
            ".JSsswxsssswxssSJ.",
            ".JSssxxssssxxssSJ.",
            "..JssxessssxessJ..",
            "..JssuussssuussJ..",
            "...JSSssssssSSJ...",
            "....JSSssssSSJ....",
            "....gGGGGGGGGg....",
            "...gGGggggggGGg...",
            "....ggGGGGGGgg....",
        ],
        "bram_head_side": [
            "....2222.222......",
            "...2222jjjjjjJ....",
            "..22jjjj22jjjjJ...",
            ".22jjjjjjjjjjjjJ..",
            ".JjjjjjjjjjjjjjjJ.",
            ".JjjjJJjjjSSSSjJ..",
            ".JjjjJJjjjsqSSss..",
            ".JjjJssjssswxss...",
            ".JjjJssjssshxss...".replace("h", "s"),
            "..JjjJssjssxesss..",
            "..JjjJssuussrss...".replace("r", "s"),
            "...JJJSssssSSS....",
            "....JJSSssSSJ.....",
            "...gGGGGGGGg......",
            "..ggGGGGGGGg......",
            "...gGGGGGGg.......",
        ],
        "bram_body_front": [
            "..ccGGGGGGGGCt..",
            ".ccgglooooolgCt.",
            ".qsGgloyyyolGqs.",
            ".S..llooooool.S.",
            "....ooooOoooo...",
            "....OObbbbbOO...",
        ],
        "bram_body_walk": [
            "..ccGGGGGGGGCt..",
            ".qsCglooooolgCt.",
            ".SS.gloyyyolGqs.",
            "....llooooool.S.",
            "....ooooOoooo...",
            "....OObbbbbOO...",
        ],
        "bram_body_side": [
            ".....ccGGGc.....",
            "....cCgglooo....",
            "....cCqslyoo....",
            ".....lloooo.....",
            ".....oooObb.....",
            ".....OObbbb.....",
        ],
        "bram_body_side_walk_a": [
            ".....ccGGGc.....",
            "...cCCgglooS....",
            "..qsCgloyoo.....",
            "..S..lloooo.....",
            ".....oooObb.....",
            ".....OObbbb.....",
        ],
        "bram_body_side_walk_b": [
            ".....ccGGGc.....",
            "...tSggllooC....",
            ".....llooqs.....",
            ".....llooooS....",
            ".....oooObb.....",
            ".....OObbbb.....",
        ],
        "bram_legs_front": [
            "....bbbbbbbb....",
            "....bbb..bbb....",
            "....bbB..Bbb....",
            "....ooo..ooo....",
            "...OOOO..OOOO...",
        ],
        "bram_legs_front_step": [
            "....bbbbbbbb....",
            "....ooo..BBB....",
            "...OOOO..ooo....",
            ".........ooo....",
            "........OOOO....",
        ],
        "bram_legs_side": [
            ".....bbbbbb.....",
            ".....bbbBBB.....",
            ".....oooOO......",
            ".....oooOO......",
            ".....OOOOOO.....",
        ],
        "bram_legs_side_walk_a": [
            ".....bbbbbb.....",
            "....BBB..bbb....",
            "...OOO....ooo...",
            "..OOOO....ooo...",
            "..OOOO....OOOO..",
        ],
        "bram_legs_side_walk_b": [
            ".....bbbbbb.....",
            "....bbb..BBB....",
            "...ooo....OOO...",
            "..ooo.....OOOO..",
            "..OOOO....OOOO..",
        ],
    }

    for k, r in list(poses.items()):
        if "_head_" in k:
            poses[k] = pad_rows(r, 18, 16)
        else:
            poses[k] = pad_rows(r, 16, len(r))

    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "npcs",
        "canvas": [24, 32],
        "anchor_px": [12, 31],
        "palette": pal,
        "outline": {"mode": "selout", "color": "k", "map": outline_map},
        "poses": poses,
        "layers": [
            {"name": "legs", "z": 0, "origin": [4, 25], "rows": "mei_legs_front"},
            {"name": "body", "z": 1, "origin": [4, 19], "rows": "mei_body_front"},
            {"name": "head", "z": 2, "origin": [3, 4], "rows": "mei_head_front"},
        ],
        "frames": [
            # Mei
            {"name": "mei-down-idle-a"},
            {"name": "mei-down-idle-b", "layers": {"head": {"dy": 1}, "body": {"dy": 1}}},
            {"name": "mei-down-walk-a", "layers": {"head": {"dy": 1}, "body": {"rows": "mei_body_walk", "dy": 1}, "legs": {"rows": "mei_legs_front_step"}}},
            {"name": "mei-down-walk-b", "layers": {"head": {"dy": 1}, "body": {"rows": "mei_body_walk", "dy": 1, "mirror": True}, "legs": {"rows": "mei_legs_front_step", "mirror": True}}},
            {"name": "mei-right-idle", "layers": {"head": {"rows": "mei_head_side"}, "body": {"rows": "mei_body_side"}, "legs": {"rows": "mei_legs_side"}}},
            {"name": "mei-right-walk-a", "layers": {"head": {"rows": "mei_head_side", "dy": 1}, "body": {"rows": "mei_body_side_walk_a", "dy": 1}, "legs": {"rows": "mei_legs_side_walk_a"}}},
            {"name": "mei-right-walk-b", "layers": {"head": {"rows": "mei_head_side", "dy": 1}, "body": {"rows": "mei_body_side_walk_b", "dy": 1}, "legs": {"rows": "mei_legs_side_walk_b"}}},
            {"name": "mei-left-idle", "layers": {"head": {"rows": "mei_head_side"}, "body": {"rows": "mei_body_side"}, "legs": {"rows": "mei_legs_side"}}, "flip_x": True},
            {"name": "mei-left-walk-a", "layers": {"head": {"rows": "mei_head_side", "dy": 1}, "body": {"rows": "mei_body_side_walk_a", "dy": 1}, "legs": {"rows": "mei_legs_side_walk_a"}}, "flip_x": True},
            {"name": "mei-left-walk-b", "layers": {"head": {"rows": "mei_head_side", "dy": 1}, "body": {"rows": "mei_body_side_walk_b", "dy": 1}, "legs": {"rows": "mei_legs_side_walk_b"}}, "flip_x": True},
            # Bram
            {"name": "bram-down-idle-a", "layers": {"head": {"rows": "bram_head_front"}, "body": {"rows": "bram_body_front"}, "legs": {"rows": "bram_legs_front"}}},
            {"name": "bram-down-idle-b", "layers": {"head": {"rows": "bram_head_front", "dy": 1}, "body": {"rows": "bram_body_front", "dy": 1}, "legs": {"rows": "bram_legs_front"}}},
            {"name": "bram-down-walk-a", "layers": {"head": {"rows": "bram_head_front", "dy": 1}, "body": {"rows": "bram_body_walk", "dy": 1}, "legs": {"rows": "bram_legs_front_step"}}},
            {"name": "bram-down-walk-b", "layers": {"head": {"rows": "bram_head_front", "dy": 1}, "body": {"rows": "bram_body_walk", "dy": 1, "mirror": True}, "legs": {"rows": "bram_legs_front_step", "mirror": True}}},
            {"name": "bram-right-idle", "layers": {"head": {"rows": "bram_head_side"}, "body": {"rows": "bram_body_side"}, "legs": {"rows": "bram_legs_side"}}},
            {"name": "bram-right-walk-a", "layers": {"head": {"rows": "bram_head_side", "dy": 1}, "body": {"rows": "bram_body_side_walk_a", "dy": 1}, "legs": {"rows": "bram_legs_side_walk_a"}}},
            {"name": "bram-right-walk-b", "layers": {"head": {"rows": "bram_head_side", "dy": 1}, "body": {"rows": "bram_body_side_walk_b", "dy": 1}, "legs": {"rows": "bram_legs_side_walk_b"}}},
            {"name": "bram-left-idle", "layers": {"head": {"rows": "bram_head_side"}, "body": {"rows": "bram_body_side"}, "legs": {"rows": "bram_legs_side"}}, "flip_x": True},
            {"name": "bram-left-walk-a", "layers": {"head": {"rows": "bram_head_side", "dy": 1}, "body": {"rows": "bram_body_side_walk_a", "dy": 1}, "legs": {"rows": "bram_legs_side_walk_a"}}, "flip_x": True},
            {"name": "bram-left-walk-b", "layers": {"head": {"rows": "bram_head_side", "dy": 1}, "body": {"rows": "bram_body_side_walk_b", "dy": 1}, "legs": {"rows": "bram_legs_side_walk_b"}}, "flip_x": True},
        ],
    }


def build_animals() -> dict:
    # 32x28 Bubble Cow (white_cow & brown_cow variants) with Harvest Moon collar + golden cowbell
    pal = {
        "k": "#1c1420",
        "E": "#3e3745",
        "M": "#69202b",
        "D": "#2e1c1a",
        "w": "#fffbf5",  # sunlit cream-white coat
        "c": "#e6e0eb",  # cool mid coat
        "C": "#b5adbf",  # belly shadow
        "s": "#4b4354",  # cow spots / far hooves
        "S": "#332c3b",  # dark spot / far leg shadow
        "p": "#f7b2bf",  # soft pink muzzle
        "P": "#d97e93",  # muzzle shade
        "h": "#f2cd77",  # cute horn / golden bell
        "H": "#c28e34",  # horn / bell shade
        "r": "#e84a3c",  # iconic Harvest Moon red collar
        "R": "#a82424",  # collar shade
        "x": "#221826",  # glossy eye
        "e": "#ffffff",  # eye catchlight
    }
    outline_map = {
        "w": "E", "c": "E", "C": "k",
        "s": "k", "S": "k",
        "p": "M", "P": "M",
        "r": "M", "R": "M",
        "h": "D", "H": "D",
    }
    # 24w x 9h torso (x:3..26, y:13..21), 12w x 9h head (x:17..28, y:7..15), 24w x 3h legs (x:4..27, y:21..23)
    torso_right = pad_rows(
        [
            "....wwwwsswwwwwwss....",
            "...wwwwsssswwwwssssr..",
            "..wwwwwsssswwwwwwssR..",
            ".swwwwwwwwwwwwwwwwww..",
            ".cwwwwwwwsswwwwwwwwcc.",
            "swccccccssssccccccccc.",
            ".ccccccccsscccccccccC.",
            ".CCCCCCCCCCCCCCCCCCC..",
            "..CCCCCCCCCCCCCCCCCC..",
        ],
        24,
        9,
    )
    torso_tail_up = pad_rows(
        [
            "...wwwwsswwwwwwss.....",
            "..wwwwwsssswwwwssssr..",
            ".swwwwwsssswwwwwwssR..",
            "s.wwwwwwwwwwwwwwwwww..",
            "..cwwwwwwsswwwwwwwwcc.",
            "..ccccccssssccccccccc.",
            "..cccccccsssccccccccC.",
            "..CCCCCCCCCCCCCCCCCC..",
            "...CCCCCCCCCCCCCCCCC..",
        ],
        24,
        9,
    )
    head_right = pad_rows(
        [
            "..hh....hh..",
            ".sHHwwwwHHs.",
            "sswwwwwwwwww",
            ".wwwwwwexwww",
            ".wwsswwxxwww",
            ".ccsswwwwwpp",
            ".ccccccccppp",
            "..ccccccpPpp",
            "...rrrcPPPP.",
        ],
        12,
        9,
    )
    legs_stand = pad_rows(
        [
            "...wwwCC....wwwCC...",
            "...wwSC.....wwSC....",
            "...ssSS.....ssSS....",
        ],
        24,
        3,
    )
    legs_walk_a = pad_rows(
        [
            "..www..CC..www..CC..",
            "..cc...SS..cc...SS..",
            ".ss....SS..ss...SS..",
        ],
        24,
        3,
    )
    legs_walk_b = pad_rows(
        [
            "..CC..www..CC..www..",
            "..SS...cc..SS...cc..",
            ".SS....ss..SS...ss..",
        ],
        24,
        3,
    )
    cow_down = pad_rows(
        [
            ".....hh......hh.....",
            "....sHHwwwwwwHHs....",
            "...sswwwwwwwwwwss...",
            "....wwwexwwxewww....",
            "....wwwxxwwxxwww....",
            "....ccwwppppwwcc....",
            "....ccsppppppcc.....",
            "....rrrppPPpprrr....",
            "...wwwRRhhHHRRwww...",
            "...wwwwsshHsswwww...",
            "...ccccccccccsccc...",
            "...CCCCCCCCCCssCC...",
            "....wwC......Cww....",
            "....ssS......Sss....",
        ],
        24,
        14,
    )
    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "animals",
        "canvas": [32, 28],
        "anchor_px": [16, 27],
        "palette": pal,
        "variants": {
            "white_cow": {},
            "brown_cow": {
                "w": "#c7834c",
                "c": "#9c5e31",
                "C": "#6e3e1e",
                "s": "#fae6cf",
                "S": "#d4b494",
                "E": "#3d2214",
            },
        },
        "outline": {"mode": "selout", "color": "k", "map": outline_map},
        "poses": {
            "torso_right": torso_right,
            "torso_tail_up": torso_tail_up,
            "head_right": head_right,
            "legs_stand": legs_stand,
            "legs_walk_a": legs_walk_a,
            "legs_walk_b": legs_walk_b,
            "cow_down": cow_down,
            "empty": pad_rows([], 12, 9),
        },
        "layers": [
            {"name": "legs", "z": 0, "origin": [4, 21], "rows": "legs_stand"},
            {"name": "torso", "z": 1, "origin": [3, 13], "rows": "torso_right"},
            {"name": "head", "z": 2, "origin": [17, 7], "rows": "head_right"},
        ],
        "frames": [
            {"name": "cow-right-idle-a"},
            {"name": "cow-right-idle-b", "layers": {"torso": {"rows": "torso_tail_up"}, "head": {"dy": 1}}},
            {"name": "cow-right-walk-a", "layers": {"torso": {"dy": 1}, "head": {"dy": 1}, "legs": {"rows": "legs_walk_a"}}},
            {"name": "cow-right-walk-b", "layers": {"torso": {"rows": "torso_tail_up"}, "legs": {"rows": "legs_walk_b"}}},
            {"name": "cow-left-idle-a", "flip_x": True},
            {"name": "cow-left-idle-b", "layers": {"torso": {"rows": "torso_tail_up"}, "head": {"dy": 1}}, "flip_x": True},
            {"name": "cow-left-walk-a", "layers": {"torso": {"dy": 1}, "head": {"dy": 1}, "legs": {"rows": "legs_walk_a"}}, "flip_x": True},
            {"name": "cow-left-walk-b", "layers": {"torso": {"rows": "torso_tail_up"}, "legs": {"rows": "legs_walk_b"}}, "flip_x": True},
            {"name": "cow-down-idle", "layers": {"legs": {"hidden": True}, "head": {"hidden": True}, "torso": {"origin": [4, 10], "rows": "cow_down"}}},
        ],
    }


def build_chicken() -> dict:
    pal = {
        "k": "#1c1420",
        "E": "#453d4d",
        "M": "#69191c",
        "D": "#543416",
        "r": "#f0463c",  # bright red comb/wattle
        "R": "#b82525",
        "w": "#fffcf2",  # sunlit white feathers
        "c": "#e3dcd3",  # soft feather mid
        "C": "#b5acbf",  # underbelly shadow
        "y": "#f2b83a",  # golden beak & feet
        "Y": "#bf7e21",
        "x": "#221826",  # eye
    }
    outline_map = {
        "r": "M", "R": "M",
        "w": "E", "c": "E", "C": "k",
        "y": "D", "Y": "D",
    }
    stand = pad_rows(
        [
            ".....rr.....",
            "....rRRr....",
            "....wwww....",
            "...wwwxwy...",
            ".wwwwwwrY...",
            "wwwwccww....",
            "wccCCcwc....",
            ".CCCCCCC....",
            "..y...y.....",
            "..yY..yY....",
        ],
        12,
        10,
    )
    peck = pad_rows(
        [
            "............",
            "......rr....",
            ".....rRRr...",
            ".ww..wwww...",
            "wwwcwwwxwy..",
            ".cCCcwwwrY..",
            "..cccccc....",
            "..CCCCCC....",
            "...y...y....",
            "..yY..yY....",
        ],
        12,
        10,
    )
    walk_a = pad_rows(
        [
            ".....rr.....",
            "....rRRr....",
            "....wwww....",
            "...wwwxwy...",
            ".wwwwwwrY...",
            "wwwwccww....",
            "wccCCcwc....",
            ".CCCCCCC....",
            ".y.....y....",
            "yY....yY....",
        ],
        12,
        10,
    )
    walk_b = pad_rows(
        [
            ".....rr.....",
            "....rRRr....",
            "....wwww....",
            "...wwwxwy...",
            ".wwwwwwrY...",
            "wwwwccww....",
            "wccCCcwc....",
            ".CCCCCCC....",
            "...y.y......",
            "..yY.yY.....",
        ],
        12,
        10,
    )
    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "chicken",
        "canvas": [16, 16],
        "anchor_px": [8, 15],
        "palette": pal,
        "variants": {
            "white_hen": {},
            "brown_hen": {
                "w": "#d68d49",
                "c": "#ab632e",
                "C": "#783f1c",
                "E": "#3d2214",
            },
        },
        "outline": {"mode": "selout", "color": "k", "map": outline_map},
        "poses": {"stand": stand, "peck": peck, "walk_a": walk_a, "walk_b": walk_b},
        "layers": [{"name": "body", "z": 0, "origin": [2, 4], "rows": "stand"}],
        "frames": [
            {"name": "hen-right-idle-a"},
            {"name": "hen-right-idle-b", "layers": {"body": {"rows": "peck"}}},
            {"name": "hen-right-walk-a", "layers": {"body": {"rows": "walk_a"}}},
            {"name": "hen-right-walk-b", "layers": {"body": {"rows": "walk_b"}}},
            {"name": "hen-left-idle-a", "flip_x": True},
            {"name": "hen-left-idle-b", "layers": {"body": {"rows": "peck"}}, "flip_x": True},
            {"name": "hen-left-walk-a", "layers": {"body": {"rows": "walk_a"}}, "flip_x": True},
            {"name": "hen-left-walk-b", "layers": {"body": {"rows": "walk_b"}}, "flip_x": True},
        ],
    }


def build_crops() -> dict:
    pal = {
        "k": "#1e4022",  # green outline
        "D": "#382218",  # soil/seed/corn outline
        "M": "#5e1820",  # berry/turnip purple outline
        "1": "#a8e36b",  # sunlit leaf
        "g": "#66b545",  # leaf mid
        "G": "#3c8032",  # leaf shade
        "d": "#275724",  # deep leaf shadow
        "s": "#a67546",  # seed / tuber highlight
        "b": "#754c29",  # seed / soil base
        "w": "#fffcf2",  # turnip white / blossom
        "l": "#d9c2e6",  # turnip lavender shade
        "p": "#ab6ed1",  # turnip crown purple
        "r": "#f0434c",  # ripe strawberry
        "R": "#ba1e30",  # berry shade
        "y": "#fae05a",  # corn / potato gold
        "Y": "#cf9a2f",  # corn / potato shade
    }
    outline_map = {
        "1": "k", "g": "k", "G": "k", "d": "k",
        "s": "D", "b": "D",
        "w": "M", "l": "M", "p": "M",
        "r": "M", "R": "M",
        "y": "D", "Y": "D",
    }

    def crop(rows: list[str]) -> list[str]:
        # 12x16 inside 16x20 at origin [2, 2] -> x:2..13, y:2..17
        return pad_rows(rows, 12, 16)

    poses = {
        # Turnip (0..3)
        "turnip_0": crop([
            "............", "............", "............", "............",
            "............", "............", "............", "............",
            "............", "............", "....ss......", "...sbb..ss..",
            ".......sbb..", "..ss........", ".sbb...ss...", "......sbb...",
        ]),
        "turnip_1": crop([
            "............", "............", "............", "............",
            "............", "............", "............", "............",
            "............", "............", "....11..1...", "...1gG.1G...",
            "....gG.G....", "....GddG....", ".....dd.....", "............",
        ]),
        "turnip_2": crop([
            "............", "............", "............", "............",
            "............", "............", "....11..11..", "...1gG.1gG..",
            "...gGG1gGG..", "....Ggggg...", "...1gGdG1g..", "...GddpddG..",
            "....dwwwd...", ".....www....", "............", "............",
        ]),
        "turnip_3": crop([
            "............", "............", "............", "...11..11...",
            "..1gG.1gG1..", "..gGG1gGGg..", "...GggggG...", "..1gGdG1gG..",
            "..GddpddG...", "...dpppdd...", "..wwwwwww...", ".wwwwwwlll..",
            ".wwwwlllll..", "..wwlllll...", "...lllll....", "............",
        ]),
        # Potato (0..3)
        "potato_0": crop([
            "............", "............", "............", "............",
            "............", "............", "............", "............",
            "............", "............", "...sss......", "..sbbbs.....",
            ".......sss..", "..ss..sbbbs.", ".sbb........", "............",
        ]),
        "potato_1": crop([
            "............", "............", "............", "............",
            "............", "............", "............", "............",
            "....11......", "...1gG..11..", "...gGG.1gG..", "....GgggG...",
            "...bddddb...", "..sbbbbbb...", "............", "............",
        ]),
        "potato_2": crop([
            "............", "............", "............", "............",
            "....11..11..", "...1gG.1gG..", "..1gGGwgGG..", "..gGGggggG..",
            "...GgdgdG...", "..1gGdddG1..", "..gGGGGGGG..", "...bddddb...",
            "..sbbbbbb...", "............", "............", "............",
        ]),
        "potato_3": crop([
            "............", "............", "....ww..11..", "...wyyw1gG..",
            "..1gww1gGG..", "..gGGggggG..", "..1gggdgg1..", "..GgdGGdgG..",
            "...GddddG...", "..yyydyyyy..", ".yyyYYyyYY..", ".yYYYbyYYY..",
            "..sbbbbbb...", "............", "............", "............",
        ]),
        # Strawberry (0..3)
        "strawberry_0": crop([
            "............", "............", "............", "............",
            "............", "............", "............", "............",
            "............", "............", "....ss......", "...sbb..ss..",
            ".......sbb..", "...ss.......", "..sbb.......", "............",
        ]),
        "strawberry_1": crop([
            "............", "............", "............", "............",
            "............", "............", "............", "............",
            "............", "...11.11....", "..1gG1gG....", "...gGGgG....",
            "...GdGd.....", "....dd......", "............", "............",
        ]),
        "strawberry_2": crop([
            "............", "............", "............", "............",
            "............", "...11..11...", "..1gg11gg1..", "..gGwwgwwG..",
            ".1ggyygyyg1.", ".gGGggggGGg.", "..GdGGGGdG..", "...dddddd...",
            "....d..d....", "............", "............", "............",
        ]),
        "strawberry_3": crop([
            "............", "............", "............", "...11..11...",
            "..1gg11gg1..", ".1ggGGGGgg1.", ".gGrRggGrRg.", ".gRRRgdRRRg.",
            "..dRrdgRdG..", "..1ggdddg1..", "..gGrRggGG..", "...dRRddd...",
            "....dd.d....", "............", "............", "............",
        ]),
        # Corn (0..3)
        "corn_0": crop([
            "............", "............", "............", "............",
            "............", "............", "............", "............",
            "............", "............", "....yy......", "...yYb..yy..",
            ".......yYb..", "...yy.......", "..yYb.......", "............",
        ]),
        "corn_1": crop([
            "............", "............", "............", "............",
            "............", "............", ".....1......", "....1g......",
            "....gG.1....", "...1gG1g....", "...gGGgG....", "....GddG....",
            ".....dd.....", "............", "............", "............",
        ]),
        "corn_2": crop([
            "............", "............", ".....11.....", "....1gg.....",
            "...1gGG1....", "..1ggGgg1...", "..gGGgGGg...", "...GdgGdG...",
            "..1gGdgG1...", "..gGGddGG...", "...GddddG...", "....dddd....",
            ".....dd.....", "............", "............", "............",
        ]),
        "corn_3": crop([
            ".....yy.....", "....yYYy....", "....1gg1....", "..11gGGg11..",
            ".1ggGdgGgg1.", ".gGyygdgyGg.", "..GyYggyYG..", "..1yYggYy1..",
            "..gGGddGGg..", "...GddddG...", "....dddd....", "....dddd....",
            ".....dd.....", "............", "............", "............",
        ]),
    }

    frames = [{"name": k.replace("_", "-"), "layers": {"crop": {"rows": k}}} for k in poses]
    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "crops",
        "canvas": [16, 20],
        "anchor_px": [8, 19],
        "palette": pal,
        "outline": {"mode": "selout", "color": "k", "map": outline_map},
        "poses": poses,
        "layers": [{"name": "crop", "z": 0, "origin": [2, 2], "rows": "turnip_0"}],
        "frames": frames,
    }


def build_trees() -> dict:
    # 40x48 lush GBA Harvest Moon trees: oak, apple, pine
    pal = {
        "k": "#1b3d21",  # foliage outline
        "D": "#2e1a12",  # bark outline
        "M": "#5c161c",  # apple outline
        "1": "#aef06e",  # bright sunlit crown
        "2": "#74c44b",  # leaf base
        "3": "#468f3c",  # leaf mid shade
        "4": "#2a5e32",  # deep canopy shadow
        "5": "#1f4528",  # under-canopy occlusion
        "p": "#68bd5c",  # pine highlight
        "q": "#3d8c47",  # pine mid
        "s": "#245c38",  # pine shade
        "S": "#183d29",  # pine deep
        "b": "#b06f3b",  # sunlit bark
        "B": "#804923",  # mid bark
        "d": "#4f2a15",  # deep bark
        "r": "#f03e44",  # apple bright
        "R": "#b31e2c",  # apple shade
        "w": "#fff7e8",  # apple specular
    }
    outline_map = {
        "1": "k", "2": "k", "3": "k", "4": "k", "5": "k",
        "p": "k", "q": "k", "s": "k", "S": "k",
        "b": "D", "B": "D", "d": "D",
        "r": "M", "R": "M", "w": "M",
    }

    def make_broadleaf(with_apples: bool) -> list[str]:
        g = make_grid(40, 48, ".")
        # Textured gnarled trunk & root flare (x: 16..23, y: 27..45)
        fill_rect(g, 17, 27, 6, 17, "B")
        fill_rect(g, 17, 27, 2, 16, "b")
        fill_rect(g, 21, 27, 2, 17, "d")
        fill_rect(g, 15, 42, 10, 3, "B")
        fill_rect(g, 15, 42, 3, 3, "b")
        fill_rect(g, 22, 42, 3, 3, "d")
        fill_rect(g, 14, 44, 12, 2, "d")
        put(g, 14, 44, "B")
        put(g, 15, 43, "b")
        # Bark grain & knot
        for yy in (32, 36, 40):
            put(g, 19, yy, "d")
            put(g, 20, yy + 1, "d")
            put(g, 18, yy + 1, "b")

        # Rich multi-lobed canopy silhouette (margins x: 3..36, y: 3..33)
        blobs = [
            (20, 14, 13.5, 10.5, "4"),
            (12, 20, 9.2, 8.5, "4"),
            (28, 20, 9.2, 8.5, "5"),
            (20, 24, 12.8, 7.5, "5"),
        ]
        for cx, cy, rx, ry, ch in blobs:
            fill_ellipse(g, cx, cy, rx, ry, ch)
        smooth_silhouette(g, 2)

        def paint_tuft(cx: float, cy: float, rx: float, ry: float, ch: str) -> None:
            for y in range(48):
                for x in range(40):
                    if g[y][x] == ".":
                        continue
                    if y >= 29 and 15 <= x <= 24:
                        continue
                    dx = (x + 0.5 - cx) / rx
                    dy = (y + 0.5 - cy) / ry
                    if dx * dx + dy * dy <= 1.0:
                        g[y][x] = ch

        # Layered pixel leaf-tuft clusters (crisp cel-shaded foliage clusters with under-shadow arcs)
        tufts = [
            (20, 15, 11.2, 8.6, "3"),
            (11, 19, 7.6, 6.2, "3"),
            (28, 18, 7.0, 5.4, "4"),
            # Distinct rounded foliage mounds
            (14, 11, 5.6, 4.4, "2"),
            (22, 10, 5.2, 4.2, "2"),
            (9, 17, 4.8, 3.8, "2"),
            (18, 17, 5.8, 4.2, "2"),
            (26, 15, 4.6, 3.6, "3"),
            (25, 22, 4.4, 3.2, "4"),
            # Sunlit leaf highlights on top-left of each tuft
            (13, 9, 3.8, 2.8, "1"),
            (21, 8, 3.4, 2.4, "1"),
            (8, 15, 3.0, 2.2, "1"),
            (17, 15, 3.4, 2.4, "1"),
            (25, 14, 2.6, 2.0, "2"),
        ]
        for cx, cy, rx, ry, ch in tufts:
            paint_tuft(cx, cy, rx, ry, ch)

        # Crisp leaf-tuft scalloped crevices for tactile GBA pixel texture
        for sx, sy in [(15, 13), (21, 12), (10, 19), (18, 20), (24, 18), (14, 23), (21, 24)]:
            if g[sy][sx] in ("2", "3"):
                g[sy][sx] = "4"
                if g[sy][sx + 1] in ("2", "3"):
                    g[sy][sx + 1] = "4"

        # Under-canopy cast shadow on trunk top
        for y in range(28, 32):
            for x in range(17, 23):
                if g[y][x] in ("b", "B", "d"):
                    g[y][x] = "d"

        if with_apples:
            apple_coords = [(12, 12), (22, 9), (28, 17), (14, 21), (24, 23), (8, 19)]
            for ax, ay in apple_coords:
                put(g, ax, ay, "w")
                put(g, ax + 1, ay, "r")
                put(g, ax, ay + 1, "r")
                put(g, ax + 1, ay + 1, "R")

        return grid_to_rows(g)

    def make_pine() -> list[str]:
        g = make_grid(40, 48, ".")
        fill_rect(g, 17, 35, 6, 10, "B")
        fill_rect(g, 17, 35, 2, 10, "b")
        fill_rect(g, 21, 35, 2, 10, "d")
        fill_rect(g, 15, 44, 10, 2, "d")
        # 3 layered pine-bough tiers with overhanging needle clumps (y: 5..37, x strictly 2..37)
        tiers = [
            (37, 17, 14),
            (27, 14, 13),
            (18, 10, 12),
        ]
        for bot_y, hw, th in tiers:
            for row_i in range(th):
                y = bot_y - row_i
                frac = row_i / max(1, th - 1)
                cur_hw = max(2, int(round(hw * (1.0 - frac * 0.85))))
                x0 = max(2, 20 - cur_hw)
                x1 = min(37, 20 + cur_hw - 1)
                for x in range(x0, x1 + 1):
                    rel_x = (x - 20) / max(1, cur_hw)
                    scallop = (x % 3 == 0)
                    if y >= bot_y - 1:
                        ch = "S" if not (y == bot_y - 1 and scallop and rel_x < 0) else "s"
                    elif rel_x < -0.22:
                        ch = "p" if (row_i > 2 or not scallop) else "q"
                    elif rel_x < 0.32:
                        ch = "q" if not (row_i > 3 and scallop and rel_x < 0.05) else "p"
                    else:
                        ch = "s"
                    g[y][x] = ch
        smooth_silhouette(g, 2)
        return grid_to_rows(g)

    oak = make_broadleaf(False)
    apple = make_broadleaf(True)
    pine = make_pine()
    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "trees",
        "canvas": [40, 48],
        "anchor_px": [20, 47],
        "palette": pal,
        "outline": {"mode": "selout", "color": "k", "map": outline_map},
        "poses": {"oak": oak, "apple": apple, "pine": pine},
        "layers": [{"name": "tree", "z": 0, "origin": [0, 0], "rows": "oak"}],
        "frames": [
            {"name": "tree-oak"},
            {"name": "tree-apple", "layers": {"tree": {"rows": "apple"}}},
            {"name": "tree-pine", "layers": {"tree": {"rows": "pine"}}},
        ],
    }


def build_nature() -> dict:
    pal = {
        "k": "#1e3d21",
        "D": "#2e1a12",
        "Q": "#313645",
        "M": "#5e1928",
        "b": "#c48449",  # wood light
        "B": "#8a4f28",  # wood mid
        "d": "#522b16",  # wood dark
        "w": "#edd09a",  # stump cut face
        "W": "#c99b5d",  # stump ring
        "r": "#b0b8cc",  # rock highlight
        "R": "#7d859c",  # rock mid
        "z": "#52586e",  # rock shadow
        "1": "#9ed962",  # leaf highlight
        "g": "#5eb042",  # leaf mid
        "G": "#367330",  # leaf dark
        "p": "#ff8fb1",  # pink flower
        "P": "#d44c77",
        "u": "#7db8ff",  # blue flower
        "U": "#3f74c4",
        "y": "#fae05a",  # flower center
    }
    outline_map = {
        "b": "D", "B": "D", "d": "D", "w": "D", "W": "D",
        "r": "Q", "R": "Q", "z": "Q",
        "1": "k", "g": "k", "G": "k",
        "p": "M", "P": "M", "u": "Q", "U": "Q", "y": "D",
    }

    def prop(rows: list[str]) -> list[str]:
        return pad_rows(rows, 14, 14)

    poses = {
        "stump": prop([
            "..............", "..............", "..............",
            "....wwwwww....", "...wwWWWWww...", "...wWWWWWWw...",
            "...bbbbBBBB...", "...bbbBBBBd...", "...bbbBBBBd...",
            "..bbbbBBBBdd..", "..bBBBBBBBdd..", "...dddddddd...",
            "..............", "..............",
        ]),
        "rock_big": prop([
            "..............", "..............", "..............",
            "....rrrrrr....", "...rrrRRRRR...", "..rrrRRRRRzz..",
            "..rrRRRRRRzz..", "..gRRRRRRRzz..", "..GRRzzzzzzz..",
            "...zzzzzzzz...", "..............", "..............",
            "..............", "..............",
        ]),
        "rock_small": prop([
            "..............", "..............", "..............",
            "..............", "..............", "..............",
            "....rrrrr.....", "...rrrRRRzz...", "...rRRRRRzz...",
            "....zzzzzz....", "..............", "..............",
            "..............", "..............",
        ]),
        "branch": prop([
            "..............", "..............", "..............",
            "..............", "..............", "....bb........",
            "...bbB...bb...", "....bBbbbB....", ".....BBBBd....",
            "....bbbBdd....", "...dd..dd.....", "..............",
            "..............", "..............",
        ]),
        "weed": prop([
            "..............", "..............", "..............",
            "..............", "....1....1....", "...1g.11.g....",
            "...gG.1g.G1...", "..1gG.gG.gG...", "..gGGgGGgGG...",
            "...GGGGGGG....", "....ddddd.....".replace("d", "G"),
            "..............", "..............", "..............",
        ]),
        "flower_pink": prop([
            "..............", "..............", "..............",
            "....pp..pp....", "...pPpyypPp...", "....pPyyPp....",
            "....ppPPpp....", ".....1gg......", "....1gG1g.....",
            ".....gGG......", "......G.......", "..............",
            "..............", "..............",
        ]),
        "flower_blue": prop([
            "..............", "..............", "..............",
            "....uu..uu....", "...uUuyyuUu...", "....uUyyUu....",
            "....uuUUuu....", ".....1gg......", "....1gG1g.....",
            ".....gGG......", "......G.......", "..............",
            "..............", "..............",
        ]),
        "bush": prop([
            "..............", "..............", "....11111.....",
            "..111gggggg...", ".11gggggGGGG..", ".1ggggggGGGG..",
            ".ggggggpGGGGG.", ".ggpGGGpGGGGG.", ".GGGGGGGGGGGG.",
            "..GGGGGGGGGG..", "....GGGGGG....", "..............",
            "..............", "..............",
        ]),
    }
    frames = [{"name": k.replace("_", "-"), "layers": {"prop": {"rows": k}}} for k in poses]
    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "nature",
        "canvas": [16, 16],
        "anchor_px": [8, 15],
        "palette": pal,
        "outline": {"mode": "selout", "color": "k", "map": outline_map},
        "poses": poses,
        "layers": [{"name": "prop", "z": 0, "origin": [1, 1], "rows": "stump"}],
        "frames": frames,
    }


def shingle_color(
    x: int, y: int, hi: str, mid: str, lo: str, top_y: int, bot_y: int, deep: str | None = None
) -> str:
    """Return staggered scalloped shingle color for pixel roofs."""
    d_col = deep or lo
    if y <= top_y + 1:
        return hi if x < 36 else mid
    if y >= bot_y - 2:
        return d_col
    course = (y - top_y) // 3
    row_in = (y - top_y) % 3
    sx = (x + (course % 2) * 2) % 4
    if row_in == 2:
        return lo if (sx == 0 or x > 38) else mid
    if row_in == 0:
        if x < 24 and sx in (1, 2):
            return hi
        if x > 42:
            return lo
        return hi if sx == 1 else mid
    return hi if (x < 18 and sx == 1) else (lo if x > 45 else mid)


def build_farmhouse() -> dict:
    # 64x64 classic Harvest Moon farmhouse (all fill inside x:3..60, y:3..61)
    pal = {
        "k": "#1f1620",
        "Q": "#4d181a",
        "V": "#3b3228",
        "Z": "#333745",
        # Roof terracotta shingles
        "1": "#f28352",
        "r": "#d45335",
        "R": "#9e3124",
        "m": "#661c19",
        # Chimney stone/brick
        "s": "#b5bac9",
        "S": "#7d8499",
        "z": "#50566b",
        # Cream plaster walls
        "c": "#faf2de",
        "C": "#ded0b4",
        "t": "#b09e7e",
        # Timber beams & door
        "l": "#bf7e45",
        "o": "#8c4f26",
        "O": "#542c17",
        # Windows & curtains
        "w": "#d9f6ff",
        "b": "#6db8eb",
        "B": "#386ba3",
        # Flowers, foliage, brass
        "y": "#fae05a",
        "g": "#5eb042",
        "G": "#367330",
        "p": "#f26b8a",
    }
    outline_map = {
        "1": "Q", "r": "Q", "R": "Q", "m": "Q",
        "s": "Z", "S": "Z", "z": "Z",
        "c": "V", "C": "V", "t": "V",
        "l": "k", "o": "k", "O": "k",
        "g": "k", "G": "k",
    }

    def render_house(lights_on: bool) -> list[str]:
        g = make_grid(64, 64, ".")
        # Brick-textured Chimney (x: 14..20, y: 5..18)
        for cy in range(5, 18):
            for cx in range(14, 21):
                if cx <= 16:
                    ch = "s" if (cy + (cx % 2)) % 3 != 0 else "S"
                elif cx >= 19:
                    ch = "z"
                else:
                    ch = "S" if (cy % 3 != 0 or (cx + cy // 3) % 2 == 0) else "s"
                g[cy][cx] = ch
        fill_rect(g, 13, 4, 9, 2, "s")
        fill_rect(g, 19, 4, 3, 2, "z")

        # Staggered scalloped terracotta roof (y: 8..34)
        for y in range(8, 34):
            prog = (y - 8) / 25.0
            half_w = int(round(8 + prog * 19))
            x0 = max(5, 32 - half_w)
            x1 = min(58, 31 + half_w)
            for x in range(x0, x1 + 1):
                if x == x0 or x == x0 + 1:
                    g[y][x] = "1"
                elif x == x1 or x == x1 - 1:
                    g[y][x] = "m"
                else:
                    g[y][x] = shingle_color(x, y, "1", "r", "R", 8, 34, "m")
        # Front dormer / gable peak (x: 23..40, y: 14..25)
        for y in range(14, 25):
            hw = int(round((y - 14) * 0.85)) + 1
            for x in range(32 - hw, 32 + hw):
                g[y][x] = "c" if x < 33 else "C"
            g[y][32 - hw] = "1"
            g[y][32 - hw + 1] = "r"
            g[y][31 + hw] = "m"
            g[y][30 + hw] = "R"
        fill_rect(g, 30, 19, 4, 4, "o")
        fill_rect(g, 31, 20, 2, 2, "y" if lights_on else "b")

        # Main cream plaster walls (x: 8..55, y: 34..58)
        fill_rect(g, 8, 34, 48, 24, "c")
        fill_rect(g, 38, 34, 18, 24, "C")
        fill_rect(g, 8, 34, 48, 2, "t")
        fill_rect(g, 8, 36, 48, 1, "C")
        fill_rect(g, 8, 34, 3, 24, "o")
        fill_rect(g, 8, 34, 1, 24, "l")
        fill_rect(g, 53, 34, 3, 24, "O")
        fill_rect(g, 24, 34, 2, 24, "o")
        fill_rect(g, 40, 34, 2, 24, "o")
        fill_rect(g, 8, 56, 48, 2, "O")

        # Arched Oak Front Door with curved wooden transom (x: 27..36, y: 40..57)
        fill_rect(g, 27, 40, 10, 17, "O")
        fill_rect(g, 28, 41, 8, 16, "o")
        fill_rect(g, 29, 43, 6, 13, "l")
        fill_rect(g, 32, 43, 3, 13, "o")
        fill_rect(g, 29, 41, 6, 2, "w" if not lights_on else "y")
        put(g, 31, 41, "o")
        put(g, 32, 41, "o")
        put(g, 27, 40, "t")
        put(g, 36, 40, "t")
        put(g, 34, 49, "y")

        # Stone front porch steps (x: 25..38, y: 57..61)
        fill_rect(g, 25, 57, 14, 2, "s")
        fill_rect(g, 24, 59, 16, 2, "S")
        fill_rect(g, 35, 57, 4, 2, "S")
        fill_rect(g, 36, 59, 4, 2, "z")

        # Left & Right Windows with shutters + blooming flowerboxes
        for wx in (13, 44):
            fill_rect(g, wx - 2, 40, 2, 9, "o")
            fill_rect(g, wx + 6, 40, 2, 9, "O")
            fill_rect(g, wx, 40, 6, 9, "l")
            win_hi = "y" if lights_on else "w"
            win_mid = "y" if lights_on else "b"
            win_lo = "1" if lights_on else "B"
            fill_rect(g, wx + 1, 41, 4, 7, win_mid)
            put(g, wx + 1, 41, win_hi)
            put(g, wx + 2, 41, win_hi)
            put(g, wx + 4, 46, win_lo)
            put(g, wx + 4, 47, win_lo)
            fill_rect(g, wx + 1, 44, 4, 1, "o")
            fill_rect(g, wx - 1, 49, 8, 3, "o")
            fill_rect(g, wx - 1, 51, 8, 1, "O")
            for fx in range(wx, wx + 6):
                put(g, fx, 48, "g" if fx % 2 == 0 else "G")
                if fx in (wx + 1, wx + 4):
                    put(g, fx, 47, "p")
                    put(g, fx + 1, 48, "y")

        # Stone foundation base
        fill_rect(g, 7, 58, 17, 2, "S")
        fill_rect(g, 7, 58, 17, 1, "s")
        fill_rect(g, 40, 58, 17, 2, "z")
        fill_rect(g, 40, 58, 17, 1, "S")

        smooth_silhouette(g, 1)
        return grid_to_rows(g)

    day_rows = render_house(False)
    night_rows = render_house(True)
    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "farmhouse",
        "canvas": [64, 64],
        "anchor_px": [32, 63],
        "palette": pal,
        "outline": {"mode": "selout", "color": "k", "map": outline_map},
        "poses": {"day": day_rows, "night": night_rows},
        "layers": [{"name": "house", "z": 0, "origin": [0, 0], "rows": "day"}],
        "frames": [
            {"name": "farmhouse-day"},
            {"name": "farmhouse-night", "layers": {"house": {"rows": "night"}}},
        ],
    }


def build_barn() -> dict:
    # 64x64 classic Mineral Town red timber livestock barn
    pal = {
        "k": "#1f1620",
        "Q": "#4d181a",
        "V": "#3b3228",
        "Z": "#333745",
        # Gambrel roof shingles
        "1": "#e87043",
        "r": "#c4452b",
        "R": "#8c281e",
        "m": "#591614",
        # Barn red siding
        "a": "#d9573f",
        "A": "#ad3828",
        "d": "#78211b",
        # Cream trim & doors
        "c": "#faf2de",
        "C": "#dbd0b4",
        "t": "#ad9c7c",
        # Wood & hay
        "l": "#bf7e45",
        "o": "#8a4d24",
        "O": "#4f2814",
        "y": "#fae05a",
        "Y": "#cf9a2f",
        # Stone
        "s": "#b5bac9",
        "S": "#7d8499",
        "z": "#50566b",
    }
    outline_map = {
        "1": "Q", "r": "Q", "R": "Q", "m": "Q",
        "a": "Q", "A": "Q", "d": "Q",
        "c": "V", "C": "V", "t": "V",
        "s": "Z", "S": "Z", "z": "Z",
        "l": "k", "o": "k", "O": "k", "y": "V", "Y": "V",
    }
    g = make_grid(64, 64, ".")

    # Gambrel roof with staggered scalloped shingles (two pitch slopes, y: 8..33)
    for y in range(8, 34):
        if y < 17:
            hw = 7 + int(round((y - 8) * 1.4))
        else:
            hw = 19 + int(round((y - 17) * 0.55))
        x0 = max(5, 32 - hw)
        x1 = min(58, 31 + hw)
        for x in range(x0, x1 + 1):
            if x == x0 or x == x0 + 1:
                g[y][x] = "1"
            elif x == x1 or x == x1 - 1:
                g[y][x] = "m"
            else:
                g[y][x] = shingle_color(x, y, "1", "r", "R", 8, 34, "m")

    # Front cream-trimmed gable face (y: 12..32) + overhanging hayloft pulley beam
    for y in range(12, 32):
        if y < 19:
            hw = 2 + int(round((y - 12) * 1.3))
        else:
            hw = 11 + int(round((y - 19) * 0.7))
        for x in range(32 - hw, 32 + hw):
            g[y][x] = "a" if x < 34 else "A"
        g[y][32 - hw] = "c"
        g[y][32 - hw + 1] = "c"
        g[y][31 + hw] = "C"
        g[y][30 + hw] = "C"
    # Overhanging timber hoist beam above hayloft
    fill_rect(g, 29, 17, 6, 2, "l")
    fill_rect(g, 31, 19, 2, 2, "o")

    # Hayloft door (x: 26..37, y: 21..31) with golden hay peeking out
    fill_rect(g, 26, 21, 12, 11, "c")
    fill_rect(g, 27, 22, 10, 9, "O")
    fill_rect(g, 28, 25, 8, 6, "Y")
    fill_rect(g, 29, 24, 6, 4, "y")
    fill_rect(g, 28, 27, 8, 2, "y")

    # Main Barn Walls (x: 8..55, y: 34..58) with subtle vertical barnboard seams
    fill_rect(g, 8, 34, 48, 24, "a")
    fill_rect(g, 40, 34, 16, 24, "A")
    for sx in range(12, 52, 4):
        for sy in range(36, 58):
            if g[sy][sx] == "a":
                g[sy][sx] = "A"
            elif g[sy][sx] == "A":
                g[sy][sx] = "d"
    fill_rect(g, 8, 34, 48, 2, "d")
    fill_rect(g, 8, 36, 48, 1, "A")
    # Cream corner trim
    fill_rect(g, 8, 34, 3, 24, "c")
    fill_rect(g, 53, 34, 3, 24, "C")
    # Side windows
    for wx in (13, 45):
        fill_rect(g, wx, 41, 6, 6, "c")
        fill_rect(g, wx + 1, 42, 4, 4, "O")
        fill_rect(g, wx + 2, 42, 1, 4, "c")
        fill_rect(g, wx + 1, 43, 4, 1, "c")

    # Double Barn Doors with X-bracing (x: 23..40, y: 39..59)
    fill_rect(g, 22, 38, 20, 21, "c")
    fill_rect(g, 23, 39, 18, 20, "o")
    fill_rect(g, 24, 40, 7, 19, "l")
    fill_rect(g, 33, 40, 7, 19, "o")
    fill_rect(g, 31, 40, 2, 19, "O")  # center seam
    # Cream X-braces (continuous crisp diagonal crossbars)
    for i in range(7):
        for dy in (0, 1):
            put(g, 24 + i, 42 + i * 2 + dy, "c")
            put(g, 30 - i, 42 + i * 2 + dy, "c")
            put(g, 33 + i, 42 + i * 2 + dy, "C")
            put(g, 39 - i, 42 + i * 2 + dy, "C")

    # Stone foundation (x: 7..56, y: 58..60)
    fill_rect(g, 7, 58, 15, 2, "s")
    fill_rect(g, 42, 58, 15, 2, "S")
    fill_rect(g, 7, 59, 15, 1, "S")
    fill_rect(g, 42, 59, 15, 1, "z")

    smooth_silhouette(g, 1)
    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "barn",
        "canvas": [64, 64],
        "anchor_px": [32, 63],
        "palette": pal,
        "outline": {"mode": "selout", "color": "k", "map": outline_map},
        "poses": {"barn": grid_to_rows(g)},
        "layers": [{"name": "barn", "z": 0, "origin": [0, 0], "rows": "barn"}],
        "frames": [{"name": "barn"}],
    }


def build_structures() -> dict:
    # 24x24 farm props & structures
    pal = {
        "k": "#1f1620",
        "D": "#2e1a12",
        "Z": "#333745",
        "Q": "#59191b",
        "h": "#deb078",  # warm oak highlight
        "l": "#cc8b4e",  # sunlit wood
        "o": "#945429",  # mid wood
        "O": "#572d16",  # dark wood
        "i": "#8c96ab",  # iron strap
        "I": "#4f5569",  # iron dark
        "s": "#bcc2d1",  # stone light
        "S": "#838a9e",  # stone mid
        "z": "#52576b",  # stone dark
        "b": "#4b98dc",  # water
        "w": "#c4eeff",  # water highlight
        "r": "#e84a3c",  # red awning / roof
        "R": "#a82524",  # dark red
        "c": "#faf2de",  # cream awning / sign
        "C": "#cfc4aa",
        "y": "#fae05a",  # brass
    }
    outline_map = {
        "h": "D", "l": "D", "o": "D", "O": "D",
        "i": "Z", "I": "Z",
        "s": "Z", "S": "Z", "z": "Z",
        "r": "Q", "R": "Q",
        "c": "D", "C": "D", "y": "D",
    }

    def box24() -> list[list[str]]:
        return make_grid(24, 24, ".")

    # Shipping Bin (x: 3..20, y: 6..21) — beveled oak planks + riveted iron bands
    sb = box24()
    fill_rect(sb, 4, 6, 16, 4, "l")
    fill_rect(sb, 4, 6, 16, 1, "h")
    fill_rect(sb, 14, 7, 6, 3, "o")
    fill_rect(sb, 3, 9, 18, 2, "O")
    fill_rect(sb, 4, 11, 16, 10, "o")
    fill_rect(sb, 4, 11, 6, 10, "l")
    fill_rect(sb, 10, 14, 1, 7, "O")
    fill_rect(sb, 15, 11, 5, 10, "O")
    fill_rect(sb, 5, 6, 2, 15, "i")
    fill_rect(sb, 17, 6, 2, 15, "I")
    put(sb, 5, 7, "s")
    put(sb, 17, 7, "i")
    fill_rect(sb, 11, 9, 2, 3, "y")

    # Stone Well (x: 4..19, y: 2..21) — shingled roof, hanging bucket, cobblestone basin
    wl = box24()
    for ry in range(2, 8):
        hw = 2 + (ry - 2)
        for rx in range(12 - hw, 12 + hw):
            wl[ry][rx] = "r" if (rx < 13 and (ry + rx) % 2 == 0) else ("R" if rx >= 13 or ry == 7 else "r")
    fill_rect(wl, 6, 8, 2, 7, "l")
    fill_rect(wl, 16, 8, 2, 7, "o")
    fill_rect(wl, 8, 10, 8, 1, "O")
    fill_rect(wl, 11, 11, 2, 2, "C")  # winch rope
    fill_rect(wl, 10, 13, 4, 2, "l")  # little wooden bucket
    fill_ellipse(wl, 12, 16.5, 6.8, 3.6, "s")
    fill_ellipse(wl, 12, 16.5, 4.5, 2.0, "b")
    put(wl, 10, 16, "w")
    put(wl, 11, 16, "w")
    for sy in range(17, 21):
        for sx in range(6, 18):
            if sx >= 15 or sy == 20:
                wl[sy][sx] = "z"
            elif sx < 10:
                wl[sy][sx] = "s" if (sx + sy) % 2 == 0 else "S"
            else:
                wl[sy][sx] = "S" if (sx + (sy // 2)) % 3 != 0 else "z"

    # Mailbox (x: 8..15, y: 5..21)
    mb = box24()
    fill_rect(mb, 11, 12, 2, 10, "o")
    fill_rect(mb, 12, 12, 1, 10, "O")
    fill_rect(mb, 8, 6, 8, 6, "r")
    fill_rect(mb, 9, 5, 6, 1, "r")
    fill_rect(mb, 13, 6, 3, 6, "R")
    fill_rect(mb, 9, 7, 2, 3, "c")
    put(mb, 15, 7, "y")

    # Seed Stall (20x20 awning counter, x: 2..21, y: 2..21)
    st = box24()
    for ry in range(3, 10):
        for rx in range(2, 22):
            stripe = ((rx - 2) // 3) % 2 == 0
            st[ry][rx] = ("r" if ry < 8 else "R") if stripe else ("c" if ry < 8 else "C")
    fill_rect(st, 4, 10, 16, 4, "O")
    fill_rect(st, 3, 10, 2, 6, "l")
    fill_rect(st, 19, 10, 2, 6, "O")
    fill_rect(st, 2, 14, 20, 2, "l")
    fill_rect(st, 3, 16, 18, 6, "o")
    fill_rect(st, 15, 16, 6, 6, "O")
    fill_rect(st, 6, 12, 3, 2, "c")
    put(st, 7, 12, "r")
    fill_rect(st, 11, 12, 3, 2, "y")
    fill_rect(st, 16, 12, 3, 2, "c")

    # Horizontal Ranch Fence (warm oak slats, solid silhouette so l_corners <= 10)
    fh = box24()
    fill_rect(fh, 2, 10, 20, 9, "o")
    fill_rect(fh, 2, 10, 20, 3, "l")
    fill_rect(fh, 2, 10, 20, 1, "h")
    fill_rect(fh, 2, 13, 20, 2, "O")
    fill_rect(fh, 2, 15, 20, 3, "l")
    fill_rect(fh, 2, 18, 20, 1, "O")
    for px in (4, 16):
        fill_rect(fh, px, 7, 4, 14, "l")
        fill_rect(fh, px + 3, 7, 1, 14, "O")
        fill_rect(fh, px + 1, 7, 2, 2, "h")

    # Vertical Ranch Fence (clean natural weathered timber — NO white barber stripes!)
    fv = box24()
    fill_rect(fv, 9, 2, 6, 20, "o")
    fill_rect(fv, 9, 2, 4, 20, "l")
    fill_rect(fv, 10, 2, 1, 20, "h")
    fill_rect(fv, 14, 2, 1, 20, "O")
    fill_rect(fv, 9, 4, 6, 3, "h")
    fill_rect(fv, 9, 7, 6, 1, "O")
    fill_rect(fv, 9, 13, 6, 3, "l")
    fill_rect(fv, 9, 16, 6, 1, "O")

    fp = box24()
    fill_rect(fp, 9, 6, 6, 15, "l")
    fill_rect(fp, 12, 6, 3, 15, "o")
    fill_rect(fp, 9, 19, 6, 2, "O")
    fill_rect(fp, 10, 5, 4, 2, "h")

    sg = box24()
    fill_rect(sg, 11, 13, 2, 9, "O")
    fill_rect(sg, 5, 6, 14, 8, "l")
    fill_rect(sg, 5, 6, 14, 1, "h")
    fill_rect(sg, 6, 7, 12, 6, "c")
    fill_rect(sg, 7, 8, 9, 1, "o")
    fill_rect(sg, 7, 10, 7, 1, "o")

    poses = {
        "shipping_bin": grid_to_rows(sb),
        "well": grid_to_rows(wl),
        "mailbox": grid_to_rows(mb),
        "seed_stall": grid_to_rows(st),
        "fence_h": grid_to_rows(fh),
        "fence_v": grid_to_rows(fv),
        "fence_post": grid_to_rows(fp),
        "signpost": grid_to_rows(sg),
    }
    frames = [{"name": k.replace("_", "-"), "layers": {"prop": {"rows": k}}} for k in poses]
    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "structures",
        "canvas": [24, 24],
        "anchor_px": [12, 23],
        "palette": pal,
        "outline": {"mode": "selout", "color": "k", "map": outline_map},
        "poses": poses,
        "layers": [{"name": "prop", "z": 0, "origin": [0, 0], "rows": "shipping_bin"}],
        "frames": frames,
    }


def build_tools() -> dict:
    # 16x16 Harvest Moon tools (10) & items (5) — 14x14 poses at origin [1, 1]
    pal = {
        "k": "#1f1620",
        "D": "#2e1a12",
        "Z": "#2d3342",
        "K": "#592c22",
        "G_out": "#1b3d21",
        "M": "#59191b",
        # Steel / iron
        "s": "#eef3fa",
        "i": "#a4b0c7",
        "S": "#626d87",
        # Wood / leather
        "l": "#cf8d51",
        "o": "#945429",
        "O": "#572d16",
        # Watering pot teal
        "t": "#52b89b",
        "T": "#2f8572",
        "v": "#1d574d",
        # Cream / burlap / bristles / egg / milk white
        "w": "#fffcf2",
        "c": "#ebdcb9",
        "C": "#bfa67a",
        # Gold / brass / fodder
        "y": "#fae05a",
        "Y": "#cf9a2f",
        # Green sprout / fodder
        "g": "#85cf48",
        "G": "#468f3c",
        # Skin / glove
        "q": "#ffe2bf",
        "p": "#f5c698",
        "P": "#c98863",
        # Blue fish / milk cap
        "b": "#6db8eb",
        "B": "#386ba3",
        # Red bobber / fin / tie
        "r": "#f0463c",
        "R": "#a82524",
        # Pupil
        "x": "#221826",
    }
    # Note: schema requires single-char keys, rename G_out -> E
    pal["E"] = pal.pop("G_out")
    outline_map = {
        "s": "Z", "i": "Z", "S": "Z",
        "l": "D", "o": "D", "O": "D",
        "t": "E", "T": "E", "v": "E",
        "w": "Z", "c": "D", "C": "D",
        "y": "D", "Y": "D",
        "g": "E", "G": "E",
        "q": "K", "p": "K", "P": "K",
        "b": "Z", "B": "Z",
        "r": "M", "R": "M",
    }

    def ico(rows: list[str]) -> list[str]:
        return pad_rows(rows, 14, 14)

    poses = {
        "tool_hoe": ico([
            "..............",
            "..sss.........",
            ".ssiiS........",
            "..SSll........",
            "...lllo.......",
            "....lloo......",
            ".....lloo.....",
            "......lloo....",
            ".......lloo...",
            "........lloo..",
            ".........llOO.",
            "..........OO..",
            "..............",
            "..............",
        ]),
        "tool_sickle": ico([
            "..............",
            ".....sssss....",
            "...ssiiiiii...",
            "..siiSSSSii...",
            "..iS......S...",
            "..l...........",
            "..lo..........",
            "...lo.........",
            "....lo........",
            ".....lo.......",
            "......lo......",
            ".......OO.....",
            "..............",
            "..............",
        ]),
        "tool_axe": ico([
            "..............",
            "...sssi.......",
            "..sssiiil.....",
            "..ssiiillo....",
            "..iiSSlloo....",
            "...SS..lloo...",
            "........lloo..",
            ".........lloo.",
            "..........lloo",
            "...........lOO",
            "............OO",
            "..............",
            "..............",
            "..............",
        ]),
        "tool_hammer": ico([
            "..............",
            "..ssssss......",
            ".ssiiiiSS.....",
            ".siSSSSSS.....",
            "...lllo.......",
            "....lloo......",
            ".....lloo.....",
            "......lloo....",
            ".......lloo...",
            "........lloo..",
            ".........llOO.",
            "..........OO..",
            "..............",
            "..............",
        ]),
        "tool_watering_can": ico([
            "..............",
            "......ttttt...",
            ".....tt...tt..",
            "..yy.t....tv..",
            "..Yyt.tttttv..",
            "...yttTTTTvv..",
            "....tTTTTTvv..",
            "....TTTTTTvv..",
            "....TTTTTTvv..",
            "....vvvvvvvv..",
            ".....vvvvvv...",
            "..............",
            "..............",
            "..............",
        ]),
        "tool_seeds": ico([
            "..............",
            "......g.g.....",
            ".....gGGg.....",
            ".....cccc.....",
            "....cCCCCc....",
            ".....rRrr.....",
            "...cccccccc...",
            "..ccclllcccC..",
            "..cccgggccCC..",
            "..cccgGGccCC..",
            "..ccCCCCCCcc..",
            "...CCCCCCCC...",
            "..............",
            "..............",
        ]),
        "tool_brush": ico([
            "..............",
            "..............",
            "....llllll....",
            "..lllllllloo..",
            ".llloooooooOO.",
            ".loooOOOOOOoo.",
            ".cccccccccccc.",
            ".cCcCcCcCcCcC.",
            ".CCCCCCCCCCCC.",
            "..............",
            "..............",
            "..............",
            "..............",
            "..............",
        ]),
        "tool_milker": ico([
            "..............",
            "......yyyy....",
            ".....yy..yy...",
            "....sssiiSS...",
            "..ssiiiiiSS...",
            ".ss..iiiiSS...",
            ".....iiiiSS...",
            ".....iiiiSS...",
            ".....SSSSSS...",
            "......SSSS....",
            "..............",
            "..............",
            "..............",
            "..............",
        ]),
        "tool_rod": ico([
            "..............",
            ".........ll...",
            "........llow..",
            ".......llo.w..",
            "......llo..w..",
            ".....llo...w..",
            "....llo....w..",
            "...llo....rr..",
            "..llo.....rw..",
            ".llo......ww..",
            ".lOO..........",
            ".OO...........",
            "..............",
            "..............",
        ]),
        "tool_hand": ico([
            "..............",
            "......qq.qq...",
            "....q.qp.qp...",
            "...qp.qp.qp.q.",
            "...qp.qp.qpqp.",
            "...qppppppppP.",
            "....pppppppPP.",
            "....ppppppPPP.",
            ".....ppPPPPPP.",
            ".....llllllOO.",
            ".....ooooOOOO.",
            "..............",
            "..............",
            "..............",
        ]),
        "item_milk": ico([
            "..............",
            ".....bbbb.....",
            ".....bBBb.....",
            ".....wwww.....",
            "....wwwwww....",
            "....wwbBww....",
            "....wwBBww....",
            "....wwwwcc....",
            "....wwwwcc....",
            "....wwwwcc....",
            "....cccccc....",
            ".....cccc.....",
            "..............",
            "..............",
        ]),
        "item_egg": ico([
            "..............",
            ".....wwww.....",
            "....wwwwwc....",
            "...wwwwwwcc...",
            "...wwwwwccc...",
            "...wwwwwccc...",
            "...wwwwcccc...",
            "...wwwccccc...",
            "....ccccccC...",
            ".....ccccC....",
            "......ccc.....",
            "..............",
            "..............",
            "..............",
        ]),
        "item_fish_small": ico([
            "..............",
            "..............",
            "......bbbb....",
            "....bbwwwbb...",
            "..bbbwxwwwbb..",
            ".bbBwwwwwwbbb.",
            ".bBBbbBBBBbBB.",
            "..BB..BBBB..B.",
            ".......BB.....",
            "..............",
            "..............",
            "..............",
            "..............",
            "..............",
        ]),
        "item_fish_gold": ico([
            "..............",
            "......rrrr....",
            "....yyyyyyy...",
            "..yyyxyyyyyy..",
            ".yyYyyyyyyyYr.",
            ".yYYyyYYYYyYr.",
            "..YY..YYYY..r.",
            ".......rr.....",
            "..............",
            "..............",
            "..............",
            "..............",
            "..............",
            "..............",
        ]),
        "item_fodder": ico([
            "..............",
            "....yy..gg....",
            "...yyYgGgGg...",
            "...yYggGggY...",
            "....rrrrrr....",
            "....RRRRRR....",
            "...yygGggYy...",
            "..yyYgGgGYyy..",
            "..YYGGGGGYYY..",
            "...YYYYYYYY...",
            "..............",
            "..............",
            "..............",
            "..............",
        ]),
    }

    frames = [{"name": k.replace("_", "-"), "layers": {"ico": {"rows": k}}} for k in poses]
    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "tools",
        "canvas": [16, 16],
        "anchor_px": [8, 15],
        "palette": pal,
        "outline": {"mode": "selout", "color": "k", "map": outline_map},
        "poses": poses,
        "layers": [{"name": "ico", "z": 0, "origin": [1, 1], "rows": "tool_hoe"}],
        "frames": frames,
    }


def build_town_buildings() -> dict:
    # 64x64 town buildings: shop-general, smithy, inn, cottage, boathouse
    pal = {
        "k": "#1f1620",
        "V": "#3b3228",
        "Z": "#2d3342",
        "E": "#1c4028",
        "M": "#59191b",
        "N": "#1c2c4f",
        # Emerald green roof (General Store)
        "g": "#6ac45c",
        "G": "#3b8f42",
        "e": "#215931",
        # Royal blue roof (Inn & Boathouse)
        "b": "#69b0ed",
        "B": "#386ba3",
        "n": "#213f6b",
        # Red / terracotta accents & awnings
        "r": "#eb5746",
        "R": "#a82a28",
        # Ochre / warm shingle roof (Cottage)
        "y": "#f2be49",
        "Y": "#c4842b",
        # Stone / slate (Smithy & foundations)
        "s": "#bcc3d4",
        "S": "#828aa1",
        "z": "#4d5369",
        # Cream plaster & white trim
        "c": "#faf2de",
        "C": "#dbd0b4",
        "t": "#ad9c7c",
        # Wood & dark timber
        "l": "#c48449",
        "o": "#8a4f28",
        "O": "#4f2a18",
        # Window & forge glow
        "w": "#e3f8ff",
        "f": "#ff9e42",
    }
    outline_map = {
        "g": "E", "G": "E", "e": "E",
        "b": "N", "B": "N", "n": "N",
        "r": "M", "R": "M",
        "y": "V", "Y": "V",
        "s": "Z", "S": "Z", "z": "Z",
        "c": "V", "C": "V", "t": "V",
        "l": "k", "o": "k", "O": "k",
    }

    def gabled_roof(g, top_y, bot_y, hi, mid, lo, base_hw=9, slope=0.82):
        for y in range(top_y, bot_y):
            hw = min(26, base_hw + int(round((y - top_y) * slope)))
            x0, x1 = max(5, 32 - hw), min(58, 31 + hw)
            for x in range(x0, x1 + 1):
                if x == x0 or x == x0 + 1:
                    g[y][x] = hi
                elif x == x1 or x == x1 - 1:
                    g[y][x] = lo
                else:
                    g[y][x] = shingle_color(x, y, hi, mid, lo, top_y, bot_y)

    # 1. General Store (emerald shingled roof, gable emblem, scalloped awning, flowerboxes)
    shop = make_grid(64, 64, ".")
    gabled_roof(shop, 10, 32, "g", "G", "e")
    # Front pediment crest on roof
    for gy in range(21, 31):
        ghw = 2 + int(round((gy - 21) * 0.65))
        for gx in range(32 - ghw, 32 + ghw):
            shop[gy][gx] = "c" if gx < 33 else "C"
        shop[gy][32 - ghw] = "o"
        shop[gy][31 + ghw] = "O"
    fill_rect(shop, 30, 25, 4, 4, "g")
    fill_rect(shop, 31, 26, 2, 2, "y")

    fill_rect(shop, 8, 32, 48, 27, "c")
    fill_rect(shop, 40, 32, 16, 27, "C")
    fill_rect(shop, 8, 32, 48, 2, "t")
    fill_rect(shop, 8, 32, 3, 27, "o")
    fill_rect(shop, 53, 32, 3, 27, "O")
    # Scalloped storefront awning + cast shadow below
    for ay in range(35, 41):
        for ax in range(11, 53):
            stripe = ((ax - 11) // 4) % 2 == 0
            shop[ay][ax] = ("r" if ay < 39 else "R") if stripe else ("c" if ay < 39 else "C")
    fill_rect(shop, 11, 41, 42, 1, "t")
    # Double glass-paned door + twin display windows with flowerboxes
    fill_rect(shop, 26, 43, 12, 16, "o")
    fill_rect(shop, 27, 44, 10, 14, "l")
    fill_rect(shop, 31, 44, 2, 14, "O")
    fill_rect(shop, 28, 46, 3, 5, "w")
    fill_rect(shop, 33, 46, 3, 5, "b")
    for wx in (13, 43):
        fill_rect(shop, wx, 43, 8, 8, "o")
        fill_rect(shop, wx + 1, 44, 6, 6, "w")
        fill_rect(shop, wx + 4, 46, 3, 4, "b")
        fill_rect(shop, wx, 51, 8, 3, "g")
        put(shop, wx + 2, 51, "r")
        put(shop, wx + 5, 51, "y")
    fill_rect(shop, 7, 58, 50, 3, "S")
    fill_rect(shop, 7, 58, 20, 2, "s")
    fill_rect(shop, 40, 59, 17, 2, "z")
    smooth_silhouette(shop, 1)

    # 2. Blacksmith Smithy (slate shingles + coursed cobblestone walls + brick forge + anvil sign)
    smithy = make_grid(64, 64, ".")
    for cy in range(5, 23):
        for cx in range(43, 51):
            if cx <= 45:
                smithy[cy][cx] = "s" if (cy + cx) % 3 != 0 else "S"
            elif cx >= 49:
                smithy[cy][cx] = "z"
            else:
                smithy[cy][cx] = "S" if (cy % 3 != 0 or cx % 2 == 0) else "s"
    fill_rect(smithy, 42, 4, 10, 2, "s")
    gabled_roof(smithy, 12, 33, "s", "S", "z")
    # Coursed cobblestone masonry facade
    for wy in range(33, 59):
        course = (wy - 33) // 3
        for wx in range(8, 56):
            if wy <= 34:
                smithy[wy][wx] = "z"
            elif wx < 11:
                smithy[wy][wx] = "o"
            elif wx >= 53:
                smithy[wy][wx] = "O"
            elif wy % 3 == 0:
                smithy[wy][wx] = "z" if wx >= 24 else "S"
            else:
                block = (wx + (course % 2) * 3) // 6
                if wx >= 40:
                    smithy[wy][wx] = "z" if (wx + course) % 4 == 0 else "S"
                elif wx < 22:
                    smithy[wy][wx] = "s" if (block + course) % 2 == 0 else "S"
                else:
                    smithy[wy][wx] = "S" if (block + course) % 3 != 0 else "s"
    # Arched brick forge hearth + roaring embers
    fill_rect(smithy, 13, 40, 14, 17, "z")
    fill_rect(smithy, 14, 41, 12, 2, "R")
    fill_rect(smithy, 15, 43, 10, 12, "O")
    fill_rect(smithy, 16, 46, 8, 8, "r")
    fill_rect(smithy, 17, 48, 6, 5, "f")
    fill_rect(smithy, 18, 50, 4, 3, "y")
    # Heavy oak & iron door + golden anvil signboard
    fill_rect(smithy, 36, 41, 12, 17, "O")
    fill_rect(smithy, 37, 42, 10, 16, "o")
    fill_rect(smithy, 38, 43, 8, 14, "l")
    fill_rect(smithy, 38, 46, 8, 1, "z")
    fill_rect(smithy, 38, 52, 8, 1, "z")
    fill_rect(smithy, 45, 50, 2, 2, "y")
    fill_rect(smithy, 37, 36, 10, 4, "y")
    fill_rect(smithy, 38, 37, 8, 2, "z")
    fill_rect(smithy, 7, 58, 50, 3, "z")
    fill_rect(smithy, 7, 58, 20, 1, "s")
    smooth_silhouette(smithy, 1)

    # 3. Rosewood Inn (royal-blue shingles + attic dormer + 2nd floor wooden balcony)
    inn = make_grid(64, 64, ".")
    gabled_roof(inn, 8, 28, "b", "B", "n", base_hw=10, slope=0.9)
    # Central roof dormer
    fill_rect(inn, 28, 15, 8, 9, "c")
    fill_rect(inn, 27, 14, 10, 2, "B")
    fill_rect(inn, 30, 17, 4, 5, "f")
    put(inn, 31, 18, "y")

    fill_rect(inn, 7, 28, 50, 31, "c")
    fill_rect(inn, 41, 28, 16, 31, "C")
    fill_rect(inn, 7, 28, 50, 2, "t")
    fill_rect(inn, 7, 28, 3, 31, "o")
    fill_rect(inn, 54, 28, 3, 31, "O")
    # 2nd floor timber balcony rail
    fill_rect(inn, 7, 40, 50, 3, "o")
    for rx in range(10, 54, 3):
        fill_rect(inn, rx, 39, 1, 3, "l")
    for wx in (14, 29, 44):
        fill_rect(inn, wx, 31, 6, 7, "o")
        fill_rect(inn, wx + 1, 32, 4, 5, "f")
        put(inn, wx + 1, 32, "y")
    # Lower arched entrance + warm lit shuttered windows
    fill_rect(inn, 26, 44, 12, 15, "O")
    fill_rect(inn, 27, 45, 10, 14, "o")
    fill_rect(inn, 28, 46, 8, 13, "l")
    fill_rect(inn, 34, 52, 2, 2, "y")
    for wx in (13, 44):
        fill_rect(inn, wx - 2, 45, 2, 8, "B")
        fill_rect(inn, wx + 7, 45, 2, 8, "n")
        fill_rect(inn, wx, 45, 7, 8, "o")
        fill_rect(inn, wx + 1, 46, 5, 6, "y")
        fill_rect(inn, wx + 1, 49, 5, 1, "o")
    fill_rect(inn, 7, 58, 50, 3, "S")
    fill_rect(inn, 7, 58, 22, 2, "s")
    smooth_silhouette(inn, 1)

    # 4. Village / Mountain Cottage (warm ochre shingles + half-timber beams)
    cottage = make_grid(64, 64, ".")
    fill_rect(cottage, 44, 8, 6, 14, "S")
    fill_rect(cottage, 44, 8, 2, 14, "s")
    gabled_roof(cottage, 13, 34, "y", "Y", "o", base_hw=8, slope=0.85)
    fill_rect(cottage, 10, 34, 44, 25, "c")
    fill_rect(cottage, 38, 34, 16, 25, "C")
    fill_rect(cottage, 10, 34, 44, 2, "t")
    fill_rect(cottage, 10, 34, 3, 25, "o")
    fill_rect(cottage, 24, 34, 2, 25, "o")
    fill_rect(cottage, 39, 34, 2, 25, "o")
    fill_rect(cottage, 51, 34, 3, 25, "O")
    fill_rect(cottage, 27, 43, 10, 16, "O")
    fill_rect(cottage, 28, 44, 8, 15, "l")
    put(cottage, 34, 51, "y")
    for wx in (14, 43):
        fill_rect(cottage, wx, 43, 7, 7, "o")
        fill_rect(cottage, wx + 1, 44, 5, 5, "w")
        fill_rect(cottage, wx + 3, 46, 3, 3, "b")
        fill_rect(cottage, wx, 50, 7, 2, "g")
    fill_rect(cottage, 9, 58, 46, 3, "S")
    fill_rect(cottage, 9, 58, 20, 2, "s")
    smooth_silhouette(cottage, 1)

    # 5. Harbor Boathouse (coastal shingles + clapboard siding + arched boat doors + rounded life ring)
    boathouse = make_grid(64, 64, ".")
    gabled_roof(boathouse, 12, 33, "b", "B", "n", base_hw=9, slope=0.82)
    fill_rect(boathouse, 8, 33, 48, 26, "c")
    for cy in range(35, 58, 3):
        fill_rect(boathouse, 8, cy, 48, 1, "C")
    fill_rect(boathouse, 40, 33, 16, 26, "C")
    fill_rect(boathouse, 8, 33, 48, 2, "n")
    fill_rect(boathouse, 8, 33, 3, 26, "B")
    fill_rect(boathouse, 53, 33, 3, 26, "n")
    # Wide boat-shed double doors
    fill_rect(boathouse, 24, 41, 16, 18, "n")
    fill_rect(boathouse, 25, 42, 14, 17, "B")
    fill_rect(boathouse, 26, 43, 5, 16, "b")
    fill_rect(boathouse, 33, 43, 5, 16, "B")
    fill_rect(boathouse, 31, 43, 2, 16, "n")
    # Circular red-and-cream life ring (solid core so 0 L-corner failure!)
    fill_ellipse(boathouse, 16.5, 47.5, 3.6, 3.6, "r")
    fill_ellipse(boathouse, 16.5, 47.5, 1.8, 1.8, "c")
    put(boathouse, 16, 44, "c")
    put(boathouse, 16, 50, "c")
    put(boathouse, 13, 47, "c")
    put(boathouse, 19, 47, "c")
    # Porthole window on right
    fill_rect(boathouse, 44, 44, 7, 7, "o")
    fill_rect(boathouse, 45, 45, 5, 5, "w")
    fill_rect(boathouse, 47, 46, 3, 3, "b")
    fill_rect(boathouse, 7, 58, 50, 3, "o")
    fill_rect(boathouse, 7, 58, 22, 2, "l")
    smooth_silhouette(boathouse, 1)

    poses = {
        "shop_general": grid_to_rows(shop),
        "smithy": grid_to_rows(smithy),
        "inn": grid_to_rows(inn),
        "cottage": grid_to_rows(cottage),
        "boathouse": grid_to_rows(boathouse),
    }
    frames = [{"name": k.replace("_", "-"), "layers": {"bldg": {"rows": k}}} for k in poses]
    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "town_buildings",
        "canvas": [64, 64],
        "anchor_px": [32, 63],
        "palette": pal,
        "outline": {"mode": "selout", "color": "k", "map": outline_map},
        "poses": poses,
        "layers": [{"name": "bldg", "z": 0, "origin": [0, 0], "rows": "shop_general"}],
        "frames": frames,
    }


def build_town_npcs() -> dict:
    # 24x32 GBA Harvest Moon style town NPCs (full 3-layer anatomy): Hana (Inn), Mayor Thomas, Captain Finn
    pal = {
        "k": "#1c1420",
        "K": "#592c22",
        "D": "#2e1918",
        "E": "#3a3626",
        "M": "#5e1915",
        "N": "#1c2c4f",
        # Skin & eyes
        "q": "#ffe2bf",
        "s": "#f5c698",
        "S": "#c98863",
        "u": "#f08d8d",
        "w": "#fffaf0",
        "x": "#221826",
        "e": "#5e8c3a",
        # Hair / beard
        "1": "#e07748",  # Hana auburn highlight
        "h": "#a34326",
        "d": "#612116",
        "z": "#eff3fa",  # Mayor silver mustache & hair
        "Z": "#9fa8bd",
        "b": "#73462a",  # Finn beard mid
        "B": "#4a2a18",  # Finn beard deep
        # Outfits
        "g": "#5eb868",  # Hana emerald dress
        "G": "#367d46",
        "c": "#faf4e6",  # Cream apron / sweater
        "C": "#d6ccb8",
        "t": "#9e9280",  # Apron trim shadow
        "n": "#4969a8",  # Navy coat / cap
        "m": "#283c66",  # Dark navy
        "r": "#e84a3c",  # Red bowtie / ribbon
        "R": "#a82524",
        "y": "#f2c44e",  # Yellow rain vest / brass
        "Y": "#c4842b",
        "o": "#8a4f28",  # Boots
        "O": "#4f2a18",
    }
    outline_map = {
        "q": "K", "s": "K", "S": "K", "u": "K",
        "1": "D", "h": "D", "d": "D", "b": "D", "B": "D",
        "z": "N", "Z": "N",
        "g": "E", "G": "E",
        "c": "E", "C": "E", "t": "E",
        "n": "N", "m": "N",
        "r": "M", "R": "M", "y": "D", "Y": "D",
        "o": "k", "O": "k",
    }

    poses = {
        # --- HANA (Chibi Rosewood Innkeeper, head 18x16 at [3,4]) ---
        "hana_head_front": [
            ".....1111111h.....",
            "...11hhhhhhccCd...",
            "..11hhh11hhcCchd..",
            ".11hhhhhhhhhhhhhd.",
            ".dhhhddddddddhhhd.",
            ".dhhSShSSShSShhhd.",
            ".dhSqssssssssqShd.",
            ".dSsswxsssswxssSd.",
            ".dSssxxssssxxssSd.",
            "..dsuexssssxeusd..",
            "..dsuussssssuusd..",
            "...dSSSSSSSSSSd...",
            "....dSSssssSSd....",
            "....rrCCCCCCRr....",
            "...rrCCCCCCCCRr...",
            "....mmCCCCCCmm....",
        ],
        "hana_head_side": [
            "....1111111h......",
            "...11hhhhhhhd.....",
            "..11hhhhhhcCccd...",
            ".11hhhhhhhcCchhd..",
            ".dhhhhhhhhhhhhhhd.",
            ".dhhhhhdddSSShhhd.",
            ".dhhhhddhhsqSSss..",
            ".dhhhdsshsswxss...",
            ".dhhhdsshssxxss...",
            "..dhhdsshssxesss..",
            "..dhhdssuusssss...",
            "...ddSsssssSSS....",
            "....ddSSssSSd.....",
            "...rrCCCCCCRr.....",
            "..rrCCCCCCCCRr....",
            "...mmCCCCCCmm.....",
        ],
        "hana_body_front": [
            "..ggCCccccCCgg..",
            ".ggGGccccccGGgg.",
            ".qsGcGyyyyGcGqs.",
            ".S..cccccccc..S.",
            "....ccCttCcc....",
            "....ggGGGGgg....",
        ],
        "hana_body_side": [
            ".....ggCcgg.....",
            "....gGGccccC....",
            "....gCqscccC....",
            ".....cccccc.....",
            ".....ccCtcC.....",
            ".....ggGGgg.....",
        ],
        "hana_legs_front": [
            "....gggggggg....",
            "....ggG..Ggg....",
            "....ssS..Sss....",
            "....ooO..ooO....",
            "...OOOO..OOOO...",
        ],
        "hana_legs_side": [
            ".....gggggg.....",
            ".....gggGGG.....",
            ".....ssSSs......",
            ".....oooOO......",
            ".....OOOOO......",
        ],

        # --- MAYOR THOMAS (Chibi Top Hat + Fluffy Mustache, head 18x16 at [3,4]) ---
        "mayor_head_front": [
            ".....nnnnnnnn.....",
            "....nnnnnnnnmm....",
            "....yyyyyyyyYY....",
            "..mmnnnnnnnnmmmm..",
            "..mmnnnnnnnnmmmm..",
            "...ZZSSssssSSZZ...",
            "...SShSSSSSShSS...",
            "...sswxsssswxss...",
            "...ssxxssssxxss...",
            "...ssxessssxess...",
            "..sszzzzzzzzzzss..",
            "...zzzzzzzzZZZZ...",
            "....dSSssssSSd....",
            "....ccrrRRrrcc....",
            "...ccCrRRRRrCcc...",
            "....ccCCCCCCcc....",
        ],
        "mayor_head_side": [
            ".....nnnnnnnn.....",
            "....nnnnnnnnmm....",
            "....yyyyyyyyYY....",
            "..mmnnnnnnnnmmmm..",
            "..mmnnnnnnnnmmmm..",
            "...ZZZZSSssSSm....",
            "...ZZZhSSSSqSS....",
            "...ZZZhhsswxss....",
            "...ZZZhhssxxss....",
            "....ZZhhssxess....",
            "....Zsszzzzzzss...",
            ".....zzzzzzZZZ....",
            ".....dSssssSd.....",
            "....ccrrRRrrcc....",
            "...ccCrRRRRrCcc...",
            "....ccCCCCCCcc....",
        ],
        "mayor_body_front": [
            "..nnccrrrrccnn..",
            ".nnmmccccccmmnn.",
            ".qsmyyCCCCyymqs.",
            ".S..mmmmmmmm..S.",
            "....nnnnnnnn....",
            "....mmmmmmmm....",
        ],
        "mayor_body_side": [
            ".....nnccnn.....",
            "....nmmccccm....",
            "....nmqsmyym....",
            ".....mmmmmm.....",
            ".....nnnnmm.....",
            ".....mmmmmm.....",
        ],
        "mayor_body_side_walk_a": [
            ".....nnccnn.....",
            "...nmmccccmS....",
            "..qsmmyyCmm.....",
            "..S..mmmmmm.....",
            ".....nnnnmm.....",
            ".....mmmmmm.....",
        ],
        "mayor_body_side_walk_b": [
            ".....nnccnn.....",
            "...nSmmmcccC....",
            ".....mmmyqs.....",
            ".....mmmmmmS....",
            ".....nnnnmm.....",
            ".....mmmmmm.....",
        ],
        "mayor_legs_front": [
            "....mmmmmmmm....",
            "....nnn..nnn....",
            "....mmN..Nmm....",
            "....ooo..ooo....",
            "...OOOO..OOOO...",
        ],
        "mayor_legs_side": [
            ".....nnnnnn.....",
            ".....nnnmmm.....",
            ".....oooOO......",
            ".....oooOO......",
            ".....OOOOOO.....",
        ],
        "mayor_legs_side_walk_a": [
            ".....nnnnnn.....",
            "....mmm..nnn....",
            "...OOO....ooo...",
            "..OOOO....ooo...",
            "..OOOO....OOOO..",
        ],
        "mayor_legs_side_walk_b": [
            ".....nnnnnn.....",
            "....nnn..mmm....",
            "...ooo....OOO...",
            "..ooo.....OOOO..",
            "..OOOO....OOOO..",
        ],

        # --- CAPTAIN FINN (Chibi Sailor Cap + Fluffy Beard + Oilskin Vest, head 18x16 at [3,4]) ---
        "finn_head_front": [
            ".....nnnnnnmm.....",
            "...nnnnyyyynnmm...",
            "..nnnnnnnnnnnnmm..",
            ".mmmmmmmmmmmmmmmm.",
            "..dSSssssssssSSd..",
            "..SShSSSSSSSShSS..",
            "..sswxsssssswxss..",
            "..ssxxssssssxxss..",
            "..ssxessssssxess..",
            "..bbbssssssssbbb..",
            "..bbbbbbbbbbbbbb..",
            "...bbbbBBBBbbbb...",
            "....BBBBBBBBBB....",
            "....yyCCCCCCyy....",
            "...yyYCCCCCCYyy...",
            "....yyCCCCCCyy....",
        ],
        "finn_head_side": [
            "....nnnnnnmm......",
            "...nnnyyyynnmm....",
            "..nnnnnnnnnnnnm...",
            ".mmmmmmmmmmmmmmmm.",
            "..dhhhSSsssqss....",
            "..dddhhSSsswxss...",
            "..dddhhssssxxss...",
            "...ddhhssssxess...",
            "...bssbbbbbbbss...",
            "...bbbbbbBBBB.....",
            "....bbbBBBBBb.....",
            ".....BBBBBBB......",
            "....ddSSssSSd.....",
            "...yyCCCCCCyy.....",
            "..yyYCCCCCCYyy....",
            "...yyCCCCCCyy.....",
        ],
        "finn_body_front": [
            "..yyccccccccyy..",
            ".yyYYccnnccYYyy.",
            ".qsYYccccccYYqs.",
            ".S..yyyyyyyy..S.",
            "....nnnnnnnn....",
            "....mmmmmmmm....",
        ],
        "finn_body_side": [
            ".....yyccyy.....",
            "....yYYccccY....",
            "....yYqsccnY....",
            ".....yyyyyy.....",
            ".....nnnnmm.....",
            ".....mmmmmm.....",
        ],
        "finn_legs_front": [
            "....nnnnnnnn....",
            "....nnn..nnn....",
            "....ooo..ooo....",
            "....ooo..ooo....",
            "...OOOO..OOOO...",
        ],
        "finn_legs_side": [
            ".....nnnnnn.....",
            ".....nnnmmm.....",
            ".....oooOO......",
            ".....oooOO......",
            ".....OOOOOO.....",
        ],
    }
    for k, r in list(poses.items()):
        if "_head_" in k:
            poses[k] = pad_rows(r, 18, 16)
        else:
            poses[k] = pad_rows(r, 16, len(r))

    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "town_npcs",
        "canvas": [24, 32],
        "anchor_px": [12, 31],
        "palette": pal,
        "outline": {"mode": "selout", "color": "k", "map": outline_map},
        "poses": poses,
        "layers": [
            {"name": "legs", "z": 0, "origin": [4, 25], "rows": "hana_legs_front"},
            {"name": "body", "z": 1, "origin": [4, 19], "rows": "hana_body_front"},
            {"name": "head", "z": 2, "origin": [3, 4], "rows": "hana_head_front"},
        ],
        "frames": [
            {"name": "hana-down-idle-a"},
            {"name": "hana-down-idle-b", "layers": {"head": {"dy": 1}, "body": {"dy": 1}}},
            {"name": "hana-right-idle", "layers": {"head": {"rows": "hana_head_side"}, "body": {"rows": "hana_body_side"}, "legs": {"rows": "hana_legs_side"}}},
            {"name": "hana-left-idle", "layers": {"head": {"rows": "hana_head_side"}, "body": {"rows": "hana_body_side"}, "legs": {"rows": "hana_legs_side"}}, "flip_x": True},
            {"name": "mayor-down-idle-a", "layers": {"head": {"rows": "mayor_head_front"}, "body": {"rows": "mayor_body_front"}, "legs": {"rows": "mayor_legs_front"}}},
            {"name": "mayor-down-idle-b", "layers": {"head": {"rows": "mayor_head_front", "dy": 1}, "body": {"rows": "mayor_body_front", "dy": 1}, "legs": {"rows": "mayor_legs_front"}}},
            {"name": "mayor-right-idle", "layers": {"head": {"rows": "mayor_head_side"}, "body": {"rows": "mayor_body_side"}, "legs": {"rows": "mayor_legs_side"}}},
            {"name": "mayor-left-idle", "layers": {"head": {"rows": "mayor_head_side"}, "body": {"rows": "mayor_body_side"}, "legs": {"rows": "mayor_legs_side"}}, "flip_x": True},
            {"name": "finn-down-idle-a", "layers": {"head": {"rows": "finn_head_front"}, "body": {"rows": "finn_body_front"}, "legs": {"rows": "finn_legs_front"}}},
            {"name": "finn-down-idle-b", "layers": {"head": {"rows": "finn_head_front", "dy": 1}, "body": {"rows": "finn_body_front", "dy": 1}, "legs": {"rows": "finn_legs_front"}}},
            {"name": "finn-right-idle", "layers": {"head": {"rows": "finn_head_side"}, "body": {"rows": "finn_body_side"}, "legs": {"rows": "finn_legs_side"}}},
            {"name": "finn-left-idle", "layers": {"head": {"rows": "finn_head_side"}, "body": {"rows": "finn_body_side"}, "legs": {"rows": "finn_legs_side"}}, "flip_x": True},
            {"name": "mayor-right-walk-a", "layers": {"head": {"rows": "mayor_head_side", "dy": 1}, "body": {"rows": "mayor_body_side_walk_a", "dy": 1}, "legs": {"rows": "mayor_legs_side_walk_a"}}},
            {"name": "mayor-right-walk-b", "layers": {"head": {"rows": "mayor_head_side", "dy": 1}, "body": {"rows": "mayor_body_side_walk_b", "dy": 1}, "legs": {"rows": "mayor_legs_side_walk_b"}}},
            {"name": "mayor-left-walk-a", "layers": {"head": {"rows": "mayor_head_side", "dy": 1}, "body": {"rows": "mayor_body_side_walk_a", "dy": 1}, "legs": {"rows": "mayor_legs_side_walk_a"}}, "flip_x": True},
            {"name": "mayor-left-walk-b", "layers": {"head": {"rows": "mayor_head_side", "dy": 1}, "body": {"rows": "mayor_body_side_walk_b", "dy": 1}, "legs": {"rows": "mayor_legs_side_walk_b"}}, "flip_x": True},
        ],
    }


def build_town_props() -> dict:
    # 24x24 town & harbor props (upgraded pixel shading & surface detail)
    pal = {
        "k": "#1f1620",
        "D": "#2e1a12",
        "Z": "#333745",
        "E": "#1e4225",
        "M": "#5e1928",
        "s": "#ccd2e0",
        "S": "#838a9e",
        "z": "#52576b",
        "b": "#4b98dc",
        "w": "#d9f6ff",
        "h": "#deb078",
        "l": "#cc8b4e",
        "o": "#945429",
        "O": "#572d16",
        "y": "#fae05a",
        "g": "#5eb042",
        "G": "#367330",
        "p": "#ff8fb1",
        "r": "#f0463c",
        "i": "#8c96ab",
    }
    outline_map = {
        "s": "Z", "S": "Z", "z": "Z", "i": "Z",
        "b": "Z", "w": "Z",
        "h": "D", "l": "D", "o": "D", "O": "D", "y": "D",
        "g": "E", "G": "E", "p": "M", "r": "M",
    }

    def box24():
        return make_grid(24, 24, ".")

    # 1. Town Plaza Fountain (tiered stone basin + sunlit water cascade)
    fn = box24()
    fill_ellipse(fn, 12, 16.5, 8.6, 5.2, "S")
    fill_ellipse(fn, 12, 15.2, 8.2, 4.4, "s")
    fill_ellipse(fn, 12, 15.2, 6.2, 3.0, "b")
    fill_rect(fn, 10, 7, 4, 9, "s")
    fill_rect(fn, 12, 7, 2, 9, "S")
    fill_rect(fn, 8, 6, 8, 2, "s")
    fill_rect(fn, 9, 4, 6, 3, "w")
    fill_rect(fn, 11, 2, 2, 3, "b")
    put(fn, 7, 9, "w")
    put(fn, 8, 11, "b")
    put(fn, 16, 9, "w")
    put(fn, 15, 11, "b")
    put(fn, 10, 15, "w")
    put(fn, 13, 16, "w")
    smooth_silhouette(fn, 1)

    # 2. Village Lamp Post (wrought iron post + glowing beveled glass lantern)
    lp = box24()
    fill_rect(lp, 9, 19, 6, 3, "z")
    fill_rect(lp, 10, 19, 3, 2, "S")
    fill_rect(lp, 10, 9, 4, 10, "z")
    fill_rect(lp, 10, 9, 2, 10, "i")
    fill_rect(lp, 8, 3, 8, 6, "z")
    fill_rect(lp, 9, 4, 6, 4, "y")
    fill_rect(lp, 10, 4, 4, 3, "w")
    fill_rect(lp, 9, 2, 6, 2, "S")
    fill_rect(lp, 11, 2, 2, 1, "s")

    # 3. Park Bench (curved oak backrest slats + iron legs)
    bn = box24()
    fill_rect(bn, 3, 8, 18, 5, "l")
    fill_rect(bn, 3, 8, 18, 1, "h")
    fill_rect(bn, 3, 10, 18, 1, "O")
    fill_rect(bn, 3, 11, 18, 2, "l")
    fill_rect(bn, 3, 13, 18, 4, "o")
    fill_rect(bn, 3, 13, 18, 2, "h")
    fill_rect(bn, 4, 17, 3, 4, "z")
    fill_rect(bn, 17, 17, 3, 4, "z")
    fill_rect(bn, 3, 12, 2, 4, "i")
    fill_rect(bn, 19, 12, 2, 4, "i")

    # 4. Harbor Fish Barrel & Iced Crate
    cf = box24()
    fill_rect(cf, 3, 9, 10, 12, "o")
    fill_rect(cf, 3, 9, 5, 12, "l")
    fill_rect(cf, 3, 9, 2, 12, "h")
    fill_rect(cf, 3, 12, 10, 2, "i")
    fill_rect(cf, 3, 17, 10, 2, "i")
    fill_rect(cf, 12, 12, 9, 9, "l")
    fill_rect(cf, 16, 12, 5, 9, "O")
    fill_rect(cf, 13, 14, 7, 1, "o")
    fill_rect(cf, 13, 8, 7, 4, "b")
    fill_rect(cf, 14, 9, 2, 2, "s")
    fill_rect(cf, 17, 10, 2, 2, "w")

    # 5. Hot Spring Steam Sign / Wooden Onsen Board
    hs = box24()
    fill_rect(hs, 10, 13, 4, 9, "O")
    fill_rect(hs, 10, 13, 2, 9, "o")
    fill_rect(hs, 5, 5, 14, 9, "l")
    fill_rect(hs, 5, 5, 14, 1, "h")
    fill_rect(hs, 6, 6, 12, 7, "w")
    fill_rect(hs, 7, 9, 10, 3, "b")
    put(hs, 9, 7, "r")
    put(hs, 12, 7, "r")
    put(hs, 15, 7, "r")

    # 6. Stone-Framed Blooming Flower Bed
    fb = box24()
    fill_rect(fb, 3, 10, 18, 11, "S")
    fill_rect(fb, 3, 10, 18, 2, "s")
    for sx in (6, 11, 16):
        put(fb, sx, 19, "z")
    fill_rect(fb, 4, 12, 16, 7, "G")
    fill_rect(fb, 5, 11, 14, 6, "g")
    for fx in (6, 11, 16):
        fill_rect(fb, fx, 11, 3, 3, "p" if fx != 11 else "r")
        put(fb, fx + 1, 12, "y")

    poses = {
        "fountain": grid_to_rows(fn),
        "lamp_post": grid_to_rows(lp),
        "bench": grid_to_rows(bn),
        "crate_fish": grid_to_rows(cf),
        "hotspring_sign": grid_to_rows(hs),
        "flower_bed": grid_to_rows(fb),
    }
    frames = [{"name": k.replace("_", "-"), "layers": {"prop": {"rows": k}}} for k in poses]
    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "town_props",
        "canvas": [24, 24],
        "anchor_px": [12, 23],
        "palette": pal,
        "outline": {"mode": "selout", "color": "k", "map": outline_map},
        "poses": poses,
        "layers": [{"name": "prop", "z": 0, "origin": [0, 0], "rows": "fountain"}],
        "frames": frames,
    }


def main() -> None:
    builders = {
        "soil_tiles.pixelspec.json": build_soil_tiles(),
        "npcs.pixelspec.json": build_npcs(),
        "animals.pixelspec.json": build_animals(),
        "chicken.pixelspec.json": build_chicken(),
        "crops.pixelspec.json": build_crops(),
        "trees.pixelspec.json": build_trees(),
        "nature.pixelspec.json": build_nature(),
        "farmhouse.pixelspec.json": build_farmhouse(),
        "barn.pixelspec.json": build_barn(),
        "structures.pixelspec.json": build_structures(),
        "tools.pixelspec.json": build_tools(),
        "town_buildings.pixelspec.json": build_town_buildings(),
        "town_npcs.pixelspec.json": build_town_npcs(),
        "town_props.pixelspec.json": build_town_props(),
    }
    for fname, spec in builders.items():
        p = write_spec(fname, spec)
        print("WROTE", p.name, len(spec["frames"]), "frames")


if __name__ == "__main__":
    main()
