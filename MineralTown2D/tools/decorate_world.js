// Run: node MineralTown2D/tools/decorate_world.js
// Removes empty decorative town fences ("town-fence-*") across all zones while keeping
// purposeful wooden animal-pen fences, and enriches blank grass areas across all 6 zones.

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const WORLD_PATH = path.join(ROOT, "assets", "world_maps.json");
const EXP_CAT_PATH = path.join(ROOT, "assets", "expansion", "expansion_catalog.json");
const CHARS_PATH = path.join(ROOT, "characters.js");

const world = JSON.parse(fs.readFileSync(WORLD_PATH, "utf8"));
const expCat = JSON.parse(fs.readFileSync(EXP_CAT_PATH, "utf8"));
const { CHARACTERS } = require(CHARS_PATH);

const FRAMES = expCat.sheets.props_exp.frames;

// Projected extra NPC schedule spots for the 4 new love interests so decorations never block them.
const EXTRA_NPC_SPOTS = [
  { zone: "town", x: 104, y: 188 },
  { zone: "town", x: 168, y: 204 },
  { zone: "town", x: 168, y: 268 },
  { zone: "forest", x: 136, y: 172 },
  { zone: "forest", x: 264, y: 220 },
  { zone: "town_east", x: 424, y: 188 },
  { zone: "harbor", x: 200, y: 268 },
  { zone: "harbor", x: 280, y: 236 },
];

// Build collision & sortY specs for every props_exp frame we place.
function makeProp(frame, tx, ty, opts = {}) {
  const f = FRAMES[frame];
  if (!f) throw new Error(`Unknown props_exp frame: ${frame}`);
  const x = Math.round(tx * 16 + (opts.ox || 0));
  const y = Math.round(ty * 16 + (opts.oy || 0));

  // Walkable flat ground props render below characters & have no collision box.
  if (frame.startsWith("flower-patch-") || frame === "mushroom-ring") {
    return {
      sheet: "props_exp",
      frame,
      x,
      y,
      sortY: 1,
      col: null,
      decorated: true,
    };
  }

  let col;
  let sortY = y + f.h - 2;

  if (frame.startsWith("tree-")) {
    // Trunk base collision matching existing trees (center bottom)
    col = { x: x + 18, y: y + 48, w: 20, h: 16 };
    sortY = y + 62;
  } else if (frame === "picnic-table") {
    col = { x: x + 3, y: y + 6, w: 34, h: 16 };
  } else if (frame === "market-cart") {
    col = { x: x + 4, y: y + 10, w: 28, h: 14 };
  } else if (frame === "boat-docked") {
    col = { x: x + 3, y: y + 8, w: 34, h: 14 };
  } else if (frame === "bench-lg") {
    col = { x: x + 2, y: y + 6, w: 28, h: 12 };
  } else if (frame === "flower-bed-lg") {
    col = { x: x + 1, y: y + 4, w: 30, h: 12 };
  } else if (frame === "hedge-bush") {
    col = { x: x + 2, y: y + 6, w: 20, h: 12 };
  } else if (frame === "hay-bale") {
    col = { x: x + 2, y: y + 6, w: 20, h: 12 };
  } else if (frame === "fallen-log" || frame === "driftwood-log") {
    col = { x: x + 3, y: y + 5, w: f.w - 6, h: 9 };
  } else if (frame === "stone-lantern") {
    col = { x: x + 2, y: y + 14, w: 12, h: 12 };
  } else if (frame === "birdbath") {
    col = { x: x + 4, y: y + 12, w: 12, h: 10 };
  } else if (frame === "anchor-post") {
    col = { x: x + 4, y: y + 10, w: 8, h: 10 };
  } else if (frame === "chair-outdoor") {
    col = { x: x + 2, y: y + 7, w: 12, h: 10 };
  } else if (frame === "wine-barrel") {
    col = { x: x + 2, y: y + 8, w: 12, h: 10 };
  } else if (frame === "crate-produce") {
    col = { x: x + 2, y: y + 6, w: 16, h: 10 };
  } else if (frame === "lumber-stack") {
    col = { x: x + 2, y: y + 6, w: 28, h: 12 };
  } else if (frame === "grape-trellis") {
    col = { x: x + 2, y: y + 12, w: 28, h: 14 };
  } else {
    col = { x: x + 2, y: y + 4, w: f.w - 4, h: f.h - 6 };
  }

  return {
    sheet: "props_exp",
    frame,
    x,
    y,
    sortY,
    col,
    decorated: true,
  };
}

