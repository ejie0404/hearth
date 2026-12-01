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
  });
  assert.ok(siws.includes("11111111111111111111111111111111"));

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
});
