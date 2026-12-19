import assert from "node:assert/strict";
import test from "node:test";
import {
  COOKING_RECIPES,
  ITEMS,
  LIVESTOCK_CAPS,
  applyCompostToCrop,
  createCropState,
  getToolTargetTiles,
  mineSwingStaminaCost,
} from "@hearthroot/shared";
import { canAddAnimalToPen } from "../src/engine/animalFeeding.js";
import {
  SRC_TILE,
  TILE_CENTER_X,
  TILE_FOOT_Y,
  advanceGridStep,
  type GridPlayerState,
} from "../src/engine/gridMovement.js";
import {
  api,
  buildStreamWsUrl,
  loadStoredSession,
  saveStoredSession,
  type AuthSession,
} from "../src/net/apiClient.js";

function makePlayer(tx = 4, ty = 4): GridPlayerState {
  return {
    tx,
    ty,
    x: tx * SRC_TILE + TILE_CENTER_X,
    y: ty * SRC_TILE + TILE_FOOT_Y,
    dir: "right",
    moving: false,
    running: false,
    step: null,
  };
}

test("advanceGridStep speedMult = 1.45 moves 1.45x faster than speedMult = 1", () => {
  const walkBase = makePlayer(2, 2);
  const walkMounted = makePlayer(2, 2);
  const open = () => true;
  const noopArrive = () => false;

  // Advance a single 0.1s frame at base walk speed (64 * 0.1 = 6.4 px) vs mounted (64 * 1.45 * 0.1 = 9.28 px)
  advanceGridStep(walkBase, 0.1, false, () => "right", open, noopArrive, undefined, 1);
  advanceGridStep(walkMounted, 0.1, false, () => "right", open, noopArrive, undefined, 1.45);

  assert.ok(walkBase.step, "base player should be mid-step");
  assert.ok(walkMounted.step, "mounted player should be mid-step");
  const ratio = walkMounted.step.dist / walkBase.step.dist;
  assert.ok(Math.abs(ratio - 1.45) < 1e-9, `expected 1.45x distance ratio, got ${ratio}`);

  // Also verify backward compatibility when speedMult is omitted (defaults to 1)
  const walkDefault = makePlayer(2, 2);
  advanceGridStep(walkDefault, 0.1, false, () => "right", open, noopArrive);
  assert.equal(walkDefault.step?.dist, walkBase.step.dist);
});

test("canAddAnimalToPen enforces LIVESTOCK_CAPS per building habitat", () => {
  const cows = Array.from({ length: LIVESTOCK_CAPS.barn }, (_, i) => ({ kind: "cow" as const, id: `c${i}` }));
  const fullBarn = canAddAnimalToPen(cows, "cow");
  assert.equal(fullBarn.ok, false);
  assert.equal(fullBarn.count, LIVESTOCK_CAPS.barn);
  assert.equal(fullBarn.cap, LIVESTOCK_CAPS.barn);

  // Adding a chicken to an empty coop still succeeds even if the barn is full
  const openCoop = canAddAnimalToPen(cows, "chicken");
  assert.equal(openCoop.ok, true);
  assert.equal(openCoop.count, 0);
  assert.equal(openCoop.cap, LIVESTOCK_CAPS.coop);

  // Horses check ranch cap
  const horses = Array.from({ length: LIVESTOCK_CAPS.ranch }, (_, i) => ({ kind: "horse" as const, id: `h${i}` }));
  assert.equal(canAddAnimalToPen(horses, "horse").ok, false);

  // Custom caps override works cleanly
  assert.equal(canAddAnimalToPen([{ kind: "pig" }], "pig", { barn: 4, coop: 4, pigpen: 1, ranch: 2 }).ok, false);
});

test("getToolTargetTiles returns 1 tile at tier 0 and expands AoE at higher tiers", () => {
  const hoeT0 = getToolTargetTiles("hoe", 0, 10, 14, "right");
  assert.equal(hoeT0.length, 1);
  assert.deepEqual(hoeT0[0], { tx: 10, ty: 14 });

  const waterT0 = getToolTargetTiles("water", 0, 10, 14, "down");
  assert.equal(waterT0.length, 1);
  assert.deepEqual(waterT0[0], { tx: 10, ty: 14 });

  const hoeT1 = getToolTargetTiles("hoe", 1, 10, 14, "right");
  assert.ok(hoeT1.length > 1, "upgraded hoe should target multiple tiles");
  assert.ok(
    hoeT1.some((t) => t.tx === 10 && t.ty === 14),
    "AoE footprint should include origin tile"
  );

  const waterT2 = getToolTargetTiles("water", 2, 10, 14, "up");
  assert.ok(waterT2.length >= hoeT1.length, "tier 2 watering can should cover >= tier 1 AoE");
});

