"""Build the 6-zone Harvest Moon world maps, run BFS reachability, and render overview previews."""
from __future__ import annotations

from collections import deque
import json
import shutil
from pathlib import Path
from PIL import Image, ImageDraw

MT_ROOT = Path(__file__).resolve().parent
UNITY_DIR = MT_ROOT / "unity"
GAME_ASSETS_DIR = Path(r"D:\Farm Game V2\MineralTown2D\assets")
PREVIEW_DIR = MT_ROOT / "out" / "map_previews"

MAP_W = 40
MAP_H = 28
TILE = 16


def new_vx(w: int = MAP_W, h: int = MAP_H, fill: int = 1) -> list[list[int]]:
    return [[fill for _ in range(w + 1)] for _ in range(h + 1)]


def paint_vx(vx: list[list[int]], x0: int, y0: int, x1: int, y1: int, val: int) -> None:
    h = len(vx) - 1
    w = len(vx[0]) - 1
    for y in range(max(0, y0), min(h + 1, y1 + 1)):
        for x in range(max(0, x0), min(w + 1, x1 + 1)):
            vx[y][x] = val


def new_pavement(w: int = MAP_W, h: int = MAP_H, fill: int = 0) -> list[list[int]]:
    return [[fill for _ in range(w)] for _ in range(h)]


def paint_pavement(pav: list[list[int]], x0: int, y0: int, x1: int, y1: int, val: int) -> None:
    h = len(pav)
    w = len(pav[0])
    for y in range(max(0, y0), min(h, y1 + 1)):
        for x in range(max(0, x0), min(w, x1 + 1)):
            pav[y][x] = val


def paint_paved_road(
    vx: list[list[int]],
    pav: list[list[int]],
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    pav_val: int,
    vx_val: int = 2,
) -> None:
    """Paint both pavement tiles and underlying dirt vertex base so Wang borders match cleanly."""
    paint_pavement(pav, x0, y0, x1, y1, pav_val)
    paint_vx(vx, x0, y0, x1 + 1, y1 + 1, vx_val)


def new_stone(w: int = MAP_W, h: int = MAP_H) -> list[list[bool]]:
    return [[False for _ in range(w)] for _ in range(h)]


def place_building(
    objects: list[dict],
    exits: list[dict],
    frame: str,
    bx: int,
    by: int,
    bw: int,
    bh: int,
    door_tx: int,
    door_ty: int,
    int_id: str,
    int_spawn_tx: int,
    int_spawn_ty: int,
    y_offset: int = 0,
    dir: str = "up",
    sort_y: float | None = None,
) -> None:
    """Add an expansion building object and its matching interior door exit."""
    objects.append({
        "sheet": "buildings_exp",
        "frame": frame,
        "x": bx * TILE,
        "y": by * TILE + y_offset,
        "sortY": sort_y if sort_y is not None else (by + bh) * TILE - 2,
        "col": {
            "x": bx * TILE + 2,
            "y": (by + 1) * TILE + 2,
            "w": bw * TILE - 4,
            "h": (bh - 1) * TILE - 4,
        },
    })
    exits.append({
        "x0": door_tx,
        "y0": door_ty,
        "x1": door_tx,
        "y1": door_ty,
        "to": int_id,
        "spawnX": int_spawn_tx * TILE + 8,
        "spawnY": int_spawn_ty * TILE + 8,
        "dir": dir,
    })


def add_tall_tree(objects: list[dict], frame: str, tx: float, ty: float) -> None:
    x = tx * TILE
    y = ty * TILE
    objects.append({
        "sheet": "props_exp",
        "frame": frame,
        "x": x,
        "y": y,
        "sortY": y + 64,
        "col": {"x": x + 20, "y": y + 52, "w": 16, "h": 12},
    })


def add_tall_lamp(objects: list[dict], tx: int, ty: int) -> None:
    """Place a 20x48 tall lamp post anchored on base tile (tx, ty)."""
    x = tx * TILE - 2
    y = (ty - 2) * TILE
    objects.append({
        "sheet": "props_exp",
        "frame": "lamp-post-tall",
        "x": x,
        "y": y,
        "sortY": (ty + 1) * TILE - 2,
        "col": {"x": tx * TILE + 4, "y": ty * TILE + 4, "w": 8, "h": 10},
    })


def add_fence_piece(objects: list[dict], fx: int, fy: int, fframe: str, fcol: dict) -> None:
    objects.append({
        "sheet": "fences",
        "frame": fframe,
        "x": fx * TILE,
        "y": fy * TILE,
        "sortY": (fy + 1) * TILE - 1,
        "col": fcol,
    })


def add_town_fence_seg(objects: list[dict], tx: int, ty: int, frame: str) -> None:
    """Place a single modular white/cream garden picket fence piece on tile (tx, ty)."""
    objects.append({
        "sheet": "props_exp",
        "frame": frame,
        "x": tx * TILE,
        "y": ty * TILE,
        "sortY": (ty + 1) * TILE - 1,
        "col": {"x": tx * TILE + 1, "y": ty * TILE + 2, "w": 14, "h": 12},
    })


def add_town_fence_rect(
    objects: list[dict],
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    skip_tiles: set[tuple[int, int]] | None = None,
    pav: list[list[int]] | None = None,
) -> None:
    """Place modular props_exp garden picket fence pieces along the perimeter of (x0..x1, y0..y1)."""
    skips = skip_tiles or set()
    for ty in range(y0, y1 + 1):
        for tx in range(x0, x1 + 1):
            if tx not in (x0, x1) and ty not in (y0, y1):
                continue
            if (tx, ty) in skips:
                continue
            if pav is not None and (ty < 0 or ty >= len(pav) or tx < 0 or tx >= len(pav[0]) or pav[ty][tx] != 0):
                continue
            if x0 != x1 and y0 != y1:
                if tx == x0 and ty == y0:
                    frame = "town-fence-tl"
                elif tx == x1 and ty == y0:
                    frame = "town-fence-tr"
                elif tx == x0 and ty == y1:
                    frame = "town-fence-bl"
                elif tx == x1 and ty == y1:
                    frame = "town-fence-br"
                elif ty in (y0, y1):
                    frame = "town-fence-h"
                else:
                    frame = "town-fence-v"
            elif y0 == y1:
                frame = "town-fence-h"
            else:
                frame = "town-fence-v"
            add_town_fence_seg(objects, tx, ty, frame)


def rect_tiles(x0: int, y0: int, w: int, h: int) -> set[tuple[int, int]]:
    """Return the set of (tx, ty) tiles covered by a rectangle of size w x h at (x0, y0)."""
    return {(x, y) for y in range(y0, y0 + h) for x in range(x0, x0 + w)}


def add_signpost(objects: list[dict], tx: int, ty: float, text: str) -> None:
    objects.append({
        "sheet": "structures",
        "frame": "signpost",
        "x": tx * TILE,
        "y": ty * TILE,
        "sortY": (ty + 1.5) * TILE,
        "col": {"x": tx * TILE + 6, "y": ty * TILE + 6, "w": 12, "h": 10},
        "sign": text,
    })


def add_bench(objects: list[dict], bx: int, by: int) -> None:
    objects.append({
        "sheet": "props_exp",
        "frame": "bench-lg",
        "x": bx * TILE,
        "y": by * TILE,
        "sortY": (by + 1) * TILE + 2,
        "col": {"x": bx * TILE + 2, "y": by * TILE + 6, "w": 28, "h": 12},
    })


def add_flower_bed(objects: list[dict], fx: int, fy: int) -> None:
    objects.append({
        "sheet": "props_exp",
        "frame": "flower-bed-lg",
        "x": fx * TILE,
        "y": fy * TILE,
        "sortY": (fy + 1) * TILE,
        "col": {"x": fx * TILE + 2, "y": fy * TILE + 4, "w": 28, "h": 12},
    })


