import test from "node:test";
import assert from "node:assert/strict";
import {
  WORLD_EPOCH_UTC,
  WEEK_MS,
  GRACE_MS,
  HOUR_MS,
  WATER_BUFF_MS,
  COSMETIC_DAY_MS,
  weeklyState,
  cosmeticMinuteOfDay,
  createCropState,
  advanceCrop,
  resolveSeasonRollover,
  CROPS,
  HOUSE_TIERS,
  CLAIM_MESSAGE_LEN,
  DEFAULT_VAULT_PROGRAM_ID,
  ANCHOR_CLAIM_DISCRIMINATOR,
  ANCHOR_DEPOSIT_DISCRIMINATOR,
  buildClaimMessageBytes,
  encodeVaultClaimIxData,
  encodeVaultDepositIxData,
  buildSiwsChallengeMessage,
  fishCatch,
  isMineCheckpointFloor,
  isMineElevatorFloor,
  mineDepthInfo,
  mineDrop,
  mineNextCheckpoint,
  mineRockHp,
  mineUnlockedCheckpoints,
  rollMineBreakDrops,
  COMBO_LEAD_IN_MS,
  COMBO_STEP_GAP_MS,
  FISH_COMBO,
  FISH_TABLE,
  comboPress,
  comboSteps,
  comboTiming,
  TILL_WORK,
  HOUSE_WELL_RESTED_TIER,
  HOUSE_WELL_RESTED_MAX_STAMINA,
  HOUSE_GRAND_ESTATE_TIER,
  HOUSE_ECHO_HARVEST_CHANCE,
  UPGRADABLE_TOOLS,
  sickleFodderYield,
  SHOP_BUYABLE_ITEMS,
  SHOP_STOCK_BY_MODE,
  LIVESTOCK_CAPS,
  TOOL_AOE_LABELS,
  getToolTargetTiles,
  ITEMS,
  COOKING_RECIPES,
  isItemSellableAtShop,
  mineSwingStaminaCost,
  applyCompostToCrop,
  sableForecast,
  DAY_MS,
  activeWeeklyEvent,
  legacyBirthdayToSeasonal,
  isSeasonalBirthday,
} from "@hearthroot/shared";

test("weeklyState rotates Spring->Summer->Autumn->Winter every Sunday 00:00 UTC", () => {
  assert.equal(new Date(WORLD_EPOCH_UTC).getUTCDay(), 0);
  for (let w = 0; w < 8; w++) {
    const start = WORLD_EPOCH_UTC + w * WEEK_MS;
    const ws = weeklyState(start);
    assert.equal(ws.season, w % 4);
    assert.equal(ws.year, Math.floor(w / 4) + 1);
    assert.equal(ws.inGraceWindow, true);
    assert.equal(weeklyState(start + GRACE_MS).inGraceWindow, false);
  }
});

test("cosmeticMinuteOfDay loops every 90 minutes", () => {
  assert.equal(cosmeticMinuteOfDay(WORLD_EPOCH_UTC), 360);
  assert.equal(cosmeticMinuteOfDay(WORLD_EPOCH_UTC + COSMETIC_DAY_MS / 2), 1080);
  assert.equal(cosmeticMinuteOfDay(WORLD_EPOCH_UTC + COSMETIC_DAY_MS), 360);
});

test("advanceCrop integrates watered buff and season rollover auto-ships ripe crops", () => {
  const melon = CROPS.melon;
  const c = createCropState("melon", melon, WORLD_EPOCH_UTC, {
    wateredUntilMs: WORLD_EPOCH_UTC + WATER_BUFF_MS,
    seasonIndex: 1,
  });
  advanceCrop(c, melon, WORLD_EPOCH_UTC + 8 * HOUR_MS);
  assert.equal(c.progressMs, 9.5 * HOUR_MS);

  const ripeTurnip = createCropState("turnip", CROPS.turnip, WORLD_EPOCH_UTC);
  ripeTurnip.progressMs = ripeTurnip.targetMs;
  ripeTurnip.stage = 3;
  const crops = { "1,1": ripeTurnip };
  const afterGrace = resolveSeasonRollover(crops, CROPS, WORLD_EPOCH_UTC + WEEK_MS + GRACE_MS + 1000);
  assert.equal(afterGrace.autoShipped.length, 1);
  assert.equal(Object.keys(crops).length, 0);
});

