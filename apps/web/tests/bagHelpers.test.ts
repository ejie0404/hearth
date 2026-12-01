import assert from "node:assert/strict";
import test from "node:test";
import { categorizeBagItem, describeBagItem, sortAndMergeBagSlots } from "../src/engine/bagHelpers.js";

test("categorizeBagItem classifies seeds, crops/food, ores/gems, and crafted/forage cleanly", () => {
  assert.equal(categorizeBagItem("seed:turnip"), "seeds");
  assert.equal(categorizeBagItem("turnip"), "crops_food");
  assert.equal(categorizeBagItem("tonic"), "crops_food");
  assert.equal(categorizeBagItem("fish-gold"), "crops_food");
  assert.equal(categorizeBagItem("ore-bronze"), "ores_gems");
  assert.equal(categorizeBagItem("bar-gold"), "ores_gems");
  assert.equal(categorizeBagItem("diamond"), "ores_gems");
  assert.equal(categorizeBagItem("sprinkler-bronze"), "crafted_forage");
  assert.equal(categorizeBagItem("seashell"), "crafted_forage");
});

test("describeBagItem returns human-readable info for seeds, food, tools/placeables, and fish", () => {
  const turnipSeed = describeBagItem("seed:turnip");
  assert.equal(turnipSeed.name, "Turnip Seeds");
  assert.ok(turnipSeed.summary.includes("Spring"));

  const tonic = describeBagItem("tonic");
  assert.ok(tonic.summary.includes("+40 Stamina"));

  const goldSprinkler = describeBagItem("sprinkler-gold");
  assert.ok(goldSprinkler.summary.includes("5×5"));

  const carp = describeBagItem("fish-gold");
  assert.ok(carp.usageHint.includes("Captain Finn"));
});

test("sortAndMergeBagSlots merges partial stacks up to STACK_MAX=10 and sorts by category then name", () => {
  const input = [
    { id: "seashell", qty: 2 },
    { id: "seed:turnip", qty: 6 },
    { id: "diamond", qty: 1 },
    { id: "seed:turnip", qty: 7 },
    { id: "turnip", qty: 4 },
    { id: "ore-bronze", qty: 3 },
  ];
  const out = sortAndMergeBagSlots(input);

  // Category order: seeds -> crops_food -> ores_gems -> crafted_forage
  assert.deepEqual(out, [
    { id: "seed:turnip", qty: 10 },
    { id: "seed:turnip", qty: 3 },
    { id: "turnip", qty: 4 },
    { id: "ore-bronze", qty: 3 },
    { id: "diamond", qty: 1 },
    { id: "seashell", qty: 2 },
  ]);
});
