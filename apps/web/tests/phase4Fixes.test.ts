import assert from "node:assert/strict";
import test from "node:test";
import {
  HOUSE_ECHO_HARVEST_CHANCE,
  HOUSE_GRAND_ESTATE_TIER,
  SHOP_STOCK_BY_MODE,
  UPGRADABLE_TOOLS,
  sickleFodderYield,
} from "@hearthroot/shared";
import {
  drawMineDarkness,
  generateMineFloor,
} from "../src/engine/mineLayout.js";
import {
  api,
  type FarmActionPayload,
  type ServerAnimalDTO,
} from "../src/net/apiClient.js";
import { gameRuntime } from "../src/engine/gameRuntime.js";

test("UPGRADABLE_TOOLS includes sickle and sickleFodderYield scales across tiers 0..5", () => {
  assert.ok((UPGRADABLE_TOOLS as readonly string[]).includes("sickle"));
  const yields = [0, 1, 2, 3, 4, 5].map((tier) => sickleFodderYield(tier));
  assert.equal(yields[0], 1);
  for (let i = 1; i < yields.length; i++) {
    assert.ok(yields[i] >= yields[i - 1], `tier ${i} yield (${yields[i]}) should be >= tier ${i - 1} (${yields[i - 1]})`);
  }
  assert.ok(yields[5] > yields[0], "Diamond sickle should yield more fodder than Basic sickle");
});

test("Grand Estate constants and clinic animal-medicine stock are configured", () => {
  assert.equal(HOUSE_GRAND_ESTATE_TIER, 4);
  assert.equal(HOUSE_ECHO_HARVEST_CHANCE, 0.25);
  assert.ok(SHOP_STOCK_BY_MODE.clinic.includes("animal-medicine"));
});

test("generateMineFloor generates fungi floorProps on deep floors and drawMineDarkness accepts glowProps", () => {
  const b1 = generateMineFloor(1);
  assert.equal(
    b1.floorProps.some((p) => p.kind === "fungi"),
    false,
    "B1 should not spawn deep bioluminescent fungi"
  );

  let foundFungi = false;
  let sampleFungi: Array<{ tx: number; ty: number }> = [];
  for (let floor = 12; floor <= 25; floor++) {
    const layout = generateMineFloor(floor);
    const fungi = layout.floorProps.filter((p) => p.kind === "fungi");
    for (const f of fungi) {
      assert.equal(layout.walls[f.ty][f.tx], false, `fungi at (${f.tx},${f.ty}) on B${floor} must be on open tile`);
    }
    if (fungi.length > 0 && !foundFungi) {
      foundFungi = true;
      sampleFungi = fungi;
    }
  }
  assert.ok(foundFungi, "Expected deep mine floors (>=12) to generate fungi floorProps");

  const gradientCalls: Array<{ r1: number; stops: Array<[number, string]> }> = [];
  const makeMockCtx = () => {
    const ctx = {
      globalCompositeOperation: "source-over",
      fillStyle: "",
      save() {},
      restore() {},
      clearRect() {},
      fillRect() {},
      beginPath() {},
      arc() {},
      fill() {},
      drawImage() {},
      createRadialGradient(_x0: number, _y0: number, _r0: number, _x1: number, _y1: number, r1: number) {
        const stops: Array<[number, string]> = [];
        gradientCalls.push({ r1, stops });
        return {
          addColorStop(offset: number, color: string) {
            stops.push([offset, color]);
          },
        };
      },
    };
    return ctx as unknown as CanvasRenderingContext2D;
  };

  const mainCtx = makeMockCtx();
  const lightCtx = makeMockCtx();
  const mockCanvas = {
    width: 320,
    height: 240,
    getContext() {
      return lightCtx;
    },
  } as unknown as HTMLCanvasElement;

  drawMineDarkness(
    mainCtx,
    mockCanvas,
    320,
    240,
    160,
    120,
    160,
    40,
    1,
    false,
    15,
    0,
    null,
    null,
    sampleFungi.slice(0, 2)
  );

  // Player cutout + player warm ring + 2 fungi cutouts + 2 fungi teal glows
  assert.ok(
    gradientCalls.some((g) => Math.abs(g.r1 - 82) < 5),
    "Expected no-lantern outer radius around 82 * zoom"
  );
  assert.ok(
    gradientCalls.some((g) => g.stops.some(([, c]) => c === "rgba(105, 225, 195, 0.14)")),
    "Expected teal glow around glowing fungi props"
  );
});

