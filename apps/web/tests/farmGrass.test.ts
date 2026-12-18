import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateDailyFarmGrass } from "../src/engine/farmGrass.js";
import type { WorldZone } from "../src/engine/worldEnhancer.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webPublicDir = path.resolve(__dirname, "..", "public");

function loadFarmZone(): WorldZone {
  const mapsPath = path.join(webPublicDir, "assets", "world_maps.json");
  const maps = JSON.parse(fs.readFileSync(mapsPath, "utf8"));
  return (maps.zones || maps).farm as WorldZone;
}

test("generateDailyFarmGrass spawns random grass tufts on valid pure-grass farm tiles and varies by day", () => {
  const farm = loadFarmZone();
  const day1 = generateDailyFarmGrass(farm, 101, new Set(), 28);
  const day2 = generateDailyFarmGrass(farm, 102, new Set(), 28);

  const keys1 = Object.keys(day1);
  const keys2 = Object.keys(day2);
  assert.equal(keys1.length, 28, "should spawn requested count of daily farm grass tufts");
  assert.equal(keys2.length, 28);
  assert.notDeepEqual(keys1, keys2, "different UTC days should produce different random grass positions");

  const bridgeSet = new Set((farm.bridges || []).map((b) => `${b.tx},${b.ty}`));
  const fb = farm.fieldBounds!;
  for (const k of keys1) {
    assert.equal(day1[k], true);
    const [tx, ty] = k.split(",").map(Number);
    assert.equal(farm.vx?.[ty]?.[tx], 1);
    assert.equal(farm.vx?.[ty]?.[tx + 1], 1);
    assert.equal(farm.vx?.[ty + 1]?.[tx], 1);
    assert.equal(farm.vx?.[ty + 1]?.[tx + 1], 1);
    assert.ok(!farm.stone?.[ty]?.[tx], `grass (${tx},${ty}) must not spawn on stone`);
    assert.ok(!farm.pavement?.[ty]?.[tx], `grass (${tx},${ty}) must not spawn on pavement`);
    assert.ok(!bridgeSet.has(k), `grass (${tx},${ty}) must not spawn on bridge`);
    assert.ok(
      !(tx >= fb.x0 && tx <= fb.x1 && ty >= fb.y0 && ty <= fb.y1),
      `grass (${tx},${ty}) must not block crop fieldBounds`
    );
    const cx = tx * 16 + 8;
    const cy = ty * 16 + 8;
    for (const o of farm.objects) {
      if (!o.col) continue;
      assert.ok(
        !(cx >= o.col.x && cx <= o.col.x + o.col.w && cy >= o.col.y && cy <= o.col.y + o.col.h),
        `grass (${tx},${ty}) must not overlap solid object ${o.frame || o.kind}`
      );
    }
  }
});
