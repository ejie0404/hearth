import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  HOT_SPRING_TICK_GAIN,
  HOT_SPRING_TICK_SEC,
  advanceHotSpringSoak,
  isHotSpringRimBlocked,
  isHotSpringWaterTile,
  isPointInHotSpring,
} from "../src/engine/hotSpring.js";
import { enhanceWorldZones, type WorldZone } from "../src/engine/worldEnhancer.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORLD_MAPS_PATH = path.resolve(__dirname, "../public/assets/world_maps.json");

test("enhanceWorldZones clears square hot-spring pond vertices while preserving river", () => {
  const raw = JSON.parse(fs.readFileSync(WORLD_MAPS_PATH, "utf8")) as {
    zones: Record<string, WorldZone>;
  };
  enhanceWorldZones(raw.zones);
  const forest = raw.zones.forest;
  assert.ok(forest?.vx, "forest terrain grid should exist");

  // Rectangular hot spring vertices must now be grass (1) so no square pond box renders
  for (let ty = 18; ty <= 23; ty++) {
    for (let tx = 28; tx <= 35; tx++) {
      assert.equal(forest.vx[ty]?.[tx], 1, `forest.vx[${ty}][${tx}] should be cleared to grass`);
    }
  }
  // River vertices at tx=23..24 remain intact water (0)
  assert.equal(forest.vx[18]?.[23], 0);
  assert.equal(forest.vx[20]?.[24], 0);
});

test("isHotSpringRimBlocked keeps cedar bath deck and water basin walkable", () => {
  // Cedar entry deck tiles on west rim
  assert.equal(isHotSpringRimBlocked("forest", 29, 20), false);
  assert.equal(isHotSpringRimBlocked("forest", 29, 21), false);

  // All 12 thermal water tiles inside the pool
  for (let ty = 19; ty <= 21; ty++) {
    for (let tx = 30; tx <= 33; tx++) {
      assert.equal(isHotSpringRimBlocked("forest", tx, ty), false);
      assert.equal(isHotSpringWaterTile("forest", tx, ty), true);
    }
  }

  // Boulder & north fence perimeter tiles remain solid
  assert.equal(isHotSpringRimBlocked("forest", 29, 18), true);
  assert.equal(isHotSpringRimBlocked("forest", 31, 18), true);
  assert.equal(isHotSpringRimBlocked("forest", 34, 20), true);
  assert.equal(isHotSpringRimBlocked("forest", 31, 22), true);
  assert.equal(isHotSpringRimBlocked("forest", 29, 19), true);

  // World-point submersion check triggers cleanly inside the water and stays false on deck
  assert.equal(isPointInHotSpring("forest", 29.2 * 16, 20.5 * 16), false);
  assert.equal(isPointInHotSpring("forest", 31.5 * 16, 20.5 * 16), true);
  assert.equal(isPointInHotSpring("farm", 31.5 * 16, 20.5 * 16), false);
});

test("advanceHotSpringSoak restores stamina periodically and resets on exit", () => {
  let state = { inWater: false, timerSec: 0, notifiedFull: false };
  let stamina = 88;
  const maxStamina = 100;

  // Step 1: Enter water for 0.5s -> justEntered true, no tick yet
  const s1 = advanceHotSpringSoak(state, true, 0.5, stamina, maxStamina);
  state = s1.nextState;
  assert.equal(s1.justEntered, true);
  assert.equal(s1.staminaGain, 0);

  // Step 2: Reach 2.0s total -> awards +5 STA
  const s2 = advanceHotSpringSoak(state, true, HOT_SPRING_TICK_SEC - 0.5, stamina, maxStamina);
  state = s2.nextState;
  stamina += s2.staminaGain;
  assert.equal(s2.justEntered, false);
  assert.equal(s2.staminaGain, HOT_SPRING_TICK_GAIN);
  assert.equal(stamina, 93);

  // Step 3: Stay 4.0s more -> awards remaining +7 STA (clamped to maxStamina 100) and fires becameFull
  const s3 = advanceHotSpringSoak(state, true, HOT_SPRING_TICK_SEC * 2, stamina, maxStamina);
  state = s3.nextState;
  stamina += s3.staminaGain;
  assert.equal(s3.staminaGain, 7);
  assert.equal(stamina, 100);
  assert.equal(s3.becameFull, true);

  // Step 4: Leave water -> resets soak state cleanly
  const s4 = advanceHotSpringSoak(state, false, 0.1, stamina, maxStamina);
  assert.deepEqual(s4.nextState, { inWater: false, timerSec: 0, notifiedFull: false });
});
