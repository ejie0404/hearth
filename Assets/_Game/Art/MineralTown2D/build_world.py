"""Build the 4-zone Harvest Moon world maps, run BFS reachability, and render overview previews."""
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

MAP_W = 34
MAP_H = 24
TILE = 16


def new_vx(fill: int = 1) -> list[list[int]]:
    return [[fill for _ in range(MAP_W + 1)] for _ in range(MAP_H + 1)]


def paint_vx(vx: list[list[int]], x0: int, y0: int, x1: int, y1: int, val: int) -> None:
    for y in range(max(0, y0), min(MAP_H + 1, y1 + 1)):
        for x in range(max(0, x0), min(MAP_W + 1, x1 + 1)):
            vx[y][x] = val


def new_stone() -> list[list[bool]]:
    return [[False for _ in range(MAP_W)] for _ in range(MAP_H)]


def build_farm_zone() -> dict:
    vx = new_vx(1)
    # North pass road from forest exit (x: 13..15) down to main courtyard avenue
    paint_vx(vx, 13, 0, 16, 9, 2)
    # Farmhouse courtyard (left) + main cross avenue + Barn yard (right)
    paint_vx(vx, 2, 6, 9, 8, 2)     # Farmhouse yard (y=6..8)
    paint_vx(vx, 8, 7, 26, 9, 2)    # Clean horizontal farm avenue (ty=7..8)
    paint_vx(vx, 20, 6, 27, 8, 2)   # Barn front yard
    # Vertical lane east of fertile 12x6 field (tx=4..15, ty=10..15)
    paint_vx(vx, 16, 9, 18, 18, 2)
    # East village road heading straight to Mineral Town Square (exit ty=15..17)
    paint_vx(vx, 18, 15, 34, 18, 2)
    # South path from field/lane down to connected creek bridge (tx=13..15)
    paint_vx(vx, 13, 16, 16, 18, 2)
    # Southern creek (water vertices vy=19..20 -> shoreline tiles ty=18..20)
    paint_vx(vx, 1, 19, 32, 20, 0)
    # South bank road flush with bridge bottom (vy=21..24)
    paint_vx(vx, 13, 21, 16, 24, 2)

    stone = new_stone()
    for x in range(MAP_W):
        if not (13 <= x <= 15):
            stone[0][x] = True
            if x < 12 or x > 16:
                stone[1][x] = True

    bridges = [
        {"tx": tx, "ty": ty, "frame": "bridge-v"}
        for ty in (18, 19, 20)
        for tx in (13, 14, 15)
    ]

    objects = [
        # Farmhouse & yard (nw)
        {"kind": "farmhouse", "x": 3 * TILE, "y": 2 * TILE + 8, "sortY": 6.5 * TILE,
         "col": {"x": 3 * TILE + 6, "y": 3 * TILE + 12, "w": 52, "h": 44}},
        {"sheet": "structures", "frame": "mailbox", "x": 2 * TILE - 4, "y": 5 * TILE, "sortY": 6.5 * TILE,
         "col": {"x": 2 * TILE + 2, "y": 5 * TILE + 6, "w": 12, "h": 12}},
        {"sheet": "structures", "frame": "shipping-bin", "x": 8 * TILE - 4, "y": 4.8 * TILE, "sortY": 6.3 * TILE,
         "col": {"x": 8 * TILE, "y": 5.3 * TILE, "w": 18, "h": 14}},
        # Stone well beside crop field
        {"sheet": "structures", "frame": "well", "x": 16 * TILE, "y": 10 * TILE, "sortY": 11.5 * TILE,
         "col": {"x": 16 * TILE + 3, "y": 10 * TILE + 8, "w": 18, "h": 14}},
        # Barn & tidy fenced pasture (ne, gate at tx=23..24, ty=14)
        {"sheet": "barn", "frame": "barn", "x": 22 * TILE, "y": 2 * TILE + 8, "sortY": 6.5 * TILE,
         "col": {"x": 22 * TILE + 6, "y": 3 * TILE + 12, "w": 52, "h": 44}},
        # Signposts at exits
        {"sheet": "structures", "frame": "signpost", "x": 11 * TILE, "y": 2 * TILE + 4, "sortY": 3.5 * TILE,
         "col": {"x": 11 * TILE + 6, "y": 2 * TILE + 10, "w": 12, "h": 10}, "sign": "North: Pinewood Forest & Mineral Hot Spring"},
        {"sheet": "structures", "frame": "signpost", "x": 31 * TILE, "y": 13 * TILE + 4, "sortY": 14.5 * TILE,
         "col": {"x": 31 * TILE + 6, "y": 13 * TILE + 10, "w": 12, "h": 10}, "sign": "East: Mineral Town Square (Shops, Inn & Blacksmith)"},
        {"sheet": "structures", "frame": "signpost", "x": 11 * TILE, "y": 16 * TILE + 4, "sortY": 17.5 * TILE,
         "col": {"x": 11 * TILE + 6, "y": 16 * TILE + 10, "w": 12, "h": 10}, "sign": "South: Breezy Harbor Town & Fishing Piers"},
    ]

    # Pasture fences (tile-aligned 16px modular cedar ranch enclosure with open 2-tile gate at tx=23..24, ty=14)
    fence_placements = [
        (20, 8, "fence-cap-top", {"x": 20 * TILE + 5, "y": 8 * TILE + 6, "w": 6, "h": 10}),
        (28, 8, "fence-cap-top", {"x": 28 * TILE + 5, "y": 8 * TILE + 6, "w": 6, "h": 10}),
    ]
    for ty in range(9, 14):
        fence_placements.append((20, ty, "fence-v", {"x": 20 * TILE + 5, "y": ty * TILE, "w": 6, "h": 16}))
        fence_placements.append((28, ty, "fence-v", {"x": 28 * TILE + 5, "y": ty * TILE, "w": 6, "h": 16}))
    fence_placements.extend([
        (20, 14, "fence-corner-bl", {"x": 20 * TILE + 5, "y": 14 * TILE + 2, "w": 11, "h": 12}),
        (21, 14, "fence-h", {"x": 21 * TILE, "y": 14 * TILE + 4, "w": 16, "h": 10}),
        (22, 14, "fence-gate-l", {"x": 22 * TILE, "y": 14 * TILE + 2, "w": 13, "h": 12}),
        (25, 14, "fence-gate-r", {"x": 25 * TILE + 3, "y": 14 * TILE + 2, "w": 13, "h": 12}),
        (26, 14, "fence-h", {"x": 26 * TILE, "y": 14 * TILE + 4, "w": 16, "h": 10}),
        (27, 14, "fence-h", {"x": 27 * TILE, "y": 14 * TILE + 4, "w": 16, "h": 10}),
        (28, 14, "fence-corner-br", {"x": 28 * TILE, "y": 14 * TILE + 2, "w": 11, "h": 12}),
    ])
    for fx, fy, fframe, fcol in fence_placements:
        objects.append({
            "sheet": "fences",
            "frame": fframe,
            "x": fx * TILE,
            "y": fy * TILE,
            "sortY": (fy + 1) * TILE - 1,
            "col": fcol,
        })

    # Framing trees (kept strictly clear of roads, exits, field, and pasture)
    for frame, tx, ty in [
        ("tree-oak", 0.4, 2.0), ("tree-apple", 0.4, 7.5), ("tree-oak", 0.4, 13.0),
        ("tree-pine", 8.5, 0.8), ("tree-pine", 17.5, 0.8), ("tree-pine", 28.0, 0.8),
        ("tree-apple", 30.2, 3.0), ("tree-oak", 30.2, 8.5),
        ("tree-oak", 2.5, 20.5), ("tree-apple", 29.0, 20.5),
    ]:
        objects.append({
            "sheet": "trees", "frame": frame,
            "x": tx * TILE, "y": ty * TILE, "sortY": ty * TILE + 46,
            "col": {"x": tx * TILE + 12, "y": ty * TILE + 34, "w": 16, "h": 12},
        })

    exits = [
        {"x0": 13, "y0": 0, "x1": 15, "y1": 0, "to": "forest", "spawnX": 14.5 * TILE, "spawnY": 21.5 * TILE, "dir": "up"},
        {"x0": 33, "y0": 15, "x1": 33, "y1": 17, "to": "town", "spawnX": 2.2 * TILE, "spawnY": 12.5 * TILE, "dir": "right"},
        {"x0": 13, "y0": 23, "x1": 15, "y1": 23, "to": "harbor", "spawnX": 14.5 * TILE, "spawnY": 2.2 * TILE, "dir": "down"},
    ]

    return {
        "id": "farm",
        "name": "Mineral Valley Farm",
        "vx": vx,
        "stone": stone,
        "bridges": bridges,
        "fieldBounds": {"x0": 4, "y0": 10, "x1": 15, "y1": 15},
        "objects": objects,
        "exits": exits,
        "npcs": [],
        "animals": [
            {"id": "daisy", "name": "Daisy", "kind": "cow", "sheet": "cow_white", "x": 22 * TILE, "y": 10.5 * TILE, "minX": 21 * TILE, "maxX": 26.5 * TILE, "minY": 9.5 * TILE, "maxY": 12.5 * TILE},
            {"id": "maple", "name": "Maple", "kind": "cow", "sheet": "cow_brown", "x": 26 * TILE, "y": 11.5 * TILE, "minX": 21 * TILE, "maxX": 26.5 * TILE, "minY": 9.5 * TILE, "maxY": 12.5 * TILE},
            {"id": "pip", "name": "Pip", "kind": "chicken", "sheet": "chicken_white", "x": 21.5 * TILE, "y": 9.5 * TILE, "minX": 21 * TILE, "maxX": 26.5 * TILE, "minY": 9 * TILE, "maxY": 12.8 * TILE},
            {"id": "clover", "name": "Clover", "kind": "chicken", "sheet": "chicken_brown", "x": 24 * TILE, "y": 12 * TILE, "minX": 21 * TILE, "maxX": 26.5 * TILE, "minY": 9 * TILE, "maxY": 12.8 * TILE},
            {"id": "ginger", "name": "Ginger", "kind": "chicken", "sheet": "chicken_white", "x": 25.5 * TILE, "y": 10 * TILE, "minX": 21 * TILE, "maxX": 26.5 * TILE, "minY": 9 * TILE, "maxY": 12.8 * TILE},
        ],
        "defaultSpawn": {"x": 5 * TILE + 8, "y": 7 * TILE + 8},
    }