test("HOUSE_TIERS has 4 strictly ascending tiers", () => {
  assert.equal(HOUSE_TIERS.length, 4);
  for (let i = 1; i < HOUSE_TIERS.length; i++) {
    assert.ok(HOUSE_TIERS[i].gold > HOUSE_TIERS[i - 1].gold);
    assert.ok(HOUSE_TIERS[i].w >= HOUSE_TIERS[i - 1].w);
  }
});

test("buildClaimMessageBytes produces exact 152-byte canonical Solana layout", () => {
  const msg = buildClaimMessageBytes({
    programIdBytes: new Uint8Array(32).fill(1),
    vaultConfigBytes: new Uint8Array(32).fill(2),
    recipientBytes: new Uint8Array(32).fill(3),
    amount: 500_000_000n,
    nonce: 42n,
    expiryUnix: 1_800_000_000n,
    accountIdHashBytes: new Uint8Array(32).fill(4),
  });
  assert.equal(msg.length, CLAIM_MESSAGE_LEN);
  const view = new DataView(msg.buffer);
  assert.equal(view.getBigUint64(96, true), 500_000_000n);
  assert.equal(view.getBigUint64(104, true), 42n);
  assert.equal(view.getBigInt64(112, true), 1_800_000_000n);

  const siws = buildSiwsChallengeMessage({
    walletPubkey: "11111111111111111111111111111111",
    nonce: "abc123",
    issuedAtIso: "2026-11-28T00:00:00Z",
    expirationTimeIso: "2026-11-28T00:10:00Z",
    domain: "hearthcroft.xyz",
    uri: "https://hearthcroft.xyz",
  });
  assert.ok(siws.startsWith("hearthcroft.xyz wants you to sign in with your Solana account:\n11111111111111111111111111111111\n\n"));
  assert.ok(/^[\x0A\x20-\x7E]+$/.test(siws), "SIWS challenge must be strictly printable ASCII");
  assert.ok(!siws.includes("Chain ID:"), "SIWS challenge omits Chain ID unless explicitly provided");
  assert.ok(siws.includes("\n\nURI: https://hearthcroft.xyz\nVersion: 1\nNonce: abc123\nIssued At: 2026-11-28T00:00:00Z\nExpiration Time: 2026-11-28T00:10:00Z"));

  assert.equal(DEFAULT_VAULT_PROGRAM_ID.length, 44);
  const claimIx = encodeVaultClaimIxData({
    amount: 50_000_000n,
    nonce: 7n,
    expiryUnix: 1790000000n,
    accountIdHashBytes: new Uint8Array(32).fill(9),
  });
  assert.equal(claimIx.length, 64);
  assert.deepEqual(claimIx.subarray(0, 8), ANCHOR_CLAIM_DISCRIMINATOR);
  const depIx = encodeVaultDepositIxData({
    amount: 25_000_000n,
    accountIdHashBytes: new Uint8Array(32).fill(4),
  });
  assert.equal(depIx.length, 48);
  assert.deepEqual(depIx.subarray(0, 8), ANCHOR_DEPOSIT_DISCRIMINATOR);
});

test("fishCatch follows FISH_TABLE weights (40/28/24/8) and mineDrop still picks by floor", () => {
  assert.equal(fishCatch(0), "fish-small");
  assert.equal(fishCatch(0.3999), "fish-small");
  assert.equal(fishCatch(0.4), "fish-trout");
  assert.equal(fishCatch(0.68), "fish-bream");
  assert.equal(fishCatch(0.92), "fish-gold");
  assert.equal(fishCatch(0.999999), "fish-gold");
  assert.equal(mineDrop(1, 0), "stone");
  assert.equal(mineDrop(1, 0.999), "ore-silver");
  assert.equal(mineDrop(20, 0.999), "diamond");
});

