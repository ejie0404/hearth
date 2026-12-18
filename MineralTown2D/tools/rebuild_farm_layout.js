// Run: node MineralTown2D/tools/rebuild_farm_layout.js
// Applies the FoMT-inspired Wickstead Hollow farm layout with clean dirt pathways,
// swinging ranch gates/doors for the Animal Pasture, Pig Pen, and Horse Ranch,
// and syncs both MineralTown2D/assets/world_maps.json and apps/web/public/assets/world_maps.json.

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "..");
const LEGACY_MAP_PATH = path.join(ROOT, "MineralTown2D", "assets", "world_maps.json");
const WEB_MAP_PATH = path.join(ROOT, "apps", "web", "public", "assets", "world_maps.json");

const world = JSON.parse(fs.readFileSync(LEGACY_MAP_PATH, "utf8"));
const W = 44;
const H = 32;
const T = 16;

// 1. Build vertex terrain grid vx (H+1 x W+1): 0 = water, 1 = grass, 2 = dirt path
const vx = Array.from({ length: H + 1 }, () => Array(W + 1).fill(1));

function paintDirtTiles(x0, y0, x1, y1) {
  for (let y = y0; y <= y1 + 1; y++) {
    for (let x = x0; x <= x1 + 1; x++) {
      if (y >= 0 && y <= H && x >= 0 && x <= W) {
        vx[y][x] = 2;
      }
    }
  }
}

// Main Central North-South Dirt Road (x=18..20)
paintDirtTiles(18, 0, 20, 25);
paintDirtTiles(18, 29, 20, 31);

// Farmhouse front driveway connecting doorway (tx=7, ty=8) to central road
paintDirtTiles(7, 8, 17, 9);

// Main East-West Crossroad (vx rows 18..19 => ~2-tile-wide clean dirt road with crisp grass shoulders)
for (let y = 18; y <= 19; y++) {
  for (let x = 10; x <= W; x++) {
    vx[y][x] = 2;
  }
}

// Pasture Gate dirt pathway arch (connects East-West road north through Pasture Gate at x=30..31, y=16)
paintDirtTiles(30, 16, 31, 17);

// Pig Pen Gate dirt pathway arch (connects East-West road south through Pig Pen Gate at x=10..11, y=20)
// plus interior dirt yard (x=5..13, y=21..24)
paintDirtTiles(10, 19, 11, 20);
paintDirtTiles(5, 21, 13, 24);

// Horse Ranch Gate dirt pathway arch (connects East-West road south through Horse Ranch Gate at x=28..29, y=20)
// plus interior sandy-dirt paddock (x=25..37, y=21..24)
paintDirtTiles(28, 19, 29, 20);
paintDirtTiles(25, 21, 37, 24);

// Sparkling Southern River (rows 27..28 across full width, leaving 1-tile edges)
for (let y = 27; y <= 28; y++) {
  for (let x = 1; x <= W - 2; x++) {
    vx[y][x] = 0;
  }
}

// 2. Clean pavement grid (all 0 on farm so Wang81 dirt paths render smoothly without cobble clutter)
const pavement = Array.from({ length: H }, () => Array(W).fill(0));

// 3. North mossy stone cliff (rows 0..1) with clean opening at x=18..20
const stone = Array.from({ length: H }, () => Array(W).fill(false));
for (let y = 0; y <= 1; y++) {
  for (let x = 0; x < W; x++) {
    if (x < 18 || x > 20) stone[y][x] = true;
  }
}

// 4. Wooden plank river bridge at x=18..20, y=26..28
const bridges = [];
for (let ty = 26; ty <= 28; ty++) {
  for (let tx = 18; tx <= 20; tx++) {
    bridges.push({ tx, ty, frame: "bridge-v" });
  }
}