test("apiClient WebSocket URL omits ?token= and authenticates via auth frame; session persists demoMode/displayName/walletKind", () => {
  assert.equal(buildStreamWsUrl({ protocol: "https:", host: "play.hearthroot.gg" }), "wss://play.hearthroot.gg/v1/stream");
  assert.equal(buildStreamWsUrl({ protocol: "http:", host: "localhost:5173" }), "ws://localhost:5173/v1/stream");

  const origStorage = (globalThis as { localStorage?: Storage }).localStorage;
  const origLocation = (globalThis as { location?: Location }).location;
  const origWs = (globalThis as { WebSocket?: typeof WebSocket }).WebSocket;

  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
    removeItem: (k: string) => {
      mem.delete(k);
    },
    clear: () => mem.clear(),
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    get length() {
      return mem.size;
    },
  } as Storage;

  const createdUrls: string[] = [];
  const sentFrames: string[] = [];
  class MockWebSocket {
    static OPEN = 1;
    readyState = 1;
    private handlers = new Map<string, Array<(ev: unknown) => void>>();
    constructor(url: string) {
      createdUrls.push(url);
    }
    addEventListener(type: string, cb: (ev: unknown) => void) {
      const list = this.handlers.get(type) ?? [];
      list.push(cb);
      this.handlers.set(type, list);
      if (type === "open") cb({});
    }
    send(data: string) {
      sentFrames.push(data);
    }
    close() {}
  }

  try {
    Object.defineProperty(globalThis, "localStorage", { value: mockStorage, configurable: true });
    Object.defineProperty(globalThis, "location", {
      value: { protocol: "https:", host: "api.hearthroot.test" },
      configurable: true,
    });
    Object.defineProperty(globalThis, "WebSocket", { value: MockWebSocket, configurable: true });

    const session: AuthSession = {
      token: "jwt-secret-token",
      accountId: "acc_1",
      walletPubkey: "DemoWalletPubkey111",
      displayName: "Rowan",
      demoMode: true,
      farmId: "farm_1",
      walletKind: "demo",
    };
    saveStoredSession(session);
    const reloaded = loadStoredSession();
    assert.deepEqual(reloaded, session);

    saveStoredSession(null);
    assert.equal(loadStoredSession(), null);

    const handle = api.connectStream(() => {}, { token: "jwt-secret-token", accountId: "acc_1", farmId: "farm_1" });
    assert.equal(createdUrls.length, 1);
    assert.equal(createdUrls[0], "wss://api.hearthroot.test/v1/stream");
    assert.equal(createdUrls[0].includes("token="), false, "WS URL must not expose token in query string");
    const parsedFrames = sentFrames.map((f) => JSON.parse(f) as Record<string, unknown>);
    assert.ok(
      parsedFrames.some((f) => f.op === "auth" && f.token === "jwt-secret-token"),
      "WS connection should authenticate via auth frame"
    );
    handle.close();
  } finally {
    Object.defineProperty(globalThis, "localStorage", { value: origStorage, configurable: true });
    Object.defineProperty(globalThis, "location", { value: origLocation, configurable: true });
    Object.defineProperty(globalThis, "WebSocket", { value: origWs, configurable: true });
  }
});

test("applyCompostToCrop, mineSwingStaminaCost, and COOKING_RECIPES work cleanly for web consumers", () => {
  const crop = createCropState("turnip", { name: "Turnip", sellPrice: 60, seasons: [0], growthHours: 3 }, 1000);
  const beforeTargetMs = crop.targetMs;
  const spedUp = applyCompostToCrop(crop);
  assert.ok(spedUp.targetMs < beforeTargetMs, "applying compost should reduce targetMs");
  assert.equal(spedUp.composted, true);

  const basicDeep = mineSwingStaminaCost(28, 0, "crystal");
  const diamondDeep = mineSwingStaminaCost(28, 5, "crystal");
  const shallowRock = mineSwingStaminaCost(2, 0, "rock");
  assert.ok(basicDeep >= shallowRock, "deeper crystal rocks should cost at least as much as shallow rocks");
  assert.ok(basicDeep >= diamondDeep, "higher hammer tier should not cost more stamina per swing");

  assert.ok(COOKING_RECIPES.length >= 3, "COOKING_RECIPES should include cooked dishes");
  for (const dishId of ["farm-omelette", "mushroom-stew", "herb-baked-fish"] as const) {
    assert.ok(ITEMS[dishId], `ITEMS should define ${dishId}`);
    assert.ok(
      COOKING_RECIPES.some((r) => r.out === dishId),
      `COOKING_RECIPES should include ${dishId}`
    );
  }
});
