import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { SHOP_BUYABLE_ITEMS, isItemSellableAtShop } from "@hearthroot/shared";
import { indoorHabitatForAnimal, type AnimalKind } from "../src/engine/animalFeeding.js";
import { HOT_SPRING_TICK_GAIN, HOT_SPRING_TICK_SEC, advanceHotSpringSoak } from "../src/engine/hotSpring.js";
import { getHouseTierSpec } from "../src/engine/houseTiers.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

interface LegacyInteriorFurnitureLike {
  kind?: string;
  tx: number;
  ty: number;
  w?: number;
  h?: number;
  solid?: boolean;
  mirror?: boolean;
}

interface LegacyInteriorLike {
  id: string;
  width: number;
  height: number;
  furniture: LegacyInteriorFurnitureLike[];
}

function buyableItemIdSet(raw: unknown): Set<string> {
  if (raw instanceof Set) {
    return new Set(Array.from(raw, (v) => String(v)));
  }
  if (Array.isArray(raw)) {
    return new Set(raw.map((v) => String(v)));
  }
  if (raw && typeof raw === "object") {
    const out = new Set<string>();
    for (const [k, v] of Object.entries(raw)) {
      if (Array.isArray(v)) {
        for (const id of v) out.add(String(id));
      } else if (v) {
        out.add(k);
      }
    }
    return out;
  }
  return new Set();
}

test("SHOP_BUYABLE_ITEMS excludes rare crafted/mined valuables and includes consumables & supplies", () => {
  const buyable = buyableItemIdSet(SHOP_BUYABLE_ITEMS);

  for (const excluded of ["diamond", "sprinkler-gold", "bar-platinum", "jewel-diamond"]) {
    assert.equal(buyable.has(excluded), false, `SHOP_BUYABLE_ITEMS must exclude ${excluded}`);
  }
  for (const included of ["berry-tart", "tonic", "compost", "fodder"]) {
    assert.equal(buyable.has(included), true, `SHOP_BUYABLE_ITEMS must include ${included}`);
  }
});

test("isItemSellableAtShop routes crops/forage, produce, and ores/bars/diamond to the right shops", () => {
  // Crops & forage -> seeds
  for (const id of ["turnip", "strawberry", "pumpkin", "flower-pink", "wild-mushroom", "seashell"]) {
    assert.equal(isItemSellableAtShop(id, "seeds"), true, `${id} should be sellable at seeds`);
    assert.equal(isItemSellableAtShop(id, "smithy"), false, `${id} should not be sellable at smithy`);
  }

  // Produce -> poultry & seeds
  for (const id of ["egg", "fresh-milk", "gold-milk", "truffle"]) {
    assert.equal(isItemSellableAtShop(id, "poultry"), true, `${id} should be sellable at poultry`);
    assert.equal(isItemSellableAtShop(id, "seeds"), true, `${id} should be sellable at seeds`);
    assert.equal(isItemSellableAtShop(id, "smithy"), false, `${id} should not be sellable at smithy`);
  }

  // Ores, bars, and diamond -> smithy
  for (const id of ["ore-bronze", "ore-gold", "bar-silver", "bar-platinum", "diamond"]) {
    assert.equal(isItemSellableAtShop(id, "smithy"), true, `${id} should be sellable at smithy`);
    assert.equal(isItemSellableAtShop(id, "seeds"), false, `${id} should not be sellable at seeds`);
    assert.equal(isItemSellableAtShop(id, "poultry"), false, `${id} should not be sellable at poultry`);
  }

  // Seeds are never sellable back to shops
  assert.equal(isItemSellableAtShop("seed:turnip", "seeds"), false);
});

test("getHouseTierSpec(1..4) uses valid floor/wall styles and includes a mirror prop", () => {
  const validFloorStyles = new Set(["wood-warm", "library-oak", "wood", "wood-dark"]);
  const validWallStyles = new Set(["timber", "wood", "plaster", "stone", "barn"]);

  for (const tier of [1, 2, 3, 4]) {
    const spec = getHouseTierSpec(tier) as {
      floorStyle: string;
      wallStyle: string;
      furniture?: LegacyInteriorFurnitureLike[];
    };
    assert.ok(
      validFloorStyles.has(spec.floorStyle),
      `Tier ${tier} floorStyle '${spec.floorStyle}' must be a valid renderer style`
    );
    assert.ok(
      validWallStyles.has(spec.wallStyle),
      `Tier ${tier} wallStyle '${spec.wallStyle}' must be a valid renderer style`
    );
    const hasMirror = (spec.furniture || []).some((f) => Boolean(f.mirror) || f.kind === "mirror");
    assert.equal(hasMirror, true, `Tier ${tier} should include a mirror prop`);
  }
});

