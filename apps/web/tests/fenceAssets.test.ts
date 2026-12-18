import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getRetroFenceRect, parseRetroFenceSheet } from "../src/engine/retroFences.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webPublicDir = path.resolve(__dirname, "..", "public");

test("retro_catalog.json fences_retro matches fences_retro.png dimensions", () => {
  const retroCatalogPath = path.join(webPublicDir, "assets_retro", "retro_catalog.json");
  const retroCatalog = JSON.parse(fs.readFileSync(retroCatalogPath, "utf8"));
  const sheet = parseRetroFenceSheet(retroCatalog);

  assert.ok(sheet, "parseRetroFenceSheet should return a sheet definition");
  assert.equal(sheet.imagePath, "/assets_retro/fences_retro.png");
  assert.equal(sheet.cellW, 32);
  assert.equal(sheet.cellH, 32);

  const pngPath = path.join(webPublicDir, "assets_retro", "fences_retro.png");
  const pngBuf = fs.readFileSync(pngPath);
  const pngWidth = pngBuf.readUInt32BE(16);
  const pngHeight = pngBuf.readUInt32BE(20);
  const names: string[] = retroCatalog.sheets.fences_retro.names;

  assert.equal(pngWidth, names.length * 32);
  assert.equal(pngHeight, 32);
});

test("all wooden fence objects in world_maps.json resolve to valid 32x32 retro fence rects", () => {
  const retroCatalogPath = path.join(webPublicDir, "assets_retro", "retro_catalog.json");
  const retroCatalog = JSON.parse(fs.readFileSync(retroCatalogPath, "utf8"));
  const sheet = parseRetroFenceSheet(retroCatalog);
  assert.ok(sheet);

  const pngPath = path.join(webPublicDir, "assets_retro", "fences_retro.png");
  const pngBuf = fs.readFileSync(pngPath);
  const pngWidth = pngBuf.readUInt32BE(16);
  const pngHeight = pngBuf.readUInt32BE(20);

  const mapsPath = path.join(webPublicDir, "assets", "world_maps.json");
  const maps = JSON.parse(fs.readFileSync(mapsPath, "utf8"));
  const zones = (maps.zones || maps) as Record<
    string,
    { objects?: Array<{ sheet?: string; frame?: string }> }
  >;

  const farmFences = (zones.farm?.objects || []).filter((o) => o.sheet === "fences");
  assert.ok(farmFences.length > 0, "farm zone should contain wooden fence objects");

  let totalFences = 0;
  for (const [zoneId, zone] of Object.entries(zones)) {
    for (const obj of zone.objects || []) {
      if (obj.sheet !== "fences") continue;
      totalFences++;
      assert.ok(obj.frame, `fence in ${zoneId} should have a frame name`);
      const rect = getRetroFenceRect(sheet, obj.frame);
      assert.ok(rect, `fence frame '${obj.frame}' in ${zoneId} should resolve in fences_retro`);
      assert.ok(rect.sx >= 0 && rect.sx + rect.sw <= pngWidth, `rect sx out of bounds for ${obj.frame}`);
      assert.ok(rect.sy >= 0 && rect.sy + rect.sh <= pngHeight, `rect sy out of bounds for ${obj.frame}`);
      assert.equal(rect.dw, 32);
      assert.equal(rect.dh, 32);
    }
  }
  assert.ok(totalFences >= farmFences.length);
});