def add_cedar_paddock(
    objects: list[dict],
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    gate_tiles: set[int],
    gate_row: int,
    skip_tiles: set[tuple[int, int]] | None = None,
) -> None:
    """Place a wooden farm/ranch fence perimeter using catalog.json 'fences' frames."""
    skips = skip_tiles or set()
    gate_l = min(gate_tiles) - 1 if gate_tiles else None
    gate_r = max(gate_tiles) + 1 if gate_tiles else None

    for tx in range(x0, x1 + 1):
        # Top row
        if (tx, y0) not in skips:
            if gate_row == y0 and tx in gate_tiles:
                pass
            elif gate_row == y0 and tx == gate_l:
                add_fence_piece(objects, tx, y0, "fence-gate-l", {"x": tx * TILE, "y": y0 * TILE + 2, "w": 13, "h": 12})
            elif gate_row == y0 and tx == gate_r:
                add_fence_piece(objects, tx, y0, "fence-gate-r", {"x": tx * TILE + 3, "y": y0 * TILE + 2, "w": 13, "h": 12})
            elif tx in (x0, x1):
                add_fence_piece(objects, tx, y0, "fence-cap-top", {"x": tx * TILE + 5, "y": y0 * TILE + 6, "w": 6, "h": 10})
            else:
                add_fence_piece(objects, tx, y0, "fence-h", {"x": tx * TILE, "y": y0 * TILE + 4, "w": 16, "h": 10})

        # Bottom row
        if (tx, y1) not in skips:
            if gate_row == y1 and tx in gate_tiles:
                pass
            elif gate_row == y1 and tx == gate_l:
                add_fence_piece(objects, tx, y1, "fence-gate-l", {"x": tx * TILE, "y": y1 * TILE + 2, "w": 13, "h": 12})
            elif gate_row == y1 and tx == gate_r:
                add_fence_piece(objects, tx, y1, "fence-gate-r", {"x": tx * TILE + 3, "y": y1 * TILE + 2, "w": 13, "h": 12})
            elif tx == x0:
                add_fence_piece(objects, tx, y1, "fence-corner-bl", {"x": tx * TILE + 5, "y": y1 * TILE + 2, "w": 11, "h": 12})
            elif tx == x1:
                add_fence_piece(objects, tx, y1, "fence-corner-br", {"x": tx * TILE, "y": y1 * TILE + 2, "w": 11, "h": 12})
            else:
                add_fence_piece(objects, tx, y1, "fence-h", {"x": tx * TILE, "y": y1 * TILE + 4, "w": 16, "h": 10})

    for ty in range(y0 + 1, y1):
        for tx in (x0, x1):
            if (tx, ty) not in skips:
                add_fence_piece(objects, tx, ty, "fence-v", {"x": tx * TILE + 5, "y": ty * TILE, "w": 6, "h": 16})