test("advanceHotSpringSoak invariants and indoorHabitatForAnimal bounds keep livestock clear of solid furniture", () => {
  // 1. Hot spring soak invariants: no gain before tick, clamped at maxStamina, single becameFull, reset on exit
  let state = { inWater: false, timerSec: 0, notifiedFull: false };
  const sEnter = advanceHotSpringSoak(state, true, 0.25, 96, 100);
  assert.equal(sEnter.justEntered, true);
  assert.equal(sEnter.staminaGain, 0);
  state = sEnter.nextState;

  const sTick = advanceHotSpringSoak(state, true, HOT_SPRING_TICK_SEC, 96, 100);
  assert.equal(sTick.staminaGain, 4);
  assert.equal(sTick.becameFull, true);
  assert.equal(sTick.nextState.notifiedFull, true);
  state = sTick.nextState;

  // Already full: zero extra gain, becameFull does not re-fire
  const sFull = advanceHotSpringSoak(state, true, HOT_SPRING_TICK_SEC, 100, 100);
  assert.equal(sFull.staminaGain, 0);
  assert.equal(sFull.becameFull, false);

  // Below full with multi-tick dt awards exact clamped gain
  const sMulti = advanceHotSpringSoak({ inWater: true, timerSec: 0, notifiedFull: false }, true, HOT_SPRING_TICK_SEC * 2, 85, 100);
  assert.equal(sMulti.staminaGain, HOT_SPRING_TICK_GAIN * 2);
  assert.equal(sMulti.becameFull, false);

  // Leaving water resets soak state
  const sExit = advanceHotSpringSoak(sMulti.nextState, false, 0.5, 95, 100);
  assert.deepEqual(sExit.nextState, { inWater: false, timerSec: 0, notifiedFull: false });

  // 2. Animal indoor habitats stay clear of all solid furniture in interiors.js
  const interiorsPath = path.resolve(__dirname, "..", "public", "legacy", "interiors.js");
  const loaded = require(interiorsPath) as { INTERIOR_ZONES: Record<string, LegacyInteriorLike> };
  const zones = loaded.INTERIOR_ZONES;

  const cases: Array<{ kind: AnimalKind; slots: number[] }> = [
    { kind: "cow", slots: [0, 1, 2, 3, 4] },
    { kind: "chicken", slots: [0, 1, 2, 3, 4] },
    { kind: "pig", slots: [0, 1, 2] },
    { kind: "horse", slots: [0, 1, 2, 3] },
  ];

  for (const { kind, slots } of cases) {
    for (const slot of slots) {
      const b = indoorHabitatForAnimal(kind, slot);
      const zone = zones[b.zone];
      assert.ok(zone, `Interior zone '${b.zone}' should exist in interiors.js`);
      assert.ok(b.x >= b.minX && b.x <= b.maxX, `${kind}#${slot} spawn x must be within [${b.minX}, ${b.maxX}]`);
      assert.ok(b.y >= b.minY && b.y <= b.maxY, `${kind}#${slot} spawn y must be within [${b.minY}, ${b.maxY}]`);
      assert.ok(b.minX >= 16 && b.maxX <= (zone.width - 1) * 16, `${kind}#${slot} X bounds inside walls`);
      assert.ok(b.minY >= 32 && b.maxY <= (zone.height - 1) * 16, `${kind}#${slot} Y bounds inside walls`);

      for (const f of zone.furniture) {
        if (f.solid === false) continue;
        const fx0 = f.tx * 16;
        const fy0 = f.ty * 16;
        const fx1 = (f.tx + (f.w || 1)) * 16;
        const fy1 = (f.ty + (f.h || 1)) * 16;
        const overlaps = b.maxX > fx0 && b.minX < fx1 && b.maxY > fy0 && b.minY < fy1;
        assert.equal(
          overlaps,
          false,
          `${kind}#${slot} habitat [${b.minX}..${b.maxX}, ${b.minY}..${b.maxY}] overlaps solid ${f.kind} [${fx0}..${fx1}, ${fy0}..${fy1}] in ${b.zone}`
        );
      }
    }
  }
});
