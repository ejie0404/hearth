// Run: node MineralTown2D/tools/polish_world_colliders_and_doors.js
// 1. Trims EVERY solid object collider across all 6 world zones to its base footprint ONLY
//    so the top portion of fountains, trellises, buildings, trees, wells, signs, lamps, etc. is passable.
// 2. Unifies Suncrest Winery and its grape vineyard side-by-side in town_east (no separating fences)
//    and wires the Winery's right-side door directly to the vineyard.
// 3. Adds exterior backyard door exits behind every house/building that has a backyard.
// Syncs both MineralTown2D/assets/world_maps.json and apps/web/public/assets/world_maps.json identically.

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "..");
const LEGACY_MAP_PATH = path.join(ROOT, "MineralTown2D", "assets", "world_maps.json");
const WEB_MAP_PATH = path.join(ROOT, "apps", "web", "public", "assets", "world_maps.json");

const world = JSON.parse(fs.readFileSync(LEGACY_MAP_PATH, "utf8"));
const T = 16;

// --- 1. Unify Suncrest Winery & Vineyard side-by-side in town_east ---
function rebuildWineryAndVineyard(townEast) {
  // Remove old separating fences around Winery/Vineyard (x in [21..36], y in [1..8])
  // plus old grape-trellis & right-side wine barrel blocking the side door
  townEast.objects = townEast.objects.filter((o) => {
    const f = o.frame || "";
    const tx = Math.round(o.x / T);
    const ty = Math.round(o.y / T);
    if (f.startsWith("town-fence-") && tx >= 21 && tx <= 36 && ty >= 1 && ty <= 8) return false;
    if (f === "grape-trellis") return false;
    if (f === "wine-barrel" && tx === 29 && ty === 8) return false;
    return true;
  });

  const makeTownFence = (frame, tx, ty) => ({
    sheet: "props_exp",
    frame,
    x: tx * T,
    y: ty * T,
    sortY: ty * T + 15,
    col: { x: tx * T + 1, y: ty * T + 7, w: 14, h: 8 },
  });

  const makeTrellis = (tx, ty) => ({
    sheet: "props_exp",
    frame: "grape-trellis",
    x: Math.round(tx * T),
    y: Math.round(ty * T),
    sortY: Math.round(ty * T) + 30,
    col: { x: Math.round(tx * T) + 3, y: Math.round(ty * T) + 18, w: 26, h: 12 },
  });

  // Single unified estate fence enclosing BOTH Suncrest Winery (x=22..28) AND its side-by-side Vineyard (x=29..35)
  townEast.objects.push(makeTownFence("town-fence-tl", 21, 1));
  for (let tx = 22; tx <= 35; tx++) townEast.objects.push(makeTownFence("town-fence-h", tx, 1));
  townEast.objects.push(makeTownFence("town-fence-tr", 36, 1));
  for (let ty = 2; ty <= 7; ty++) {
    townEast.objects.push(makeTownFence("town-fence-v", 21, ty));
    townEast.objects.push(makeTownFence("town-fence-v", 36, ty));
  }
  townEast.objects.push(makeTownFence("town-fence-br", 36, 8));
  // Front vineyard fence with a wide open entrance gate (tx=31..32 open)
  townEast.objects.push(makeTownFence("town-fence-h", 30, 8));
  townEast.objects.push(makeTownFence("town-fence-h", 33, 8));
  townEast.objects.push(makeTownFence("town-fence-h", 34, 8));
  townEast.objects.push(makeTownFence("town-fence-h", 35, 8));

  // Lush grape trellis rows sitting directly side-by-side with the Winery's right side
  // (leaving tx=29 open as a clear walkway right outside the Winery's right-side door!)
  townEast.objects.push(
    makeTrellis(30, 3),
    makeTrellis(32, 3),
    makeTrellis(34, 3),
    makeTrellis(30, 5.5),
    makeTrellis(32, 5.5),
    makeTrellis(34, 5.5)
  );
}

rebuildWineryAndVineyard(world.zones.town_east);