def build_farm_zone() -> dict:
    w, h = 44, 32
    vx = new_vx(w, h, 1)
    pav = new_pavement(w, h, 0)

    # North exit road (tx=18..20, ty=0..10)
    paint_paved_road(vx, pav, 18, 0, 20, 10, 3)
    # Courtyard lane in front of farmhouse/barn/coop
    paint_paved_road(vx, pav, 3, 8, 35, 9, 3)
    paint_paved_road(vx, pav, 3, 10, 22, 10, 3)
    # Central vertical road down to the southern bridge (tx=18..20, ty=10..25)
    paint_pavement(pav, 18, 10, 20, 25, 3)
    paint_vx(vx, 18, 10, 21, 26, 2)
    # Road west of pasture
    paint_paved_road(vx, pav, 20, 14, 22, 16, 3)
    # Warm flagstone plaza apron in front of Farmhouse (4..15, 7..9) & Well stone ring plaza (18..20, 12..15)
    paint_paved_road(vx, pav, 4, 7, 15, 9, 2)
    paint_paved_road(vx, pav, 18, 12, 20, 15, 2)
    # East-West road along ty=18..19 (tx=4..40) + East branch to town exit (40..43, 14..19)
    paint_paved_road(vx, pav, 4, 18, 40, 19, 3)
    paint_paved_road(vx, pav, 40, 14, 43, 19, 3)
    # Pigpen mud interior vertices (tx=5..13, ty=21..25)
    paint_vx(vx, 5, 21, 13, 25, 2)
    # Horse ranch riding track vertices (tx=25..37, ty=21..24)
    paint_vx(vx, 25, 21, 37, 24, 2)
    # Southern creek (water vertices vy=27..28, x=1..42)
    paint_vx(vx, 1, 27, 42, 28, 0)
    # South bank road flush with bridge bottom (tx=18..20, ty=29..31)
    paint_pavement(pav, 18, 29, 20, 31, 3)
    paint_vx(vx, 18, 29, 21, 32, 2)

    stone = new_stone(w, h)
    for x in range(w):
        if not (18 <= x <= 20):
            stone[0][x] = True
            if x < 17 or x > 21:
                stone[1][x] = True

    bridges = [
        {"tx": tx, "ty": ty, "frame": "bridge-v"}
        for ty in (26, 27, 28)
        for tx in (18, 19, 20)
    ]

    objects: list[dict] = []
    exits: list[dict] = [
        {"x0": 18, "y0": 0, "x1": 20, "y1": 0, "to": "forest", "spawnX": 19 * TILE + 8, "spawnY": 25 * TILE + 8, "dir": "up"},
        {"x0": 43, "y0": 14, "x1": 43, "y1": 16, "to": "town", "spawnX": 2 * TILE + 8, "spawnY": 14 * TILE + 8, "dir": "right"},
        {"x0": 18, "y0": 31, "x1": 20, "y1": 31, "to": "harbor", "spawnX": 19 * TILE + 8, "spawnY": 2 * TILE + 8, "dir": "down"},
    ]

    # Farm Buildings
    place_building(objects, exits, "farmhouse", 4, 3, 6, 5, 7, 7, "int_farmhouse", 8, 11, sort_y=7.8 * TILE)
    place_building(objects, exits, "barn", 24, 3, 6, 5, 27, 7, "int_barn", 8, 11)
    place_building(objects, exits, "coop", 32, 4, 5, 4, 34, 7, "int_coop", 7, 10)
    place_building(objects, exits, "stable", 33, 20, 5, 4, 35, 23, "int_stable", 7, 10)

    # Farm utility structures & signposts
    objects.extend([
        {"sheet": "structures", "frame": "mailbox", "x": 3 * TILE, "y": 6 * TILE + 6, "sortY": 7.5 * TILE,
         "col": {"x": 3 * TILE + 2, "y": 6 * TILE + 10, "w": 12, "h": 12}},
        {"sheet": "structures", "frame": "shipping-bin", "x": 11 * TILE, "y": 6.5 * TILE, "sortY": 7.8 * TILE,
         "col": {"x": 11 * TILE, "y": 7 * TILE, "w": 18, "h": 14}},
        {"kind": "workbench", "x": 13 * TILE, "y": 6.5 * TILE, "sortY": 7.8 * TILE,
         "col": {"x": 13 * TILE + 2, "y": 7 * TILE, "w": 20, "h": 14}},
        {"sheet": "structures", "frame": "well", "x": 19 * TILE, "y": 13 * TILE, "sortY": 14.5 * TILE,
         "col": {"x": 19 * TILE + 3, "y": 13 * TILE + 8, "w": 18, "h": 14}},
        # Pigpen props
        {"sheet": "props_exp", "frame": "mud-puddle", "x": 9 * TILE, "y": 21 * TILE + 4, "sortY": 21 * TILE + 10,
         "col": None},
        {"sheet": "props_exp", "frame": "pig-trough", "x": 5 * TILE, "y": 21 * TILE, "sortY": 21 * TILE + 14,
         "col": {"x": 5 * TILE + 2, "y": 21 * TILE + 4, "w": 20, "h": 10}},
        {"sheet": "props_exp", "frame": "pig-shelter", "x": 10.75 * TILE, "y": 20.0 * TILE, "sortY": 21.75 * TILE,
         "col": {"x": 10.75 * TILE + 2, "y": 20.4 * TILE, "w": 32, "h": 20}},
        # Crop field scarecrow & Barn/Coop stacked hay bales
        {"sheet": "props_exp", "frame": "scarecrow", "x": 3 * TILE, "y": 12 * TILE, "sortY": 12 * TILE + 30,
         "col": {"x": 3 * TILE + 4, "y": 12 * TILE + 18, "w": 12, "h": 12}},
        {"sheet": "props_exp", "frame": "hay-bale-lg", "x": 22 * TILE, "y": 6.8 * TILE, "sortY": 7.9 * TILE,
         "col": {"x": 22 * TILE + 2, "y": 7 * TILE + 2, "w": 20, "h": 12}},
        {"sheet": "props_exp", "frame": "hay-bale-lg", "x": 37 * TILE, "y": 6.8 * TILE, "sortY": 7.9 * TILE,
         "col": {"x": 37 * TILE + 2, "y": 7 * TILE + 2, "w": 20, "h": 12}},
    ])

    add_signpost(objects, 16, 2.25, "North: Pinewood Forest, Old Mine & Pinewood Hot Spring")
    add_signpost(objects, 41, 12.5, "East: Brindlewick Square (Shops, Inn & Rose Plaza)")
    add_signpost(objects, 16, 21.0, "South: Breezy Harbor Town & Fishing Piers")
    add_signpost(objects, 7, 19.0, "Pigpen: Truffles roots up valuable Forest Truffles here every morning!")
    add_signpost(objects, 26, 19.0, "Horse Ranch & Stable — Visit Meadowbrook Ranch in town for horses & pigs!")

    # Homestead streetlights illuminating the farm at night
    for lx, ly in [(3, 9), (17, 18), (14, 20), (24, 19), (39, 14)]:
        add_tall_lamp(objects, lx, ly)

    # Flower beds flanking Farmhouse plaza & Barn/Coop courtyard + creekside benches
    add_flower_bed(objects, 15, 6)
    add_flower_bed(objects, 30, 7)
    add_bench(objects, 15, 25)
    add_bench(objects, 21, 25)

    # Neat cedar fence accents along north Crop Field margin (leaving center & fieldBounds open)
    for fx, fframe, fcol in [
        (4, "fence-gate-r", {"x": 4 * TILE + 3, "y": 11 * TILE + 2, "w": 13, "h": 12}),
        (5, "fence-h", {"x": 5 * TILE, "y": 11 * TILE + 4, "w": 16, "h": 10}),
        (6, "fence-gate-l", {"x": 6 * TILE, "y": 11 * TILE + 2, "w": 13, "h": 12}),
        (14, "fence-gate-r", {"x": 14 * TILE + 3, "y": 11 * TILE + 2, "w": 13, "h": 12}),
        (15, "fence-h", {"x": 15 * TILE, "y": 11 * TILE + 4, "w": 16, "h": 10}),
        (16, "fence-gate-l", {"x": 16 * TILE, "y": 11 * TILE + 2, "w": 13, "h": 12}),
    ]:
        add_fence_piece(objects, fx, 11, fframe, fcol)

    # Cow/Chicken Pasture fences (tx=23..35, ty=10..17 with 3-tile open gate at tx=28..30, ty=17)
    add_fence_piece(objects, 23, 10, "fence-cap-top", {"x": 23 * TILE + 5, "y": 10 * TILE + 6, "w": 6, "h": 10})
    add_fence_piece(objects, 35, 10, "fence-cap-top", {"x": 35 * TILE + 5, "y": 10 * TILE + 6, "w": 6, "h": 10})
    for ty in range(11, 17):
        add_fence_piece(objects, 23, ty, "fence-v", {"x": 23 * TILE + 5, "y": ty * TILE, "w": 6, "h": 16})
        add_fence_piece(objects, 35, ty, "fence-v", {"x": 35 * TILE + 5, "y": ty * TILE, "w": 6, "h": 16})
    for fx, fframe, fcol in [
        (23, "fence-corner-bl", {"x": 23 * TILE + 5, "y": 17 * TILE + 2, "w": 11, "h": 12}),
        (24, "fence-h", {"x": 24 * TILE, "y": 17 * TILE + 4, "w": 16, "h": 10}),
        (25, "fence-h", {"x": 25 * TILE, "y": 17 * TILE + 4, "w": 16, "h": 10}),
        (26, "fence-h", {"x": 26 * TILE, "y": 17 * TILE + 4, "w": 16, "h": 10}),
        (27, "fence-gate-l", {"x": 27 * TILE, "y": 17 * TILE + 2, "w": 13, "h": 12}),
        (31, "fence-gate-r", {"x": 31 * TILE + 3, "y": 17 * TILE + 2, "w": 13, "h": 12}),
        (32, "fence-h", {"x": 32 * TILE, "y": 17 * TILE + 4, "w": 16, "h": 10}),
        (33, "fence-h", {"x": 33 * TILE, "y": 17 * TILE + 4, "w": 16, "h": 10}),
        (34, "fence-h", {"x": 34 * TILE, "y": 17 * TILE + 4, "w": 16, "h": 10}),
        (35, "fence-corner-br", {"x": 35 * TILE, "y": 17 * TILE + 2, "w": 11, "h": 12}),
    ]:
        add_fence_piece(objects, fx, 17, fframe, fcol)

    # Pigpen fences (tx=4..13, ty=20..25 with 2-tile open gate at tx=8..9, ty=20; shelter replaces 11..12,20)
    add_cedar_paddock(objects, 4, 20, 13, 25, gate_tiles={8, 9}, gate_row=20, skip_tiles={(11, 20), (12, 20)})

    # Horse Ranch paddock fences (tx=24..38, ty=20..25, skipping stable footprint 33..37, 20..23; open gate at 28..29, 20)
    add_cedar_paddock(
        objects,
        24,
        20,
        38,
        25,
        gate_tiles={28, 29},
        gate_row=20,
        skip_tiles=rect_tiles(33, 20, 5, 4),
    )

    # Tall framing trees strictly on grass borders clear of roads, buildings, field, and paddocks
    for frame, tx, ty in [
        ("tree-oak-lg", 0.2, 2.0),
        ("tree-apple-lg", 0.2, 8.5),
        ("tree-oak-lg", 0.2, 14.5),
        ("tree-apple-lg", 0.2, 21.5),
        ("tree-pine-lg", 11.5, 1.2),
        ("tree-oak-lg", 20.5, 1.2),
        ("tree-pine-lg", 38.2, 3.0),
        ("tree-apple-lg", 38.5, 7.6),
        ("tree-pine-lg", 39.5, 20.5),
        ("tree-oak-lg", 3.0, 26.5),
        ("tree-apple-lg", 10.0, 26.5),
        ("tree-oak-lg", 14.0, 26.5),
        ("tree-pine-lg", 24.0, 26.5),
        ("tree-pine-lg", 29.0, 26.5),
        ("tree-oak-lg", 34.0, 26.5),
    ]:
        add_tall_tree(objects, frame, tx, ty)

    return {
        "id": "farm",
        "name": "Wickstead Hollow",
        "width": w,
        "height": h,
        "vx": vx,
        "pavement": pav,
        "stone": stone,
        "bridges": bridges,
        "fieldBounds": {"x0": 4, "y0": 12, "x1": 17, "y1": 18},
        "objects": objects,
        "exits": exits,
        "npcs": [],
        "animals": [
            {"id": "daisy", "name": "Daisy", "kind": "cow", "sheet": "cow_white", "x": 25 * TILE, "y": 12 * TILE, "minX": 24 * TILE, "maxX": 33 * TILE, "minY": 11 * TILE, "maxY": 15.5 * TILE},
            {"id": "maple", "name": "Maple", "kind": "cow", "sheet": "cow_brown", "x": 31 * TILE, "y": 13 * TILE, "minX": 24 * TILE, "maxX": 33 * TILE, "minY": 11 * TILE, "maxY": 15.5 * TILE},
            {"id": "pip", "name": "Pip", "kind": "chicken", "sheet": "chicken_white", "x": 24.5 * TILE, "y": 11.5 * TILE, "minX": 24 * TILE, "maxX": 33.5 * TILE, "minY": 11 * TILE, "maxY": 15.8 * TILE},
            {"id": "clover", "name": "Clover", "kind": "chicken", "sheet": "chicken_brown", "x": 28 * TILE, "y": 14.5 * TILE, "minX": 24 * TILE, "maxX": 33.5 * TILE, "minY": 11 * TILE, "maxY": 15.8 * TILE},
            {"id": "ginger", "name": "Ginger", "kind": "chicken", "sheet": "chicken_white", "x": 32.5 * TILE, "y": 12 * TILE, "minX": 24 * TILE, "maxX": 33.5 * TILE, "minY": 11 * TILE, "maxY": 15.8 * TILE},
            {"id": "truffles", "name": "Truffles", "kind": "pig", "sheet": "animals_exp", "x": 7 * TILE, "y": 22.5 * TILE, "minX": 5.2 * TILE, "maxX": 11.2 * TILE, "minY": 21.8 * TILE, "maxY": 23.6 * TILE},
            {"id": "chestnut", "name": "Chestnut", "kind": "horse", "sheet": "animals_exp", "x": 28 * TILE, "y": 22.5 * TILE, "minX": 25.5 * TILE, "maxX": 32 * TILE, "minY": 21.2 * TILE, "maxY": 23.8 * TILE},
        ],
        "defaultSpawn": {"x": 7 * TILE + 8, "y": 9 * TILE + 8},
    }


