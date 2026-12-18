import { HOUSE_TIERS } from "@hearthroot/shared";
import type { LegacyFurniture, LegacyInteriorZone } from "../legacy/globals.js";

const TILE_SRC = 16;

function makeExitsAndSpawn(w: number, h: number, mx: number, backDoorX: number) {
  return {
    exits: [
      {
        x0: mx - 1,
        y0: h - 1,
        x1: mx + 1,
        y1: h - 1,
        to: "farm",
        spawnX: 7 * TILE_SRC + 8,
        spawnY: 8 * TILE_SRC + 8,
        dir: "down",
      },
      {
        x0: backDoorX,
        y0: 1,
        x1: backDoorX,
        y1: 1,
        to: "farm",
        spawnX: 7 * TILE_SRC + 8,
        spawnY: 4 * TILE_SRC + 8,
        dir: "up",
      },
    ],
    defaultSpawn: {
      x: mx * TILE_SRC + 8,
      y: (h - 2) * TILE_SRC + 8,
      dir: "up",
    },
  };
}

export function buildFarmhouseInterior(tierInput: number): LegacyInteriorZone {
  const tier = Math.max(1, Math.min(4, Math.floor(tierInput || 1)));
  const info = HOUSE_TIERS[tier - 1] || HOUSE_TIERS[0];

  if (tier === 1) {
    const w = info.w;
    const h = info.h;
    const mx = 6;
    const { exits, defaultSpawn } = makeExitsAndSpawn(w, h, mx, 3);
    const furniture: LegacyFurniture[] = [
      { kind: "bed-single", tx: 1, ty: 2, w: 2, h: 2, sleep: true, label: "Cot Bed (Sleep / Rest)" },
      { kind: "fireplace", tx: 4, ty: 1, w: 2, h: 2, label: "Small Brick Hearth" },
      { kind: "table", tx: 4, ty: 5, w: 2, h: 1, label: "Wooden Table" },
      { kind: "chair", tx: 3, ty: 5, w: 1, h: 1 },
      { kind: "chair", tx: 6, ty: 5, w: 1, h: 1 },
      { kind: "shelf-goods", tx: 7, ty: 1, w: 2, h: 1, label: "Modest Pantry Shelf" },
      { kind: "rug-red", tx: 4, ty: 4, w: 2, h: 3 },
      { kind: "tv", tx: 1, ty: 5, w: 1, h: 1, label: "Old Radio & Almanac" },
      { kind: "flower-vase", tx: 8, ty: 3, w: 1, h: 1, mirror: true, label: "Wall Mirror & Wildflowers" },
    ];
    return {
      id: "int_farmhouse",
      name: `Farmhouse — ${info.name} (Tier 1)`,
      isInterior: true,
      hasBottomDoor: true,
      residents: "Your Modest Cabin",
      width: w,
      height: h,
      mx,
      floorStyle: "wood-farm",
      wallStyle: "cabin",
      bridges: [],
      fieldBounds: null,
      objects: [],
      npcs: [],
      animals: [],
      exits,
      defaultSpawn,
      furniture,
    };
  }

  if (tier === 2) {
    const w = info.w;
    const h = info.h;
    const mx = 6;
    const { exits, defaultSpawn } = makeExitsAndSpawn(w, h, mx, 7);
    const furniture: LegacyFurniture[] = [
      { kind: "bed-single", tx: 1, ty: 2, w: 2, h: 2, sleep: true, label: "Quilted Timber Bed" },
      { kind: "fireplace", tx: 5, ty: 1, w: 2, h: 2, label: "Warm Stone Hearth" },
      { kind: "kitchen", tx: 8, ty: 1, w: 3, h: 2, label: "Country Kitchen (Unlocked Tier 2!)" },
      { kind: "bookshelf", tx: 3, ty: 1, w: 2, h: 1, label: "Seed Ledger Shelf" },
      { kind: "rug-floral", tx: 4, ty: 4, w: 4, h: 3 },
      { kind: "table", tx: 5, ty: 5, w: 2, h: 1, label: "Cottage Dining Table" },
      { kind: "chair", tx: 4, ty: 5, w: 1, h: 1 },
      { kind: "chair", tx: 7, ty: 5, w: 1, h: 1 },
      { kind: "chair-rock", tx: 2, ty: 5, w: 1, h: 1, label: "Rocking Chair" },
      { kind: "tv", tx: 1, ty: 7, w: 1, h: 1, label: "Weather Radio" },
      { kind: "flower-vase", tx: 11, ty: 4, w: 1, h: 1, mirror: true, label: "Dressing Mirror" },
    ];
    return {
      id: "int_farmhouse",
      name: `Farmhouse — ${info.name} (Tier 2)`,
      isInterior: true,
      hasBottomDoor: true,
      residents: "Cozy Cottage",
      width: w,
      height: h,
      mx,
      floorStyle: "wood-warm",
      wallStyle: "wood",
      bridges: [],
      fieldBounds: null,
      objects: [],
      npcs: [],
      animals: [],
      exits,
      defaultSpawn,
      furniture,
    };
  }

  if (tier === 3) {
    const w = info.w;
    const h = info.h;
    const mx = 8;
    const { exits, defaultSpawn } = makeExitsAndSpawn(w, h, mx, 9);
    const furniture: LegacyFurniture[] = [
      { kind: "bed-double", tx: 1, ty: 2, w: 3, h: 2, sleep: true, label: "Homestead Double Bed" },
      { kind: "bookshelf", tx: 4, ty: 1, w: 2, h: 1, label: "Farmer's Almanac Shelf" },
      { kind: "fireplace", tx: 7, ty: 1, w: 2, h: 2, label: "Homestead Fireplace (+Well-Rested Buff)" },
      { kind: "kitchen", tx: 10, ty: 1, w: 4, h: 2, label: "Full Brick Kitchen" },
      { kind: "rug-floral", tx: 5, ty: 5, w: 5, h: 3 },
      { kind: "table", tx: 6, ty: 6, w: 3, h: 1, label: "Oak Dining Table" },
      { kind: "chair", tx: 5, ty: 6, w: 1, h: 1 },
      { kind: "chair", tx: 9, ty: 6, w: 1, h: 1 },
      { kind: "desk", tx: 1, ty: 6, w: 2, h: 1, label: "Ledger Desk" },
      { kind: "armchair", tx: 12, ty: 5, w: 1, h: 1 },
      { kind: "tv", tx: 13, ty: 5, w: 1, h: 1, label: "Town Broadcast Set" },
      { kind: "flower-vase", tx: 14, ty: 8, w: 1, h: 1, mirror: true, label: "Brass Mirror & Roses" },
    ];
    return {
      id: "int_farmhouse",
      name: `Farmhouse — ${info.name} (Tier 3)`,
      isInterior: true,
      hasBottomDoor: true,
      residents: "Homestead House",
      width: w,
      height: h,
      mx,
      floorStyle: "wood-warm",
      wallStyle: "plaster",
      bridges: [],
      fieldBounds: null,
      objects: [],
      npcs: [],
      animals: [],
      exits,
      defaultSpawn,
      furniture,
    };
  }

  const w = info.w;
  const h = info.h;
  const mx = 9;
  const { exits, defaultSpawn } = makeExitsAndSpawn(w, h, mx, 10);
  const furniture: LegacyFurniture[] = [
    { kind: "bed-double", tx: 1, ty: 2, w: 3, h: 2, sleep: true, label: "Master Canopy Bed" },
    { kind: "bookshelf", tx: 5, ty: 1, w: 2, h: 1, label: "Manor Archive" },
    { kind: "fireplace", tx: 8, ty: 1, w: 2, h: 2, label: "Grand Manor Hearth" },
    { kind: "kitchen", tx: 11, ty: 1, w: 4, h: 2, label: "Chef's Hearth & Kitchen" },
    { kind: "display-case", tx: 15, ty: 2, w: 2, h: 1, label: "Trophy Alcove (Unlocked Tier 4!)" },
    { kind: "town-crest", tx: 8, ty: 0, w: 2, h: 1 },
    { kind: "rug-red", tx: 6, ty: 5, w: 6, h: 4 },
    { kind: "table", tx: 7, ty: 6, w: 4, h: 2, label: "Valley Banquet Table" },
    { kind: "chair", tx: 6, ty: 6, w: 1, h: 1 },
    { kind: "chair", tx: 11, ty: 6, w: 1, h: 1 },
    { kind: "desk", tx: 1, ty: 7, w: 2, h: 1, label: "Estate Steward Desk" },
    { kind: "armchair", tx: 14, ty: 6, w: 1, h: 1 },
    { kind: "armchair", tx: 14, ty: 8, w: 1, h: 1 },
    { kind: "tv", tx: 16, ty: 7, w: 1, h: 1, label: "Town Broadcast Radio" },
    { kind: "flower-vase", tx: 2, ty: 10, w: 1, h: 1, mirror: true, label: "Manor Mirror & Vase" },
  ];
  return {
    id: "int_farmhouse",
    name: `Farmhouse — ${info.name} (Tier 4)`,
    isInterior: true,
    hasBottomDoor: true,
    residents: "Valley Manor",
    width: w,
    height: h,
    mx,
    floorStyle: "wood-library",
    wallStyle: "plaster",
    bridges: [],
    fieldBounds: null,
    objects: [],
    npcs: [],
    animals: [],
    exits,
    defaultSpawn,
    furniture,
  };
}

