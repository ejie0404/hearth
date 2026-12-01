import { PROP_HP } from "@hearthroot/shared";

const TILE_SRC = 16;
const SCALE = 2;

export interface WorldObject {
  sheet?: string;
  frame?: string;
  kind?: string;
  x: number;
  y: number;
  sortY: number;
  col?: { x: number; y: number; w: number; h: number } | null;
  sign?: string;
  hotspring?: boolean;
  isLamp?: boolean;
  _enhanced?: boolean;
  pickupKey?: string;
  pickupItemId?: string;
  pickupQty?: number;
  pickupLabel?: string;
  pickupSprite?: { sheet: string; frame: string };
  collected?: boolean;
  hp?: number;
  propType?: string;
  drop?: string;
  dropQty?: number;
}

export interface WorldZone {
  id: string;
  name: string;
  width: number;
  height: number;
  vx?: number[][];
  pavement?: number[][];
  stone?: unknown[][];
  bridges?: Array<{ tx: number; ty: number; frame: string }>;
  fieldBounds?: { x0: number; y0: number; x1: number; y1: number } | null;
  objects: WorldObject[];
  exits: Array<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    to: string;
    spawnX: number;
    spawnY: number;
    dir: string;
  }>;
  npcs?: unknown[];
  animals?: unknown[];
  defaultSpawn: { x: number; y: number; dir: string };
}

function makeLamp(tx: number, ty: number): WorldObject {
  const x = tx * TILE_SRC;
  const y = ty * TILE_SRC;
  return {
    sheet: "props_exp",
    frame: "lamp-post-tall",
    x,
    y,
    sortY: y + 46,
    col: { x: x + 6, y: y + 36, w: 8, h: 10 },
    isLamp: true,
  };
}

function makeProp(
  sheet: string,
  frame: string,
  tx: number,
  ty: number,
  opts: Partial<WorldObject> = {}
): WorldObject {
  const x = tx * TILE_SRC;
  const y = ty * TILE_SRC;
  return {
    sheet,
    frame,
    x,
    y,
    sortY: y + 14,
    col: { x: x + 2, y: y + 4, w: 12, h: 10 },
    _enhanced: true,
    ...opts,
  };
}

function makePickup(
  zoneId: string,
  tx: number,
  ty: number,
  itemId: string,
  label: string,
  pickupSprite: { sheet: string; frame: string },
  qty = 1
): WorldObject {
  const x = tx * TILE_SRC;
  const y = ty * TILE_SRC;
  return {
    x,
    y,
    sortY: y + 14,
    col: null,
    _enhanced: true,
    pickupKey: `${zoneId}:${tx},${ty}:${itemId}`,
    pickupItemId: itemId,
    pickupQty: qty,
    pickupLabel: label,
    pickupSprite,
    collected: false,
  };
}

function overlapsExitOrField(z: WorldZone, tx: number, ty: number): boolean {
  if (z.fieldBounds) {
    const fb = z.fieldBounds;
    if (tx >= fb.x0 && tx <= fb.x1 && ty >= fb.y0 && ty <= fb.y1) return true;
  }
  for (const ex of z.exits || []) {
    if (tx >= ex.x0 - 1 && tx <= ex.x1 + 1 && ty >= ex.y0 - 1 && ty <= ex.y1 + 2) {
      return true;
    }
  }
  return false;
}