def build_town_zone() -> dict:
    w, h = 38, 26
    vx = new_vx(w, h, 1)
    pav = new_pavement(w, h, 0)

    # Cobblestone Streets (pav=1, vx=2)
    for x0, y0, x1, y1 in [
        (0, 13, 13, 15),   # West Entry Blvd
        (24, 13, 37, 15),  # East Exit Blvd
        (11, 0, 13, 13),   # North Archway Ave
        (3, 9, 34, 10),    # North Market St
        (24, 9, 25, 22),   # East Cross St
        (13, 21, 34, 22),  # South Promenade
    ]:
        paint_paved_road(vx, pav, x0, y0, x1, y1, 1)

    # Central Rose Plaza (pav=2, vx=2)
    paint_paved_road(vx, pav, 13, 11, 24, 20, 2)

    # Stone perimeter walls with gaps at West (0, 13..15), North (11..13, 0), East (37, 13..15)
    stone = new_stone(w, h)
    for x in range(w):
        if not (11 <= x <= 13):
            stone[0][x] = True
        stone[h - 1][x] = True
    for y in range(h):
        if not (13 <= y <= 15):
            stone[y][0] = True
            stone[y][w - 1] = True

    objects: list[dict] = []
    exits: list[dict] = [
        {"x0": 0, "y0": 13, "x1": 0, "y1": 15, "to": "farm", "spawnX": 41 * TILE + 8, "spawnY": 15 * TILE + 8, "dir": "left"},
        {"x0": 11, "y0": 0, "x1": 13, "y1": 0, "to": "town_north", "spawnX": 12 * TILE + 8, "spawnY": 23 * TILE + 8, "dir": "up"},
        {"x0": 37, "y0": 13, "x1": 37, "y1": 15, "to": "town_east", "spawnX": 2 * TILE + 8, "spawnY": 14 * TILE + 8, "dir": "right"},
    ]

    # 4 Rose Plaza & Market Buildings
    place_building(objects, exits, "grocery", 3, 4, 6, 5, 6, 8, "int_grocery", 9, 12, y_offset=-24)
    place_building(objects, exits, "townhall", 15, 3, 8, 6, 19, 8, "int_townhall", 10, 13, y_offset=-20)
    place_building(objects, exits, "inn", 26, 4, 7, 5, 29, 8, "int_inn", 10, 13, y_offset=-24)
    place_building(objects, exits, "bakery", 26, 16, 6, 5, 29, 20, "int_bakery", 9, 12, y_offset=-24)

    # Grand Central Fountain (17..20, 13..16)
    objects.append({
        "sheet": "props_exp",
        "frame": "fountain-grand",
        "x": 17 * TILE,
        "y": 13 * TILE,
        "sortY": 16.5 * TILE,
        "col": {"x": 17 * TILE + 4, "y": 13 * TILE + 8, "w": 56, "h": 52},
    })

    # Street Lamps
    for lx, ly in [
        (14, 12), (23, 12), (14, 18), (23, 18),
        (10, 10), (24, 10), (23, 22), (34, 22),
    ]:
        add_tall_lamp(objects, lx, ly)

    # Benches & Planters in Rose Plaza and SW Park
    for bx, by in [(16, 11), (20, 11), (16, 19), (20, 19), (6, 22)]:
        add_bench(objects, bx, by)
    for fx, fy in [(14, 15), (22, 15), (6, 18)]:
        add_flower_bed(objects, fx, fy)

    # Outdoor cafe chairs outside Inn & Bakery (clear of doors (29,9) & (29,21))
    for cx, cy in [(27, 9), (31, 9), (27, 21)]:
        objects.append({
            "sheet": "props_exp",
            "frame": "chair-outdoor",
            "x": cx * TILE,
            "y": cy * TILE,
            "sortY": (cy + 1) * TILE,
            "col": {"x": cx * TILE + 2, "y": cy * TILE + 4, "w": 12, "h": 12},
        })

    # Produce crates beside Grocery & Bakery
    for kx, ky in [(3, 9), (31, 21)]:
        objects.append({
            "sheet": "props_exp",
            "frame": "crate-produce",
            "x": kx * TILE,
            "y": ky * TILE,
            "sortY": (ky + 1) * TILE,
            "col": {"x": kx * TILE + 1, "y": ky * TILE + 4, "w": 14, "h": 12},
        })

    # Signposts at all 3 exits
    add_signpost(objects, 2, 12.0, "West: Back to Wickstead Hollow")
    add_signpost(objects, 10, 2.0, "North: Craftsman & Scholar Quarter (Blacksmith, Clinic, Library & Woodshop)")
    add_signpost(objects, 35, 12.0, "East: Vineyard & Livestock Lane (Poultry Farm, Winery & Cottages)")

    # Tall framing trees strictly on grass yards
    for frame, tx, ty in [
        ("tree-pine-lg", 0.6, 1.5),
        ("tree-oak-lg", 33.0, 3.0),
        ("tree-apple-lg", 33.0, 16.0),
        ("tree-apple-lg", 3.5, 17.0),
        ("tree-oak-lg", 8.5, 18.0),
    ]:
        add_tall_tree(objects, frame, tx, ty)

    # Fenced grass lawns around town establishments (never on roads or doorways)
    building_skips = (
        rect_tiles(3, 4, 6, 5)
        | rect_tiles(15, 3, 8, 6)
        | rect_tiles(26, 4, 7, 5)
        | rect_tiles(26, 16, 6, 5)
        | {(10, 2)}
    )
    add_town_fence_rect(objects, 1, 1, 10, 8, skip_tiles=building_skips, pav=pav)
    add_town_fence_rect(objects, 14, 1, 24, 8, skip_tiles=building_skips, pav=pav)
    add_town_fence_rect(objects, 25, 1, 36, 8, skip_tiles=building_skips, pav=pav)
    add_town_fence_rect(objects, 3, 11, 10, 12, pav=pav)
    add_town_fence_rect(objects, 26, 11, 34, 12, pav=pav)
    add_town_fence_rect(
        objects,
        1,
        16,
        12,
        24,
        skip_tiles={(12, 18), (12, 19), (12, 21), (12, 22)},
        pav=pav,
    )
    add_town_fence_rect(objects, 32, 16, 36, 20, skip_tiles=building_skips, pav=pav)
    add_town_fence_rect(objects, 13, 23, 36, 24, pav=pav)

    return {
        "id": "town",
        "name": "Rose Plaza & Market",
        "width": w,
        "height": h,
        "vx": vx,
        "pavement": pav,
        "stone": stone,
        "bridges": [],
        "fieldBounds": None,
        "objects": objects,
        "exits": exits,
        "npcs": [
            {"id": "mei", "name": "Mei", "sheet": "npcs", "prefix": "mei", "x": 8 * TILE + 8, "y": 9.5 * TILE, "patrol": False},
            {"id": "bram", "name": "Bram", "sheet": "npcs", "prefix": "bram", "x": 15 * TILE + 8, "y": 17.5 * TILE, "patrol": False},
            {"id": "hana", "name": "Hana", "sheet": "town_npcs", "prefix": "hana", "x": 30 * TILE + 8, "y": 9.5 * TILE, "patrol": False},
            {"id": "mayor", "name": "Mayor Johnny", "sheet": "town_npcs", "prefix": "mayor", "x": 18 * TILE, "y": 18 * TILE, "patrol": True, "minX": 15 * TILE, "maxX": 22 * TILE},
        ],
        "animals": [],
        "defaultSpawn": {"x": 2 * TILE + 8, "y": 14 * TILE + 8},
    }