export function applyHouseTierToInteriors(
  interiors: Record<string, LegacyInteriorZone>,
  farmZone: { exits?: Array<{ y0?: number; to: string; spawnX: number; spawnY: number; dir?: string }> } | undefined,
  tier: number
): void {
  const house = buildFarmhouseInterior(tier);
  interiors.int_farmhouse = house;
  if (farmZone?.exits) {
    const backExit = house.exits.find((e) => e.y0 === 1);
    for (const ex of farmZone.exits) {
      if (ex.to !== "int_farmhouse") continue;
      if (ex.y0 === 5 && backExit) {
        ex.spawnX = backExit.x0 * TILE_SRC + 8;
        ex.spawnY = 2 * TILE_SRC + 8;
        ex.dir = "down";
      } else {
        ex.spawnX = house.defaultSpawn.x;
        ex.spawnY = house.defaultSpawn.y;
      }
    }
  }
}

export function drawHouseTierExterior(
  ctx: CanvasRenderingContext2D,
  objXScaled: number,
  objYScaled: number,
  tier: number,
  nowMs: number,
  isNight: boolean
): void {
  // Subtle rising chimney smoke + warm porch glow on upgraded Farmhouse (preserve crisp GBA building artwork)
  const puff = (nowMs * 0.025) % 24;
  ctx.fillStyle = "rgba(246, 240, 232, 0.48)";
  ctx.beginPath();
  ctx.arc(objXScaled + 150, objYScaled - 4 - puff, 4 + puff * 0.16, 0, Math.PI * 2);
  ctx.fill();

  if (tier >= 3 && isNight) {
    const grad = ctx.createRadialGradient(objXScaled + 96, objYScaled + 140, 4, objXScaled + 96, objYScaled + 140, 56);
    grad.addColorStop(0, "rgba(255, 200, 102, 0.32)");
    grad.addColorStop(1, "rgba(255, 200, 102, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(objXScaled + 96, objYScaled + 140, 56, 0, Math.PI * 2);
    ctx.fill();
  }
}