// Helper for wooden fence pieces (using retro_catalog.json fences_retro frames)
function fence(frame, tx, ty) {
  const x = tx * T;
  const y = ty * T;
  let col;
  if (frame === "fence-h") {
    col = { x, y: y + 4, w: 16, h: 10 };
  } else if (frame === "fence-v") {
    col = { x: x + 5, y, w: 6, h: 16 };
  } else if (frame === "fence-cap-top") {
    col = { x: x + 5, y: y + 6, w: 6, h: 10 };
  } else if (frame === "fence-corner-bl") {
    col = { x: x + 5, y: y + 2, w: 11, h: 12 };
  } else if (frame === "fence-corner-br") {
    col = { x, y: y + 2, w: 11, h: 12 };
  } else if (frame === "fence-gate-l") {
    col = { x, y: y + 2, w: 13, h: 12 };
  } else if (frame === "fence-gate-r") {
    col = { x: x + 3, y: y + 2, w: 13, h: 12 };
  } else {
    throw new Error(`Unknown fence frame: ${frame}`);
  }
  return {
    sheet: "fences",
    frame,
    x,
    y,
    sortY: y + 15,
    col,
  };
}

// Helper for top-left / top-right wooden fence corners matching fences_retro.png
function fenceCornerTop(kind, tx, ty) {
  const x = tx * T;
  const y = ty * T;
  return {
    kind,
    x,
    y,
    sortY: y + 15,
    col:
      kind === "fence-corner-tl"
        ? { x: x + 5, y: y + 4, w: 11, h: 12 }
        : { x, y: y + 4, w: 11, h: 12 },
  };
}

// Helper for clean left/right horizontal fence end posts (no protruding rails or hinges)
function fenceEnd(kind, tx, ty) {
  const x = tx * T;
  const y = ty * T;
  return {
    kind,
    x,
    y,
    sortY: y + 15,
    col:
      kind === "fence-end-l"
        ? { x: x + 4, y: y + 4, w: 12, h: 10 }
        : { x, y: y + 4, w: 12, h: 10 },
  };
}

// Helper for 2-tile-wide swinging wooden ranch door/gate (walkable, auto-opens on approach)
function ranchGate(tx, ty, gateLabel) {
  const x = tx * T;
  const y = ty * T;
  return {
    kind: "ranch-gate",
    gateLabel,
    x,
    y,
    w: 32,
    sortY: y + 15,
    col: null,
  };
}

function tree(frame, x, y) {
  return {
    sheet: "props_exp",
    frame,
    x,
    y,
    sortY: y + 64,
    col: { x: x + 20, y: y + 52, w: 16, h: 12 },
  };
}

function lamp(tx, ty) {
  const x = tx * T;
  const y = ty * T;
  return {
    sheet: "props_exp",
    frame: "lamp-post-tall",
    x,
    y,
    sortY: y + 46,
    col: { x: x + 6, y: y + 36, w: 8, h: 10 },
  };
}

function signpost(x, y, sign) {
  return {
    sheet: "structures",
    frame: "signpost",
    x,
    y,
    sortY: y + 24,
    col: { x: x + 6, y: y + 6, w: 12, h: 10 },
    sign,
  };
}