// --- 2. Normalize EVERY solid object collider across ALL 6 zones to base footprint ONLY ---
// Top portions (fountain jets/upper basin, roofs, tree canopies, trellis tops, signs, lamps, well roof, etc.)
// are always passable so the player walks cleanly behind them with proper Y-sorting!
const BASE_SPECS = {
  // Grand Fountain (64x64): top 38px water jets & upper tier passable, stone basin base only blocked
  "fountain-grand": { dx: 6, dy: 38, w: 52, h: 22, sortY: 58 },
  // Grape trellis (32x32): upper leafy vine arch passable, lower trellis base solid
  "grape-trellis": { dx: 3, dy: 18, w: 26, h: 12, sortY: 30 },
  // Trees (56x68): canopy passable, trunk base only solid
  "tree-oak-lg": { dx: 20, dy: 52, w: 16, h: 12, sortY: 64 },
  "tree-apple-lg": { dx: 20, dy: 52, w: 16, h: 12, sortY: 64 },
  "tree-pine-lg": { dx: 20, dy: 52, w: 16, h: 12, sortY: 64 },
  // Tall props: upper bodies passable, feet/bases only solid
  "lamp-post-tall": { dx: 6, dy: 36, w: 8, h: 10, sortY: 46 },
  "scarecrow": { dx: 5, dy: 22, w: 10, h: 10, sortY: 32 },
  "well": { dx: 5, dy: 22, w: 22, h: 14, sortY: 35 },
  "signpost": { dx: 7, dy: 14, w: 10, h: 8, sortY: 22 },
  "mailbox": { dx: 6, dy: 14, w: 10, h: 8, sortY: 22 },
  "shipping-bin": { dx: 2, dy: 12, w: 20, h: 10, sortY: 22 },
  "workbench": { dx: 2, dy: 12, w: 20, h: 10, sortY: 22 },
  "poultry-sign": { dx: 4, dy: 12, w: 12, h: 8, sortY: 20 },
  "hotspring-sign": { dx: 4, dy: 14, w: 16, h: 8, sortY: 22 },
  "wine-barrel": { dx: 3, dy: 12, w: 12, h: 8, sortY: 20 },
  "pig-shelter": { dx: 3, dy: 14, w: 30, h: 12, sortY: 26 },
  "pig-trough": { dx: 2, dy: 7, w: 20, h: 8, sortY: 15 },
  "bench-lg": { dx: 2, dy: 10, w: 28, h: 9, sortY: 19 },
  "chair-outdoor": { dx: 2, dy: 9, w: 12, h: 9, sortY: 18 },
  "crate-produce": { dx: 2, dy: 8, w: 16, h: 9, sortY: 17 },
  "crate-fish": { dx: 3, dy: 13, w: 18, h: 9, sortY: 22 },
  "hay-bale-lg": { dx: 2, dy: 8, w: 20, h: 9, sortY: 17 },
  "flower-bed-lg": { dx: 2, dy: 7, w: 28, h: 10, sortY: 17 },
  "lumber-stack": { dx: 2, dy: 9, w: 28, h: 10, sortY: 19 },
  "picnic-table": { dx: 3, dy: 12, w: 34, h: 11, sortY: 23 },
  "market-cart": { dx: 4, dy: 14, w: 28, h: 11, sortY: 25 },
  "boat-docked": { dx: 3, dy: 12, w: 34, h: 11, sortY: 23 },
  "hedge-bush": { dx: 2, dy: 8, w: 20, h: 9, sortY: 17 },
  "stone-lantern": { dx: 3, dy: 17, w: 10, h: 9, sortY: 26 },
  "birdbath": { dx: 4, dy: 14, w: 12, h: 8, sortY: 22 },
  "anchor-post": { dx: 4, dy: 12, w: 8, h: 8, sortY: 20 },

  // Town decorative fences (16x16): top half passable, bottom rail base solid
  "town-fence-h": { dx: 1, dy: 7, w: 14, h: 8, sortY: 15 },
  "town-fence-v": { dx: 3, dy: 4, w: 10, h: 11, sortY: 15 },
  "town-fence-tl": { dx: 1, dy: 7, w: 14, h: 8, sortY: 15 },
  "town-fence-tr": { dx: 1, dy: 7, w: 14, h: 8, sortY: 15 },
  "town-fence-bl": { dx: 1, dy: 7, w: 14, h: 8, sortY: 15 },
  "town-fence-br": { dx: 1, dy: 7, w: 14, h: 8, sortY: 15 },
  "town-fence-post": { dx: 3, dy: 7, w: 10, h: 8, sortY: 15 },

  // Buildings: roof overhang passable so player can walk cleanly behind roofs & into backyards;
  // full lower wall footprint remains solid!
  "farmhouse": { dx: 2, dy: 36, w: 92, h: 42, sortY: 78 },
  "barn": { dx: 2, dy: 36, w: 92, h: 42, sortY: 78 },
  "carpenter": { dx: 2, dy: 36, w: 92, h: 42, sortY: 78 },
  "boathouse": { dx: 2, dy: 36, w: 92, h: 42, sortY: 78 },
  "coop": { dx: 2, dy: 28, w: 76, h: 34, sortY: 62 },
  "stable": { dx: 2, dy: 28, w: 76, h: 34, sortY: 62 },
  "smithy": { dx: 2, dy: 40, w: 92, h: 42, sortY: 82 },
  "clinic": { dx: 2, dy: 50, w: 92, h: 48, sortY: 98 },
  "poultry": { dx: 2, dy: 50, w: 108, h: 48, sortY: 98 },
  "winery": { dx: 2, dy: 50, w: 108, h: 48, sortY: 98 },
  "grocery": { dx: 2, dy: 54, w: 92, h: 48, sortY: 102 },
  "library": { dx: 2, dy: 54, w: 92, h: 48, sortY: 102 },
  "bakery": { dx: 2, dy: 54, w: 92, h: 48, sortY: 102 },
  "inn": { dx: 2, dy: 54, w: 108, h: 48, sortY: 102 },
  "townhall": { dx: 2, dy: 60, w: 124, h: 54, sortY: 114 },
  "cottage-elders": { dx: 2, dy: 30, w: 76, h: 40, sortY: 70 },
  "cottage-willow": { dx: 2, dy: 30, w: 76, h: 40, sortY: 70 },
  "cottage-craftsmen": { dx: 2, dy: 30, w: 76, h: 40, sortY: 70 },
  "cottage-stargazer": { dx: 2, dy: 30, w: 76, h: 40, sortY: 70 },
  "cottage-garrick": { dx: 2, dy: 30, w: 76, h: 40, sortY: 70 },
};