export function enhanceWorldZones(zones: Record<string, WorldZone>): void {
  // 1. Smart lamppost placement along road shoulders, plaza corners, bridges, and entrances
  const smartLamps: Record<string, Array<[number, number]>> = {
    farm: [
      [17, 6],
      [22, 16],
      [17, 23],
      [21, 23],
      [2, 9],
      [39, 13],
    ],
    town: [
      [10, 9],
      [14, 9],
      [15, 11],
      [22, 11],
      [15, 18],
      [22, 18],
      [27, 19],
      [34, 12],
    ],
    town_north: [
      [10, 10],
      [27, 10],
      [10, 21],
      [27, 21],
      [3, 11],
    ],
    town_east: [
      [3, 11],
      [10, 10],
      [22, 10],
      [9, 21],
      [27, 21],
    ],
    forest: [
      [4, 2],
      [9, 2],
      [21, 11],
      [26, 11],
      [28, 17],
    ],
    harbor: [
      [17, 5],
      [21, 5],
      [6, 11],
      [29, 11],
      [9, 15],
      [25, 15],
    ],
  };

  for (const [zid, coords] of Object.entries(smartLamps)) {
    const z = zones[zid];
    if (!z) continue;
    z.objects = (z.objects || []).filter((o) => o.frame !== "lamp-post-tall");
    for (const [tx, ty] of coords) {
      if (!overlapsExitOrField(z, tx, ty)) {
        z.objects.push(makeLamp(tx, ty));
      }
    }
  }

  // Strip any previously injected enhanced props/pickups first so resetLocalSave() stays idempotent!
  for (const z of Object.values(zones)) {
    if (z?.objects) z.objects = z.objects.filter((o) => !o._enhanced);
  }

  // 2. Rose Plaza flowerbeds around the grand fountain
  const town = zones.town;
  if (town) {
    const hasFlowerNE = town.objects.some(
      (o) => o.frame === "flower-bed-lg" && Math.abs(o.x - 320) < 20 && Math.abs(o.y - 196) < 20
    );
    if (!hasFlowerNE) {
      town.objects.push(
        makeProp("props_exp", "flower-bed-lg", 16, 12, { col: { x: 258, y: 196, w: 28, h: 12 } }),
        makeProp("props_exp", "flower-bed-lg", 21, 12, { col: { x: 338, y: 196, w: 28, h: 12 } })
      );
    }
  }

  // 3. South Beach in harbor: real GBA nature rocks, driftwood branches & sprite pickups
  const harbor = zones.harbor;
  if (harbor) {
    harbor.objects.push(
      makeProp("nature", "rock-small", 4, 14),
      makeProp("nature", "rock-big", 14, 15, { propType: "rock", hp: PROP_HP["rock-big"], drop: "stone", dropQty: 2 }),
      makeProp("nature", "rock-small", 35, 15),
      makeProp("nature", "branch", 15, 16, { propType: "branch", hp: 1, drop: "wood", dropQty: 1 }),
      makeProp("nature", "branch", 22, 16, { propType: "branch", hp: 1, drop: "wood", dropQty: 1 }),
      makePickup("harbor", 6, 16, "seashell", "Pearl Seashell", { sheet: "mats", frame: "seashell" }),
      makePickup("harbor", 13, 16, "driftwood", "Sea Driftwood", { sheet: "nature", frame: "branch" }),
      makePickup("harbor", 23, 15, "seashell", "Pearl Seashell", { sheet: "mats", frame: "seashell" }),
      makePickup("harbor", 30, 16, "driftwood", "Sea Driftwood", { sheet: "nature", frame: "branch" }),
      makePickup("harbor", 34, 16, "seashell", "Pearl Seashell", { sheet: "mats", frame: "seashell" }),
      makePickup("harbor", 18, 15, "flower-blue", "Moondrop Flower", { sheet: "nature", frame: "flower-blue" })
    );
  }

  // 4. North Mountain Foothills in forest: real pines, chopped stumps, boulders & GBA forage sprites
  const forest = zones.forest;
  if (forest) {
    forest.objects.push(
      makeProp("props_exp", "tree-pine-lg", 2, 2, {
        sortY: 80,
        col: { x: 46, y: 72, w: 16, h: 12 },
        propType: "tree",
        hp: 6,
        drop: "wood",
        dropQty: 4,
      }),
      makeProp("props_exp", "tree-pine-lg", 11, 2, {
        sortY: 80,
        col: { x: 190, y: 72, w: 16, h: 12 },
        propType: "tree",
        hp: 6,
        drop: "wood",
        dropQty: 4,
      }),
      makeProp("nature", "stump", 4, 7, { propType: "stump", hp: PROP_HP.stump, drop: "wood", dropQty: 2 }),
      makeProp("nature", "stump", 10, 6, { propType: "stump", hp: PROP_HP.stump, drop: "wood", dropQty: 2 }),
      makeProp("nature", "stump", 15, 9, { propType: "stump", hp: PROP_HP.stump, drop: "wood", dropQty: 2 }),
      makeProp("nature", "rock-big", 12, 4, { propType: "rock", hp: PROP_HP["rock-big"], drop: "stone", dropQty: 2 }),
      makeProp("nature", "rock-small", 3, 5, { propType: "rock", hp: PROP_HP["rock-small"], drop: "stone", dropQty: 1 }),
      makeProp("nature", "branch", 11, 8, { propType: "branch", hp: 1, drop: "wood", dropQty: 1 }),
      makeProp("nature", "branch", 16, 11, { propType: "branch", hp: 1, drop: "wood", dropQty: 1 }),
      makePickup("forest", 4, 5, "stone", "Granite Shard", { sheet: "nature", frame: "rock-small" }, 2),
      makePickup("forest", 9, 7, "wood", "Chopped Pine Log", { sheet: "nature", frame: "branch" }, 2),
      makePickup("forest", 13, 6, "wild-mushroom", "Mountain Morel", { sheet: "mats", frame: "wild-mushroom" }),
      makePickup("forest", 18, 8, "flower-pink", "Spring Cosmos", { sheet: "nature", frame: "flower-pink" }),
      makePickup("forest", 16, 15, "wild-mushroom", "Mountain Morel", { sheet: "mats", frame: "wild-mushroom" }),
      makePickup("forest", 27, 8, "wood", "Split Birch Firewood", { sheet: "nature", frame: "branch" }, 2)
    );
  }
}

