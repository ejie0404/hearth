// Run: node MineralTown2D/tests/items.test.js
const assert = require("node:assert");
const it = require("../items.js");

// Basic hoe takes 5 swings per tile; every upgrade is at least as fast.
const swings = it.TOOL_POWER.map((p) => Math.ceil(it.TILL_WORK / p));
assert.strictEqual(swings[0], 5);
for (let i = 1; i < swings.length; i++) assert.ok(swings[i] <= swings[i - 1]);

// Bag upgrades get bigger and much pricier.
for (let i = 1; i < it.BAG_TIERS.length; i++) {
  assert.ok(it.BAG_TIERS[i].slots > it.BAG_TIERS[i - 1].slots);
  assert.ok(it.BAG_TIERS[i].price >= it.BAG_TIERS[i - 1].price * 2, "each bag upgrade costs at least double");
}

// Stacking, room and all-or-nothing removal.
const bag = { tier: 0, slots: [] };
assert.strictEqual(it.bagRoom(bag, "egg"), 4 * it.STACK_MAX);
assert.strictEqual(it.bagAdd(bag, "egg", 12), 0); // 10 + 2
assert.deepStrictEqual(bag.slots, [{ id: "egg", qty: 10 }, { id: "egg", qty: 2 }]);
assert.strictEqual(it.bagAdd(bag, "ore-bronze", 25), 5); // only 2 slots left
assert.strictEqual(it.bagSize(bag), bag.slots.length);
assert.strictEqual(it.bagRoom(bag, "egg"), 8);
assert.strictEqual(it.bagRoom(bag, "diamond"), 0);
assert.strictEqual(it.bagRemove(bag, "egg", 13), false);
assert.strictEqual(it.bagCount(bag, "egg"), 12);
assert.strictEqual(it.bagRemove(bag, "egg", 12), true);
assert.strictEqual(it.bagCount(bag, "egg"), 0);
assert.strictEqual(bag.slots.length, 2);
assert.ok(it.bagHas(bag, { "ore-bronze": 20 }) && !it.bagHas(bag, { "ore-bronze": 21 }));

// Every recipe ingredient and output is a real item.
for (const r of [...it.SMELT, ...it.UPGRADE_COST.slice(1)]) {
  for (const id of Object.keys(r.needs)) assert.ok(it.ITEMS[id], `unknown ingredient ${id}`);
  if (r.out) assert.ok(it.ITEMS[r.out], `unknown output ${r.out}`);
}
assert.strictEqual(it.UPGRADE_COST.length, it.TIER_NAMES.length);

// Mine: shallow floors never give rare finds; deep floors can; every drop has an HP.
const seen = (floor) => new Set(Array.from({ length: 1000 }, (_, i) => it.mineDrop(floor, i / 1000)));
assert.ok(!seen(1).has("ore-gold") && !seen(4).has("diamond") && seen(1).has("ore-bronze"));
assert.ok(seen(20).has("diamond") && seen(25).has("ore-platinum"));
for (const f of [1, 5, 10, 15, 20, 40]) for (const id of seen(f)) assert.ok(it.MINE_ROCK_HP[id], `no HP for ${id}`);
// Workbench: every ingredient and output exists; readiness checks bag items and counters.
for (const r of it.CRAFTS) {
  for (const id of Object.keys(r.needs)) assert.ok(it.ITEMS[id], `unknown craft ingredient ${id}`);
  for (const k of Object.keys(r.res)) assert.ok(["wood", "stone", "fodder"].includes(k), `unknown counter ${k}`);
  assert.ok(r.key ? r.label : it.ITEMS[r.out], `craft output ${r.out} has no item or label`);
}
const compost = it.CRAFTS.find((r) => r.out === "compost");
assert.ok(!it.craftReady({ tier: 0, slots: [] }, { fodder: 2 }, compost) && it.craftReady({ tier: 0, slots: [] }, { fodder: 3 }, compost));
const sprinkler = it.CRAFTS.find((r) => r.out === "sprinkler-bronze");
assert.ok(!it.craftReady({ tier: 0, slots: [] }, { stone: 9, wood: 9 }, sprinkler));
assert.ok(it.craftReady({ tier: 0, slots: [{ id: "bar-bronze", qty: 1 }] }, { stone: 2, wood: 1 }, sprinkler));

// Sprinkler reach: 4 / 8 / 24 tiles, never its own tile.
assert.strictEqual(it.sprinklerTiles("sprinkler-bronze", 5, 5).length, 4);
assert.ok(!it.sprinklerTiles("sprinkler-bronze", 5, 5).some(([x, y]) => x !== 5 && y !== 5));
assert.strictEqual(it.sprinklerTiles("sprinkler-silver", 5, 5).length, 8);
assert.strictEqual(it.sprinklerTiles("sprinkler-gold", 5, 5).length, 24);
assert.ok(!it.sprinklerTiles("sprinkler-gold", 5, 5).some(([x, y]) => x === 5 && y === 5));
console.log("items ok");