test("farm layout provides walkable dirt pathways and swinging ranch gates for pasture, pig pen, and horse ranch", () => {
  const mapsPath = path.join(webPublicDir, "assets", "world_maps.json");
  const maps = JSON.parse(fs.readFileSync(mapsPath, "utf8"));
  const farm = maps.zones.farm as {
    width: number;
    height: number;
    vx: number[][];
    stone: boolean[][];
    fieldBounds: { x0: number; y0: number; x1: number; y1: number };
    bridges?: Array<{ tx: number; ty: number }>;
    objects: Array<{
      sheet?: string;
      frame?: string;
      kind?: string;
      gateLabel?: string;
      x: number;
      y: number;
      col?: { x: number; y: number; w: number; h: number } | null;
    }>;
    exits: Array<{ x0: number; y0: number; x1: number; y1: number; to: string }>;
  };

  // Every farmable plot tile must lie 100% on pure green grass (never spilling onto dirt paths)
  for (let ty = farm.fieldBounds.y0; ty <= farm.fieldBounds.y1; ty++) {
    for (let tx = farm.fieldBounds.x0; tx <= farm.fieldBounds.x1; tx++) {
      assert.equal(farm.vx[ty][tx], 1, `plot (${tx},${ty}) top-left vertex must be grass`);
      assert.equal(farm.vx[ty][tx + 1], 1, `plot (${tx},${ty}) top-right vertex must be grass`);
      assert.equal(farm.vx[ty + 1][tx], 1, `plot (${tx},${ty}) bottom-left vertex must be grass`);
      assert.equal(farm.vx[ty + 1][tx + 1], 1, `plot (${tx},${ty}) bottom-right vertex must be grass`);
    }
  }

  // Pasture side fences must reach all the way up to the north mountain cliff (row 2)
  assert.ok(
    farm.objects.some((o) => o.sheet === "fences" && o.frame === "fence-v" && o.x === 23 * 16 && o.y === 2 * 16),
    "left pasture fence should reach the north stone cliff"
  );
  assert.ok(
    farm.objects.some((o) => o.sheet === "fences" && o.frame === "fence-v" && o.x === 39 * 16 && o.y === 2 * 16),
    "right pasture fence should reach the north stone cliff"
  );

  const gates = farm.objects.filter((o) => o.kind === "ranch-gate");
  const gateLabels = new Set(gates.map((g) => g.gateLabel));
  assert.ok(gateLabels.has("Pasture Gate"), "should include Pasture Gate");
  assert.ok(gateLabels.has("Pig Pen Gate"), "should include Pig Pen Gate");
  assert.ok(gateLabels.has("Horse Ranch Gate"), "should include Horse Ranch Gate");

  for (const gate of gates) {
    assert.equal(gate.col, null, `${gate.gateLabel} must be walkable (col: null)`);
    const tx = Math.floor(gate.x / 16);
    const ty = Math.floor(gate.y / 16);
    assert.equal(farm.vx[ty][tx], 2, `${gate.gateLabel} left tile should lie on dirt pathway`);
    assert.equal(farm.vx[ty][tx + 1], 2, `${gate.gateLabel} right tile should lie on dirt pathway`);
  }

  // BFS reachability from farmhouse front doorway (7, 8) to all 3 animal enclosures and all exits
  const canEnter = (tx: number, ty: number) => {
    if (tx < 0 || ty < 0 || tx >= farm.width || ty >= farm.height) return false;
    if (farm.exits.some((e) => tx >= e.x0 && tx <= e.x1 && ty >= e.y0 && ty <= e.y1)) return true;
    if (farm.stone[ty]?.[tx]) return false;
    const isBridge = (farm.bridges || []).some((b) => b.tx === tx && b.ty === ty);
    const isWater =
      !isBridge &&
      farm.vx[ty][tx] === 0 &&
      farm.vx[ty][tx + 1] === 0 &&
      farm.vx[ty + 1][tx] === 0 &&
      farm.vx[ty + 1][tx + 1] === 0;
    if (isWater) return false;
    const cx = tx * 16 + 8;
    const cy = ty * 16 + 8;
    for (const o of farm.objects) {
      if (!o.col) continue;
      if (cx >= o.col.x && cx <= o.col.x + o.col.w && cy >= o.col.y && cy <= o.col.y + o.col.h) {
        return false;
      }
    }
    return true;
  };

  const visited = new Set<string>(["7,8"]);
  const queue: Array<[number, number]> = [[7, 8]];
  while (queue.length > 0) {
    const [x, y] = queue.shift()!;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if (!visited.has(key) && canEnter(nx, ny)) {
        visited.add(key);
        queue.push([nx, ny]);
      }
    }
  }

  assert.ok(visited.has("30,12"), "animal pasture interior should be reachable through Pasture Gate");
  assert.ok(visited.has("27,5"), "raised Barn door should be reachable inside pasture");
  assert.ok(visited.has("34,5"), "raised Chicken Coop door should be reachable inside pasture");
  assert.ok(visited.has("10,23"), "pig pen interior should be reachable through Pig Pen Gate");
  assert.ok(visited.has("28,23"), "horse ranch interior should be reachable through Horse Ranch Gate");
  assert.ok(visited.has("35,23"), "horse stable door should be reachable through Horse Ranch Gate");
  assert.ok(visited.has("43,18"), "East Town exit should be reachable along East-West road");
});