test("mine cave balance: rocks harden with depth, always drop stone, and keep rare/diamond ores scarce", () => {
  assert.ok(mineRockHp(1, "rock") < mineRockHp(10, "rock"));
  assert.ok(mineRockHp(10, "rock") < mineRockHp(20, "rock"));
  assert.ok(mineRockHp(12, "dense") > mineRockHp(12, "rock"));
  assert.ok(mineRockHp(22, "crystal") > mineRockHp(22, "dense"));

  assert.equal(mineDepthInfo(1).tier, 1);
  assert.equal(mineDepthInfo(10).tier, 2);
  assert.equal(mineDepthInfo(18).tier, 3);
  assert.equal(mineDepthInfo(25).tier, 4);

  // Guaranteed stone across all floors & rolls
  for (const floor of [1, 5, 10, 15, 25]) {
    for (const roll of [0, 0.5, 0.72, 0.999]) {
      const drop = rollMineBreakDrops(floor, roll);
      assert.ok(drop.stoneQty >= 1);
    }
  }
  // Low % ore rolls: majority of rolls yield stone-only; diamonds are ultra-scarce (~1.5%-3% deep only)
  assert.equal(rollMineBreakDrops(1, 0.8).bonusItemId, null);
  assert.equal(rollMineBreakDrops(10, 0.75).bonusItemId, null);
  assert.equal(rollMineBreakDrops(20, 0.72).bonusItemId, null);
  assert.equal(rollMineBreakDrops(20, 0.99).bonusItemId, "diamond");
});

test("mine elevator checkpoints: B1, B5, B10, B15, B20, B25 unlock progressively by deepest floor", () => {
  assert.equal(isMineCheckpointFloor(1), false);
  assert.equal(isMineCheckpointFloor(5), true);
  assert.equal(isMineCheckpointFloor(25), true);
  assert.equal(isMineCheckpointFloor(30), false);

  assert.equal(isMineElevatorFloor(1), true);
  assert.equal(isMineElevatorFloor(5), true);
  assert.equal(isMineElevatorFloor(12), false);

  assert.deepEqual(mineUnlockedCheckpoints(1), [1]);
  assert.deepEqual(mineUnlockedCheckpoints(4), [1]);
  assert.deepEqual(mineUnlockedCheckpoints(5), [1, 5]);
  assert.deepEqual(mineUnlockedCheckpoints(12), [1, 5, 10]);
  assert.deepEqual(mineUnlockedCheckpoints(25), [1, 5, 10, 15, 20, 25]);
  assert.deepEqual(mineUnlockedCheckpoints(30), [1, 5, 10, 15, 20, 25]);

  assert.equal(mineNextCheckpoint(1), 5);
  assert.equal(mineNextCheckpoint(4), 5);
  assert.equal(mineNextCheckpoint(5), 10);
  assert.equal(mineNextCheckpoint(12), 15);
  assert.equal(mineNextCheckpoint(25), null);
  assert.equal(mineNextCheckpoint(30), null);
});