def build_town_zone() -> dict:
    vx = new_vx(1)
    # West entry avenue from Farm (ty=11..13) into wide central Mineral Town Plaza
    paint_vx(vx, 0, 11, 8, 14, 2)
    paint_vx(vx, 8, 7, 27, 17, 2)     # Central town square
    paint_vx(vx, 3, 6, 30, 8, 2)      # North shopfront walkway
    paint_vx(vx, 22, 17, 29, 20, 2)   # Southeast cottage path

    stone = new_stone()
    for x in range(MAP_W):
        stone[0][x] = True

    objects = [
        # 4 Town Buildings
        {"sheet": "town_buildings", "frame": "shop-general", "x": 4 * TILE, "y": 2 * TILE, "sortY": 6 * TILE,
         "col": {"x": 4 * TILE + 6, "y": 3 * TILE + 6, "w": 52, "h": 46}},
        {"sheet": "town_buildings", "frame": "smithy", "x": 14 * TILE, "y": 2 * TILE, "sortY": 6 * TILE,
         "col": {"x": 14 * TILE + 6, "y": 3 * TILE + 6, "w": 52, "h": 46}},
        {"sheet": "town_buildings", "frame": "inn", "x": 24 * TILE, "y": 2 * TILE, "sortY": 6 * TILE,
         "col": {"x": 24 * TILE + 6, "y": 3 * TILE + 6, "w": 52, "h": 46}},
        {"sheet": "town_buildings", "frame": "cottage", "x": 24 * TILE, "y": 15 * TILE, "sortY": 19 * TILE,
         "col": {"x": 24 * TILE + 6, "y": 16 * TILE + 6, "w": 52, "h": 46}},
        # Central Fountain & Plaza Props
        {"sheet": "town_props", "frame": "fountain", "x": 16 * TILE + 4, "y": 11 * TILE, "sortY": 12.5 * TILE,
         "col": {"x": 16 * TILE + 6, "y": 11 * TILE + 8, "w": 20, "h": 14}},
        {"sheet": "town_props", "frame": "flower-bed", "x": 12 * TILE, "y": 11 * TILE, "sortY": 12.5 * TILE,
         "col": {"x": 12 * TILE + 3, "y": 11 * TILE + 10, "w": 18, "h": 10}},
        {"sheet": "town_props", "frame": "flower-bed", "x": 20 * TILE + 8, "y": 11 * TILE, "sortY": 12.5 * TILE,
         "col": {"x": 20 * TILE + 11, "y": 11 * TILE + 10, "w": 18, "h": 10}},
        {"sheet": "town_props", "frame": "bench", "x": 16 * TILE + 4, "y": 14 * TILE + 8, "sortY": 16 * TILE,
         "col": {"x": 16 * TILE + 6, "y": 15 * TILE, "w": 18, "h": 10}},
        {"sheet": "town_props", "frame": "lamp-post", "x": 9 * TILE, "y": 9 * TILE, "sortY": 10.5 * TILE,
         "col": {"x": 9 * TILE + 8, "y": 10 * TILE, "w": 8, "h": 8}},
        {"sheet": "town_props", "frame": "lamp-post", "x": 22 * TILE, "y": 9 * TILE, "sortY": 10.5 * TILE,
         "col": {"x": 22 * TILE + 8, "y": 10 * TILE, "w": 8, "h": 8}},
        {"sheet": "structures", "frame": "signpost", "x": 2 * TILE, "y": 9 * TILE + 4, "sortY": 10.5 * TILE,
         "col": {"x": 2 * TILE + 6, "y": 9 * TILE + 10, "w": 12, "h": 10}, "sign": "West: Back to Mineral Valley Farm"},
        # Decorative trees
        {"sheet": "trees", "frame": "tree-apple", "x": 1.0 * TILE, "y": 17.5 * TILE, "sortY": 20.5 * TILE,
         "col": {"x": 1.0 * TILE + 12, "y": 17.5 * TILE + 34, "w": 16, "h": 12}},
        {"sheet": "trees", "frame": "tree-oak", "x": 9.0 * TILE, "y": 18.0 * TILE, "sortY": 21.0 * TILE,
         "col": {"x": 9.0 * TILE + 12, "y": 18.0 * TILE + 34, "w": 16, "h": 12}},
        {"sheet": "trees", "frame": "tree-oak", "x": 30.2 * TILE, "y": 6.0 * TILE, "sortY": 9.0 * TILE,
         "col": {"x": 30.2 * TILE + 12, "y": 6.0 * TILE + 34, "w": 16, "h": 12}},
    ]

    return {
        "id": "town",
        "name": "Mineral Town Square",
        "vx": vx,
        "stone": stone,
        "bridges": [],
        "fieldBounds": None,
        "objects": objects,
        "exits": [
            {"x0": 0, "y0": 11, "x1": 0, "y1": 13, "to": "farm", "spawnX": 31.5 * TILE, "spawnY": 16.5 * TILE, "dir": "left"},
        ],
        "npcs": [
            {"id": "mei", "name": "Mei", "sheet": "npcs", "prefix": "mei", "x": 6 * TILE + 8, "y": 7.4 * TILE, "patrol": False},
            {"id": "bram", "name": "Bram", "sheet": "npcs", "prefix": "bram", "x": 16 * TILE + 8, "y": 7.4 * TILE, "patrol": False},
            {"id": "hana", "name": "Hana", "sheet": "town_npcs", "prefix": "hana", "x": 26 * TILE + 8, "y": 7.4 * TILE, "patrol": False},
            {"id": "mayor", "name": "Mayor Thomas", "sheet": "town_npcs", "prefix": "mayor", "x": 21 * TILE, "y": 18.5 * TILE, "patrol": True, "minX": 17 * TILE, "maxX": 23 * TILE},
        ],
        "animals": [],
        "defaultSpawn": {"x": 3 * TILE, "y": 12 * TILE},
    }