def build_town_north_zone() -> dict:
    w, h = 38, 26
    vx = new_vx(w, h, 1)
    pav = new_pavement(w, h, 0)

    # Cobblestone Streets (pav=1, vx=2)
    for x0, y0, x1, y1 in [
        (0, 12, 35, 14),   # West-East Forest Blvd
        (11, 9, 13, 25),   # South Link
        (4, 9, 34, 10),    # North Ave
        (4, 20, 34, 21),   # South Craft Lane
        (24, 9, 26, 21),   # East Link
    ]:
        paint_paved_road(vx, pav, x0, y0, x1, y1, 1)

    # Stone perimeter walls with gaps at South (11..13, 25) and West (0, 12..14)
    stone = new_stone(w, h)
    for x in range(w):
        stone[0][x] = True
        if not (11 <= x <= 13):
            stone[h - 1][x] = True
    for y in range(h):
        stone[y][w - 1] = True
        if not (12 <= y <= 14):
            stone[y][0] = True

    objects: list[dict] = []
    exits: list[dict] = [
        {"x0": 11, "y0": 25, "x1": 13, "y1": 25, "to": "town", "spawnX": 12 * TILE + 8, "spawnY": 2 * TILE + 8, "dir": "down"},
        {"x0": 0, "y0": 12, "x1": 0, "y1": 14, "to": "forest", "spawnX": 37 * TILE + 8, "spawnY": 13 * TILE + 8, "dir": "left"},
    ]

    # 4 Quarter Buildings
    place_building(objects, exits, "clinic", 4, 4, 6, 5, 7, 8, "int_clinic", 9, 12, y_offset=-20)
    place_building(objects, exits, "library", 27, 4, 6, 5, 30, 8, "int_library", 9, 12, y_offset=-24)
    place_building(objects, exits, "smithy", 4, 15, 6, 5, 7, 19, "int_smithy", 9, 12, y_offset=-4)
    place_building(objects, exits, "carpenter", 27, 15, 6, 5, 30, 19, "int_carpenter", 9, 12, y_offset=0)

    # Woodshop lumber stack on side yard (33..34, 18)
    objects.append({
        "sheet": "props_exp",
        "frame": "lumber-stack",
        "x": 33 * TILE,
        "y": 18 * TILE,
        "sortY": 19 * TILE + 2,
        "col": {"x": 33 * TILE + 2, "y": 18 * TILE + 4, "w": 28, "h": 14},
    })

    # Center park flower beds & bench
    add_flower_bed(objects, 15, 6)
    add_flower_bed(objects, 20, 6)
    add_flower_bed(objects, 16, 16)
    add_flower_bed(objects, 20, 16)
    add_bench(objects, 18, 17)

    # Street Lamps along Forest Blvd & Craft Lane
    for lx, ly in [
        (10, 12), (14, 12), (23, 12), (27, 12), (35, 12),
        (10, 21), (14, 21), (23, 21), (27, 21),
    ]:
        add_tall_lamp(objects, lx, ly)

    # Signposts
    add_signpost(objects, 2, 11.0, "West: Pinewood Forest & Old Mine")
    add_signpost(objects, 10, 23.0, "South: Rose Plaza & Market")
    add_signpost(objects, 3, 19.0, "Brindlewick Smithy — Tool Upgrades & Ore Smelting")

    # Tall trees on grass blocks
    for frame, tx, ty in [
        ("tree-pine-lg", 0.5, 1.5),
        ("tree-oak-lg", 33.0, 2.5),
        ("tree-apple-lg", 16.5, 2.0),
        ("tree-pine-lg", 1.5, 20.5),
        ("tree-oak-lg", 33.5, 20.5),
    ]:
        add_tall_tree(objects, frame, tx, ty)

    # Fenced grass lawns around establishments & parks
    building_skips = (
        rect_tiles(4, 4, 6, 5)
        | rect_tiles(27, 4, 6, 5)
        | rect_tiles(4, 15, 6, 5)
        | rect_tiles(27, 15, 6, 5)
        | {(3, 19), (33, 18), (34, 18)}
    )
    add_town_fence_rect(objects, 1, 1, 10, 8, skip_tiles=building_skips, pav=pav)
    add_town_fence_rect(objects, 14, 1, 23, 8, pav=pav)
    add_town_fence_rect(objects, 25, 1, 36, 8, skip_tiles=building_skips, pav=pav)
    add_town_fence_rect(objects, 1, 15, 10, 19, skip_tiles=building_skips, pav=pav)
    add_town_fence_rect(objects, 14, 15, 23, 19, skip_tiles={(18, 19), (19, 19)}, pav=pav)
    add_town_fence_rect(objects, 27, 15, 36, 19, skip_tiles=building_skips, pav=pav)
    add_town_fence_rect(objects, 1, 22, 10, 24, skip_tiles={(10, 23)}, pav=pav)
    add_town_fence_rect(objects, 14, 22, 36, 24, pav=pav)

    return {
        "id": "town_north",
        "name": "Craftsman & Scholar Quarter",
        "width": w,
        "height": h,
        "vx": vx,
        "pavement": pav,
        "stone": stone,
        "bridges": [],
        "fieldBounds": None,
        "objects": objects,
        "exits": exits,
        "npcs": [],
        "animals": [],
        "defaultSpawn": {"x": 12 * TILE + 8, "y": 23 * TILE + 8},
    }