export function drawZoneTerrainExtras(
  ctx: CanvasRenderingContext2D,
  zoneId: string,
  z: WorldZone,
  nowMs: number
): void {
  const tile = TILE_SRC * SCALE; // 32px rendered tiles

  if (zoneId === "harbor") {
    // Soft GBA shoreline tint & crisp pixel wave sparkles near the dock water line (ty 13..18)
    const totalW = z.width * tile;
    const beachY = 13.5 * tile;
    const shoreY = 17.8 * tile;
    ctx.save();
    const grad = ctx.createLinearGradient(0, beachY, 0, shoreY);
    grad.addColorStop(0, "rgba(235, 206, 146, 0)");
    grad.addColorStop(0.45, "rgba(235, 206, 146, 0.35)");
    grad.addColorStop(1, "rgba(222, 190, 128, 0.58)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, beachY, totalW, shoreY - beachY + 4);

    // Subtle pixel seafoam specks along the water edge
    ctx.fillStyle = "rgba(224, 248, 255, 0.72)";
    for (let wx = 8; wx < totalW; wx += 48) {
      const waveY = Math.round(shoreY + Math.sin(nowMs * 0.0025 + wx * 0.03) * 2);
      ctx.fillRect(wx, waveY, 18, 2);
      ctx.fillRect(wx + 22, waveY + 2, 10, 2);
    }
    ctx.restore();
  }

  if (zoneId === "forest") {
    // Timber-framed Old Mine cave opening (MineralTown2D classic GBA style at tx=6..7)
    const ex = 6 * tile;
    const ew = 2 * tile;
    ctx.fillStyle = "#0c0807";
    ctx.fillRect(ex + 4, 0.35 * tile, ew - 8, 1.65 * tile);
    ctx.fillStyle = "#6b4324";
    ctx.fillRect(ex, 0.2 * tile, 6, 1.8 * tile);
    ctx.fillRect(ex + ew - 6, 0.2 * tile, 6, 1.8 * tile);
    ctx.fillRect(ex - 2, 0.15 * tile, ew + 4, 6);
    ctx.fillStyle = "#c78e54";
    ctx.fillRect(ex + 2, 0.2 * tile, 2, 1.8 * tile);
    ctx.fillRect(ex, 0.15 * tile + 2, ew, 2);

    // Hot spring steam particles
    ctx.fillStyle = "rgba(255,255,255,0.46)";
    for (let i = 0; i < 6; i++) {
      const sx = (29.2 + i * 0.75) * tile + Math.sin(nowMs * 0.002 + i) * 5;
      const sy = 19.2 * tile - ((nowMs * 0.025 + i * 9) % 24);
      ctx.fillRect(Math.round(sx), Math.round(sy), 4, 4);
    }
  }
}

export function drawSmartLampHalos(
  ctx: CanvasRenderingContext2D,
  objects: WorldObject[],
  nowMs: number,
  isNight: boolean,
  isDusk: boolean
): void {
  if (!isNight && !isDusk) return;
  const strength = isNight ? 0.38 : 0.2;
  const pulse = 0.96 + Math.sin(nowMs * 0.004) * 0.04;
  ctx.save();
  for (const o of objects) {
    if (o.frame !== "lamp-post-tall" && !o.isLamp) continue;
    const lx = o.x * SCALE + 20;
    const ly = o.y * SCALE + 24;
    const rad = 98 * pulse;
    const grad = ctx.createRadialGradient(lx, ly, 6, lx, ly, rad);
    grad.addColorStop(0, `rgba(255, 224, 138, ${strength})`);
    grad.addColorStop(0.45, `rgba(255, 178, 72, ${strength * 0.42})`);
    grad.addColorStop(1, "rgba(255, 160, 60, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lx, ly, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
