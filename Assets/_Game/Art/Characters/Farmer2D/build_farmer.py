"""Build the super-deformed Chibi Harvest Moon Farmer (with cap, overhead carry & tool animations)."""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image

FARMER_DIR = Path(__file__).resolve().parent
SPEC_PATH = FARMER_DIR / "farmer.pixelspec.json"
OUT_DIR = FARMER_DIR / "out"
RENDERER = Path(r"D:\Farm Game V2\Vendor\agent-sprite-forge\skills\codeart2d\scripts\render_pixelspec.py")
MINERAL_PACKAGE = Path(r"D:\Farm Game V2\Assets\_Game\Art\MineralTown2D\package_assets.py")


def pad_rows(rows: list[str], w: int, h: int) -> list[str]:
    if len(rows) > h:
        raise ValueError(f"Expected <= {h} rows, got {len(rows)}")
    out = []
    for r in rows:
        if len(r) > w:
            raise ValueError(f"Row width {len(r)} > {w}: {r!r}")
        out.append(r + "." * (w - len(r)))
    while len(out) < h:
        out.append("." * w)
    return out


def build_spec() -> dict:
    palette = {
        "k": "#1c1420",
        "K": "#592c22",
        "D": "#2e1918",
        "E": "#3a3626",
        "M": "#5e1915",
        "N": "#243314",
        # Hair (warm chestnut brown)
        "1": "#c4854a",
        "h": "#8c522c",
        "d": "#59301b",
        "z": "#381d15",
        # Cap (base hearthroot olive; variants override to classic blue & autumn orange)
        "a": "#83a344",
        "b": "#526e28",
        "B": "#344a1a",
        # Skin & glossy chibi eyes
        "q": "#ffe2bf",
        "s": "#f5c698",
        "S": "#c98863",
        "u": "#f08d8d",
        "w": "#fffaf0",
        "e": "#5e8c3a",
        "x": "#221826",
        # Bandana
        "r": "#f26430",
        "R": "#c43a1d",
        "m": "#852119",
        # Shirt / Sleeves
        "c": "#f7f1e1",
        "C": "#d4c9b0",
        "t": "#9c917c",
        # Overalls / Vest
        "g": "#83a344",
        "G": "#526e28",
        "p": "#646e42",
        "P": "#384027",
        # Belt / Buckle / Boots
        "y": "#f2c44e",
        "l": "#c48449",
        "o": "#8a4f28",
        "O": "#4f2a18",
    }

    variants = {
        "hearthroot": {},
        "mineral_town": {
            "a": "#6ca5f0",
            "b": "#3b70c4",
            "B": "#224482",
            "N": "#19284f",
            "r": "#e83b3b",
            "R": "#b02028",
            "m": "#701420",
            "c": "#4f82c9",
            "C": "#355c99",
            "t": "#223b69",
            "g": "#f2e4bd",
            "G": "#c9b589",
            "p": "#3b5f99",
            "P": "#22385e",
            "E": "#1e2e4f",
        },
        "autumn": {
            "a": "#e68045",
            "b": "#b54822",
            "B": "#752614",
            "N": "#421610",
            "c": "#d97a41",
            "C": "#a85227",
            "t": "#703319",
            "g": "#edc96f",
            "G": "#ba9442",
            "r": "#bd2f40",
            "R": "#871b2d",
            "m": "#52101e",
        },
    }

    outline_map = {
        "q": "K", "s": "K", "S": "K", "u": "K",
        "1": "D", "h": "D", "d": "D", "z": "D",
        "a": "N", "b": "N", "B": "N",
        "r": "M", "R": "M", "m": "M",
        "c": "E", "C": "E", "t": "E",
        "g": "E", "G": "E",
        "p": "k", "P": "k",
        "l": "D", "o": "k", "O": "k", "y": "D",
    }

    poses: dict[str, list[str]] = {
        # --- BIG CHIBI HEADS WITH CAP (18w x 16h at [3, 4] -> x:3..20, y:4..19) ---
        "head_front": [
            ".....aaaawwwbb....",
            "...aaaaaawwwbbbb..",
            "..aaaaaawwwwwbbbb.",
            ".bbbbBBBBBBBBbbBB.",
            ".dhhBBBBBBBBBBhhd.",
            ".dh111dd111dd11hd.",
            ".dhSqssssssssqShd.",
            ".dSsswxsssswxssSd.",
            ".dSssxxssssxxssSd.",
            "..dsuexssssxeusd..",
            "..dsuussssssuusd..",
            "...dSSssssssSSd...",
            "....dSSssssSSd....",
            "....rrRRRRRRmm....",
            "...rrRRRRRRRRmm...",
            "....mmrRRRRrmm....",
        ],
        "head_back": [
            ".....aaaaaabbb....",
            "...aaaaaaaabbbbb..",
            "..aaaaabbbbbbbbbb.",
            ".bbbbBBBBBBBBbbbb.",
            ".dhhbbbBBwwBBbbhd.",
            ".dhhBBBBBBBBBBhhd.",
            ".dhhhhhddddhhhhhd.",
            ".dhhhdddddddddddz.",
            ".sdddddddddddddzS.",
            "..dddddddddddddd..",
            "..dddddddddddddd..",
            "...zzzzzzzzzzzz...",
            "....zzzzzzzzzz....",
            "....rrRRRRRRmm....",
            "...rrRRRRrRRRmm...",
            "....mmRRrrmmRm....",
        ],
        "head_side": [
            "...aaaaaabbb......",
            "..aaaaaaabbbb.....",
            ".aaaaabbbbbwwwb...",
            ".bbbbBBBBBBwwwBB..",
            ".dhhhBBBBBBBBBBBB.",
            ".dhhhddhhBBSSSSB..",
            ".dhhhhddhhsqSSs...",
            ".dhhhdSshsswxss...",
            ".dhhhdsshssxxss...",
            "..dhhdsshssxesss..",
            "..dhhdssuusssss...",
            "...ddSsssssSSS....",
            "....ddSSssSSd.....",
            "...rrRRRRRRmm.....",
            "..rRRRRRRRRRm.....",
            ".rRmmRRRRRmm......",
        ],
        "head_side_run": [
            "...aaaaaabbb......",
            "..aaaaaaabbbb.....",
            ".aaaaabbbbbwwwb...",
            ".bbbbBBBBBBwwwBB..",
            ".dhhhBBBBBBBBBBBB.",
            ".dhhhddhhBBSSSSB..",
            ".dhhhhddhhsqSSs...",
            ".dhhhdSshsswxss...",
            ".dhhhdsshssxxss...",
            "..dhhdsshssxesss..",
            "..dhhdssuusssss...",
            "...ddSsssssSSS....",
            "....ddSSssSSd.....",
            "...rrRRRRRRmm.....",
            ".rrRRRRRRRRRm.....",
            "rRmmRRRRRmm.......",
        ],

        # --- COMPACT CHIBI BODIES (16w x 6h at [4, 19] -> y:19..24) ---
        "body_front": [
            "..cccCggGggCCc..",
            ".cccCglgGgGglCc.",
            ".qsCggGlGgggCqs.",
            ".S..ooyyyyyoo.S.",
            "...ccGGGGGlllt..",
            "...CtppppppOoo..",
        ],
        "body_front_step": [
            "..cccCggGggCCc..",
            ".qsCCglgGgGglCc.",
            ".SS.ggGlGgggCCt.",
            "....ooyyyyyooqs.",
            "...ccGGGGGlllSS.",
            "...CtppppppOoo..",
        ],
        "body_front_run": [
            ".qsccCggGggCCc..",
            ".SSCCglgGgGglCc.",
            "...CggGlGgggCCqs",
            "....ooyyyyyooCSS",
            "...ccGGGGGlllt..",
            "...CtppppppOoo..",
        ],
        "body_back": [
            "..ccccRRRRCCtt..",
            ".ccccCCCCCCtttt.",
            ".qsCCCllCCCCtqs.",
            ".S..ooooooooo.S.",
            "...CCtttttolll..",
            "...ttttttttOoo..",
        ],
        "body_back_step": [
            "..ccccRRRRCCtt..",
            ".qsCCCCCCCCtttt.",
            ".SSCCCllCCCCttt.",
            "....oooooooooqs.",
            "...CCtttttolllS.",
            "...ttttttttOoo..",
        ],
        "body_back_run": [
            ".qscccRRRRCCtt..",
            ".SSCCCCCCCCtttt.",
            "...CCCCllCCCttqs",
            "....oooooooooCSS",
            "...CCtttttollt..",
            "...ttttttttOoo..",
        ],
        "body_side": [
            "....cccRRgg.....",
            "...oCcccgggC....",
            "...olCqsCgggt...",
            "...looooyyoo....",
            "....ooccppp.....",
            ".....ccpppp.....",
        ],
        "body_side_walk_a": [
            "....cccRRgg.....",
            "..ooCcgggogtS...",
            ".qsCooyyyyoot...",
            ".SS.ooccppp.....",
            "....Ooccppp.....",
            ".....Ctpppp.....",
        ],
        "body_side_walk_b": [
            "....cccRRgg.....",
            "..tSCCgggccC....",
            "...looyyyysqs...",
            "....ooccpppSS...",
            "....Ooccppp.....",
            ".....Ctpppp.....",
        ],
        "body_side_run_a": [
            "...oCcccgggtS...",
            "..oCCCgggogtS...",
            ".qsCooyyyyoo....",
            ".SS.ooccppp.....",
            "....ccppppp.....",
            ".....pppppp.....",
        ],
        "body_side_run_b": [
            "..tSCcccggg.....",
            "..tSSCCgggccC...",
            "...looyyyysqss..",
            "....ooccppp.....",
            "....ccppppp.....",
            ".....pppppp.....",
        ],

        # --- OVERHEAD CARRY BODIES (16w x 6h at [4, 19]) ---
        "body_carry_front": [
            ".ccccCggGggCCc..",
            "..CCCglgGgGglC..",
            "...CggGlGgggC...",
            "....ooyyyyyoo...",
            "...ccGGGGGlllt..",
            "...CtppppppOoo..",
        ],
        "body_carry_back": [
            ".cccccRRRRCCtt..",
            "..CCCCCCCCCttt..",
            "...CCCCllCCCt...",
            "....ooooooooo...",
            "...CCtttttolll..",
            "...ttttttttOoo..",
        ],
        "body_carry_side": [
            "....ccccRRggg...",
            "....oCcccgggC...",
            "....olCCggggt...",
            "....looooyyoo...",
            "....ooccppp.....",
            ".....ccpppp.....",
        ],

        # --- TOOL ACTION BODIES (16w x 6h at [4, 19]) ---
        "body_front_strike": [
            "..cccCggGggCCc..",
            "...CCglgGgGglCc.",
            "...CggGlGgggCqs.",
            "...Cooyyyyyoo.S.",
            "...cqsGGGGlllt..",
            "...cSSpppppOoo..",
        ],
        "body_front_work": [
            "..cccCggGggCCc..",
            "..cccCggGggCCc..",
            "...qsgGlGggqs...",
            "...SSooyyooSS...",
            "...ccGGGGGlllt..",
            "...CtppppppOoo..",
        ],
        "body_back_work": [
            "..ccccRRRRCCtt..",
            "..ccccCCCCCttt..",
            "...CCCCllCCCt...",
            "....ooooooooo...",
            "...CCtttttolll..",
            "...ttttttttOoo..",
        ],
        "body_side_strike": [
            "....cccRRggg....",
            "...oCcccggggCC..",
            "...olCCggggggqs.",
            "...looooyyyooSS.",
            "....ooccppp.....",
            ".....ccpppp.....",
        ],
        "body_side_impact": [
            "....cccRRgg.....",
            "...oCcccgggCC...",
            "...olCCgggggyqs.",
            "...looooyyoooSS.",
            "....ooccppp.....",
            ".....ccpppp.....",
        ],
        "body_side_work": [
            "....cccRRggg....",
            "...oCcccggggC...",
            "...olCCggggCCqs.",
            "...looooyyoooSS.",
            "....ooccppp.....",
            ".....ccpppp.....",
        ],
        "body_side_tug": [
            "...ccccRRgg.....",
            "..oCcccgggCCq...",
            "..olCCggggCCs...",
            "..looooyyoo.....",
            "....ooccppp.....",
            ".....ccpppp.....",
        ],

        # --- STUBBY CHIBI LEGS & BOOTS (16w x 5h at [4, 25] -> y:25..29) ---
        "legs_front": [
            "...pppppppppp...",
            "...pppP..Pppp...",
            "...llll..llll...",
            "...oooO..oooO...",
            "..OOOOO..OOOOO..",
        ],
        "legs_front_step": [
            "...pppppppppp...",
            "...llll..PPPP...",
            "...oooO..OOOO...",
            "..OOOOO..oooO...",
            "........OOOOO...",
        ],
        "legs_front_run": [
            "...pppppppppp...",
            "...oooO..PPPP...",
            "..OOOOO..OOOO...",
            ".........oooO...",
            "........OOOOO...",
        ],
        "legs_side": [
            "....ppppppp.....",
            "....pppPPpp.....",
            "....llllOO......",
            "....oooOOOO.....",
            "....OOOOOOO.....",
        ],
        "legs_side_walk_a": [
            "....ppppppp.....",
            "...PPPP..ppp....",
            "..OOOO....llll..",
            ".OOOO.....oooOO.",
            "OOOOO.....OOOOO.",
        ],
        "legs_side_pass_a": [
            "....ppppppp.....",
            "....lllPPpp.....",
            "...ooooOOO......",
            "...OOOOOOO......",
            ".....OOOOO......",
        ],
        "legs_side_walk_b": [
            "....ppppppp.....",
            "...ppp..PPPP....",
            "..llll....OOOO..",
            ".oooOO....OOOOO.",
            "OOOOO.....OOOOO.",
        ],
        "legs_side_pass_b": [
            "....ppppppp.....",
            "....pppOOOO.....",
            "....llllOOO.....",
            "....oooOO.......",
            "....OOOOO.......",
        ],
        "legs_side_run_a": [
            "....ppppppp.....",
            "..PPPP....ppp...",
            ".OOOO......llll.",
            "OOOOO......OOOOO",
            "................",
        ],
        "legs_side_run_b": [
            "....ppppppp.....",
            "..ppp....PPPP...",
            ".llll.....OOOO..",
            "OOOOO......OOOO.",
            "...........OOOOO",
        ],

        # --- OVERLAY CHIBI ARMS (20w x 17h at [2, 3], z=3 -> x:2..21, y:3..19) ---
        "arms_empty": [],
        "arms_carry_front": [
            "....................",
            "...qq..........qq...",
            "..qss..........ssq..",
            "..SSS..........SSS..",
            "..cc............cc..",
            "..cc............cc..",
            "..cC............Cc..",
            "..cC............Cc..",
            "..cC............Cc..",
            "..cC............Cc..",
            "..CC............CC..",
            "..CC............CC..",
            "..CC............CC..",
            "..CC............CC..",
            "...CC..........CC...",
            "...CC..........CC...",
            "....................",
        ],
        "arms_carry_back": [
            "....................",
            "...ss..........ss...",
            "..sSS..........SSs..",
            "..SSS..........SSS..",
            "..Ct............tC..",
            "..Ct............tC..",
            "..Ct............tC..",
            "..Ct............tC..",
            "..tt............tt..",
            "..tt............tt..",
            "..tt............tt..",
            "..tt............tt..",
            "..tt............tt..",
            "..tt............tt..",
            "...tt..........tt...",
            "...tt..........tt...",
            "....................",
        ],
        "arms_carry_side": [
            "....................",
            "...........qqq......",
            "..........qqssS.....",
            "..........sSSSS.....",
            "............ccc.....",
            "............ccc.....",
            "............cCC.....",
            "............cCC.....",
            "............cCC.....",
            "............cCC.....",
            "...........cCC......",
            "...........CCC......",
            "..........CCCC......",
            "..........CCC.......",
            ".........CCC........",
            ".........CC.........",
            "....................",
        ],
        "arms_windup_front": [
            "....................",
            "...qq...............",
            "..qss...............",
            "..SSS...............",
            "..cc................",
            "..cc................",
            "..cC................",
            "..cC................",
            "..cC................",
            "..cC................",
            "..CC................",
            "..CC................",
            "..CC................",
            "..CC................",
            "...CC...............",
            "...CC...............",
            "....................",
        ],
        "arms_windup_back": [
            "....................",
            "...............ss...",
            "..............sSS...",
            "..............SSS...",
            "...............tC...",
            "...............tC...",
            "...............tC...",
            "...............tC...",
            "...............tt...",
            "...............tt...",
            "...............tt...",
            "...............tt...",
            "...............tt...",
            "...............tt...",
            "..............tt....",
            "..............tt....",
            "....................",
        ],
        "arms_windup_side": [
            "....................",
            "..qq................",
            ".qss................",
            ".SSS................",
            "..cc................",
            "..cc................",
            "..cC................",
            "..cC................",
            "..cC................",
            "..cC................",
            "..CC................",
            "..CC................",
            "...CC...............",
            "...CCC..............",
            "....CCC.............",
            ".....CC.............",
            "....................",
        ],
        "arms_strike_down": [
            "....................",
            "....................",
            "....................",
            "....................",
            "....................",
            "....................",
            "....................",
            "....................",
            "....................",
            "....................",
            "....................",
            "....................",
            "....................",
            "......cc............",
            "......cCC...........",
            ".......qs...........",
            ".......SS...........",
        ],
    }

    for pname, rows in list(poses.items()):
        if pname.startswith("arms_"):
            poses[pname] = pad_rows(rows, 20, 17)
        elif pname.startswith("head_"):
            poses[pname] = pad_rows(rows, 18, 16)
        else:
            poses[pname] = pad_rows(rows, 16, len(rows))

    frames: list[dict] = [
        # --- Idle, Walk, Run ---
        {"name": "down-idle-a"},
        {"name": "down-idle-b", "layers": {"head": {"dy": 1}, "body": {"dy": 1}}},
        {"name": "down-walk-a", "layers": {"head": {"dy": 1}, "body": {"rows": "body_front_step", "dy": 1}, "legs": {"rows": "legs_front_step"}}},
        {"name": "down-walk-pass-a", "layers": {"body": {"rows": "body_front"}}},
        {"name": "down-walk-b", "layers": {"head": {"dy": 1}, "body": {"rows": "body_front_step", "dy": 1, "mirror": True}, "legs": {"rows": "legs_front_step", "mirror": True}}},
        {"name": "down-walk-pass-b", "layers": {"body": {"rows": "body_front", "mirror": True}}},
        {"name": "down-run-a", "layers": {"head": {"dy": 1}, "body": {"rows": "body_front_run", "dy": 1}, "legs": {"rows": "legs_front_run"}}},
        {"name": "down-run-b", "layers": {"legs": {"rows": "legs_front_step"}}},
        {"name": "down-run-c", "layers": {"head": {"dy": 1}, "body": {"rows": "body_front_run", "dy": 1, "mirror": True}, "legs": {"rows": "legs_front_run", "mirror": True}}},
        {"name": "down-run-d", "layers": {"legs": {"rows": "legs_front_step", "mirror": True}}},

        {"name": "up-idle-a", "layers": {"head": {"rows": "head_back"}, "body": {"rows": "body_back"}}},
        {"name": "up-idle-b", "layers": {"head": {"rows": "head_back", "dy": 1}, "body": {"rows": "body_back", "dy": 1}}},
        {"name": "up-walk-a", "layers": {"head": {"rows": "head_back", "dy": 1}, "body": {"rows": "body_back_step", "dy": 1}, "legs": {"rows": "legs_front_step"}}},
        {"name": "up-walk-pass-a", "layers": {"head": {"rows": "head_back"}, "body": {"rows": "body_back"}}},
        {"name": "up-walk-b", "layers": {"head": {"rows": "head_back", "dy": 1}, "body": {"rows": "body_back_step", "dy": 1, "mirror": True}, "legs": {"rows": "legs_front_step", "mirror": True}}},
        {"name": "up-walk-pass-b", "layers": {"head": {"rows": "head_back"}, "body": {"rows": "body_back", "mirror": True}}},
        {"name": "up-run-a", "layers": {"head": {"rows": "head_back", "dy": 1}, "body": {"rows": "body_back_run", "dy": 1}, "legs": {"rows": "legs_front_run"}}},
        {"name": "up-run-b", "layers": {"head": {"rows": "head_back"}, "body": {"rows": "body_back"}, "legs": {"rows": "legs_front_step"}}},
        {"name": "up-run-c", "layers": {"head": {"rows": "head_back", "dy": 1}, "body": {"rows": "body_back_run", "dy": 1, "mirror": True}, "legs": {"rows": "legs_front_run", "mirror": True}}},
        {"name": "up-run-d", "layers": {"head": {"rows": "head_back"}, "body": {"rows": "body_back"}, "legs": {"rows": "legs_front_step", "mirror": True}}},

        {"name": "right-idle-a", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_side"}, "legs": {"rows": "legs_side"}}},
        {"name": "right-idle-b", "layers": {"head": {"rows": "head_side", "dy": 1}, "body": {"rows": "body_side", "dy": 1}, "legs": {"rows": "legs_side"}}},
        {"name": "right-walk-a", "layers": {"head": {"rows": "head_side", "dy": 1}, "body": {"rows": "body_side_walk_a", "dy": 1}, "legs": {"rows": "legs_side_walk_a"}}},
        {"name": "right-walk-pass-a", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_side"}, "legs": {"rows": "legs_side_pass_a"}}},
        {"name": "right-walk-b", "layers": {"head": {"rows": "head_side", "dy": 1}, "body": {"rows": "body_side_walk_b", "dy": 1}, "legs": {"rows": "legs_side_walk_b"}}},
        {"name": "right-walk-pass-b", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_side"}, "legs": {"rows": "legs_side_pass_b"}}},
        {"name": "right-run-a", "layers": {"head": {"rows": "head_side_run", "dx": 1, "dy": 1}, "body": {"rows": "body_side_run_a", "dx": 1, "dy": 1}, "legs": {"rows": "legs_side_run_a"}}},
        {"name": "right-run-b", "layers": {"head": {"rows": "head_side_run", "dx": 1}, "body": {"rows": "body_side_walk_a", "dx": 1}, "legs": {"rows": "legs_side_pass_a"}}},
        {"name": "right-run-c", "layers": {"head": {"rows": "head_side_run", "dx": 1, "dy": 1}, "body": {"rows": "body_side_run_b", "dx": 1, "dy": 1}, "legs": {"rows": "legs_side_run_b"}}},
        {"name": "right-run-d", "layers": {"head": {"rows": "head_side_run", "dx": 1}, "body": {"rows": "body_side_walk_b", "dx": 1}, "legs": {"rows": "legs_side_pass_b"}}},

        {"name": "left-idle-a", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_side"}, "legs": {"rows": "legs_side"}}, "flip_x": True},
        {"name": "left-idle-b", "layers": {"head": {"rows": "head_side", "dy": 1}, "body": {"rows": "body_side", "dy": 1}, "legs": {"rows": "legs_side"}}, "flip_x": True},
        {"name": "left-walk-a", "layers": {"head": {"rows": "head_side", "dy": 1}, "body": {"rows": "body_side_walk_a", "dy": 1}, "legs": {"rows": "legs_side_walk_a"}}, "flip_x": True},
        {"name": "left-walk-pass-a", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_side"}, "legs": {"rows": "legs_side_pass_a"}}, "flip_x": True},
        {"name": "left-walk-b", "layers": {"head": {"rows": "head_side", "dy": 1}, "body": {"rows": "body_side_walk_b", "dy": 1}, "legs": {"rows": "legs_side_walk_b"}}, "flip_x": True},
        {"name": "left-walk-pass-b", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_side"}, "legs": {"rows": "legs_side_pass_b"}}, "flip_x": True},
        {"name": "left-run-a", "layers": {"head": {"rows": "head_side_run", "dx": 1, "dy": 1}, "body": {"rows": "body_side_run_a", "dx": 1, "dy": 1}, "legs": {"rows": "legs_side_run_a"}}, "flip_x": True},
        {"name": "left-run-b", "layers": {"head": {"rows": "head_side_run", "dx": 1}, "body": {"rows": "body_side_walk_a", "dx": 1}, "legs": {"rows": "legs_side_pass_a"}}, "flip_x": True},
        {"name": "left-run-c", "layers": {"head": {"rows": "head_side_run", "dx": 1, "dy": 1}, "body": {"rows": "body_side_run_b", "dx": 1, "dy": 1}, "legs": {"rows": "legs_side_run_b"}}, "flip_x": True},
        {"name": "left-run-d", "layers": {"head": {"rows": "head_side_run", "dx": 1}, "body": {"rows": "body_side_walk_b", "dx": 1}, "legs": {"rows": "legs_side_pass_b"}}, "flip_x": True},

        # --- OVERHEAD CARRY ---
        {"name": "down-carry-idle-a", "layers": {"body": {"rows": "body_carry_front"}, "arms_over": {"rows": "arms_carry_front", "hidden": False}}},
        {"name": "down-carry-idle-b", "layers": {"head": {"dy": 1}, "body": {"rows": "body_carry_front", "dy": 1}, "arms_over": {"rows": "arms_carry_front", "dy": 1, "hidden": False}}},
        {"name": "up-carry-idle-a", "layers": {"head": {"rows": "head_back"}, "body": {"rows": "body_carry_back"}, "arms_over": {"rows": "arms_carry_back", "hidden": False}}},
        {"name": "up-carry-idle-b", "layers": {"head": {"rows": "head_back", "dy": 1}, "body": {"rows": "body_carry_back", "dy": 1}, "arms_over": {"rows": "arms_carry_back", "dy": 1, "hidden": False}}},
        {"name": "right-carry-idle-a", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_carry_side"}, "legs": {"rows": "legs_side"}, "arms_over": {"rows": "arms_carry_side", "hidden": False}}},
        {"name": "right-carry-idle-b", "layers": {"head": {"rows": "head_side", "dy": 1}, "body": {"rows": "body_carry_side", "dy": 1}, "legs": {"rows": "legs_side"}, "arms_over": {"rows": "arms_carry_side", "dy": 1, "hidden": False}}},
        {"name": "left-carry-idle-a", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_carry_side"}, "legs": {"rows": "legs_side"}, "arms_over": {"rows": "arms_carry_side", "hidden": False}}, "flip_x": True},
        {"name": "left-carry-idle-b", "layers": {"head": {"rows": "head_side", "dy": 1}, "body": {"rows": "body_carry_side", "dy": 1}, "legs": {"rows": "legs_side"}, "arms_over": {"rows": "arms_carry_side", "dy": 1, "hidden": False}}, "flip_x": True},

        {"name": "down-carry-walk-a", "layers": {"head": {"dy": 1}, "body": {"rows": "body_carry_front", "dy": 1}, "legs": {"rows": "legs_front_step"}, "arms_over": {"rows": "arms_carry_front", "dy": 1, "hidden": False}}},
        {"name": "down-carry-walk-pass-a", "layers": {"body": {"rows": "body_carry_front"}, "arms_over": {"rows": "arms_carry_front", "hidden": False}}},
        {"name": "down-carry-walk-b", "layers": {"head": {"dy": 1}, "body": {"rows": "body_carry_front", "dy": 1}, "legs": {"rows": "legs_front_step", "mirror": True}, "arms_over": {"rows": "arms_carry_front", "dy": 1, "hidden": False}}},
        {"name": "down-carry-walk-pass-b", "layers": {"body": {"rows": "body_carry_front", "mirror": True}, "arms_over": {"rows": "arms_carry_front", "hidden": False}}},

        {"name": "up-carry-walk-a", "layers": {"head": {"rows": "head_back", "dy": 1}, "body": {"rows": "body_carry_back", "dy": 1}, "legs": {"rows": "legs_front_step"}, "arms_over": {"rows": "arms_carry_back", "dy": 1, "hidden": False}}},
        {"name": "up-carry-walk-pass-a", "layers": {"head": {"rows": "head_back"}, "body": {"rows": "body_carry_back"}, "arms_over": {"rows": "arms_carry_back", "hidden": False}}},
        {"name": "up-carry-walk-b", "layers": {"head": {"rows": "head_back", "dy": 1}, "body": {"rows": "body_carry_back", "dy": 1}, "legs": {"rows": "legs_front_step", "mirror": True}, "arms_over": {"rows": "arms_carry_back", "dy": 1, "hidden": False}}},
        {"name": "up-carry-walk-pass-b", "layers": {"head": {"rows": "head_back"}, "body": {"rows": "body_carry_back", "mirror": True}, "arms_over": {"rows": "arms_carry_back", "hidden": False}}},

        {"name": "right-carry-walk-a", "layers": {"head": {"rows": "head_side", "dy": 1}, "body": {"rows": "body_carry_side", "dy": 1}, "legs": {"rows": "legs_side_walk_a"}, "arms_over": {"rows": "arms_carry_side", "dy": 1, "hidden": False}}},
        {"name": "right-carry-walk-pass-a", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_carry_side"}, "legs": {"rows": "legs_side_pass_a"}, "arms_over": {"rows": "arms_carry_side", "hidden": False}}},
        {"name": "right-carry-walk-b", "layers": {"head": {"rows": "head_side", "dy": 1}, "body": {"rows": "body_carry_side", "dy": 1}, "legs": {"rows": "legs_side_walk_b"}, "arms_over": {"rows": "arms_carry_side", "dy": 1, "hidden": False}}},
        {"name": "right-carry-walk-pass-b", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_carry_side"}, "legs": {"rows": "legs_side_pass_b"}, "arms_over": {"rows": "arms_carry_side", "hidden": False}}},

        {"name": "left-carry-walk-a", "layers": {"head": {"rows": "head_side", "dy": 1}, "body": {"rows": "body_carry_side", "dy": 1}, "legs": {"rows": "legs_side_walk_a"}, "arms_over": {"rows": "arms_carry_side", "dy": 1, "hidden": False}}, "flip_x": True},
        {"name": "left-carry-walk-pass-a", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_carry_side"}, "legs": {"rows": "legs_side_pass_a"}, "arms_over": {"rows": "arms_carry_side", "hidden": False}}, "flip_x": True},
        {"name": "left-carry-walk-b", "layers": {"head": {"rows": "head_side", "dy": 1}, "body": {"rows": "body_carry_side", "dy": 1}, "legs": {"rows": "legs_side_walk_b"}, "arms_over": {"rows": "arms_carry_side", "dy": 1, "hidden": False}}, "flip_x": True},
        {"name": "left-carry-walk-pass-b", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_carry_side"}, "legs": {"rows": "legs_side_pass_b"}, "arms_over": {"rows": "arms_carry_side", "hidden": False}}, "flip_x": True},

        # --- TOOL SWINGS ---
        {"name": "down-swing-0", "layers": {"body": {"rows": "body_carry_front"}, "arms_over": {"rows": "arms_windup_front", "hidden": False}}},
        {"name": "down-swing-1", "layers": {"head": {"dy": 1}, "body": {"rows": "body_front_strike", "dy": 1}, "legs": {"rows": "legs_front_step"}, "arms_over": {"rows": "arms_strike_down", "dy": 1, "hidden": False}}},
        {"name": "down-swing-2", "layers": {"head": {"dy": 1}, "body": {"rows": "body_front_strike", "dy": 1}, "legs": {"rows": "legs_front_step"}, "arms_over": {"rows": "arms_strike_down", "dy": 2, "hidden": False}}},
        {"name": "down-swing-3", "layers": {"body": {"rows": "body_front_strike"}}},

        {"name": "up-swing-0", "layers": {"head": {"rows": "head_back"}, "body": {"rows": "body_carry_back"}, "arms_over": {"rows": "arms_windup_back", "hidden": False}}},
        {"name": "up-swing-1", "layers": {"head": {"rows": "head_back", "dy": -1}, "body": {"rows": "body_back_work", "dy": -1}, "legs": {"rows": "legs_front_step"}}},
        {"name": "up-swing-2", "layers": {"head": {"rows": "head_back"}, "body": {"rows": "body_back_work"}, "legs": {"rows": "legs_front_step"}}},
        {"name": "up-swing-3", "layers": {"head": {"rows": "head_back"}, "body": {"rows": "body_back"}}},

        {"name": "right-swing-0", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_carry_side"}, "legs": {"rows": "legs_side_pass_b"}, "arms_over": {"rows": "arms_windup_side", "hidden": False}}},
        {"name": "right-swing-1", "layers": {"head": {"rows": "head_side", "dx": 1, "dy": 1}, "body": {"rows": "body_side_strike", "dx": 1, "dy": 1}, "legs": {"rows": "legs_side_walk_a"}}},
        {"name": "right-swing-2", "layers": {"head": {"rows": "head_side", "dx": 1, "dy": 1}, "body": {"rows": "body_side_impact", "dx": 1, "dy": 1}, "legs": {"rows": "legs_side_walk_a"}}},
        {"name": "right-swing-3", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_side_work"}, "legs": {"rows": "legs_side_pass_a"}}},

        {"name": "left-swing-0", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_carry_side"}, "legs": {"rows": "legs_side_pass_b"}, "arms_over": {"rows": "arms_windup_side", "hidden": False}}, "flip_x": True},
        {"name": "left-swing-1", "layers": {"head": {"rows": "head_side", "dx": 1, "dy": 1}, "body": {"rows": "body_side_strike", "dx": 1, "dy": 1}, "legs": {"rows": "legs_side_walk_a"}}, "flip_x": True},
        {"name": "left-swing-2", "layers": {"head": {"rows": "head_side", "dx": 1, "dy": 1}, "body": {"rows": "body_side_impact", "dx": 1, "dy": 1}, "legs": {"rows": "legs_side_walk_a"}}, "flip_x": True},
        {"name": "left-swing-3", "layers": {"head": {"rows": "head_side"}, "body": {"rows": "body_side_work"}, "legs": {"rows": "legs_side_pass_a"}}, "flip_x": True},

        # --- WORK & FISHING ---
        {"name": "down-work-0", "layers": {"body": {"rows": "body_front_work"}}},
        {"name": "down-work-1", "layers": {"head": {"dy": 1}, "body": {"rows": "body_front_work", "dy": 1}}},
        {"name": "down-fish-hold", "layers": {"body": {"rows": "body_front_work"}, "legs": {"rows": "legs_front_step"}}},
        {"name": "down-fish-tug", "layers": {"head": {"dy": 1}, "body": {"rows": "body_carry_front", "dy": 1}, "arms_over": {"rows": "arms_windup_front", "dy": 1, "hidden": False}}},

        {"name": "up-work-0", "layers": {"head": {"rows": "head_back"}, "body": {"rows": "body_back_work"}}},
        {"name": "up-work-1", "layers": {"head": {"rows": "head_back", "dy": 1}, "body": {"rows": "body_back_work", "dy": 1}}},
        {"name": "up-fish-hold", "layers": {"head": {"rows": "head_back"}, "body": {"rows": "body_back_work"}, "legs": {"rows": "legs_front_step"}}},
        {"name": "up-fish-tug", "layers": {"head": {"rows": "head_back", "dy": 1}, "body": {"rows": "body_carry_back", "dy": 1}, "arms_over": {"rows": "arms_windup_back", "dy": 1, "hidden": False}}},

        {"name": "right-work-0", "layers": {"head": {"rows": "head_side", "dx": 1}, "body": {"rows": "body_side_work", "dx": 1}, "legs": {"rows": "legs_side_pass_a"}}},
        {"name": "right-work-1", "layers": {"head": {"rows": "head_side", "dx": 1, "dy": 1}, "body": {"rows": "body_side_work", "dx": 1, "dy": 1}, "legs": {"rows": "legs_side_pass_a"}}},
        {"name": "right-fish-hold", "layers": {"head": {"rows": "head_side", "dx": 1}, "body": {"rows": "body_side_work", "dx": 1}, "legs": {"rows": "legs_side_walk_a"}}},
        {"name": "right-fish-tug", "layers": {"head": {"rows": "head_side", "dx": -1, "dy": 1}, "body": {"rows": "body_side_tug", "dx": -1, "dy": 1}, "legs": {"rows": "legs_side_pass_b"}}},

        {"name": "left-work-0", "layers": {"head": {"rows": "head_side", "dx": 1}, "body": {"rows": "body_side_work", "dx": 1}, "legs": {"rows": "legs_side_pass_a"}}, "flip_x": True},
        {"name": "left-work-1", "layers": {"head": {"rows": "head_side", "dx": 1, "dy": 1}, "body": {"rows": "body_side_work", "dx": 1, "dy": 1}, "legs": {"rows": "legs_side_pass_a"}}, "flip_x": True},
        {"name": "left-fish-hold", "layers": {"head": {"rows": "head_side", "dx": 1}, "body": {"rows": "body_side_work", "dx": 1}, "legs": {"rows": "legs_side_walk_a"}}, "flip_x": True},
        {"name": "left-fish-tug", "layers": {"head": {"rows": "head_side", "dx": -1, "dy": 1}, "body": {"rows": "body_side_tug", "dx": -1, "dy": 1}, "legs": {"rows": "legs_side_pass_b"}}, "flip_x": True},
    ]

    clips = {
        "idle_down": {"frames": ["down-idle-a", "down-idle-b"], "duration_ms": 420, "loop": True},
        "idle_up": {"frames": ["up-idle-a", "up-idle-b"], "duration_ms": 420, "loop": True},
        "idle_right": {"frames": ["right-idle-a", "right-idle-b"], "duration_ms": 420, "loop": True},
        "idle_left": {"frames": ["left-idle-a", "left-idle-b"], "duration_ms": 420, "loop": True},
        "walk_down": {"frames": ["down-walk-a", "down-walk-pass-a", "down-walk-b", "down-walk-pass-b"], "duration_ms": 140, "loop": True},
        "walk_up": {"frames": ["up-walk-a", "up-walk-pass-a", "up-walk-b", "up-walk-pass-b"], "duration_ms": 140, "loop": True},
        "walk_right": {"frames": ["right-walk-a", "right-walk-pass-a", "right-walk-b", "right-walk-pass-b"], "duration_ms": 140, "loop": True},
        "walk_left": {"frames": ["left-walk-a", "left-walk-pass-a", "left-walk-b", "left-walk-pass-b"], "duration_ms": 140, "loop": True},
        "run_down": {"frames": ["down-run-a", "down-run-b", "down-run-c", "down-run-d"], "duration_ms": 90, "loop": True},
        "run_up": {"frames": ["up-run-a", "up-run-b", "up-run-c", "up-run-d"], "duration_ms": 90, "loop": True},
        "run_right": {"frames": ["right-run-a", "right-run-b", "right-run-c", "right-run-d"], "duration_ms": 90, "loop": True},
        "run_left": {"frames": ["left-run-a", "left-run-b", "left-run-c", "left-run-d"], "duration_ms": 90, "loop": True},
        "carry_idle_down": {"frames": ["down-carry-idle-a", "down-carry-idle-b"], "duration_ms": 420, "loop": True},
        "carry_idle_up": {"frames": ["up-carry-idle-a", "up-carry-idle-b"], "duration_ms": 420, "loop": True},
        "carry_idle_right": {"frames": ["right-carry-idle-a", "right-carry-idle-b"], "duration_ms": 420, "loop": True},
        "carry_idle_left": {"frames": ["left-carry-idle-a", "left-carry-idle-b"], "duration_ms": 420, "loop": True},
        "carry_walk_down": {"frames": ["down-carry-walk-a", "down-carry-walk-pass-a", "down-carry-walk-b", "down-carry-walk-pass-b"], "duration_ms": 140, "loop": True},
        "carry_walk_up": {"frames": ["up-carry-walk-a", "up-carry-walk-pass-a", "up-carry-walk-b", "up-carry-walk-pass-b"], "duration_ms": 140, "loop": True},
        "carry_walk_right": {"frames": ["right-carry-walk-a", "right-carry-walk-pass-a", "right-carry-walk-b", "right-carry-walk-pass-b"], "duration_ms": 140, "loop": True},
        "carry_walk_left": {"frames": ["left-carry-walk-a", "left-carry-walk-pass-a", "left-carry-walk-b", "left-carry-walk-pass-b"], "duration_ms": 140, "loop": True},
        "swing_down": {"frames": ["down-swing-0", "down-swing-1", "down-swing-2", "down-swing-3"], "duration_ms": 75, "loop": False},
        "swing_up": {"frames": ["up-swing-0", "up-swing-1", "up-swing-2", "up-swing-3"], "duration_ms": 75, "loop": False},
        "swing_right": {"frames": ["right-swing-0", "right-swing-1", "right-swing-2", "right-swing-3"], "duration_ms": 75, "loop": False},
        "swing_left": {"frames": ["left-swing-0", "left-swing-1", "left-swing-2", "left-swing-3"], "duration_ms": 75, "loop": False},
    }

    return {
        "schema": "codeart2d.pixelspec.v1",
        "name": "farmer",
        "canvas": [24, 32],
        "anchor_px": [12, 31],
        "palette": palette,
        "variants": variants,
        "outline": {"mode": "selout", "color": "k", "map": outline_map},
        "poses": poses,
        "layers": [
            {"name": "legs", "z": 0, "origin": [4, 25], "rows": "legs_front"},
            {"name": "body", "z": 1, "origin": [4, 19], "rows": "body_front"},
            {"name": "head", "z": 2, "origin": [3, 4], "rows": "head_front"},
            {"name": "arms_over", "z": 3, "origin": [2, 3], "rows": "arms_empty", "hidden": True},
        ],
        "frames": frames,
        "clips": clips,
    }


def sheet_rows_layout() -> list[list[str]]:
    dirs = ["down", "up", "right", "left"]
    rows: list[list[str]] = []
    for d in dirs:
        rows.append([f"{d}-idle-a", f"{d}-idle-b"])
    for d in dirs:
        rows.append([f"{d}-walk-a", f"{d}-walk-pass-a", f"{d}-walk-b", f"{d}-walk-pass-b"])
    for d in dirs:
        rows.append([f"{d}-run-a", f"{d}-run-b", f"{d}-run-c", f"{d}-run-d"])
    for d in dirs:
        rows.append([f"{d}-carry-idle-a", f"{d}-carry-idle-b"])
    for d in dirs:
        rows.append([f"{d}-carry-walk-a", f"{d}-carry-walk-pass-a", f"{d}-carry-walk-b", f"{d}-carry-walk-pass-b"])
    for d in dirs:
        rows.append([f"{d}-swing-0", f"{d}-swing-1", f"{d}-swing-2", f"{d}-swing-3"])
    for d in dirs:
        rows.append([f"{d}-work-0", f"{d}-work-1", f"{d}-fish-hold", f"{d}-fish-tug"])
    assert len(rows) == 28
    return rows


def pack_sheets() -> None:
    meta = json.loads((OUT_DIR / "codeart-meta.json").read_text(encoding="utf-8"))
    frame_file = {fr["name"]: fr["file"] for fr in meta["pixelspec"]["frames"]}
    layout = sheet_rows_layout()
    cw, ch = 24, 32
    for variant in ["mineral_town", "hearthroot", "autumn"]:
        vdir = OUT_DIR / variant
        sheet = Image.new("RGBA", (4 * cw, len(layout) * ch), (0, 0, 0, 0))
        for r_idx, row_names in enumerate(layout):
            for c_idx, fname in enumerate(row_names):
                im = Image.open(vdir / frame_file[fname]).convert("RGBA")
                sheet.paste(im, (c_idx * cw, r_idx * ch))
        out_path = FARMER_DIR / f"farmer-spritesheet-{variant}.png"
        sheet.save(out_path)
        print("PACKED_FARMER", out_path.name, sheet.size)

    mt = Image.open(FARMER_DIR / "farmer-spritesheet-mineral_town.png").convert("RGBA")
    top_half = mt.crop((0, 0, 96, 14 * 32))
    bot_half = mt.crop((0, 14 * 32, 96, 28 * 32))
    combo = Image.new("RGBA", (208, 14 * 32), (245, 240, 226, 255))
    combo.paste(top_half, (0, 0), top_half)
    combo.paste(bot_half, (112, 0), bot_half)
    preview = combo.resize((combo.width * 4, combo.height * 4), Image.Resampling.NEAREST)
    preview.save(FARMER_DIR / "farmer-spritesheet-preview-x4.png")
    print("PREVIEW_WRITTEN", FARMER_DIR / "farmer-spritesheet-preview-x4.png", preview.size)


def main() -> None:
    spec = build_spec()
    SPEC_PATH.write_text(json.dumps(spec, indent=2) + "\n", encoding="utf-8")
    print("WROTE", SPEC_PATH.name, len(spec["frames"]), "frames", len(spec["clips"]), "clips")

    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    cmd = [
        sys.executable,
        str(RENDERER),
        "--spec", str(SPEC_PATH),
        "--output-dir", str(OUT_DIR),
        "--variants", "all",
        "--clips-manifest",
        "--build-clips",
        "--preview-scale", "4",
        "--strict-qc",
        "--allow-duplicate-half-cycle",
    ]
    res = subprocess.run(cmd, check=False)
    if res.returncode != 0:
        raise SystemExit(f"render_pixelspec.py exited {res.returncode}")

    pack_sheets()
    pkg = subprocess.run([sys.executable, str(MINERAL_PACKAGE)], check=False)
    if pkg.returncode != 0:
        raise SystemExit(f"package_assets.py exited {pkg.returncode}")


if __name__ == "__main__":
    main()