function rectOverlap(a, b, pad = 0) {
  return (
    a.x < b.x + b.w + pad &&
    a.x + a.w + pad > b.x &&
    a.y < b.y + b.h + pad &&
    a.y + a.h + pad > b.y
  );
}

function tileBlockedForDecor(z, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= z.width || ty >= z.height) return true;
  if (z.stone[ty][tx]) return true;
  const v = z.vx;
  if (v[ty][tx] === 0 && v[ty][tx + 1] === 0 && v[ty + 1][tx] === 0 && v[ty + 1][tx + 1] === 0) return true;
  if (z.pavement && z.pavement[ty] && z.pavement[ty][tx] > 0) return true;
  if ((z.bridges || []).some((b) => Math.abs(b.tx - tx) <= 1 && Math.abs(b.ty - ty) <= 1)) return true;
  if (z.fieldBounds) {
    const fb = z.fieldBounds;
    if (tx >= fb.x0 - 1 && tx <= fb.x1 + 1 && ty >= fb.y0 - 1 && ty <= fb.y1 + 1) return true;
  }
  for (const ex of z.exits || []) {
    if (tx >= ex.x0 - 1 && tx <= ex.x1 + 1 && ty >= ex.y0 - 1 && ty <= ex.y1 + 2) return true;
  }
  return false;
}

function canPlace(z, zid, prop, existing, npcBoxes) {
  const f = FRAMES[prop.frame];
  const box = prop.col || { x: prop.x, y: prop.y, w: f.w, h: f.h };
  const tx0 = Math.floor(box.x / 16);
  const ty0 = Math.floor(box.y / 16);
  const tx1 = Math.floor((box.x + Math.max(1, box.w) - 1) / 16);
  const ty1 = Math.floor((box.y + Math.max(1, box.h) - 1) / 16);

  // For flat flowers / mushrooms, still disallow placing on water, stone, pavement, exits, fieldBounds
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (tileBlockedForDecor(z, tx, ty)) return false;
      // Keep forest hot spring & old mine entrance apron clear
      if (zid === "forest") {
        if (tx >= 26 && tx <= 35 && ty >= 16 && ty <= 23) return false;
        if (tx >= 4 && tx <= 9 && ty >= 0 && ty <= 4) return false;
      }
      // Keep farm shipping bin, well, mailbox, workbench yard clear
      if (zid === "farm" && tx >= 3 && tx <= 14 && ty >= 5 && ty <= 10) return false;
    }
  }

  // Keep animal wander zones clear for solid objects
  if (prop.col) {
    for (const a of z.animals || []) {
      const ab = { x: a.minX - 8, y: a.minY - 8, w: (a.maxX - a.minX) + 16, h: (a.maxY - a.minY) + 16 };
      if (rectOverlap(box, ab)) return false;
    }
  }

  // Keep NPC schedule & patrol tiles clear
  for (const nb of npcBoxes) {
    if (rectOverlap(box, nb, prop.col ? 6 : 0)) return false;
  }

  // Avoid colliding with existing objects or already-placed decorations
  for (const o of existing) {
    const ob = o.col || (() => {
      const of = FRAMES[o.frame];
      return of ? { x: o.x, y: o.y, w: of.w, h: of.h } : { x: o.x, y: o.y, w: 16, h: 16 };
    })();
    if (prop.col && o.col) {
      if (rectOverlap(box, ob, 2)) return false;
    } else if (!prop.col && !o.col) {
      if (rectOverlap(box, ob, 2)) return false;
    } else if (!prop.col && o.col) {
      if (rectOverlap(box, ob, 0)) return false;
    } else if (prop.col && !o.col) {
      if (rectOverlap(box, ob, 0)) return false;
    }
  }

  // Extra check: avoid overlapping building visual doorways (bottom edge of buildings)
  for (const o of existing) {
    if (o.sheet === "buildings_exp" && o.col) {
      const doorApron = { x: o.col.x - 4, y: o.col.y + o.col.h, w: o.col.w + 8, h: 20 };
      if (prop.col && rectOverlap(box, doorApron)) return false;
    }
  }

  return true;
}