def build_town_east_zone() -> dict:
    w, h = 38, 28
    vx = new_vx(w, h, 1)
    pav = new_pavement(w, h, 0)

    # Cobblestone Streets (pav=1, vx=2)
    for x0, y0, x1, y1 in [
        (0, 13, 35, 15),   # West Entry Blvd
        (3, 9, 35, 10),    # North Ranch/Winery Ave
        (11, 9, 13, 24),   # West Link
        (23, 9, 25, 24),   # East Link
        (3, 22, 35, 24),   # Maple Residential Lane
    ]:
        paint_paved_road(vx, pav, x0, y0, x1, y1, 1)

    # Stone perimeter walls with gap at West (0, 13..15)
    stone = new_stone(w, h)
    for x in range(w):
        stone[0][x] = True
        stone[h - 1][x] = True
    for y in range(h):
        stone[y][w - 1] = True
        if not (13 <= y <= 15):
            stone[y][0] = True

    objects: list[dict] = []
    exits: list[dict] = [
        {"x0": 0, "y0": 13, "x1": 0, "y1": 15, "to": "town", "spawnX": 35 * TILE + 8, "spawnY": 14 * TILE + 8, "dir": "left"},
    ]

    # 5 Vineyard & Livestock Lane Buildings
    place_building(objects, exits, "poultry", 3, 4, 7, 5, 6, 8, "int_poultry", 9, 12, y_offset=-20)
    place_building(objects, exits, "winery", 22, 4, 7, 5, 25, 8, "int_winery", 10, 13, y_offset=-20)
    place_building(objects, exits, "cottage-elders", 4, 17, 5, 5, 6, 21, "int_elders", 8, 11, y_offset=8)
    place_building(objects, exits, "cottage-willow", 16, 17, 5, 5, 18, 21, "int_willow", 8, 11, y_offset=8)
    place_building(objects, exits, "cottage-craftsmen", 28, 17, 5, 5, 30, 21, "int_craftsmen", 8, 11, y_offset=8)

    # Outdoor Showcase Paddock (tx=11..20, ty=3..8) beside Poultry Farm
    add_cedar_paddock(objects, 11, 3, 20, 8, gate_tiles={16, 17}, gate_row=8)
    objects.append({
        "sheet": "props_exp",
        "frame": "poultry-sign",
        "x": 10 * TILE,
        "y": 8 * TILE,
        "sortY": 9 * TILE,
        "col": {"x": 10 * TILE + 2, "y": 8 * TILE + 4, "w": 12, "h": 12},
    })

    # Winery Vineyard (tx=30..35, ty=3..8)
    for gx, gy in [(31, 4), (33, 4), (31, 6), (33, 6)]:
        objects.append({
            "sheet": "props_exp",
            "frame": "grape-trellis",
            "x": gx * TILE,
            "y": gy * TILE,
            "sortY": (gy + 1) * TILE + 4,
            "col": {"x": gx * TILE + 2, "y": gy * TILE + 4, "w": 14, "h": 14},
        })
    for wx, wy in [(21, 8), (29, 8)]:
        objects.append({
            "sheet": "props_exp",
            "frame": "wine-barrel",
            "x": wx * TILE,
            "y": wy * TILE,
            "sortY": (wy + 1) * TILE,
            "col": {"x": wx * TILE + 2, "y": wy * TILE + 4, "w": 12, "h": 12},
        })

    # West Entry Blvd park props (north edge ty=13, leaving ty=14..15 open)
    add_flower_bed(objects, 14, 13)
    add_flower_bed(objects, 20, 13)
    add_bench(objects, 17, 13)

    # Street Lamps (clear of building facades, signs, and ty=12 fences)
    for lx, ly in [
        (12, 10), (20, 10),
        (6, 15), (14, 15), (22, 15), (30, 15), (35, 15),
        (9, 24), (21, 24), (33, 24),
    ]:
        add_tall_lamp(objects, lx, ly)

    # West exit signpost
    add_signpost(objects, 2, 12.0, "West: Back to Rose Plaza & Market")

    # Tall framing trees on side grass blocks
    for frame, tx, ty in [
        ("tree-apple-lg", 0.5, 2.0),
        ("tree-oak-lg", 0.5, 16.5),
        ("tree-apple-lg", 33.0, 16.5),
    ]:
        add_tall_tree(objects, frame, tx, ty)

    # Fenced grass lawns around establishments, vineyard, cottages & greenbelts
    building_skips = (
        rect_tiles(3, 4, 7, 5)
        | rect_tiles(22, 4, 7, 5)
        | rect_tiles(4, 17, 5, 5)
        | rect_tiles(16, 17, 5, 5)
        | rect_tiles(28, 17, 5, 5)
        | {(10, 8), (21, 8), (29, 8)}
    )
    add_town_fence_rect(objects, 1, 1, 10, 8, skip_tiles=building_skips, pav=pav)
    add_town_fence_rect(objects, 21, 1, 29, 8, skip_tiles=building_skips, pav=pav)
    add_town_fence_rect(objects, 30, 3, 35, 8, skip_tiles={(32, 8), (33, 8)}, pav=pav)
    add_town_fence_rect(objects, 3, 11, 10, 12, pav=pav)
    add_town_fence_rect(objects, 14, 11, 22, 12, pav=pav)
    add_town_fence_rect(objects, 26, 11, 36, 12, pav=pav)
    add_town_fence_rect(objects, 1, 16, 10, 21, skip_tiles=building_skips, pav=pav)
    add_town_fence_rect(objects, 14, 16, 22, 21, skip_tiles=building_skips, pav=pav)
    add_town_fence_rect(objects, 26, 16, 36, 21, skip_tiles=building_skips, pav=pav)
    add_town_fence_rect(objects, 1, 25, 36, 26, pav=pav)

    return {
        "id": "town_east",
        "name": "Vineyard & Livestock Lane",
        "width": w,
        "height": h,
        "vx": vx,
        "pavement": pav,
        "stone": stone,
        "bridges": [],
        "fieldBounds": None,
        "objects": objects,
        "exits": exits,
        "npcs": [],
        "animals": [
            {"id": "ranch_hen", "name": "Buttercup", "kind": "chicken", "sheet": "chicken_white", "x": 13 * TILE, "y": 5.5 * TILE, "minX": 12 * TILE, "maxX": 19 * TILE, "minY": 4.2 * TILE, "maxY": 7.5 * TILE},
            {"id": "ranch_pig", "name": "Rosie", "kind": "pig", "sheet": "animals_exp", "prefix": "pig_pink", "x": 15.5 * TILE, "y": 6 * TILE, "minX": 12 * TILE, "maxX": 19 * TILE, "minY": 4.2 * TILE, "maxY": 7.5 * TILE},
            {"id": "ranch_horse", "name": "Duke", "kind": "horse", "sheet": "animals_exp", "prefix": "horse_brown", "x": 18 * TILE, "y": 5.5 * TILE, "minX": 12 * TILE, "maxX": 19 * TILE, "minY": 4.2 * TILE, "maxY": 7.5 * TILE},
        ],
        "defaultSpawn": {"x": 2 * TILE + 8, "y": 14 * TILE + 8},
    }


def build_forest_zone() -> dict:
    w, h = 40, 28
    vx = new_vx(w, h, 1)
    pav = new_pavement(w, h, 0)

    # South entrance road (tx=18..20, ty=12..27)
    paint_paved_road(vx, pav, 18, 12, 20, 27, 3)
    # West forest road (tx=6..21, ty=13..15)
    paint_paved_road(vx, pav, 6, 13, 21, 15, 3)
    # Old Mine entrance path (tx=6..8, ty=2..14) + mine opening at ty=1
    paint_paved_road(vx, pav, 6, 2, 8, 14, 3)
    paint_vx(vx, 6, 1, 9, 2, 2)
    # Vertical forest stream (water vertices vx=23..24 -> stream tiles tx=22..24)
    paint_vx(vx, 23, 2, 24, 25, 0)
    # East path across bridge (tx=25..34, ty=13..15) + North branch to Stargazer Cottage (tx=30..33, ty=8..13)
    paint_paved_road(vx, pav, 25, 13, 34, 15, 3)
    paint_paved_road(vx, pav, 30, 8, 33, 13, 3)
    # East connector road straight to town_north exit (tx=34..39, ty=12..14)
    paint_paved_road(vx, pav, 34, 12, 39, 14, 3)
    # Pinewood Hot Spring pool (vx=29..34, vy=18..22)
    paint_vx(vx, 29, 18, 34, 22, 0)

    stone = new_stone(w, h)
    for x in range(w):
        stone[0][x] = True
        stone[1][x] = True
    # Carve out Old Mine entrance
    for y in (0, 1):
        for x in (6, 7):
            stone[y][x] = False
    # Ensure East edge exit (39, 12..14) is open
    for y in (12, 13, 14):
        stone[y][w - 1] = False

    bridges = [
        {"tx": tx, "ty": ty, "frame": "bridge-h"}
        for ty in (13, 14)
        for tx in (22, 23, 24)
    ]

    objects: list[dict] = [
        {"sheet": "town_props", "frame": "hotspring-sign", "x": 27 * TILE + 6, "y": 18 * TILE, "sortY": 19.3 * TILE,
         "col": {"x": 27 * TILE + 8, "y": 18 * TILE + 8, "w": 16, "h": 10}, "hotspring": True},
        {"sheet": "structures", "frame": "signpost", "x": 16 * TILE, "y": 23 * TILE + 4, "sortY": 24.5 * TILE,
         "col": {"x": 16 * TILE + 6, "y": 23 * TILE + 10, "w": 12, "h": 10},
         "sign": "South: Back to Wickstead Hollow · NW: Old Mine · East across bridge: Hot Spring & Brindlewick"},
    ]
    add_signpost(
        objects,
        35,
        15.0,
        "East: Brindlewick Craftsman & Scholar Quarter (Blacksmith, Clinic, Library & Woodshop)",
    )

    exits: list[dict] = [
        {"x0": 18, "y0": 27, "x1": 20, "y1": 27, "to": "farm", "spawnX": 19 * TILE + 8, "spawnY": 2 * TILE + 8, "dir": "down"},
        {"x0": 6, "y0": 1, "x1": 7, "y1": 1, "to": "mine", "spawnX": 12 * TILE + 8, "spawnY": 3 * TILE + 10, "dir": "up"},
        {"x0": 39, "y0": 12, "x1": 39, "y1": 14, "to": "town_north", "spawnX": 2 * TILE + 8, "spawnY": 13 * TILE + 8, "dir": "right"},
    ]

    place_building(objects, exits, "cottage-stargazer", 29, 4, 5, 5, 31, 8, "int_stargazer", 8, 11, y_offset=8)

    for frame, tx, ty in [
        ("tree-pine-lg", 1.5, 3.0),
        ("tree-oak-lg", 10.5, 3.0),
        ("tree-pine-lg", 15.5, 3.0),
        ("tree-apple-lg", 1.5, 16.5),
        ("tree-oak-lg", 8.0, 19.5),
        ("tree-pine-lg", 13.0, 21.0),
        ("tree-pine-lg", 25.0, 3.5),
        ("tree-apple-lg", 35.5, 7.0),
        ("tree-pine-lg", 24.5, 22.5),
        ("tree-pine-lg", 35.5, 22.0),
    ]:
        add_tall_tree(objects, frame, tx, ty)

    return {
        "id": "forest",
        "name": "Pinewood Forest",
        "width": w,
        "height": h,
        "vx": vx,
        "pavement": pav,
        "stone": stone,
        "bridges": bridges,
        "fieldBounds": None,
        "objects": objects,
        "exits": exits,
        "npcs": [],
        "animals": [],
        "defaultSpawn": {"x": 19 * TILE + 8, "y": 24 * TILE + 8},
    }


