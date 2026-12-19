import { PROP_HP } from "@hearthroot/shared";
import type { FeederPenId } from "./animalFeeding.js";

const TILE_SRC = 16;
const SCALE = 2;

export interface WorldObject {
  sheet?: string;
  frame?: string;
  kind?: string;
  gateLabel?: string;
  feederId?: FeederPenId;
  w?: number;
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
    col: { x: x + 2, y: y + 7, w: 12, h: 8 },
    _enhanced: true,
    ...opts,
  };
}

function makePineTree(tx: number, ty: number): WorldObject {
  const x = tx * TILE_SRC;
  const y = ty * TILE_SRC;
  // 56x68 pine sprite: anchor collider & chop reach on the lower 16x12 trunk base
  return makeProp("props_exp", "tree-pine-lg", tx, ty, {
    sortY: y + 64,
    col: { x: x + 20, y: y + 52, w: 16, h: 12 },
    propType: "tree",
    hp: 6,
    drop: "wood",
    dropQty: 4,
  });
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
      [17, 5],
      [21, 14],
      [17, 19],
      [21, 20],
      [40, 15],
    ],
    town: [
      [11, 9],
      [14, 9],
      [14, 12],
      [23, 12],
      [14, 18],
      [23, 18],
      [24, 19],
      [34, 13],
    ],
    town_north: [
      [10, 10],
      [27, 10],
      [11, 19],
      [25, 19],
      [4, 11],
    ],
    town_east: [
      [5, 13],
      [11, 10],
      [23, 10],
      [11, 21],
      [24, 21],
    ],
    forest: [
      [4, 2],
      [9, 2],
      [21, 11],
      [26, 11],
      [28, 15],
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

  // 1b. Wire Pigsty Barn walk-in doorway on farm (exiting back to tx=6, ty=23)
  const farm = zones.farm;
  if (farm) {
    if (!farm.exits.some((ex) => ex.to === "int_pigpen")) {
      farm.exits.push({
        x0: 6,
        y0: 22,
        x1: 6,
        y1: 22,
        to: "int_pigpen",
        spawnX: 7 * TILE_SRC,
        spawnY: 10 * TILE_SRC,
        dir: "up",
      });
    }
  }

  // 2. Rose Plaza flowerbeds around the grand fountain
  const town = zones.town;
  if (town) {
    const hasFlowerNE = town.objects.some(
      (o) => o.frame === "flower-bed-lg" && Math.abs(o.x - 320) < 20 && Math.abs(o.y - 196) < 20
    );
    if (!hasFlowerNE) {
      town.objects.push(
        makeProp("props_exp", "flower-bed-lg", 16, 12, { col: { x: 258, y: 199, w: 28, h: 10 } }),
        makeProp("props_exp", "flower-bed-lg", 21, 12, { col: { x: 338, y: 199, w: 28, h: 10 } })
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
      makePickup("harbor", 11, 16, "driftwood", "Sea Driftwood", { sheet: "nature", frame: "branch" }),
      makePickup("harbor", 23, 15, "seashell", "Pearl Seashell", { sheet: "mats", frame: "seashell" }),
      makePickup("harbor", 30, 16, "driftwood", "Sea Driftwood", { sheet: "nature", frame: "branch" }),
      makePickup("harbor", 34, 16, "seashell", "Pearl Seashell", { sheet: "mats", frame: "seashell" }),
      makePickup("harbor", 18, 15, "flower-blue", "Moondrop Flower", { sheet: "nature", frame: "flower-blue" })
    );
  }

  // 4. North Mountain Foothills in forest: clear square hot-spring vx=0 box, add pines, stumps, boulders & forage
  const forest = zones.forest;
  if (forest) {
    // Convert the rectangular hot-spring pond vertices to seasonal meadow grass so Wang-81
    // renders seamless grass right up to the curved stone basin (preserving the river at tx=23..24).
    for (let ty = 18; ty <= 23; ty++) {
      for (let tx = 28; tx <= 35; tx++) {
        if (forest.vx?.[ty]?.[tx] === 0) {
          forest.vx[ty][tx] = 1;
        }
      }
    }
    forest.objects.push(
      makePineTree(2, 8),
      makePineTree(19, 3),
      makeProp("nature", "stump", 4, 7, { propType: "stump", hp: PROP_HP.stump, drop: "wood", dropQty: 2 }),
      makeProp("nature", "stump", 10, 6, { propType: "stump", hp: PROP_HP.stump, drop: "wood", dropQty: 2 }),
      makeProp("nature", "stump", 15, 9, { propType: "stump", hp: PROP_HP.stump, drop: "wood", dropQty: 2 }),
      makeProp("nature", "rock-big", 14, 5, { propType: "rock", hp: PROP_HP["rock-big"], drop: "stone", dropQty: 2 }),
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

function drawStoneLantern(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  nowMs: number,
  seed: number
): void {
  const pulse = 0.92 + Math.sin(nowMs * 0.005 + seed) * 0.08;
  // Warm golden paper-lantern glow
  const glow = ctx.createRadialGradient(cx, baseY - 17, 2, cx, baseY - 17, 26 * pulse);
  glow.addColorStop(0, "rgba(255, 218, 128, 0.34)");
  glow.addColorStop(1, "rgba(255, 190, 90, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, baseY - 17, 26 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Carved stone plinth & post
  ctx.fillStyle = "#262129";
  ctx.fillRect(cx - 7, baseY - 6, 14, 7);
  ctx.fillRect(cx - 4, baseY - 14, 8, 9);
  ctx.fillStyle = "#6e707a";
  ctx.fillRect(cx - 6, baseY - 5, 12, 5);
  ctx.fillRect(cx - 3, baseY - 13, 6, 8);
  ctx.fillStyle = "#979aa6";
  ctx.fillRect(cx - 5, baseY - 5, 10, 2);

  // Glowing firebox chamber
  ctx.fillStyle = "#262129";
  ctx.fillRect(cx - 6, baseY - 22, 12, 9);
  ctx.fillStyle = "#727582";
  ctx.fillRect(cx - 5, baseY - 21, 10, 7);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(cx - 3, baseY - 20, 6, 5);
  ctx.fillStyle = "#fff6c2";
  ctx.fillRect(cx - 2, baseY - 19, 4, 3);

  // Sloped stone kasa roof + finial with moss accent
  ctx.fillStyle = "#262129";
  ctx.fillRect(cx - 9, baseY - 25, 18, 4);
  ctx.fillRect(cx - 6, baseY - 28, 12, 3);
  ctx.fillRect(cx - 2, baseY - 31, 4, 3);
  ctx.fillStyle = "#7f8391";
  ctx.fillRect(cx - 8, baseY - 24, 16, 2);
  ctx.fillRect(cx - 5, baseY - 27, 10, 3);
  ctx.fillStyle = "#a3a7b5";
  ctx.fillRect(cx - 4, baseY - 27, 8, 1);
  ctx.fillStyle = "#979aa6";
  ctx.fillRect(cx - 1, baseY - 30, 2, 2);
  ctx.fillStyle = "#6ca349";
  ctx.fillRect(cx + 3, baseY - 26, 3, 2);
}

function drawBoulder(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  hasMoss = false
): void {
  const x = Math.round(cx - w / 2);
  const y = Math.round(cy - h / 2);
  ctx.fillStyle = "#262129";
  ctx.fillRect(x, y + 2, w, h - 4);
  ctx.fillRect(x + 2, y, w - 4, h);
  ctx.fillStyle = "#4b4c57";
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = "#727582";
  ctx.fillRect(x + 2, y + 2, w - 4, Math.max(4, h - 7));
  ctx.fillStyle = "#9ca0ad";
  ctx.fillRect(x + 4, y + 3, Math.max(4, w - 10), Math.max(2, Math.floor(h * 0.28)));
  if (hasMoss) {
    ctx.fillStyle = "#5c8f40";
    ctx.fillRect(x + 3, y + 2, Math.max(4, Math.floor(w * 0.42)), 4);
    ctx.fillStyle = "#80b858";
    ctx.fillRect(x + 4, y + 2, Math.max(2, Math.floor(w * 0.25)), 2);
  }
}

function drawMountainHotSpring(ctx: CanvasRenderingContext2D, tile: number, nowMs: number): void {
  const x0 = 29 * tile;
  const y0 = 18 * tile;
  const poolW = 6 * tile;
  const poolH = 5 * tile;
  const centerX = x0 + poolW * 0.5 + 8;
  const centerY = y0 + poolH * 0.52;

  ctx.save();

  // Subtle curved mossy ground shadow directly over seasonal grass (ZERO square container!)
  ctx.fillStyle = "rgba(36, 58, 22, 0.24)";
  ctx.beginPath();
  ctx.ellipse(centerX, centerY + 2, poolW * 0.49, poolH * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. Natural oval/kidney-shaped luminous milky-turquoise thermal mineral water basin
  const rimGrad = ctx.createRadialGradient(centerX, centerY, 14, centerX, centerY, poolW * 0.46);
  rimGrad.addColorStop(0, "#8ae6e3");
  rimGrad.addColorStop(0.58, "#54c4ce");
  rimGrad.addColorStop(1, "#2b8a9c");
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.ellipse(centerX - 10, centerY + 2, poolW * 0.42, poolH * 0.41, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(centerX + 12, centerY - 2, poolW * 0.36, poolH * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Submerged warm stone seat shelf along the north-east arc for depth
  ctx.strokeStyle = "#3da3b0";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(centerX, centerY + 2, poolW * 0.37, poolH * 0.34, 0, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();

  // Shimmering aqua caustics & expanding thermal ripples
  for (let i = 0; i < 4; i++) {
    const phase = (nowMs * 0.00055 + i * 0.25) % 1;
    const rx = (20 + phase * 34) * (i % 2 === 0 ? 1 : 0.85);
    const ry = 7 + phase * 13;
    const ox = centerX + Math.sin(i * 2.1) * 28;
    const oy = centerY + Math.cos(i * 1.7) * 16;
    ctx.strokeStyle = `rgba(232, 255, 252, ${(1 - phase) * 0.42})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(ox, oy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(218, 255, 250, 0.34)";
  for (let k = 0; k < 6; k++) {
    const sx = x0 + 42 + ((k * 27 + Math.round(nowMs * 0.015)) % (poolW - 84));
    const sy = y0 + 38 + (k % 3) * 26 + Math.round(Math.sin(nowMs * 0.003 + k) * 3);
    ctx.fillRect(sx, sy, 10, 2);
  }

  // 2. Bamboo privacy screen & flanking stone lanterns along north arc (east of lamppost [28, 15])
  const fenceX = 30.1 * tile;
  const fenceY = 17.8 * tile;
  const fenceW = 3.9 * tile;
  const fenceH = 20;
  ctx.fillStyle = "#2b1a14";
  ctx.fillRect(fenceX - 2, fenceY, fenceW + 4, fenceH);
  for (let bx = fenceX; bx < fenceX + fenceW - 2; bx += 6) {
    ctx.fillStyle = bx % 12 === 0 ? "#baa464" : "#968148";
    ctx.fillRect(bx, fenceY + 2, 4, fenceH - 4);
    ctx.fillStyle = "#d1bd7b";
    ctx.fillRect(bx + 1, fenceY + 3, 1, fenceH - 6);
    ctx.fillStyle = "#5c4d26";
    ctx.fillRect(bx, fenceY + 12, 4, 1);
  }
  ctx.fillStyle = "#4a321d";
  ctx.fillRect(fenceX - 1, fenceY + 5, fenceW + 2, 3);
  ctx.fillRect(fenceX - 1, fenceY + fenceH - 7, fenceW + 2, 3);

  drawStoneLantern(ctx, Math.round(29.65 * tile), Math.round(18.3 * tile), nowMs, 0.4);
  drawStoneLantern(ctx, Math.round(34.35 * tile), Math.round(18.3 * tile), nowMs, 2.2);

  // 3. Sculpted mossy river boulders arranged around blocked rim tiles (ty=18, ty=22, tx=34, tx=29 ty=19)
  const rimRocks: Array<[number, number, number, number, boolean]> = [
    // North curve (ty=18)
    [x0 + 20, y0 + 22, 24, 18, true],
    [x0 + 44, y0 + 16, 24, 18, false],
    [x0 + 68, y0 + 13, 24, 18, true],
    [x0 + 124, y0 + 13, 24, 18, true],
    [x0 + 148, y0 + 16, 24, 18, false],
    [x0 + 168, y0 + 24, 24, 18, true],
    // East curve (tx=34)
    [x0 + 174, y0 + 46, 24, 20, false],
    [x0 + 176, y0 + 70, 24, 22, true],
    [x0 + 176, y0 + 94, 24, 22, false],
    [x0 + 170, y0 + 118, 24, 20, true],
    // South curve (ty=22)
    [x0 + 154, y0 + 136, 26, 20, true],
    [x0 + 130, y0 + 142, 26, 18, false],
    [x0 + 104, y0 + 144, 26, 18, true],
    [x0 + 78, y0 + 144, 26, 18, false],
    [x0 + 52, y0 + 140, 26, 18, true],
    [x0 + 26, y0 + 134, 24, 20, false],
    // West upper boulder (tx=29, ty=19), leaving ty=20..21 wide open for cedar bath entry stairs!
    [x0 + 14, y0 + 44, 24, 20, true],
  ];
  for (const [rx, ry, rw, rh, moss] of rimRocks) {
    drawBoulder(ctx, rx, ry, rw, rh, moss);
  }

  // 4. North stone cairn + classic bamboo water spout pouring sparkling stream
  const spoutX = Math.round(x0 + 96);
  const spoutY = Math.round(y0 + 10);
  drawBoulder(ctx, spoutX - 9, spoutY + 4, 22, 18, true);
  drawBoulder(ctx, spoutX + 9, spoutY + 4, 22, 18, false);
  ctx.fillStyle = "#2b1a14";
  ctx.fillRect(spoutX - 5, spoutY - 8, 10, 18);
  ctx.fillRect(spoutX - 6, spoutY + 6, 12, 8);
  ctx.fillStyle = "#548735";
  ctx.fillRect(spoutX - 3, spoutY - 6, 6, 16);
  ctx.fillStyle = "#7cb850";
  ctx.fillRect(spoutX - 2, spoutY - 6, 2, 14);
  ctx.fillStyle = "#345720";
  ctx.fillRect(spoutX - 4, spoutY + 1, 8, 2);
  ctx.fillStyle = "#3d2817";
  ctx.fillRect(spoutX - 5, spoutY - 2, 10, 2);
  const streamTick = Math.floor(nowMs / 90) % 2;
  ctx.fillStyle = "#58d4de";
  ctx.fillRect(spoutX - 3, spoutY + 12, 6, 18);
  ctx.fillStyle = "#ccf9f7";
  ctx.fillRect(spoutX - 2, spoutY + 12, 4, 17);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(spoutX - 1 + streamTick, spoutY + 13, 1, 14);
  const splashR = 8 + Math.sin(nowMs * 0.012) * 2;
  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  ctx.beginPath();
  ctx.ellipse(spoutX, spoutY + 30, splashR, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 5. Walkable cedar / hinoki entry deck & submerged bath steps at tx=29, ty=20..21
  const deckX = Math.round(28.75 * tile);
  const deckY = Math.round(20.0 * tile);
  const deckW = Math.round(1.35 * tile);
  const deckH = Math.round(2.0 * tile);
  ctx.fillStyle = "#2b1a14";
  ctx.fillRect(deckX, deckY, deckW, deckH);
  ctx.fillStyle = "#9e683a";
  ctx.fillRect(deckX + 2, deckY + 2, deckW - 4, deckH - 4);
  for (let py = deckY + 3; py < deckY + deckH - 4; py += 8) {
    ctx.fillStyle = "#bf8652";
    ctx.fillRect(deckX + 3, py, deckW - 6, 5);
    ctx.fillStyle = "#663e1e";
    ctx.fillRect(deckX + 2, py + 6, deckW - 4, 2);
  }
  // Submerged wood step dipping into the warm turquoise water
  ctx.fillStyle = "rgba(74, 148, 156, 0.72)";
  ctx.fillRect(deckX + deckW - 9, deckY + 4, 8, deckH - 8);
  ctx.fillStyle = "rgba(180, 240, 240, 0.65)";
  ctx.fillRect(deckX + deckW - 2, deckY + 5, 2, deckH - 10);

  // Wooden soaking bucket (hinoki oke) at top deck corner + folded white towel at bottom deck corner
  ctx.fillStyle = "#2b1a14";
  ctx.fillRect(deckX + 5, deckY + 4, 12, 10);
  ctx.fillStyle = "#c99359";
  ctx.fillRect(deckX + 7, deckY + 6, 8, 6);
  ctx.fillStyle = "#4a3525";
  ctx.fillRect(deckX + 6, deckY + 9, 10, 2);

  ctx.fillStyle = "#2b1a14";
  ctx.fillRect(deckX + 5, deckY + deckH - 15, 13, 10);
  ctx.fillStyle = "#f7f9fc";
  ctx.fillRect(deckX + 7, deckY + deckH - 13, 9, 5);
  ctx.fillStyle = "#d4dde8";
  ctx.fillRect(deckX + 7, deckY + deckH - 9, 9, 2);

  // Subtle surface thermal glow hugging the pool interior
  ctx.fillStyle = "rgba(240, 255, 252, 0.14)";
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, poolW * 0.36, poolH * 0.31, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Billowing translucent rising steam puffs drawn over the hot spring and soaking farmer. */
export function drawHotSpringSteam(ctx: CanvasRenderingContext2D, zoneId: string, nowMs: number): void {
  if (zoneId !== "forest") return;
  const tile = TILE_SRC * SCALE;
  const x0 = 29 * tile;
  const y0 = 18 * tile;
  const poolW = 6 * tile;

  ctx.save();
  for (let i = 0; i < 14; i++) {
    const colFrac = (i % 7) / 6;
    const rowBand = Math.floor(i / 7);
    const cycle = (nowMs * 0.00042 + i * 0.17) % 1;
    const baseX = x0 + 40 + colFrac * (poolW - 76);
    const baseY = y0 + 54 + rowBand * 38;
    const sx = Math.round(baseX + Math.sin(nowMs * 0.0022 + i * 1.3) * 8);
    const sy = Math.round(baseY - cycle * 34);
    const alpha = Math.sin(cycle * Math.PI) * 0.52;
    const size = Math.round(6 + Math.sin(cycle * Math.PI) * 6);
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
    ctx.fillRect(sx - Math.floor(size / 2), sy, size, Math.max(4, Math.floor(size * 0.7)));
    ctx.fillRect(sx - Math.floor(size / 2) + 2, sy - 2, Math.max(4, size - 4), 3);
  }
  ctx.restore();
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

    // Authentic GBA Mountain Onsen Hot Spring basin at tx=29..34, ty=18..22
    drawMountainHotSpring(ctx, tile, nowMs);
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