// Curated decorations per zone
const PLANS = {
  town: [
    // Median garden beds & market flair where empty fences used to be (rows 11-12)
    makeProp("market-cart", 1.8, 10.7),
    makeProp("hedge-bush", 4.4, 11.2),
    makeProp("flower-bed-lg", 7.8, 11.3),
    makeProp("hedge-bush", 9.9, 11.2),
    makeProp("flower-patch-pink", 4.5, 12.1),
    makeProp("flower-patch-gold", 8.2, 12.1),
    makeProp("hedge-bush", 26.2, 11.2),
    makeProp("flower-bed-lg", 28.0, 11.3),
    makeProp("hedge-bush", 30.2, 11.2),
    makeProp("chair-outdoor", 32.0, 11.3),
    makeProp("chair-outdoor", 33.4, 11.3),
    makeProp("flower-patch-blue", 27.0, 12.1),
    makeProp("flower-patch-pink", 31.8, 12.1),

    // North side yards (beside Grocery, Town Hall, Inn)
    makeProp("flower-patch-pink", 1.5, 5.2),
    makeProp("hedge-bush", 1.3, 6.6),
    makeProp("flower-patch-gold", 10.2, 2.2),
    makeProp("flower-patch-blue", 23.2, 2.2),
    makeProp("tree-apple-lg", 33.4, 1.0),
    makeProp("flower-patch-gold", 26.2, 1.8),
    makeProp("flower-patch-pink", 29.8, 1.8),
    makeProp("wine-barrel", 33.4, 5.2),
    makeProp("crate-produce", 33.4, 7.2),
    makeProp("flower-patch-pink", 34.8, 5.2),

    // SW Rose Orchard Park (rows 16-24, cols 1-11 — huge blank grass!)
    makeProp("tree-apple-lg", 1.2, 15.6),
    makeProp("tree-oak-lg", 8.4, 15.8),
    makeProp("birdbath", 4.4, 16.4),
    makeProp("picnic-table", 5.8, 16.4),
    makeProp("bench-lg", 2.0, 18.8),
    makeProp("hedge-bush", 1.2, 21.8),
    makeProp("hedge-bush", 10.2, 21.8),
    makeProp("flower-patch-pink", 3.0, 17.2),
    makeProp("flower-patch-gold", 8.5, 19.6),
    makeProp("flower-patch-blue", 3.6, 22.8),
    makeProp("flower-patch-pink", 6.8, 22.8),
    makeProp("mushroom-ring", 1.6, 20.4),

    // South plaza grass belt (rows 23-24)
    makeProp("flower-bed-lg", 13.5, 23.2),
    makeProp("hedge-bush", 16.0, 23.1),
    makeProp("flower-bed-lg", 18.0, 23.2),
    makeProp("hedge-bush", 20.5, 23.1),
    makeProp("flower-bed-lg", 22.5, 23.2),
    makeProp("flower-patch-gold", 25.5, 23.4),
    makeProp("flower-patch-pink", 28.0, 23.4),
    makeProp("flower-patch-blue", 31.0, 23.4),
    makeProp("bench-lg", 33.4, 23.1),
    makeProp("flower-patch-gold", 34.4, 17.4),
    makeProp("hedge-bush", 35.0, 19.6),
  ],

  town_north: [
    // North-central Library Reading Garden (rows 2-7, cols 14-23)
    makeProp("tree-oak-lg", 14.5, 1.2),
    makeProp("picnic-table", 18.2, 2.5),
    makeProp("birdbath", 21.5, 2.5),
    makeProp("hedge-bush", 14.5, 5.2),
    makeProp("hedge-bush", 22.0, 5.2),
    makeProp("flower-patch-blue", 16.2, 4.2),
    makeProp("flower-patch-pink", 20.5, 4.5),
    makeProp("flower-patch-gold", 15.2, 6.8),

    // NW Clinic yard & NE Library side yard
    makeProp("stone-lantern", 2.0, 5.4),
    makeProp("flower-patch-blue", 1.8, 2.4),
    makeProp("flower-patch-pink", 8.2, 2.4),
    makeProp("flower-patch-gold", 26.2, 2.4),
    makeProp("hedge-bush", 34.5, 3.0),
    makeProp("flower-patch-blue", 34.2, 6.6),

    // Center-south courtyard (rows 15-19, cols 14-23)
    makeProp("flower-bed-lg", 15.0, 15.2),
    makeProp("flower-bed-lg", 21.0, 15.2),
    makeProp("picnic-table", 17.6, 17.5),
    makeProp("flower-patch-gold", 15.2, 17.8),
    makeProp("flower-patch-pink", 21.4, 17.8),

    // Smithy & Carpenter yards
    makeProp("wine-barrel", 1.8, 16.8),
    makeProp("lumber-stack", 34.2, 16.4),
    makeProp("flower-patch-gold", 1.6, 15.2),
    makeProp("flower-patch-blue", 34.5, 18.2),

    // South greenbelt (rows 22-24)
    makeProp("tree-apple-lg", 3.4, 20.6),
    makeProp("hedge-bush", 1.5, 22.8),
    makeProp("bench-lg", 6.8, 22.8),
    makeProp("flower-patch-pink", 4.5, 23.4),
    makeProp("flower-bed-lg", 15.5, 22.8),
    makeProp("picnic-table", 19.2, 22.6),
    makeProp("birdbath", 23.0, 22.6),
    makeProp("bench-lg", 26.5, 22.8),
    makeProp("flower-bed-lg", 30.0, 22.8),
    makeProp("tree-pine-lg", 33.2, 20.6),
    makeProp("flower-patch-blue", 17.4, 23.2),
    makeProp("flower-patch-gold", 25.0, 23.2),
  ],

  town_east: [
    // Former fence medians (rows 11-12)
    makeProp("hay-bale", 2.2, 11.1),
    makeProp("flower-bed-lg", 4.2, 11.3),
    makeProp("hedge-bush", 6.6, 11.1),
    makeProp("flower-patch-gold", 8.6, 11.5),
    makeProp("hedge-bush", 14.2, 11.1),
    makeProp("flower-bed-lg", 16.2, 11.3),
    makeProp("flower-bed-lg", 19.0, 11.3),
    makeProp("hedge-bush", 21.4, 11.1),
    makeProp("wine-barrel", 25.2, 11.1),
    makeProp("flower-bed-lg", 26.8, 11.3),
    makeProp("wine-barrel", 29.2, 11.1),
    makeProp("hedge-bush", 31.0, 11.1),
    makeProp("flower-patch-pink", 33.2, 11.4),

    // Winery East Vineyard & Ranch yard
    makeProp("grape-trellis", 31.2, 1.5),
    makeProp("grape-trellis", 34.0, 1.5),
    makeProp("wine-barrel", 34.8, 4.4),
    makeProp("flower-patch-gold", 31.5, 5.2),
    makeProp("flower-patch-pink", 1.6, 2.2),
    makeProp("hay-bale", 1.4, 4.2),

    // Cottage gardens (rows 16-21) & South lawn (rows 25-26)
    makeProp("flower-patch-pink", 1.8, 17.5),
    makeProp("birdbath", 14.2, 17.4),
    makeProp("flower-patch-blue", 19.5, 17.4),
    makeProp("lumber-stack", 34.2, 17.4),
    makeProp("flower-patch-gold", 26.4, 17.6),
    makeProp("hedge-bush", 2.0, 25.2),
    makeProp("bench-lg", 4.5, 25.2),
    makeProp("flower-bed-lg", 7.4, 25.3),
    makeProp("picnic-table", 11.2, 25.0),
    makeProp("flower-patch-pink", 14.8, 25.4),
    makeProp("birdbath", 17.2, 25.0),
    makeProp("flower-bed-lg", 19.4, 25.3),
    makeProp("bench-lg", 22.6, 25.2),
    makeProp("hedge-bush", 25.8, 25.2),
    makeProp("picnic-table", 28.6, 25.0),
    makeProp("flower-patch-blue", 32.0, 25.4),
    makeProp("flower-patch-gold", 34.4, 25.4),
  ],

  farm: [
    // NW & North meadow margins
    makeProp("tree-pine-lg", 0.3, 1.8),
    makeProp("flower-patch-pink", 2.5, 3.0),
    makeProp("mushroom-ring", 1.2, 8.6),
    makeProp("flower-patch-gold", 15.2, 3.2),
    makeProp("bench-lg", 14.2, 5.2),
    makeProp("flower-patch-blue", 22.2, 3.0),
    makeProp("hay-bale", 38.4, 4.2),
    makeProp("hay-bale", 40.2, 4.2),
    makeProp("flower-patch-gold", 40.2, 7.6),

    // West woodland edge (cols 0-2, rows 11-26)
    makeProp("fallen-log", 0.4, 12.6),
    makeProp("flower-patch-blue", 1.2, 14.8),
    makeProp("mushroom-ring", 0.8, 19.2),
    makeProp("flower-patch-pink", 1.4, 23.2),
    makeProp("tree-oak-lg", 0.2, 21.8),

    // East pasture margin (cols 38-42, rows 10-25)
    makeProp("tree-apple-lg", 39.2, 9.2),
    makeProp("flower-patch-pink", 38.2, 13.4),
    makeProp("picnic-table", 39.2, 19.4),
    makeProp("flower-patch-gold", 38.0, 22.8),
    makeProp("hay-bale", 41.2, 23.2),

    // South riverbank meadow (rows 28-31)
    makeProp("flower-patch-pink", 1.8, 29.2),
    makeProp("picnic-table", 6.2, 29.0),
    makeProp("flower-patch-blue", 13.4, 29.4),
    makeProp("fallen-log", 14.4, 28.4),
    makeProp("flower-patch-gold", 22.8, 29.2),
    makeProp("bench-lg", 29.2, 29.2),
    makeProp("mushroom-ring", 32.2, 29.8),
    makeProp("flower-patch-pink", 39.4, 29.2),
    makeProp("tree-pine-lg", 40.4, 26.6),
  ],

  forest: [
    // Deep Pinewood Forest grove (keeping mine/spring/cottage/exit paths wide open)
    makeProp("tree-pine-lg", 0.6, 1.8),
    makeProp("tree-pine-lg", 10.5, 1.8),
    makeProp("tree-oak-lg", 15.2, 2.0),
    makeProp("tree-pine-lg", 19.4, 1.8),
    makeProp("tree-pine-lg", 25.0, 2.0),
    makeProp("tree-apple-lg", 35.4, 2.4),
    makeProp("tree-pine-lg", 0.6, 9.6),
    makeProp("tree-oak-lg", 12.2, 8.8),
    makeProp("tree-pine-lg", 19.2, 8.6),
    makeProp("tree-pine-lg", 0.8, 15.4),
    makeProp("tree-oak-lg", 10.6, 17.2),
    makeProp("tree-pine-lg", 1.2, 22.8),
    makeProp("tree-apple-lg", 5.6, 23.2),
    makeProp("tree-pine-lg", 23.6, 22.6),
    makeProp("tree-oak-lg", 34.4, 22.8),
    makeProp("tree-pine-lg", 36.2, 16.4),

    // Forest floor storytelling details
    makeProp("fallen-log", 13.4, 6.2),
    makeProp("mushroom-ring", 16.4, 5.2),
    makeProp("mushroom-ring", 3.6, 12.4),
    makeProp("flower-patch-blue", 10.2, 4.4),
    makeProp("flower-patch-pink", 18.2, 5.8),
    makeProp("stone-lantern", 26.2, 16.2),
    makeProp("stone-lantern", 34.6, 16.2),
    makeProp("stone-lantern", 28.0, 8.0),
    makeProp("birdbath", 35.4, 7.6),
    makeProp("picnic-table", 2.4, 19.2),
    makeProp("fallen-log", 13.8, 20.8),
    makeProp("mushroom-ring", 25.2, 21.4),
    makeProp("flower-patch-blue", 4.6, 21.2),
    makeProp("flower-patch-gold", 15.2, 23.8),
    makeProp("flower-patch-pink", 28.4, 24.4),
    makeProp("bench-lg", 30.8, 24.4),
    makeProp("flower-patch-blue", 35.4, 20.6),
  ],

  harbor: [
    // Huge blank coastal lawns north of the boardwalk (rows 1-10)
    makeProp("tree-oak-lg", 5.8, 1.2),
    makeProp("tree-pine-lg", 10.2, 1.4),
    makeProp("tree-apple-lg", 27.6, 1.4),
    makeProp("tree-oak-lg", 35.4, 2.2),
    makeProp("picnic-table", 2.0, 2.4),
    makeProp("picnic-table", 31.8, 2.4),
    makeProp("bench-lg", 14.2, 2.8),
    makeProp("bench-lg", 23.2, 2.8),
    makeProp("boat-docked", 1.6, 6.8),
    makeProp("driftwood-log", 12.2, 5.2),
    makeProp("driftwood-log", 24.6, 5.4),
    makeProp("wine-barrel", 11.4, 7.6),
    makeProp("wine-barrel", 27.2, 7.6),
    makeProp("flower-patch-blue", 4.4, 4.6),
    makeProp("flower-patch-gold", 8.4, 3.6),
    makeProp("flower-patch-pink", 15.4, 6.2),
    makeProp("flower-patch-blue", 22.8, 6.2),
    makeProp("flower-patch-gold", 35.2, 7.2),
    makeProp("hedge-bush", 1.4, 9.2),
    makeProp("hedge-bush", 36.2, 9.2),

    // Harbor pier bollards / anchor posts
    makeProp("anchor-post", 9.0, 17.2),
    makeProp("anchor-post", 12.0, 17.2),
    makeProp("anchor-post", 25.0, 17.2),
    makeProp("anchor-post", 28.0, 17.2),
  ],
};