def build_harbor_zone() -> dict:
    w, h = 40, 28
    vx = new_vx(w, h, 1)
    pav = new_pavement(w, h, 0)

    # North road from Farm (tx=18..20, ty=0..12)
    paint_paved_road(vx, pav, 18, 0, 20, 12, 1)
    # Cobbled Seafront Promenade (ty=11..16, tx=3..36)
    paint_paved_road(vx, pav, 3, 11, 36, 16, 1)
    # Southern Harbor Ocean (water vertices vy=18..28, x=0..40)
    paint_vx(vx, 0, 18, 40, 28, 0)

    stone = new_stone(w, h)
    for x in range(w):
        if not (18 <= x <= 20):
            stone[0][x] = True

    # Two fishing piers extending from promenade into ocean
    bridges = [
        {"tx": px, "ty": py, "frame": "bridge-v"}
        for px in (10, 11, 26, 27)
        for py in range(17, 25)
    ]

    objects: list[dict] = []
    exits: list[dict] = [
        {"x0": 18, "y0": 0, "x1": 20, "y1": 0, "to": "farm", "spawnX": 19 * TILE + 8, "spawnY": 29 * TILE + 8, "dir": "up"},
    ]

    place_building(objects, exits, "boathouse", 5, 6, 6, 5, 8, 10, "int_boathouse", 8, 11)
    place_building(objects, exits, "cottage-garrick", 29, 6, 5, 5, 31, 10, "int_garrick", 8, 11, y_offset=8)

    # Harbor tall lamps, park benches, crates & signpost
    for lx, ly in [(9, 15), (25, 15), (16, 11), (22, 11)]:
        add_tall_lamp(objects, lx, ly)

    for bx, by in [(14, 13), (23, 13)]:
        add_bench(objects, bx, by)

    objects.extend([
        {"sheet": "town_props", "frame": "crate-fish", "x": 12 * TILE, "y": 15 * TILE, "sortY": 16.5 * TILE,
         "col": {"x": 12 * TILE + 3, "y": 15 * TILE + 4, "w": 18, "h": 12}},
        {"sheet": "town_props", "frame": "crate-fish", "x": 28 * TILE, "y": 15 * TILE, "sortY": 16.5 * TILE,
         "col": {"x": 28 * TILE + 3, "y": 15 * TILE + 4, "w": 18, "h": 12}},
        {"sheet": "props_exp", "frame": "crate-produce", "x": 11 * TILE, "y": 10 * TILE, "sortY": 11 * TILE,
         "col": {"x": 11 * TILE + 1, "y": 10 * TILE + 4, "w": 14, "h": 12}},
        {"sheet": "structures", "frame": "signpost", "x": 16 * TILE, "y": 2 * TILE, "sortY": 3.5 * TILE,
         "col": {"x": 16 * TILE + 6, "y": 2 * TILE + 6, "w": 12, "h": 10},
         "sign": "North: Back to Wickstead Hollow · South Piers: Ocean Fishing"},
    ])

    for frame, tx, ty in [
        ("tree-oak-lg", 1.0, 2.0),
        ("tree-apple-lg", 12.0, 2.0),
        ("tree-pine-lg", 23.0, 2.0),
        ("tree-oak-lg", 35.0, 2.0),
    ]:
        add_tall_tree(objects, frame, tx, ty)

    return {
        "id": "harbor",
        "name": "Breezy Harbor Town",
        "width": w,
        "height": h,
        "vx": vx,
        "pavement": pav,
        "stone": stone,
        "bridges": bridges,
        "fieldBounds": None,
        "objects": objects,
        "exits": exits,
        "npcs": [
            {"id": "finn", "name": "Captain Finn", "sheet": "town_npcs", "prefix": "finn", "x": 12 * TILE + 4, "y": 16.2 * TILE, "patrol": False},
        ],
        "animals": [],
        "defaultSpawn": {"x": 19 * TILE + 8, "y": 3 * TILE + 8},
    }


def is_tile_walkable(zone: dict, tx: int, ty: int) -> bool:
    w = zone["width"]
    h = zone["height"]
    if tx < 0 or ty < 0 or tx >= w or ty >= h:
        return False
    if zone["stone"][ty][tx]:
        return False
    for ex in zone["exits"]:
        if ex["x0"] <= tx <= ex["x1"] and ex["y0"] <= ty <= ex["y1"]:
            return True
    bridge_set = {(b["tx"], b["ty"]) for b in zone["bridges"]}
    if (tx, ty) in bridge_set:
        return True
    vx = zone["vx"]
    if vx[ty][tx] == 0 and vx[ty][tx + 1] == 0 and vx[ty + 1][tx] == 0 and vx[ty + 1][tx + 1] == 0:
        return False
    cx, cy = tx * TILE + 8, ty * TILE + 8
    for o in zone["objects"]:
        c = o.get("col")
        if c and c["x"] <= cx <= c["x"] + c["w"] and c["y"] <= cy <= c["y"] + c["h"]:
            return False
    return True