const objects = [
  // --- Buildings ---
  {
    sheet: "buildings_exp",
    frame: "farmhouse",
    x: 64,
    y: 48,
    sortY: 124.8,
    col: { x: 66, y: 66, w: 92, h: 60 },
  },
  {
    sheet: "buildings_exp",
    frame: "barn",
    x: 384,
    y: 16,
    sortY: 96,
    col: { x: 386, y: 34, w: 92, h: 60 },
  },
  {
    sheet: "buildings_exp",
    frame: "coop",
    x: 512,
    y: 32,
    sortY: 96,
    col: { x: 514, y: 50, w: 76, h: 44 },
  },
  {
    sheet: "buildings_exp",
    frame: "stable",
    x: 528,
    y: 320,
    sortY: 382,
    col: { x: 530, y: 338, w: 76, h: 44 },
  },

  // --- Homestead Courtyard Props ---
  {
    sheet: "structures",
    frame: "mailbox",
    x: 46,
    y: 98,
    sortY: 118,
    col: { x: 48, y: 104, w: 12, h: 12 },
  },
  {
    sheet: "structures",
    frame: "shipping-bin",
    x: 176,
    y: 78,
    sortY: 98,
    col: { x: 176, y: 84, w: 18, h: 14 },
  },
  {
    kind: "workbench",
    x: 208,
    y: 78,
    sortY: 100,
    col: { x: 210, y: 86, w: 22, h: 14 },
  },
  {
    sheet: "props_exp",
    frame: "flower-bed-lg",
    x: 234,
    y: 104,
    sortY: 120,
    col: { x: 236, y: 108, w: 28, h: 12 },
  },

  // --- Central Stone Well & Field Scarecrow ---
  {
    sheet: "structures",
    frame: "well",
    x: 336,
    y: 148,
    sortY: 184,
    col: { x: 339, y: 164, w: 24, h: 18 },
  },
  {
    sheet: "props_exp",
    frame: "scarecrow",
    x: 38,
    y: 196,
    sortY: 226,
    col: { x: 42, y: 214, w: 12, h: 12 },
  },

  // --- Barn & Coop Yard Props (inside pasture) ---
  {
    sheet: "props_exp",
    frame: "hay-bale-lg",
    x: 384,
    y: 100,
    sortY: 117,
    col: { x: 386, y: 106, w: 20, h: 12 },
  },
  {
    sheet: "props_exp",
    frame: "flower-bed-lg",
    x: 480,
    y: 78,
    sortY: 94,
    col: { x: 482, y: 82, w: 28, h: 12 },
  },
  {
    sheet: "props_exp",
    frame: "hay-bale-lg",
    x: 594,
    y: 78,
    sortY: 95,
    col: { x: 596, y: 84, w: 20, h: 12 },
  },

  // --- Pig Pen Interior Props (top-left shelter, trough, mud puddle) ---
  {
    sheet: "props_exp",
    frame: "pig-shelter",
    x: 80,
    y: 326,
    sortY: 352,
    col: { x: 82, y: 334, w: 32, h: 18 },
  },
  {
    sheet: "props_exp",
    frame: "pig-trough",
    x: 122,
    y: 342,
    sortY: 356,
    col: { x: 124, y: 346, w: 20, h: 10 },
  },
  {
    sheet: "props_exp",
    frame: "mud-puddle",
    x: 92,
    y: 368,
    sortY: 374,
    col: null,
  },

  // --- Signposts ---
  signpost(260, 36, "North: Pinewood Forest, Old Mine & Pinewood Hot Spring"),
  signpost(656, 256, "East: Brindlewick Square (Shops, Inn & Rose Plaza)"),
  signpost(344, 466, "South: Breezy Harbor Town & Fishing Piers"),
  signpost(240, 320, "Pigpen: Truffles roots up valuable Forest Truffles here every morning!"),
  signpost(362, 340, "Horse Ranch & Stable — Visit Meadowbrook Ranch in town for horses & pigs!"),

  // --- Lampposts (synced with worldEnhancer.ts smartLamps.farm) ---
  lamp(17, 5),
  lamp(21, 14),
  lamp(17, 19),
  lamp(21, 20),
  lamp(40, 15),

  // --- Riverbank Benches ---
  {
    sheet: "props_exp",
    frame: "bench-lg",
    x: 240,
    y: 396,
    sortY: 414,
    col: { x: 242, y: 402, w: 28, h: 12 },
  },
  {
    sheet: "props_exp",
    frame: "bench-lg",
    x: 344,
    y: 396,
    sortY: 414,
    col: { x: 346, y: 402, w: 28, h: 12 },
  },

  // --- Crop Field Top Decorative Fence (y=11, 3 symmetrical 3-tile segments aligned flush with x=4..16) ---
  fenceEnd("fence-end-l", 4, 11),
  fence("fence-h", 5, 11),
  fenceEnd("fence-end-r", 6, 11),
  fenceEnd("fence-end-l", 9, 11),
  fence("fence-h", 10, 11),
  fenceEnd("fence-end-r", 11, 11),
  fenceEnd("fence-end-l", 14, 11),
  fence("fence-h", 15, 11),
  fenceEnd("fence-end-r", 16, 11),

  // --- Animal Pasture Fence (x=23..39, y=2..16 reaching straight up into the north stone cliff) ---
  ...Array.from({ length: 14 }, (_, i) => fence("fence-v", 23, 2 + i)),
  ...Array.from({ length: 14 }, (_, i) => fence("fence-v", 39, 2 + i)),
  fence("fence-corner-bl", 23, 16),
  fence("fence-h", 24, 16),
  fence("fence-h", 25, 16),
  fence("fence-h", 26, 16),
  fence("fence-h", 27, 16),
  fence("fence-h", 28, 16),
  fence("fence-gate-l", 29, 16),
  ranchGate(30, 16, "Pasture Gate"),
  fence("fence-gate-r", 32, 16),
  fence("fence-h", 33, 16),
  fence("fence-h", 34, 16),
  fence("fence-h", 35, 16),
  fence("fence-h", 36, 16),
  fence("fence-h", 37, 16),
  fence("fence-h", 38, 16),
  fence("fence-corner-br", 39, 16),

  // --- Pig Pen Fence (x=4..14, y=20..25) with North Swinging Ranch Door/Gate at x=10..11 ---
  fenceCornerTop("fence-corner-tl", 4, 20),
  fence("fence-h", 5, 20),
  fence("fence-h", 6, 20),
  fence("fence-h", 7, 20),
  fence("fence-h", 8, 20),
  fence("fence-gate-l", 9, 20),
  ranchGate(10, 20, "Pig Pen Gate"),
  fence("fence-gate-r", 12, 20),
  fence("fence-h", 13, 20),
  fenceCornerTop("fence-corner-tr", 14, 20),
  ...Array.from({ length: 4 }, (_, i) => fence("fence-v", 4, 21 + i)),
  ...Array.from({ length: 4 }, (_, i) => fence("fence-v", 14, 21 + i)),
  fence("fence-corner-bl", 4, 25),
  ...Array.from({ length: 9 }, (_, i) => fence("fence-h", 5 + i, 25)),
  fence("fence-corner-br", 14, 25),

  // --- Horse Ranch Fence (x=24..38, y=20..25) with North Swinging Ranch Door/Gate at x=28..29 ---
  fenceCornerTop("fence-corner-tl", 24, 20),
  fence("fence-h", 25, 20),
  fence("fence-h", 26, 20),
  fence("fence-gate-l", 27, 20),
  ranchGate(28, 20, "Horse Ranch Gate"),
  fence("fence-gate-r", 30, 20),
  fence("fence-h", 31, 20),
  fence("fence-h", 32, 20),
  fenceCornerTop("fence-corner-tr", 38, 22),
  ...Array.from({ length: 4 }, (_, i) => fence("fence-v", 24, 21 + i)),
  fence("fence-v", 38, 23),
  fence("fence-v", 38, 24),
  fence("fence-corner-bl", 24, 25),
  ...Array.from({ length: 13 }, (_, i) => fence("fence-h", 25 + i, 25)),
  fence("fence-corner-br", 38, 25),

  // --- Framing Oak, Apple, and Pine Trees ---
  // West edge
  tree("tree-oak-lg", 3, 40),
  tree("tree-apple-lg", 3, 144),
  tree("tree-pine-lg", 3, 240),
  tree("tree-oak-lg", 3, 336),
  // East edge (keeping y=17..19 completely open for East Town road)
  tree("tree-oak-lg", 636, 34),
  tree("tree-pine-lg", 644, 114),
  tree("tree-pine-lg", 638, 326),
  // South riverbank below the river
  tree("tree-apple-lg", 34, 428),
  tree("tree-apple-lg", 114, 428),
  tree("tree-oak-lg", 196, 428),
  tree("tree-pine-lg", 412, 428),
  tree("tree-pine-lg", 500, 428),
  tree("tree-pine-lg", 588, 428),
];