def build_forest_zone() -> dict:
    vx = new_vx(1)
    # South entrance from Farm (tx=13..15)
    paint_vx(vx, 13, 11, 16, 24, 2)
    # West forest path to horizontal bridge
    paint_vx(vx, 6, 11, 18, 13, 2)
    # Vertical forest stream (water vertices vx=19..20 -> stream tiles tx=18..20)
    paint_vx(vx, 19, 2, 20, 22, 0)
    # East path from bridge flush to Mountain Cottage & Hot Spring
    paint_vx(vx, 21, 11, 29, 13, 2)
    paint_vx(vx, 24, 6, 29, 12, 2)
    # Mineral Hot Spring pool (water vertices vx=26..29, vy=15..18 -> tiles tx=25..29, ty=14..18)
    paint_vx(vx, 26, 15, 29, 18, 0)

    stone = new_stone()
    for x in range(MAP_W):
        stone[0][x] = True
        stone[1][x] = True

    bridges = [
        {"tx": tx, "ty": ty, "frame": "bridge-h"}
        for ty in (11, 12)
        for tx in (18, 19, 20)
    ]

    objects = [
        {"sheet": "town_buildings", "frame": "cottage", "x": 25 * TILE, "y": 3 * TILE, "sortY": 7 * TILE,
         "col": {"x": 25 * TILE + 6, "y": 4 * TILE + 6, "w": 52, "h": 46}},
        {"sheet": "town_props", "frame": "hotspring-sign", "x": 23 * TILE + 6, "y": 14 * TILE + 4, "sortY": 15.8 * TILE,
         "col": {"x": 23 * TILE + 8, "y": 14 * TILE + 12, "w": 16, "h": 10}, "hotspring": True},
        {"sheet": "structures", "frame": "signpost", "x": 11 * TILE, "y": 20 * TILE + 4, "sortY": 21.5 * TILE,
         "col": {"x": 11 * TILE + 6, "y": 20 * TILE + 10, "w": 12, "h": 10}, "sign": "South: Back to Mineral Valley Farm · East across bridge: Hot Spring"},
    ]

    for frame, tx, ty in [
        ("tree-pine", 2.0, 3.0), ("tree-oak", 8.0, 3.5), ("tree-pine", 14.0, 3.0),
        ("tree-apple", 3.0, 14.5), ("tree-oak", 7.0, 18.0), ("tree-pine", 21.5, 4.0),
        ("tree-apple", 30.5, 9.0), ("tree-pine", 22.0, 18.5), ("tree-pine", 30.2, 18.5),
    ]:
        objects.append({
            "sheet": "trees", "frame": frame,
            "x": tx * TILE, "y": ty * TILE, "sortY": ty * TILE + 46,
            "col": {"x": tx * TILE + 12, "y": ty * TILE + 34, "w": 16, "h": 12},
        })

    return {
        "id": "forest",
        "name": "Pinewood Forest",
        "vx": vx,
        "stone": stone,
        "bridges": bridges,
        "fieldBounds": None,
        "objects": objects,
        "exits": [
            {"x0": 13, "y0": 23, "x1": 15, "y1": 23, "to": "farm", "spawnX": 14.5 * TILE, "spawnY": 2.2 * TILE, "dir": "down"},
        ],
        "npcs": [],
        "animals": [],
        "defaultSpawn": {"x": 14.5 * TILE, "y": 20 * TILE},
    }