test("fishing combo: rarer fish are harder, zones stay reachable, and the server's timing bounds fit every winning run", () => {
  const byRarity = Object.entries(FISH_TABLE).sort((a, b) => b[1] - a[1]).map(([id]) => id); // common -> rare
  for (let i = 1; i < byRarity.length; i++) {
    const easier = FISH_COMBO[byRarity[i - 1]];
    const harder = FISH_COMBO[byRarity[i]];
    assert.ok(
      harder.steps >= easier.steps && harder.sweepMs < easier.sweepMs && harder.zone < easier.zone,
      `${byRarity[i]} should be harder to time than ${byRarity[i - 1]}`
    );
  }
  let x = 7;
  const rand = () => (x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  for (const fishId of byRarity) {
    const { minMs, maxMs } = comboTiming(fishId);
    for (let n = 0; n < 200; n++) {
      const steps = comboSteps(fishId, rand);
      let perfect = COMBO_LEAD_IN_MS + (steps.length - 1) * COMBO_STEP_GAP_MS; // presses the instant each zone opens
      let slowest = perfect; // presses at the last moment of each zone
      for (const s of steps) {
        assert.ok(s.zoneStart >= 0.35 && s.zoneStart + s.zoneWidth <= 0.95);
        assert.ok(comboPress(s, s.zoneStart * s.sweepMs + 1) && !comboPress(s, s.zoneStart * s.sweepMs - 20));
        perfect += s.zoneStart * s.sweepMs;
        slowest += (s.zoneStart + s.zoneWidth) * s.sweepMs;
      }
      assert.ok(perfect >= minMs, `${fishId}: a perfect run (${perfect}ms) is under the server minimum (${minMs}ms)`);
      assert.ok(slowest <= maxMs, `${fishId}: the slowest win (${slowest}ms) is over the server maximum (${maxMs}ms)`);
    }
  }
  const goldSteps = comboSteps("fish-gold", rand);
  const lastGoldStep = goldSteps[goldSteps.length - 1]!;
  assert.ok(lastGoldStep.sweepMs * lastGoldStep.zoneWidth >= 80, "Golden Carp final step window should be >= 80ms");
});

test("Sprint 2 shared: getToolTargetTiles AoE across tiers 0..5 and non-AoE tools", () => {
  assert.equal(TILL_WORK, 2);
  assert.equal(HOUSE_WELL_RESTED_TIER, 3);
  assert.equal(HOUSE_WELL_RESTED_MAX_STAMINA, 125);
  assert.deepEqual(LIVESTOCK_CAPS, { barn: 8, coop: 8, pigpen: 6, ranch: 4 });
  assert.equal(TOOL_AOE_LABELS.length, 6);

  assert.deepEqual(getToolTargetTiles("scythe", 5, 10, 12, "right"), [{ tx: 10, ty: 12 }]);
  assert.deepEqual(getToolTargetTiles("axe", 4, 10, 12, "up"), [{ tx: 10, ty: 12 }]);

  assert.deepEqual(getToolTargetTiles("hoe", 0, 5, 5, "up"), [{ tx: 5, ty: 5 }]);
  assert.deepEqual(getToolTargetTiles("hoe", 1, 5, 5, "right"), [
    { tx: 5, ty: 5 },
    { tx: 6, ty: 5 },
  ]);
  assert.deepEqual(getToolTargetTiles("water", 2, 5, 5, "down"), [
    { tx: 5, ty: 5 },
    { tx: 5, ty: 6 },
    { tx: 5, ty: 7 },
  ]);

  const t3Up = getToolTargetTiles("hoe", 3, 5, 5, "up");
  assert.equal(t3Up.length, 6);
  for (const ty of [5, 4]) {
    for (const tx of [4, 5, 6]) {
      assert.ok(t3Up.some((p) => p.tx === tx && p.ty === ty));
    }
  }

  const t4Left = getToolTargetTiles("water", 4, 8, 8, "left");
  assert.equal(t4Left.length, 9);
  for (const tx of [8, 7, 6]) {
    for (const ty of [7, 8, 9]) {
      assert.ok(t4Left.some((p) => p.tx === tx && p.ty === ty));
    }
  }

  const t5Down = getToolTargetTiles("hoe", 99, 2, 3, "down");
  assert.equal(t5Down.length, 12);
  for (const ty of [3, 4, 5, 6]) {
    for (const tx of [1, 2, 3]) {
      assert.ok(t5Down.some((p) => p.tx === tx && p.ty === ty));
    }
  }
});

test("Sprint 2 shared: applyCompostToCrop speeds up remaining time and updates stage safely", () => {
  const c = createCropState("melon", CROPS.melon, WORLD_EPOCH_UTC);
  const fullTarget = c.targetMs;
  c.progressMs = Math.round(fullTarget * 0.6);
  c.stage = 1;
  applyCompostToCrop(c);
  assert.equal(c.composted, true);
  assert.ok(c.targetMs < fullTarget);
  assert.ok(c.targetMs >= c.progressMs + 1000);
  assert.equal(c.stage, 2);

  // Already ripe crop stays ripe
  const ripe = createCropState("turnip", CROPS.turnip, WORLD_EPOCH_UTC);
  ripe.progressMs = ripe.targetMs;
  ripe.stage = 3;
  applyCompostToCrop(ripe);
  assert.equal(ripe.stage, 3);
});

test("Sprint 2 shared: COOKING_RECIPES integrity and cooked item sellability", () => {
  assert.equal(COOKING_RECIPES.length, 7);
  for (const r of COOKING_RECIPES) {
    assert.ok(ITEMS[r.out], `Recipe output ${r.out} must exist in ITEMS`);
    assert.equal(ITEMS[r.out].use?.stamina, r.stamina);
    for (const ing of Object.keys(r.needs)) {
      assert.ok(ITEMS[ing], `Recipe ingredient ${ing} must exist in ITEMS`);
    }
    assert.equal(isItemSellableAtShop(r.out, "smithy"), false);
    assert.equal(isItemSellableAtShop(r.out, "poultry"), false);
    assert.equal(isItemSellableAtShop(r.out, "seeds"), true);
  }
});

test("Sprint 2 shared: mineSwingStaminaCost, B25/B30 tables, and dense/crystal drops", () => {
  assert.ok(mineSwingStaminaCost(20, 5, "rock") < mineSwingStaminaCost(20, 0, "rock"));
  assert.ok(mineSwingStaminaCost(15, 0, "crystal") >= mineSwingStaminaCost(15, 0, "rock"));
  assert.equal(mineSwingStaminaCost(1, 5, "rock"), 1);

  const b25 = rollMineBreakDrops(25, 0.96, "rock");
  assert.equal(b25.bonusItemId, "diamond");
  const b30 = rollMineBreakDrops(30, 0.92, "rock");
  assert.equal(b30.bonusItemId, "diamond");

  const crystalDrop = rollMineBreakDrops(20, 0.72, "crystal");
  assert.equal(crystalDrop.stoneQty, 3); // 2 base + 1 crystal bonus
  assert.equal(crystalDrop.bonusItemId, "diamond");

  const denseDrop = rollMineBreakDrops(1, 0.75, "dense");
  assert.equal(denseDrop.bonusItemId, "ore-bronze");
});

test("Sprint 2 shared: sableForecast mailbox and winter frost copy", () => {
  const springLines = sableForecast(WORLD_EPOCH_UTC + 2 * 24 * HOUR_MS).join(" ");
  assert.ok(springLines.includes("collected in your mailbox"));
  assert.ok(!springLines.includes("auto-ship to your bin"));
  assert.ok(springLines.includes("free auto-watering"));

  const winterLines = sableForecast(WORLD_EPOCH_UTC + 3 * WEEK_MS + 2 * 24 * HOUR_MS).join(" ");
  assert.ok(winterLines.includes("collected in your mailbox"));
  assert.ok(!winterLines.includes("free auto-watering"));
  assert.ok(/snow|icy|frost/i.test(winterLines));
  assert.ok(springLines.includes("Harvest Moon"));
  assert.ok(springLines.includes("Harvest Festival"));
});

test("Sprint 3 shared: activeWeeklyEvent across Sunday grace, mid-week, Friday Harvest Moon, Saturday Harvest Festival", () => {
  const sunday = activeWeeklyEvent(WORLD_EPOCH_UTC + 2 * HOUR_MS);
  assert.equal(sunday.kind, "season_grace");
  assert.equal(sunday.cropGrowthMult, 1);
  assert.equal(sunday.giftBonusMult, 1);
  assert.equal(sunday.fishRareBonus, 0);
  assert.equal(sunday.seasonPointsBonus, 0);

  for (const dayOffset of [1, 2, 3, 4]) {
    const mid = activeWeeklyEvent(WORLD_EPOCH_UTC + dayOffset * DAY_MS + 6 * HOUR_MS);
    assert.equal(mid.kind, null);
    assert.equal(mid.cropGrowthMult, 1);
    assert.equal(mid.giftBonusMult, 1);
    assert.equal(mid.fishRareBonus, 0);
    assert.equal(mid.seasonPointsBonus, 0);
  }

  const friday = activeWeeklyEvent(WORLD_EPOCH_UTC + 5 * DAY_MS + 3 * HOUR_MS);
  assert.equal(friday.kind, "harvest_moon");
  assert.equal(friday.label, "Harvest Moon");
  assert.equal(friday.cropGrowthMult, 1.25);
  assert.equal(friday.giftBonusMult, 1);
  assert.equal(friday.fishRareBonus, 0.15);
  assert.equal(friday.seasonPointsBonus, 0);

  const saturday = activeWeeklyEvent(WORLD_EPOCH_UTC + 6 * DAY_MS + 3 * HOUR_MS);
  assert.equal(saturday.kind, "harvest_festival");
  assert.equal(saturday.label, "Harvest Festival");
  assert.equal(saturday.cropGrowthMult, 1);
  assert.equal(saturday.giftBonusMult, 1.25);
  assert.equal(saturday.fishRareBonus, 0);
  assert.equal(saturday.seasonPointsBonus, 5);
});

test("Sprint 3 shared: advanceCrop applies +25% Harvest Moon bonus on Friday UTC overlap", () => {
  const melon = CROPS.melon; // growthHours = 12 -> targetMs = 12h
  const fridayStart = WORLD_EPOCH_UTC + 5 * DAY_MS;
  const c = createCropState("melon", melon, fridayStart, { seasonIndex: 0 });
  // 4h unwatered on Friday -> 4h + 0.25 * 4h = 5h progress
  advanceCrop(c, melon, fridayStart + 4 * HOUR_MS);
  assert.equal(c.progressMs, 5 * HOUR_MS);

  // Crossing partial Thursday -> Friday -> Saturday boundary (2h Thu + 4h Fri + 2h Sat = 8h total, 4h moon overlap -> 9h progress)
  const crossStart = WORLD_EPOCH_UTC + 5 * DAY_MS - 2 * HOUR_MS;
  const crossEnd = WORLD_EPOCH_UTC + 5 * DAY_MS + 4 * HOUR_MS;
  const c2 = createCropState("melon", melon, crossStart, { seasonIndex: 0 });
  advanceCrop(c2, melon, crossEnd);
  assert.equal(c2.progressMs, 7 * HOUR_MS); // 6h base + 0.25 * 4h = 7h
});

test("Sprint 3 shared: legacyBirthdayToSeasonal and isSeasonalBirthday across months 0..11", () => {
  for (let m = 0; m < 12; m++) {
    for (const dom of [1, 10, 15, 28]) {
      const b = legacyBirthdayToSeasonal(m, dom);
      assert.equal(b.season, Math.floor(m / 3));
      assert.ok(b.seasonDay >= 1 && b.seasonDay <= 7);
      assert.equal(isSeasonalBirthday([m, dom], { season: b.season, seasonDay: b.seasonDay }), true);
      assert.equal(
        isSeasonalBirthday([m, dom], { season: b.season, seasonDay: (b.seasonDay % 7) + 1 }),
        false
      );
      assert.equal(
        isSeasonalBirthday([m, dom], { season: (b.season + 1) % 4, seasonDay: b.seasonDay }),
        false
      );
    }
  }
});

test("Phase 4 shared: sickle upgrades, sickleFodderYield, Tier 4 Estate mastery, and animal-medicine shop contracts", () => {
  assert.ok((UPGRADABLE_TOOLS as readonly string[]).includes("sickle"));
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((tier) => sickleFodderYield(tier)),
    [1, 1, 2, 2, 3, 3]
  );
  assert.equal(sickleFodderYield(-2), 1);
  assert.equal(sickleFodderYield(99), 3);

  assert.equal(HOUSE_GRAND_ESTATE_TIER, 4);
  assert.equal(HOUSE_ECHO_HARVEST_CHANCE, 0.25);

  assert.ok(ITEMS["animal-medicine"]);
  assert.equal(ITEMS["animal-medicine"].label, "Animal Tonic");
  assert.equal(ITEMS["animal-medicine"].price, 150);
  assert.ok((SHOP_BUYABLE_ITEMS as readonly string[]).includes("animal-medicine"));
  assert.ok(SHOP_STOCK_BY_MODE.clinic.includes("animal-medicine"));
});
