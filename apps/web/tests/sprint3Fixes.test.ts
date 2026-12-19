import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  DAY_MS,
  WORLD_EPOCH_UTC,
  activeWeeklyEvent,
  isSeasonalBirthday,
  legacyBirthdayToSeasonal,
} from "@hearthroot/shared";
import { paginateGiftCandidates, resolveSaveStorageKey } from "../src/engine/gameRuntime.js";
import { getVillagerBackSprite } from "../src/engine/gbaCharacterSprites.js";
import type { LegacyCharacter } from "../src/legacy/globals.js";
import {
  api,
  type FarmActionPayload,
  type ServerFarmSnapshot,
} from "../src/net/apiClient.js";

test("resolveSaveStorageKey isolates guest and wallet saves and sanitizes account IDs", () => {
  assert.equal(resolveSaveStorageKey(), "hearthcroft_save_v2_guest");
  assert.equal(resolveSaveStorageKey(null), "hearthcroft_save_v2_guest");
  assert.equal(resolveSaveStorageKey(""), "hearthcroft_save_v2_guest");

  const walletKeyA = resolveSaveStorageKey("acc-wallet-123");
  const walletKeyB = resolveSaveStorageKey("acc-wallet-456");
  assert.equal(walletKeyA, "hearthcroft_save_v2_acc-wallet-123");
  assert.equal(walletKeyB, "hearthcroft_save_v2_acc-wallet-456");
  assert.notEqual(walletKeyA, walletKeyB);
  assert.notEqual(walletKeyA, resolveSaveStorageKey(null));

  const sanitized = resolveSaveStorageKey("acct:foo/bar baz@1");
  assert.equal(sanitized, "hearthcroft_save_v2_acct_foo_bar_baz_1");
  assert.match(sanitized, /^hearthcroft_save_v2_[a-zA-Z0-9_-]+$/);
});

test("legacyBirthdayToSeasonal and isSeasonalBirthday map all 34 NPCs into valid seasonal days", () => {
  const charsPath = path.resolve(import.meta.dirname, "../public/legacy/characters.js");
  const src = fs.readFileSync(charsPath, "utf8");
  const matches = [...src.matchAll(/id:\s*"([^"]+)"[\s\S]*?birthday:\s*\[(\d+),\s*(\d+)\]/g)];
  assert.equal(matches.length, 34, `expected 34 NPCs in characters.js, found ${matches.length}`);

  for (const m of matches) {
    const npcId = m[1];
    const month0 = Number(m[2]);
    const dayOfMonth = Number(m[3]);
    const mapped = legacyBirthdayToSeasonal(month0, dayOfMonth);

    assert.ok(
      mapped.season >= 0 && mapped.season <= 3,
      `${npcId} mapped season ${mapped.season} out of [0..3]`
    );
    assert.ok(
      mapped.seasonDay >= 1 && mapped.seasonDay <= 7,
      `${npcId} mapped seasonDay ${mapped.seasonDay} out of [1..7]`
    );

    const bday: [number, number] = [month0, dayOfMonth];
    assert.equal(
      isSeasonalBirthday(bday, { season: mapped.season, seasonDay: mapped.seasonDay }),
      true,
      `${npcId} should match its own seasonal birthday`
    );

    const nextDay = (mapped.seasonDay % 7) + 1;
    assert.equal(
      isSeasonalBirthday(bday, { season: mapped.season, seasonDay: nextDay }),
      false,
      `${npcId} should not match a different day in the same season`
    );
    const nextSeason = (mapped.season + 1) % 4;
    assert.equal(
      isSeasonalBirthday(bday, { season: nextSeason, seasonDay: mapped.seasonDay }),
      false,
      `${npcId} should not match a different season on the same day`
    );
  }
});

test("activeWeeklyEvent enforces Grace Day, Harvest Moon, and Harvest Festival rules", () => {
  // WORLD_EPOCH_UTC is Sunday 00:00 UTC (seasonDay = 1)
  const graceEvt = activeWeeklyEvent(WORLD_EPOCH_UTC + 2 * 3600_000, WORLD_EPOCH_UTC);
  assert.equal(graceEvt.kind, "season_grace");
  assert.equal(graceEvt.cropGrowthMult, 1);
  assert.equal(graceEvt.giftBonusMult, 1);
  assert.equal(graceEvt.fishRareBonus, 0);
  assert.equal(graceEvt.seasonPointsBonus, 0);

  // Mid-week Tuesday (seasonDay = 3): no special weekly event
  const normalEvt = activeWeeklyEvent(WORLD_EPOCH_UTC + 2 * DAY_MS + 3600_000, WORLD_EPOCH_UTC);
  assert.equal(normalEvt.kind, null);
  assert.equal(normalEvt.cropGrowthMult, 1);
  assert.equal(normalEvt.giftBonusMult, 1);
  assert.equal(normalEvt.fishRareBonus, 0);
  assert.equal(normalEvt.seasonPointsBonus, 0);

  // Friday (seasonDay = 6): Harvest Moon
  const moonEvt = activeWeeklyEvent(WORLD_EPOCH_UTC + 5 * DAY_MS + 3600_000, WORLD_EPOCH_UTC);
  assert.equal(moonEvt.kind, "harvest_moon");
  assert.equal(moonEvt.cropGrowthMult, 1.25);
  assert.equal(moonEvt.giftBonusMult, 1);
  assert.equal(moonEvt.fishRareBonus, 0.15);
  assert.equal(moonEvt.seasonPointsBonus, 0);

  // Saturday (seasonDay = 7): Harvest Festival
  const festEvt = activeWeeklyEvent(WORLD_EPOCH_UTC + 6 * DAY_MS + 3600_000, WORLD_EPOCH_UTC);
  assert.equal(festEvt.kind, "harvest_festival");
  assert.equal(festEvt.cropGrowthMult, 1);
  assert.equal(festEvt.giftBonusMult, 1.25);
  assert.equal(festEvt.fishRareBonus, 0);
  assert.equal(festEvt.seasonPointsBonus, 5);
});