def build_harbor_zone() -> dict:
    vx = new_vx(1)
    # North road from Farm (tx=13..15)
    paint_vx(vx, 13, 0, 16, 11, 2)
    # Harbor promenade running across the seafront (ty=10..14)
    paint_vx(vx, 4, 10, 30, 15, 2)
    # Southern Harbor Ocean (water vertices vy=16..24 -> shoreline tiles ty=15..23)
    paint_vx(vx, 0, 16, 34, 24, 0)

    stone = new_stone()
    for x in range(MAP_W):
        if not (13 <= x <= 15):
            stone[0][x] = True

    # Two connected wooden fishing piers extending from dirt promenade (ty=14) over shore (ty=15) into ocean (ty=16..20)
    bridges = []
    for px in (9, 10, 22, 23):
        for py in range(15, 21):
            bridges.append({"tx": px, "ty": py, "frame": "bridge-v"})

    objects = [
        {"sheet": "town_buildings", "frame": "boathouse", "x": 4 * TILE, "y": 5 * TILE, "sortY": 9 * TILE,
         "col": {"x": 4 * TILE + 6, "y": 6 * TILE + 6, "w": 52, "h": 46}},
        {"sheet": "town_buildings", "frame": "cottage", "x": 25 * TILE, "y": 5 * TILE, "sortY": 9 * TILE,
         "col": {"x": 25 * TILE + 6, "y": 6 * TILE + 6, "w": 52, "h": 46}},
        {"sheet": "town_props", "frame": "crate-fish", "x": 11 * TILE, "y": 11 * TILE + 8, "sortY": 13 * TILE,
         "col": {"x": 11 * TILE + 3, "y": 12 * TILE, "w": 18, "h": 12}},
        {"sheet": "town_props", "frame": "crate-fish", "x": 24 * TILE, "y": 11 * TILE + 8, "sortY": 13 * TILE,
         "col": {"x": 24 * TILE + 3, "y": 12 * TILE, "w": 18, "h": 12}},
        {"sheet": "town_props", "frame": "lamp-post", "x": 8 * TILE - 4, "y": 13 * TILE, "sortY": 14.5 * TILE,
         "col": {"x": 8 * TILE + 4, "y": 14 * TILE, "w": 8, "h": 8}},
        {"sheet": "town_props", "frame": "lamp-post", "x": 21 * TILE - 4, "y": 13 * TILE, "sortY": 14.5 * TILE,
         "col": {"x": 21 * TILE + 4, "y": 14 * TILE, "w": 8, "h": 8}},
        {"sheet": "town_props", "frame": "bench", "x": 16 * TILE, "y": 12 * TILE, "sortY": 13.5 * TILE,
         "col": {"x": 16 * TILE + 3, "y": 12 * TILE + 6, "w": 18, "h": 10}},
        {"sheet": "structures", "frame": "signpost", "x": 11 * TILE, "y": 2 * TILE, "sortY": 3.5 * TILE,
         "col": {"x": 11 * TILE + 6, "y": 2 * TILE + 6, "w": 12, "h": 10}, "sign": "North: Back to Mineral Valley Farm · South Piers: Ocean Fishing"},
        {"sheet": "trees", "frame": "tree-oak", "x": 1.0 * TILE, "y": 2.0 * TILE, "sortY": 5.0 * TILE,
         "col": {"x": 1.0 * TILE + 12, "y": 2.0 * TILE + 34, "w": 16, "h": 12}},
        {"sheet": "trees", "frame": "tree-apple", "x": 30.0 * TILE, "y": 2.0 * TILE, "sortY": 5.0 * TILE,
         "col": {"x": 30.0 * TILE + 12, "y": 2.0 * TILE + 34, "w": 16, "h": 12}},
    ]

    return {
        "id": "harbor",
        "name": "Breezy Harbor Town",
        "vx": vx,
        "stone": stone,
        "bridges": bridges,
        "fieldBounds": None,
        "objects": objects,
        "exits": [
            {"x0": 13, "y0": 0, "x1": 15, "y1": 0, "to": "farm", "spawnX": 14.5 * TILE, "spawnY": 21.5 * TILE, "dir": "up"},
        ],
        "npcs": [
            {"id": "finn", "name": "Captain Finn", "sheet": "town_npcs", "prefix": "finn", "x": 10 * TILE + 4, "y": 14.5 * TILE, "patrol": False},
        ],
        "animals": [],
        "defaultSpawn": {"x": 14.5 * TILE, "y": 3 * TILE},
    }