let adjustedCount = 0;
for (const z of Object.values(world.zones)) {
  for (const o of z.objects || []) {
    if (!o.col) continue;
    const key = o.frame || o.kind;
    const spec = BASE_SPECS[key];
    if (spec) {
      o.col = {
        x: Math.round(o.x + spec.dx),
        y: Math.round(o.y + spec.dy),
        w: spec.w,
        h: spec.h,
      };
      o.sortY = Math.round((o.y + spec.sortY) * 10) / 10;
      adjustedCount++;
    }
  }
}

// --- 3. Add exterior Back-Door exits (for houses with backyards) + Winery Right-Side Door ---
function upsertExit(zone, exitObj) {
  zone.exits = (zone.exits || []).filter(
    (e) => !(e.x0 === exitObj.x0 && e.y0 === exitObj.y0 && e.to === exitObj.to)
  );
  zone.exits.push(exitObj);
}

// Farm: Farmhouse back door (spawns inside at north-wall back door; houseTiers adjusts spawnX by tier)
upsertExit(world.zones.farm, {
  x0: 7, y0: 5, x1: 7, y1: 5,
  to: "int_farmhouse",
  spawnX: 6 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});

// Town: Grocery, Inn, Bakery back doors
upsertExit(world.zones.town, {
  x0: 6, y0: 5, x1: 6, y1: 5,
  to: "int_grocery",
  spawnX: 9 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});
upsertExit(world.zones.town, {
  x0: 29, y0: 5, x1: 29, y1: 5,
  to: "int_inn",
  spawnX: 10 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});
upsertExit(world.zones.town, {
  x0: 29, y0: 18, x1: 29, y1: 18,
  to: "int_bakery",
  spawnX: 9 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});

// Town North: Clinic, Library, Smithy, Carpenter back doors
upsertExit(world.zones.town_north, {
  x0: 7, y0: 5, x1: 7, y1: 5,
  to: "int_clinic",
  spawnX: 9 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});
upsertExit(world.zones.town_north, {
  x0: 30, y0: 5, x1: 30, y1: 5,
  to: "int_library",
  spawnX: 8 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});
upsertExit(world.zones.town_north, {
  x0: 7, y0: 17, x1: 7, y1: 17,
  to: "int_smithy",
  spawnX: 9 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});
upsertExit(world.zones.town_north, {
  x0: 30, y0: 17, x1: 30, y1: 17,
  to: "int_carpenter",
  spawnX: 9 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});

// Town East: Winery RIGHT-SIDE Vineyard Door + Poultry & 3 Cottages back doors
upsertExit(world.zones.town_east, {
  x0: 28, y0: 7, x1: 28, y1: 7,
  to: "int_winery",
  spawnX: 18 * T + 8,
  spawnY: 7 * T + 8,
  dir: "left",
  isSideDoor: true,
});
upsertExit(world.zones.town_east, {
  x0: 6, y0: 5, x1: 6, y1: 5,
  to: "int_poultry",
  spawnX: 9 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});
upsertExit(world.zones.town_east, {
  x0: 6, y0: 19, x1: 6, y1: 19,
  to: "int_elders",
  spawnX: 9 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});
upsertExit(world.zones.town_east, {
  x0: 18, y0: 19, x1: 18, y1: 19,
  to: "int_willow",
  spawnX: 9 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});
upsertExit(world.zones.town_east, {
  x0: 30, y0: 19, x1: 30, y1: 19,
  to: "int_craftsmen",
  spawnX: 9 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});

// Forest: Stargazer Cottage back door
upsertExit(world.zones.forest, {
  x0: 31, y0: 6, x1: 31, y1: 6,
  to: "int_stargazer",
  spawnX: 7 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});

// Harbor: Boathouse & Garrick's Cottage back doors
upsertExit(world.zones.harbor, {
  x0: 8, y0: 8, x1: 8, y1: 8,
  to: "int_boathouse",
  spawnX: 7 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});
upsertExit(world.zones.harbor, {
  x0: 31, y0: 8, x1: 31, y1: 8,
  to: "int_garrick",
  spawnX: 6 * T + 8,
  spawnY: 2 * T + 8,
  dir: "down",
  isBackDoor: true,
});

const serialized = JSON.stringify(world);
fs.writeFileSync(LEGACY_MAP_PATH, serialized, "utf8");
fs.writeFileSync(WEB_MAP_PATH, serialized, "utf8");
console.log(`Polished ${adjustedCount} object colliders to base-only, unified Winery & Vineyard, and added all backyard/side doors!`);