test("all world items use base-only colliders (top portion passable), winery connects side-by-side to vineyard, and backyard houses have back doors", () => {
  const mapsPath = path.join(webPublicDir, "assets", "world_maps.json");
  const maps = JSON.parse(fs.readFileSync(mapsPath, "utf8"));

  // 1. Rose Plaza grand fountain (64x64): top 36px+ passable, only bottom basin blocks movement
  const town = maps.zones.town;
  const fountain = town.objects.find((o: { frame?: string }) => o.frame === "fountain-grand");
  assert.ok(fountain && fountain.col, "town should contain grand fountain with collider");
  assert.ok(
    fountain.col.y - fountain.y >= 36,
    `fountain top portion must be passable (got dy=${fountain.col.y - fountain.y})`
  );
  assert.ok(fountain.col.h <= 24, `fountain collider height should only cover its base (got h=${fountain.col.h})`);

  // 2. Every building and tall prop across all 6 zones has a passable top portion (col.y > obj.y)
  for (const [zid, zone] of Object.entries(maps.zones) as Array<[string, { objects: Array<{ sheet?: string; frame?: string; x: number; y: number; col?: { x: number; y: number; w: number; h: number } | null }> }]>) {
    for (const o of zone.objects) {
      if (!o.col) continue;
      if (o.sheet === "fences") continue;
      assert.ok(
        o.col.y > o.y,
        `object '${o.frame || "custom"}' in ${zid} should keep its top edge passable (col.y=${o.col.y} > y=${o.y})`
      );
    }
  }

  // 3. Suncrest Winery and grape trellises sit side-by-side in town_east without separating fences
  const townEast = maps.zones.town_east;
  const separatingFences = townEast.objects.filter(
    (o: { frame?: string; x: number; y: number }) =>
      String(o.frame || "").startsWith("town-fence-") &&
      (o.x === 29 * 16 || o.x === 30 * 16) &&
      o.y >= 2 * 16 &&
      o.y <= 7 * 16
  );
  assert.equal(separatingFences.length, 0, "no fences should separate Suncrest Winery from its vineyard");
  const trellises = townEast.objects.filter((o: { frame?: string }) => o.frame === "grape-trellis");
  assert.ok(trellises.length >= 6, "winery vineyard should have side-by-side grape trellis rows");
  for (const t of trellises) {
    assert.ok(t.col.y - t.y >= 16, "grape trellis top canopy should be passable");
  }
  const winerySideDoor = townEast.exits.find(
    (e: { to: string; x0: number; y0: number }) => e.to === "int_winery" && e.x0 === 28 && e.y0 === 7
  );
  assert.ok(winerySideDoor, "town_east should have Winery right-side door facing the vineyard");

  // 4. Exterior back-door exits exist behind houses with backyards
  assert.ok(maps.zones.farm.exits.some((e: { to: string; y0: number }) => e.to === "int_farmhouse" && e.y0 === 5));
  assert.ok(townEast.exits.some((e: { to: string; y0: number }) => e.to === "int_elders" && e.y0 === 19));
  assert.ok(townEast.exits.some((e: { to: string; y0: number }) => e.to === "int_willow" && e.y0 === 19));
  assert.ok(townEast.exits.some((e: { to: string; y0: number }) => e.to === "int_craftsmen" && e.y0 === 19));
  assert.ok(maps.zones.forest.exits.some((e: { to: string; y0: number }) => e.to === "int_stargazer" && e.y0 === 6));
  assert.ok(maps.zones.harbor.exits.some((e: { to: string; y0: number }) => e.to === "int_garrick" && e.y0 === 8));
});
