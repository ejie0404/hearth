import test from "node:test";
import assert from "node:assert/strict";
import {
  ANIMAL_TOUCH_COOLDOWN_MS,
  collectNewlyTouchedAnimals,
  findInteractableNpc,
  findTargetedRanchGate,
  isTileInRanchGate,
  ranchGateKey,
  type AnimalTouchLike,
} from "../src/engine/interactions.js";
import { SRC_TILE, TILE_CENTER_X, TILE_FOOT_Y, type Dir } from "../src/engine/gridMovement.js";

function makePlayer(tx: number, ty: number, dir: Dir) {
  return {
    tx,
    ty,
    x: tx * SRC_TILE + TILE_CENTER_X,
    y: ty * SRC_TILE + TILE_FOOT_Y,
    dir,
  };
}

function makeNpc(id: string, tx: number, ty: number) {
  return {
    id,
    x: tx * SRC_TILE + TILE_CENTER_X,
    y: ty * SRC_TILE + TILE_FOOT_Y,
  };
}

test("ranch gate targeting matches both tiles of the 2-tile gate and produces stable keys", () => {
  const gates = [
    { kind: "ranch-gate", gateLabel: "Pig Pen Gate", x: 160, y: 320, w: 32 },
    { kind: "ranch-gate", gateLabel: "Horse Ranch Gate", x: 448, y: 320, w: 32 },
  ];

  assert.equal(ranchGateKey("farm", gates[0]), "farm:160,320");
  assert.equal(isTileInRanchGate(gates[0], 10, 20), true);
  assert.equal(isTileInRanchGate(gates[0], 11, 20), true);
  assert.equal(isTileInRanchGate(gates[0], 9, 20), false);
  assert.equal(isTileInRanchGate(gates[0], 12, 20), false);
  assert.equal(isTileInRanchGate(gates[0], 10, 19), false);

  assert.equal(findTargetedRanchGate(gates, 10, 20)?.gateLabel, "Pig Pen Gate");
  assert.equal(findTargetedRanchGate(gates, 29, 20)?.gateLabel, "Horse Ranch Gate");
  assert.equal(findTargetedRanchGate(gates, 15, 20), null);
});

test("findInteractableNpc requires close facing adjacency and rejects distant or behind-back NPCs", () => {
  const mei = makeNpc("mei", 10, 10);

  // Facing directly at NPC 1 tile away -> matches
  assert.equal(findInteractableNpc(makePlayer(10, 11, "up"), [mei], false)?.id, "mei");
  assert.equal(findInteractableNpc(makePlayer(9, 10, "right"), [mei], false)?.id, "mei");

  // Standing 1 tile away with back turned -> does NOT trigger chat
  assert.equal(findInteractableNpc(makePlayer(10, 11, "down"), [mei], false), null);

  // Standing 2 tiles away outdoors even while facing NPC -> does NOT trigger chat
  assert.equal(findInteractableNpc(makePlayer(10, 12, "up"), [mei], false), null);

  // Standing 2.5 tiles away -> rejected
  assert.equal(findInteractableNpc(makePlayer(12, 12, "up"), [mei], false), null);
});

test("findInteractableNpc reaches across a 1-tile interior shop counter when facing the counter", () => {
  const keeper = makeNpc("mei", 8, 4);
  // Player stands at (8, 6) facing up across counter at (8, 5) toward keeper at (8, 4)
  assert.equal(findInteractableNpc(makePlayer(8, 6, "up"), [keeper], false), null);
  assert.equal(findInteractableNpc(makePlayer(8, 6, "up"), [keeper], true)?.id, "mei");

  // Facing away from the counter does not talk across it
  assert.equal(findInteractableNpc(makePlayer(8, 6, "down"), [keeper], true), null);
});

test("all 4 farmhouse tiers include a north-wall back door to the farm backyard", async () => {
  const { buildFarmhouseInterior } = await import("../src/engine/houseTiers.js");
  for (const tier of [1, 2, 3, 4]) {
    const house = buildFarmhouseInterior(tier);
    const backExit = house.exits.find((e) => e.y0 === 1 && e.to === "farm");
    assert.ok(backExit, `Tier ${tier} farmhouse should have a back door exit to farm`);
    assert.equal(backExit.dir, "up");
  }
});

test("collectNewlyTouchedAnimals triggers once on contact, respects cooldown and hysteresis, and ignores other zones", () => {
  const animals: AnimalTouchLike[] = [
    { id: "chestnut", zone: "farm", kind: "horse", x: 100, y: 100 },
    { id: "pip", zone: "farm", kind: "chicken", x: 180, y: 100 },
    { id: "truffles", zone: "farm", kind: "pig", x: 240, y: 100 },
    { id: "daisy", zone: "farm", kind: "cow", x: 300, y: 100 },
    { id: "other", zone: "town", kind: "horse", x: 100, y: 100 },
  ];
  const cooldowns = new Map<string, number>();
  const touching = new Set<string>();

  // Far away -> no triggers
  assert.deepEqual(
    collectNewlyTouchedAnimals({ x: 50, y: 50 }, "farm", animals, 1000, cooldowns, touching),
    []
  );

  // Touching horse -> triggers horse once (ignores horse in "town")
  const hit1 = collectNewlyTouchedAnimals({ x: 112, y: 100 }, "farm", animals, 1000, cooldowns, touching);
  assert.deepEqual(hit1.map((a) => a.id), ["chestnut"]);

  // Standing still next to horse -> does not spam
  assert.deepEqual(
    collectNewlyTouchedAnimals({ x: 112, y: 100 }, "farm", animals, 1500, cooldowns, touching),
    []
  );

  // Stepping away and back before cooldown expires -> still suppressed
  collectNewlyTouchedAnimals({ x: 140, y: 100 }, "farm", animals, 2000, cooldowns, touching);
  assert.deepEqual(
    collectNewlyTouchedAnimals({ x: 110, y: 100 }, "farm", animals, 2100, cooldowns, touching),
    []
  );

  // Stepping away past hysteresis and returning after cooldown -> triggers again
  collectNewlyTouchedAnimals({ x: 140, y: 100 }, "farm", animals, 1000 + ANIMAL_TOUCH_COOLDOWN_MS + 100, cooldowns, touching);
  const hit2 = collectNewlyTouchedAnimals(
    { x: 110, y: 100 },
    "farm",
    animals,
    1000 + ANIMAL_TOUCH_COOLDOWN_MS + 200,
    cooldowns,
    touching
  );
  assert.deepEqual(hit2.map((a) => a.id), ["chestnut"]);

  // Touching chicken, pig, cow individually works
  assert.deepEqual(
    collectNewlyTouchedAnimals({ x: 185, y: 100 }, "farm", animals, 5000, cooldowns, touching).map((a) => a.kind),
    ["chicken"]
  );
  assert.deepEqual(
    collectNewlyTouchedAnimals({ x: 245, y: 100 }, "farm", animals, 5000, cooldowns, touching).map((a) => a.kind),
    ["pig"]
  );
  assert.deepEqual(
    collectNewlyTouchedAnimals({ x: 310, y: 100 }, "farm", animals, 5000, cooldowns, touching).map((a) => a.kind),
    ["cow"]
  );
});