def is_tile_walkable(zone: dict, tx: int, ty: int) -> bool:
    if tx < 0 or ty < 0 or tx >= MAP_W or ty >= MAP_H:
        return False
    if zone["stone"][ty][tx]:
        return False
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
        assert reachable, f"{zone['id']}: exit to {ex['to']} unreachable from spawn!"
    for b in zone["bridges"]:
        assert (b["tx"], b["ty"]) in seen, f"{zone['id']}: bridge ({b['tx']},{b['ty']}) unreachable!"
    if zone["id"] == "farm":
        # Ensure barn pasture interior (tx=23, ty=11) is reachable through the south gate
        assert (23, 11) in seen, "farm: barn pasture interior unreachable!"
        # Ensure crop field center (tx=8, ty=12) is reachable
        assert (8, 12) in seen, "farm: crop field unreachable!"
    print(f"BFS_OK {zone['id']}: {len(seen)} reachable tiles, {len(zone['bridges'])} bridge tiles, {len(zone['exits'])} exits")


def render_preview(zone: dict, catalog: dict, imgs: dict[str, Image.Image]) -> Path:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    canvas = Image.new("RGBA", (MAP_W * TILE, MAP_H * TILE), (0, 0, 0, 255))
    vx = zone["vx"]
    stone = zone["stone"]
    wang_img = imgs["wang81"]
    stone_img = imgs["stone"]

    for ty in range(MAP_H):
        for tx in range(MAP_W):
            w_idx = vx[ty][tx] * 27 + vx[ty][tx + 1] * 9 + vx[ty + 1][tx] * 3 + vx[ty + 1][tx + 1]
            sx, sy = (w_idx % 9) * TILE, (w_idx // 9) * TILE
            tile = wang_img.crop((sx, sy, sx + TILE, sy + TILE))
            canvas.paste(tile, (tx * TILE, ty * TILE), tile)
            if stone[ty][tx]:
                def same(x: int, y: int) -> bool:
                    return True if (x < 0 or y < 0 or x >= MAP_W or y >= MAP_H) else stone[y][x]
                mask = (1 if same(tx, ty - 1) else 0) + (2 if same(tx + 1, ty) else 0) + (4 if same(tx, ty + 1) else 0) + (8 if same(tx - 1, ty) else 0)
                st = stone_img.crop(((mask % 4) * TILE, (mask // 4) * TILE, (mask % 4) * TILE + TILE, (mask // 4) * TILE + TILE))
                canvas.paste(st, (tx * TILE, ty * TILE), st)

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

    # Draw Y-sorted objects & NPCs
    drawables = []
    for o in zone["objects"]:
        sheet_key = o.get("sheet", "farmhouse")
        frame_key = o.get("frame", "farmhouse-day")
        if sheet_key in catalog["sheets"] and frame_key in catalog["sheets"][sheet_key]["frames"]:
            f = catalog["sheets"][sheet_key]["frames"][frame_key]
            im = imgs[sheet_key].crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))
        elif sheet_key == "fences" and "fences_retro" in imgs:
            fnames = imgs["fences_retro_names"]
            idx = fnames.index(frame_key) if frame_key in fnames else 0
            im = imgs["fences_retro"].crop((idx * 32, 0, (idx + 1) * 32, 32)).resize((16, 16), Image.Resampling.NEAREST)
        else:
            continue
        drawables.append((o["sortY"], int(round(o["x"])), int(round(o["y"])), im))
    for n in zone["npcs"]:
        f = catalog["sheets"][n["sheet"]]["frames"][f"{n['prefix']}-down-idle-a"]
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
        "forest": build_forest_zone(),
        "harbor": build_harbor_zone(),
    }
    catalog = json.loads((UNITY_DIR / "catalog.json").read_text(encoding="utf-8"))
    imgs = {
        "wang81": Image.open(UNITY_DIR / "water-grass-dirt-wang81.png").convert("RGBA"),
        "stone": Image.open(UNITY_DIR / "stone-bevel16.png").convert("RGBA"),
    }
    for key, meta in catalog["sheets"].items():
        imgs[key] = Image.open(UNITY_DIR / meta["file"]).convert("RGBA")
    retro_cat_path = MT_ROOT.parent / "MineralTown2D_Retro" / "out" / "retro_catalog.json"
    if retro_cat_path.is_file():
        rcat = json.loads(retro_cat_path.read_text(encoding="utf-8"))
        if "fences_retro" in rcat.get("sheets", {}):
            imgs["fences_retro"] = Image.open(retro_cat_path.parent / rcat["sheets"]["fences_retro"]["file"]).convert("RGBA")
            imgs["fences_retro_names"] = rcat["sheets"]["fences_retro"]["names"]

    for z in zones.values():
        verify_zone_bfs(z)
        p = render_preview(z, catalog, imgs)
        print("PREVIEW", p)

    payload = {"tileSize": TILE, "width": MAP_W, "height": MAP_H, "zones": zones}
    out_json = json.dumps(payload)
    (GAME_ASSETS_DIR / "world_maps.json").write_text(out_json, encoding="utf-8")
    shutil.copy2(GAME_ASSETS_DIR / "world_maps.json", UNITY_DIR / "world_maps.json")
    print("WORLD_MAPS_OK", len(out_json), "bytes")


if __name__ == "__main__":
    main()