def verify_zone_bfs(zone: dict) -> None:
    sx = int(zone["defaultSpawn"]["x"] // TILE)
    sy = int(zone["defaultSpawn"]["y"] // TILE)
    assert is_tile_walkable(zone, sx, sy), f"{zone['id']}: defaultSpawn ({sx},{sy}) blocked!"
    seen = {(sx, sy)}
    q = deque([(sx, sy)])
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if (nx, ny) not in seen and is_tile_walkable(zone, nx, ny):
                seen.add((nx, ny))
                q.append((nx, ny))
    for ex in zone["exits"]:
        reachable = any(
            (tx, ty) in seen
            for ty in range(ex["y0"], ex["y1"] + 1)
            for tx in range(ex["x0"], ex["x1"] + 1)
        )
        assert reachable, f"{zone['id']}: exit to {ex['to']} ({ex['x0']},{ex['y0']}) unreachable from spawn!"
        if ex["to"].startswith("int_"):
            step_ty = ex["y0"] + 1
            assert (ex["x0"], step_ty) in seen, f"{zone['id']}: doorway step ({ex['x0']},{step_ty}) for {ex['to']} unreachable!"
    for b in zone["bridges"]:
        assert (b["tx"], b["ty"]) in seen, f"{zone['id']}: bridge ({b['tx']},{b['ty']}) unreachable!"

    pav = zone.get("pavement")
    if pav:
        for o in zone["objects"]:
            if str(o.get("frame", "")).startswith("town-fence-"):
                fx = int(o["x"] // TILE)
                fy = int(o["y"] // TILE)
                assert pav[fy][fx] == 0, f"{zone['id']}: town-fence at ({fx},{fy}) overlaps paved road!"

    if zone["id"] == "farm":
        assert (28, 13) in seen, "farm: barn pasture interior unreachable!"
        assert (10, 15) in seen, "farm: crop field unreachable!"
        assert (8, 22) in seen, "farm: pigpen interior unreachable!"
        assert (28, 22) in seen, "farm: horse ranch paddock unreachable!"
        assert (35, 24) in seen, "farm: stable doorway step unreachable!"
    if zone["id"] == "town":
        assert (16, 15) in seen, "town: Rose Plaza (16,15) unreachable!"
    if zone["id"] == "town_east":
        assert (16, 6) in seen, "town_east: showcase paddock interior unreachable!"
    print(f"BFS_OK {zone['id']}: {len(seen)} reachable tiles, {len(zone['bridges'])} bridge tiles, {len(zone['exits'])} exits")


def render_preview(
    zone: dict,
    catalog: dict,
    imgs: dict[str, Image.Image],
    exp_catalog: dict | None = None,
) -> Path:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    w = zone["width"]
    h = zone["height"]
    canvas = Image.new("RGBA", (w * TILE, h * TILE), (0, 0, 0, 255))
    vx = zone["vx"]
    pav = zone.get("pavement")
    stone = zone["stone"]
    wang_img = imgs["wang81"]
    stone_img = imgs["stone"]

    pav_colors = {
        1: (162, 158, 152, 165),  # cobblestone avenue
        2: (196, 170, 146, 175),  # Rose Plaza herringbone flagstone
        3: (158, 146, 128, 145),  # garden/courtyard stone stepping path
    }
    pav_overlay = Image.new("RGBA", (w * TILE, h * TILE), (0, 0, 0, 0))
    pav_draw = ImageDraw.Draw(pav_overlay)

    for ty in range(h):
        for tx in range(w):
            w_idx = vx[ty][tx] * 27 + vx[ty][tx + 1] * 9 + vx[ty + 1][tx] * 3 + vx[ty + 1][tx + 1]
            sx, sy = (w_idx % 9) * TILE, (w_idx // 9) * TILE
            tile = wang_img.crop((sx, sy, sx + TILE, sy + TILE))
            canvas.paste(tile, (tx * TILE, ty * TILE), tile)
            if pav and pav[ty][tx] in pav_colors:
                x0, y0 = tx * TILE, ty * TILE
                pav_draw.rectangle([x0, y0, x0 + TILE - 1, y0 + TILE - 1], fill=pav_colors[pav[ty][tx]])
            if stone[ty][tx]:
                def same(x: int, y: int) -> bool:
                    return True if (x < 0 or y < 0 or x >= w or y >= h) else stone[y][x]
                mask = (1 if same(tx, ty - 1) else 0) + (2 if same(tx + 1, ty) else 0) + (4 if same(tx, ty + 1) else 0) + (8 if same(tx - 1, ty) else 0)
                st = stone_img.crop(((mask % 4) * TILE, (mask // 4) * TILE, (mask % 4) * TILE + TILE, (mask // 4) * TILE + TILE))
                canvas.paste(st, (tx * TILE, ty * TILE), st)

    canvas = Image.alpha_composite(canvas, pav_overlay)

    # Draw bridges
    st_meta = catalog["sheets"]["soil_tiles"]["frames"]
    for b in zone["bridges"]:
        f = st_meta[b["frame"]]
        bi = imgs["soil_tiles"].crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))
        canvas.paste(bi, (b["tx"] * TILE, b["ty"] * TILE), bi)

    # Highlight crop field outline on farm
    if zone["fieldBounds"]:
        fb = zone["fieldBounds"]
        draw = ImageDraw.Draw(canvas)
        draw.rectangle([fb["x0"] * TILE, fb["y0"] * TILE, (fb["x1"] + 1) * TILE - 1, (fb["y1"] + 1) * TILE - 1], outline=(230, 210, 120, 255))

    exp_sheets = (exp_catalog or {}).get("sheets", {})

    # Draw Y-sorted objects & NPCs
    drawables = []
    for o in zone["objects"]:
        sheet_key = o.get("sheet", "farmhouse")
        frame_key = o.get("frame", "farmhouse-day")
        im = None
        if sheet_key in catalog["sheets"] and sheet_key in imgs:
            frames = catalog["sheets"][sheet_key].get("frames", {})
            if frame_key in frames:
                f = frames[frame_key]
                im = imgs[sheet_key].crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))
        if im is None and sheet_key in exp_sheets and sheet_key in imgs:
            frames = exp_sheets[sheet_key].get("frames", {})
            lookup = frame_key if frame_key in frames else (f"{frame_key}-a" if f"{frame_key}-a" in frames else None)
            if lookup:
                f = frames[lookup]
                im = imgs[sheet_key].crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))
        if im is None and sheet_key == "fences" and "fences_retro" in imgs:
            fnames = imgs["fences_retro_names"]
            idx = fnames.index(frame_key) if frame_key in fnames else 0
            im = imgs["fences_retro"].crop((idx * 32, 0, (idx + 1) * 32, 32)).resize((16, 16), Image.Resampling.NEAREST)
        if im is None:
            continue
        drawables.append((o["sortY"], int(round(o["x"])), int(round(o["y"])), im))

    for n in zone["npcs"]:
        sheet_meta = catalog["sheets"].get(n["sheet"]) or exp_sheets.get(n["sheet"])
        if not sheet_meta or n["sheet"] not in imgs:
            continue
        f = sheet_meta.get("frames", {}).get(f"{n['prefix']}-down-idle-a")
        if not f:
            continue
        im = imgs[n["sheet"]].crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))
        drawables.append((n["y"], int(round(n["x"] - 12)), int(round(n["y"] - 31)), im))

    drawables.sort(key=lambda d: d[0])
    for _, dx, dy, im in drawables:
        canvas.paste(im, (dx, dy), im)

    out_path = PREVIEW_DIR / f"{zone['id']}.png"
    canvas.save(out_path)
    return out_path


def main() -> None:
    zones = {
        "farm": build_farm_zone(),
        "town": build_town_zone(),
        "town_north": build_town_north_zone(),
        "town_east": build_town_east_zone(),
        "forest": build_forest_zone(),
        "harbor": build_harbor_zone(),
    }
    catalog = json.loads((UNITY_DIR / "catalog.json").read_text(encoding="utf-8"))
    imgs: dict[str, Image.Image] = {
        "wang81": Image.open(UNITY_DIR / "water-grass-dirt-wang81.png").convert("RGBA"),
        "stone": Image.open(UNITY_DIR / "stone-bevel16.png").convert("RGBA"),
    }
    for key, meta in catalog["sheets"].items():
        sheet_path = UNITY_DIR / meta["file"]
        if sheet_path.is_file():
            imgs[key] = Image.open(sheet_path).convert("RGBA")

    exp_catalog: dict = {}
    exp_cat_path = GAME_ASSETS_DIR / "expansion" / "expansion_catalog.json"
    if exp_cat_path.is_file():
        exp_catalog = json.loads(exp_cat_path.read_text(encoding="utf-8"))
        for key, meta in exp_catalog.get("sheets", {}).items():
            sheet_path = exp_cat_path.parent / meta["file"]
            if sheet_path.is_file():
                imgs[key] = Image.open(sheet_path).convert("RGBA")

    retro_cat_path = MT_ROOT.parent / "MineralTown2D_Retro" / "out" / "retro_catalog.json"
    if retro_cat_path.is_file():
        rcat = json.loads(retro_cat_path.read_text(encoding="utf-8"))
        if "fences_retro" in rcat.get("sheets", {}):
            imgs["fences_retro"] = Image.open(retro_cat_path.parent / rcat["sheets"]["fences_retro"]["file"]).convert("RGBA")
            imgs["fences_retro_names"] = rcat["sheets"]["fences_retro"]["names"]

    for z in zones.values():
        verify_zone_bfs(z)
        p = render_preview(z, catalog, imgs, exp_catalog)
        print("PREVIEW", p)

    payload = {"tileSize": TILE, "width": MAP_W, "height": MAP_H, "zones": zones}
    out_json = json.dumps(payload)
    (GAME_ASSETS_DIR / "world_maps.json").write_text(out_json, encoding="utf-8")
    shutil.copy2(GAME_ASSETS_DIR / "world_maps.json", UNITY_DIR / "world_maps.json")
    print("WORLD_MAPS_OK", len(out_json), "bytes")


if __name__ == "__main__":
    main()