test("apiClient FarmActionPayload and ServerAnimalDTO support brush_animal, treat_animal, and brushed", async () => {
  const sentPayloads: FarmActionPayload[] = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    const parsed = JSON.parse(String(init?.body || "{}")) as FarmActionPayload;
    sentPayloads.push(parsed);
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  try {
    const brushPayload: FarmActionPayload = {
      action: "brush_animal",
      animalId: "cow-1",
    };
    const treatPayload: FarmActionPayload = {
      action: "treat_animal",
      animalId: "cow-1",
    };
    await api.farmAction("tok", "farm-1", brushPayload);
    await api.farmAction("tok", "farm-1", treatPayload);

    assert.equal(sentPayloads.length, 2);
    assert.equal(sentPayloads[0].action, "brush_animal");
    assert.equal(sentPayloads[0].animalId, "cow-1");
    assert.equal(sentPayloads[1].action, "treat_animal");
    assert.equal(sentPayloads[1].animalId, "cow-1");

    const dto: ServerAnimalDTO = {
      id: "cow-1",
      name: "Bessie",
      kind: "cow",
      affection: 3,
      petted: true,
      brushed: true,
      produceReady: true,
      fedToday: true,
      daysUnfed: 0,
    };
    assert.equal(dto.brushed, true);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("gameRuntime exposes Phase 4 livestock brushing, medicine, echoHarvestActive, and checklist APIs", () => {
  const snap0 = gameRuntime.getSnapshot();
  assert.equal(typeof snap0.echoHarvestActive, "boolean");
  assert.equal(snap0.echoHarvestActive, false);
  assert.equal(snap0.checklist.dismissed, false);
  assert.equal(snap0.checklist.steps.length, 4);
  assert.ok(snap0.livestockList.length > 0);
  assert.equal(snap0.livestockList[0].brushed, false);

  const firstId = snap0.livestockList[0].id;
  const initAffection = snap0.livestockList[0].affection;
  gameRuntime.brushAnimal(firstId);
  const snapAfterBrush = gameRuntime.getSnapshot();
  assert.equal(snapAfterBrush.livestockList[0].brushed, true);
  assert.equal(snapAfterBrush.livestockList[0].affection, Math.min(10, initAffection + 1));
  assert.equal(
    snapAfterBrush.checklist.steps.find((s) => s.id === "tendedAnimal")?.done,
    true
  );

  // Treating without medicine in bag leaves animal state safe and warns cleanly
  gameRuntime.treatAnimal(firstId);
  assert.ok(
    gameRuntime.getSnapshot().toasts.some((t) => t.text.includes("Animal Tonic"))
  );

  // Opening worldmap marks usedGuide checklist step
  gameRuntime.setModal("worldmap");
  assert.equal(
    gameRuntime.getSnapshot().checklist.steps.find((s) => s.id === "usedGuide")?.done,
    true
  );
  gameRuntime.setModal(null);

  gameRuntime.dismissChecklist();
  assert.equal(gameRuntime.getSnapshot().checklist.dismissed, true);

  // Stardew Valley controls: autoRun defaults true, toggleJournal toggles journalOpen
  assert.equal(gameRuntime.getSnapshot().autoRun, true);
  gameRuntime.setAutoRun(false);
  assert.equal(gameRuntime.getSnapshot().autoRun, false);
  gameRuntime.setAutoRun(true);
  assert.equal(gameRuntime.getSnapshot().journalOpen, false);
  gameRuntime.toggleJournal();
  assert.equal(gameRuntime.getSnapshot().journalOpen, true);
  gameRuntime.toggleJournal();
  assert.equal(gameRuntime.getSnapshot().journalOpen, false);
});
