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