let removedFences = 0;
let addedProps = 0;

for (const zid of Object.keys(PLANS)) {
  const z = world.zones[zid];
  const before = z.objects.length;

  // Remove empty town fences & previous decorated pass
  z.objects = z.objects.filter((o) => {
    if (o.decorated) return false;
    if ((o.frame || "").startsWith("town-fence-")) {
      removedFences++;
      return false;
    }
    return true;
  });

  // Gather NPC boxes (all schedules + projected new love interests)
  const npcBoxes = [];
  for (const c of CHARACTERS) {
    for (const s of c.schedule) {
      if (s.zone !== zid) continue;
      const minX = s.patrol ? s.patrol[0] : s.x;
      const maxX = s.patrol ? s.patrol[1] : s.x;
      npcBoxes.push({ x: minX - 10, y: s.y - 16, w: (maxX - minX) + 20, h: 22 });
    }
  }
  for (const s of EXTRA_NPC_SPOTS) {
    if (s.zone === zid) npcBoxes.push({ x: s.x - 10, y: s.y - 16, w: 20, h: 22 });
  }

  let zoneAdded = 0;
  let zoneSkipped = 0;
  for (const candidate of PLANS[zid]) {
    if (canPlace(z, zid, candidate, z.objects, npcBoxes)) {
      z.objects.push(candidate);
      zoneAdded++;
      addedProps++;
    } else {
      zoneSkipped++;
    }
  }

  console.log(
    `${zid.padEnd(11)} before=${before} after=${z.objects.length} (+${zoneAdded} props, skipped=${zoneSkipped})`
  );
}

fs.writeFileSync(WORLD_PATH, JSON.stringify(world, null, 2) + "\n", "utf8");
console.log(`Done! Removed ${removedFences} empty town-fence-* objects, added ${addedProps} scenery objects.`);