test("paginateGiftCandidates merges duplicates, excludes seeds, sorts loved > liked > neutral > disliked, and paginates", () => {
  const slots = [
    { id: "seed:turnip", qty: 10 },
    { id: "fish-small", qty: 2 },
    { id: "turnip", qty: 1 },
    { id: "strawberry", qty: 3 },
    { id: "egg", qty: 4 },
    { id: "strawberry", qty: 2 }, // duplicate stack should merge to 5
    { id: "berry-tart", qty: 1 },
    { id: "potato", qty: 2 },
    { id: "cabbage", qty: 1 },
    { id: "radish", qty: 3 },
    { id: "empty-zero", qty: 0 },
  ];

  const prefs: Record<string, "love" | "like" | "neutral" | "dislike"> = {
    strawberry: "love",
    "berry-tart": "love",
    turnip: "like",
    egg: "like",
    "fish-small": "dislike",
  };
  const getReaction = (id: string) => prefs[id] ?? "neutral";

  const page0 = paginateGiftCandidates(slots, getReaction, 0, 4);
  assert.equal(page0.totalItems, 8);
  assert.equal(page0.totalPages, 2);
  assert.equal(page0.page, 0);
  assert.equal(page0.hasPrev, false);
  assert.equal(page0.hasNext, true);
  assert.deepEqual(
    page0.items.map((i) => ({ id: i.id, qty: i.qty, reaction: i.reaction })),
    [
      { id: "berry-tart", qty: 1, reaction: "love" },
      { id: "strawberry", qty: 5, reaction: "love" },
      { id: "egg", qty: 4, reaction: "like" },
      { id: "turnip", qty: 1, reaction: "like" },
    ]
  );

  const page1 = paginateGiftCandidates(slots, getReaction, 1, 4);
  assert.equal(page1.page, 1);
  assert.equal(page1.hasPrev, true);
  assert.equal(page1.hasNext, false);
  assert.deepEqual(
    page1.items.map((i) => ({ id: i.id, qty: i.qty, reaction: i.reaction })),
    [
      { id: "cabbage", qty: 1, reaction: "neutral" },
      { id: "potato", qty: 2, reaction: "neutral" },
      { id: "radish", qty: 3, reaction: "neutral" },
      { id: "fish-small", qty: 2, reaction: "dislike" },
    ]
  );

  // Out-of-bounds page clamps cleanly
  const clamped = paginateGiftCandidates(slots, getReaction, 99, 4);
  assert.equal(clamped.page, 1);
  assert.equal(clamped.items.length, 4);
});

test("apiClient FarmActionPayload and ServerFarmSnapshot support set_relationship and feed_trough contracts", async () => {
  const sentPayloads: Array<{ url: string; body: FarmActionPayload }> = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const parsed = JSON.parse(String(init?.body || "{}")) as FarmActionPayload;
    sentPayloads.push({ url: String(input), body: parsed });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  try {
    const feedPayload: FarmActionPayload = {
      action: "feed_trough",
      zone: "barn",
      penId: "barn",
    };
    const relPayload: FarmActionPayload = {
      action: "set_relationship",
      npcId: "mei",
      relationship: "married",
      itemId: "jewel-diamond",
    };
    await api.farmAction("tok", "farm-1", feedPayload);
    await api.farmAction("tok", "farm-1", relPayload);

    assert.equal(sentPayloads.length, 2);
    assert.equal(sentPayloads[0].body.zone, "barn");
    assert.equal(sentPayloads[0].body.penId, "barn");
    assert.equal(sentPayloads[1].body.action, "set_relationship");
    assert.equal(sentPayloads[1].body.relationship, "married");
    assert.equal(sentPayloads[1].body.itemId, "jewel-diamond");

    const bondSample: NonNullable<ServerFarmSnapshot["npcBonds"]> = {
      mei: { heartsPts: 1000, relationship: "married" },
    };
    assert.equal(bondSample.mei.relationship, "married");
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("getVillagerBackSprite returns null cleanly when no matching down frame exists", () => {
  const dummyNpc = {
    id: "test_npc",
    name: "Test",
    ageGroup: "adult",
    home: "farm",
    household: "Test",
    role: "Test",
    sheet: "npcs",
    prefix: "missing_prefix",
    birthday: [0, 1] as [number, number],
    hint: "",
    loves: [],
    likes: [],
    dislikes: [],
    schedule: [],
    intro: "",
    lines: [],
  } satisfies LegacyCharacter;

  const res = getVillagerBackSprite(dummyNpc, {} as HTMLImageElement, {}, "idle-a");
  assert.equal(res, null);
});