// 5. Exits (align East exit cleanly with the straight East-West road at y=18..19)
const exits = [
  { x0: 18, y0: 0, x1: 20, y1: 0, to: "forest", spawnX: 312, spawnY: 408, dir: "up" },
  { x0: 43, y0: 17, x1: 43, y1: 19, to: "town", spawnX: 40, spawnY: 232, dir: "right" },
  { x0: 18, y0: 31, x1: 20, y1: 31, to: "harbor", spawnX: 312, spawnY: 40, dir: "down" },
  { x0: 7, y0: 7, x1: 7, y1: 7, to: "int_farmhouse", spawnX: 136, spawnY: 184, dir: "up" },
  { x0: 27, y0: 5, x1: 27, y1: 5, to: "int_barn", spawnX: 136, spawnY: 184, dir: "up" },
  { x0: 34, y0: 5, x1: 34, y1: 5, to: "int_coop", spawnX: 120, spawnY: 168, dir: "up" },
  { x0: 35, y0: 23, x1: 35, y1: 23, to: "int_stable", spawnX: 120, spawnY: 168, dir: "up" },
];

// 6. Animals bounded neatly inside their respective fenced enclosures
const animals = [
  { id: "daisy", name: "Daisy", kind: "cow", sheet: "cow_white", x: 432, y: 172, minX: 396, maxX: 576, minY: 124, maxY: 236 },
  { id: "maple", name: "Maple", kind: "cow", sheet: "cow_brown", x: 504, y: 178, minX: 396, maxX: 576, minY: 124, maxY: 236 },
  { id: "pip", name: "Pip", kind: "chicken", sheet: "chicken_white", x: 548, y: 156, minX: 396, maxX: 596, minY: 124, maxY: 238 },
  { id: "clover", name: "Clover", kind: "chicken", sheet: "chicken_brown", x: 584, y: 166, minX: 396, maxX: 596, minY: 124, maxY: 238 },
  { id: "ginger", name: "Ginger", kind: "chicken", sheet: "chicken_white", x: 568, y: 208, minX: 396, maxX: 596, minY: 124, maxY: 238 },
  { id: "truffles", name: "Truffles", kind: "pig", sheet: "animals_exp", x: 176, y: 372, minX: 112, maxX: 204, minY: 362, maxY: 384 },
  { id: "chestnut", name: "Chestnut", kind: "horse", sheet: "animals_exp", x: 456, y: 364, minX: 408, maxX: 514, minY: 346, maxY: 384 },
];

world.zones.farm = {
  id: "farm",
  name: "Wickstead Hollow",
  width: W,
  height: H,
  vx,
  pavement,
  stone,
  bridges,
  fieldBounds: { x0: 4, y0: 12, x1: 16, y1: 16 },
  objects,
  exits,
  npcs: [],
  animals,
  defaultSpawn: { x: 120, y: 136 },
};

// Keep town -> farm return spawn aligned with the straight East-West road (y=18.5 -> 296)
if (world.zones.town?.exits) {
  for (const ex of world.zones.town.exits) {
    if (ex.to === "farm") {
      ex.spawnX = 664;
      ex.spawnY = 296;
      ex.dir = "left";
    }
  }
}

const serialized = JSON.stringify(world);
fs.writeFileSync(LEGACY_MAP_PATH, serialized, "utf8");
fs.writeFileSync(WEB_MAP_PATH, serialized, "utf8");
console.log("Updated Wickstead Hollow farm layout in both world_maps.json files!");
