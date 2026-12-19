import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import bs58 from "bs58";
import { Keypair } from "@solana/web3.js";
import {
  CLAIM_MESSAGE_LEN,
  CROPS,
  FISH_BITE_DELAY_MS,
  FISH_BITE_WINDOW_MS,
  FISH_DAILY_CATCH_CAP,
  FISH_TABLE,
  HOUSE_WELL_RESTED_MAX_STAMINA,
  HOUSE_GRAND_ESTATE_TIER,
  LIVESTOCK_CAPS,
  SEED_ORDER,
  WEEK_MS,
  activeWeeklyEvent,
  comboTiming,
  DAY_MS,
  HOUR_MS,
  WORLD_EPOCH_UTC,
  sickleFodderYield,
  weeklyState,
} from "@hearthroot/shared";
import { buildServer } from "../src/server.js";

function signWithKeypair(kp: Keypair, message: string): string {
  // Node 24 crypto Ed25519 private key from raw 32-byte seed
  const seed = kp.secretKey.subarray(0, 32);
  const pkcs8Prefix = Buffer.from("302e020100300506032b657004220420", "hex");
  const priv = crypto.createPrivateKey({
    key: Buffer.concat([pkcs8Prefix, Buffer.from(seed)]),
    format: "der",
    type: "pkcs8",
  });
  return bs58.encode(crypto.sign(null, Buffer.from(message, "utf8"), priv));
}

test("Full API integration: SIWS, farming, house upgrades, concurrency, P2P FIFO, Dual Rentals, Bridge & webhooks", async (t) => {
  const { app, store, solana, config } = await buildServer({ sqlitePath: ":memory:" });
  t.after(async () => {
    await app.close();
  });

  // 1. Weekly clock endpoint
  const clockRes = await app.inject({ method: "GET", url: "/v1/world/clock" });
  assert.equal(clockRes.statusCode, 200);
  const clock = clockRes.json();
  assert.ok(["Spring", "Summer", "Autumn", "Winter"].includes(clock.seasonName));

  // 2. Real SIWS Ed25519 challenge + verify
  const kp1 = Keypair.generate();
  const wallet1 = kp1.publicKey.toBase58();
  const chRes = await app.inject({
    method: "POST",
    url: "/v1/auth/challenge",
    payload: { walletPubkey: wallet1 },
  });
  assert.equal(chRes.statusCode, 200);
  const { nonce, message } = chRes.json();
  const sig1 = signWithKeypair(kp1, message);

  const verRes = await app.inject({
    method: "POST",
    url: "/v1/auth/verify",
    payload: { walletPubkey: wallet1, nonce, signature: sig1, displayName: "ManagerSam" },
  });
  assert.equal(verRes.statusCode, 200);
  const user1 = verRes.json();
  assert.equal(user1.account.walletPubkey, wallet1);
  const h1 = { authorization: `Bearer ${user1.token}` };

  // Second user via 1-click Demo Wallet
  const demoRes = await app.inject({
    method: "POST",
    url: "/v1/auth/demo",
    payload: { label: "ScholarAlex" },
  });
  assert.equal(demoRes.statusCode, 200);
  const user2 = demoRes.json();
  const h2 = { authorization: `Bearer ${user2.token}` };

  // 3. Farm actions: Soil Memory harvest-only rule, rest 1/day cap, 4-tier house upgrade
  const farms1 = (await app.inject({ method: "GET", url: "/v1/farms", headers: h1 })).json();
  const homeFarm = farms1.owned.find((f: any) => f.land_nft_mint === null);
  assert.equal(homeFarm.house_tier, 1);

  // Harvest pre-seeded ripe crop at (5,12) -> updates Soil Memory
  const harv = await app.inject({
    method: "POST",
    url: `/v1/farms/${homeFarm.id}/actions`,
    headers: h1,
    payload: { action: "harvest", gridX: 5, gridY: 12 },
  });
  assert.equal(harv.statusCode, 200);
  assert.ok(harv.json().soilMemory[0]);

  // Sickle empty/growing crop at (6,12) -> MUST NOT touch Soil Memory
  const sic = await app.inject({
    method: "POST",
    url: `/v1/farms/${homeFarm.id}/actions`,
    headers: h1,
    payload: { action: "sickle", gridX: 6, gridY: 12 },
  });
  assert.equal(sic.statusCode, 200);
  assert.deepEqual(sic.json().lastCropIds, [null, null, null]);

  // Rest once succeeds; second rest same UTC day returns 429
  const rest1 = await app.inject({
    method: "POST",
    url: `/v1/farms/${homeFarm.id}/actions`,
    headers: h1,
    payload: { action: "rest" },
  });
  assert.equal(rest1.statusCode, 200);
  const rest2 = await app.inject({
    method: "POST",
    url: `/v1/farms/${homeFarm.id}/actions`,
    headers: h1,
    payload: { action: "rest" },
  });
  assert.equal(rest2.statusCode, 429);

  // House upgrade needs 1,500 G + 40 Wood + 25 Stone -> fails initially, succeeds once funded
  const failUp = await app.inject({
    method: "POST",
    url: `/v1/farms/${homeFarm.id}/actions`,
    headers: h1,
    payload: { action: "upgrade_house" },
  });
  assert.equal(failUp.statusCode, 422);

  store.db
    .prepare("UPDATE farms SET wood = 50, stone = 30 WHERE id = ?")
    .run(homeFarm.id);
  store.db
    .prepare("UPDATE account_balances SET available = '2000' WHERE account_id = ? AND currency = 'COINS'")
    .run(user1.account.id);
  const okUp = await app.inject({
    method: "POST",
    url: `/v1/farms/${homeFarm.id}/actions`,
    headers: h1,
    payload: { action: "upgrade_house" },
  });
  assert.equal(okUp.statusCode, 200);
  assert.equal(okUp.json().houseTier, 2);
  assert.equal(okUp.json().houseName, "Cozy Cottage");

  // 4. Anonymous FIFO P2P Market + sanity price band + 4% fee split
  const badBand = await app.inject({
    method: "POST",
    url: "/v1/market/orders",
    headers: h2,
    payload: { itemId: "diamond", qty: 1, unitPriceHearth: "100000000000" }, // way above band
  });
  assert.equal(badBand.statusCode, 400);

  const sellRes = await app.inject({
    method: "POST",
    url: "/v1/market/orders",
    headers: h2,
    payload: { itemId: "diamond", qty: 1, unitPriceHearth: "100000000" }, // 100 $HEARTH
  });
  assert.equal(sellRes.statusCode, 200);

  const buyRes = await app.inject({
    method: "POST",
    url: "/v1/market/buy",
    headers: h1,
    payload: { itemId: "diamond", qty: 1, maxUnitPriceHearth: "100000000" },
  });
  assert.equal(buyRes.statusCode, 200);
  assert.equal(buyRes.json().boughtQty, 1);
  assert.equal(buyRes.json().totalFeeHearth, "4000000"); // 4% of 100 $HEARTH

  // 5. Dual Land Rentals: Public Listing + Direct P2P Manager-Scholar + Zero-Theft Escrow Reclaim
  const landMint = farms1.landNfts[0].mint_pubkey;
  // 5a. Direct P2P invite (35% Scholar / 65% Manager)
  const p2pLease = (
    await app.inject({
      method: "POST",
      url: `/v1/lands/${landMint}/leases`,
      headers: h1,
      payload: {
        visibility: "direct_p2p",
        leaseType: "profit_share",
        renterShareBps: 3500,
        afkThresholdHours: 24,
      },
    })
  ).json();
  assert.ok(p2pLease.inviteCode.startsWith("HR-"));

  // Scholar accepts using invite code
  const accP2p = await app.inject({
    method: "POST",
    url: `/v1/rentals/leases/${p2pLease.inviteCode}/accept`,
    headers: h2,
  });
  assert.equal(accP2p.statusCode, 200);
  assert.equal(accP2p.json().status, "active");

  // Scholar places a Bronze Sprinkler and plants an in-season crop on the rented Frostpeak land
  const placeSpr = await app.inject({
    method: "POST",
    url: `/v1/farms/${p2pLease.farmId}/actions`,
    headers: h2,
    payload: { action: "place_sprinkler", gridX: 10, gridY: 14, itemId: "sprinkler-bronze" },
  });
  assert.equal(placeSpr.statusCode, 200);
  await app.inject({
    method: "POST",
    url: `/v1/farms/${p2pLease.farmId}/actions`,
    headers: h2,
    payload: { action: "till", gridX: 11, gridY: 14 },
  });
  await app.inject({
    method: "POST",
    url: `/v1/farms/${p2pLease.farmId}/actions`,
    headers: h2,
    payload: { action: "plant", gridX: 11, gridY: 14, cropId: "turnip" },
  });

  // Attempting afk_instant while Scholar is active MUST fail
  const notAfk = await app.inject({
    method: "POST",
    url: `/v1/rentals/leases/${p2pLease.id}/reclaim`,
    headers: h1,
    payload: { mode: "afk_instant" },
  });
  assert.equal(notAfk.statusCode, 400);

  // Force instant recall triggers Zero-Theft Escrow: Sprinkler + Turnip seed Coins refunded to Scholar Mailbox!
  const forceRec = await app.inject({
    method: "POST",
    url: `/v1/rentals/leases/${p2pLease.id}/reclaim`,
    headers: h1,
    payload: { mode: "force_instant" },
  });
  assert.equal(forceRec.statusCode, 200);
  assert.equal(forceRec.json().cooldownHours, 24);
  assert.equal(forceRec.json().escrowReport.sprinklersReturned, 1);
  assert.equal(forceRec.json().escrowReport.unripeSeedRefundCoins, 20);

  // Relist during 24h cooldown blocked; after 24h succeeds as Public Pegaxy-style listing
  const blockedRelist = await app.inject({
    method: "POST",
    url: `/v1/lands/${landMint}/leases`,
    headers: h1,
    payload: { visibility: "public", leaseType: "profit_share", renterShareBps: 7000 },
  });
  assert.equal(blockedRelist.statusCode, 429);

  store.setDebugTimeOffsetMs(25 * HOUR_MS);
  const pubLease = await app.inject({
    method: "POST",
    url: `/v1/lands/${landMint}/leases`,
    headers: h1,
    payload: { visibility: "public", leaseType: "profit_share", renterShareBps: 7000 },
  });
  assert.equal(pubLease.statusCode, 200);
  const pubList = (await app.inject({ method: "GET", url: "/v1/rentals/public" })).json();
  assert.equal(pubList.leases.length, 1);
  store.setDebugTimeOffsetMs(0);

  // 6. Concurrent withdrawal double-spend race: 10 parallel requests on 2000 $HEARTH balance
  // user2 currently has ~2,596 $HEARTH; request 1,500 $HEARTH 10 times in parallel -> ONLY ONE succeeds!
  const raceCalls = await Promise.all(
    Array.from({ length: 10 }, () =>
      app.inject({
        method: "POST",
        url: "/v1/bridge/withdraw-voucher",
        headers: h2,
        payload: { amountBaseUnits: "1500000000" },
      })
    )
  );
  const successes = raceCalls.filter((r) => r.statusCode === 200);
  const failures = raceCalls.filter((r) => r.statusCode === 422);
  assert.equal(successes.length, 1);
  assert.equal(failures.length, 9);

  // Verify 152-byte Ed25519 voucher signature
  const voucher = successes[0].json();
  assert.equal(Buffer.from(voucher.messageHex, "hex").length, CLAIM_MESSAGE_LEN);
  assert.equal(solana.verifyVoucherSignature(voucher.messageHex, voucher.ed25519SignatureHex), true);

  // Refund before expiry+5m MUST be blocked
  const earlyRefund = await app.inject({
    method: "POST",
    url: `/v1/bridge/vouchers/${voucher.nonce}/refund`,
    headers: h2,
  });
  assert.equal(earlyRefund.statusCode, 409);

  // 7. Helius webhook anti-spoof checks: wrong secret, unfinalized, wrong program, valid deposit
  const badSecret = await app.inject({
    method: "POST",
    url: "/v1/webhooks/helius",
    headers: { "x-helius-signature": "wrong" },
    payload: {},
  });
  assert.equal(badSecret.statusCode, 401);

  const unfinalized = await app.inject({
    method: "POST",
    url: "/v1/webhooks/helius",
    headers: { "x-helius-signature": config.heliusWebhookSecret },
    payload: { commitment: "confirmed", programId: config.vaultProgramId },
  });
  assert.equal(unfinalized.statusCode, 400);

  const validDep = await app.inject({
    method: "POST",
    url: "/v1/webhooks/helius",
    headers: { "x-helius-signature": config.heliusWebhookSecret },
    payload: {
      eventId: "evt_dep_1",
      commitment: "finalized",
      programId: config.vaultProgramId,
      signature: "sig_tx_1",
      feePayer: wallet1,
      slot: 999,
      preTokenBalances: [
        { accountIndex: 1, mint: config.hearthMintPubkey, account: config.vaultTokenAccount, uiTokenAmount: { amount: "0" } },
      ],
      postTokenBalances: [
        { accountIndex: 1, mint: config.hearthMintPubkey, account: config.vaultTokenAccount, uiTokenAmount: { amount: "500000000" } },
      ],
    },
  });
  assert.equal(validDep.statusCode, 200);
  assert.equal(validDep.json().duplicate, false);

  // Duplicate webhook is idempotent
  const dupDep = await app.inject({
    method: "POST",
    url: "/v1/webhooks/helius",
    headers: { "x-helius-signature": config.heliusWebhookSecret },
    payload: {
      eventId: "evt_dep_1",
      commitment: "finalized",
      programId: config.vaultProgramId,
      signature: "sig_tx_1",
      feePayer: wallet1,
      slot: 999,
      preTokenBalances: [
        { accountIndex: 1, mint: config.hearthMintPubkey, account: config.vaultTokenAccount, uiTokenAmount: { amount: "0" } },
      ],
      postTokenBalances: [
        { accountIndex: 1, mint: config.hearthMintPubkey, account: config.vaultTokenAccount, uiTokenAmount: { amount: "500000000" } },
      ],
    },
  });
  assert.equal(dupDep.statusCode, 200);
  assert.equal(dupDep.json().duplicate, true);
});

test("Fishing is server-authoritative: the server rolls the fish on hook, and no fish without a cast, a hook in the bite window, a believable combo, or cap room", async (t) => {
  const { app, store } = await buildServer({ sqlitePath: ":memory:" });
  t.after(async () => {
    await app.close();
  });
  const demo = (await app.inject({ method: "POST", url: "/v1/auth/demo", payload: { label: "Angler" } })).json();
  const h = { authorization: `Bearer ${demo.token}` };
  const farm = (await app.inject({ method: "GET", url: "/v1/farms", headers: h })).json().owned.find((f: any) => f.land_nft_mint === null);
  const act = (action: string) =>
    app.inject({ method: "POST", url: `/v1/farms/${farm.id}/actions`, headers: h, payload: { action } });
  const fishOwned = () =>
    (store.db.prepare("SELECT COALESCE(SUM(qty), 0) AS n FROM inventory_items WHERE account_id = ? AND item_id LIKE 'fish-%'").get(demo.account.id) as { n: number }).n;
  const hookedToday = () =>
    (store.db.prepare("SELECT COALESCE(SUM(catches), 0) AS n FROM fishing_daily WHERE account_id = ?").get(demo.account.id) as { n: number }).n;
  let offset = 0;
  const advance = (ms: number) => store.setDebugTimeOffsetMs((offset += ms));
  const castAndHook = async () => {
    const cast = (await act("fish_cast")).json();
    advance(cast.biteInMs + 100);
    return (await act("fish_hook")).json();
  };

  assert.equal((await act("fish_hook")).json().error, "NO_CAST");
  assert.equal((await act("fish_reel")).json().error, "NO_HOOK");

  // Hooking before the bite loses the cast.
  await act("fish_cast");
  assert.equal((await act("fish_hook")).json().result, "too_early");
  assert.equal((await act("fish_hook")).statusCode, 400, "that cast is gone");

  // Hooked, but "landed" without playing the combo: too fast to be real.
  const fast = await castAndHook();
  assert.equal(fast.result, "hooked");
  assert.ok(fast.fishId in FISH_TABLE);
  assert.equal((await act("fish_reel")).json().result, "too_early");
  assert.equal(fishOwned(), 0);

  // A believable combo lands exactly the fish the server rolled on hook, once.
  const hook = await castAndHook();
  advance(comboTiming(hook.fishId).minMs + 50);
  const land = (await act("fish_reel")).json();
  assert.equal(land.result, "caught");
  assert.equal(land.fishId, hook.fishId);
  assert.equal(fishOwned(), 1);
  assert.equal((await act("fish_reel")).statusCode, 400, "one hook can't be landed twice");

  // Hooking after the bite window, or landing long after the combo would have ended, gets nothing.
  const cast = (await act("fish_cast")).json();
  advance(cast.biteInMs + FISH_BITE_WINDOW_MS + 5_000);
  assert.equal((await act("fish_hook")).json().result, "got_away");
  const slow = await castAndHook();
  advance(comboTiming(slow.fishId).maxMs + 5_000);
  assert.equal((await act("fish_reel")).json().result, "got_away");
  assert.equal(fishOwned(), 1);

  // Every hooked fish counts toward the cap, landed or lost.
  assert.equal(hookedToday(), 3);
  store.db.prepare("UPDATE fishing_daily SET catches = ? WHERE account_id = ?").run(FISH_DAILY_CATCH_CAP, demo.account.id);
  const capped = await act("fish_cast");
  assert.equal(capped.statusCode, 429);
  assert.equal(capped.json().error, "FISH_DAILY_CAP");
  store.setDebugTimeOffsetMs(0);
});

test("Security hardening & gameplay completeness: demo takeover blocked, IDOR refund blocked, mine floor lock, grid bounds, compost/smelt/craft, mailbox & seasons", async (t) => {
  const { app, store, config } = await buildServer({
    sqlitePath: ":memory:",
    configOverrides: { dailyWithdrawCapBase: 2_000_000_000n },
  });
  t.after(async () => {
    await app.close();
  });

  // 1. Real SIWS account cannot be impersonated via /v1/auth/demo
  const kp = Keypair.generate();
  const realWallet = kp.publicKey.toBase58();
  const ch = (await app.inject({ method: "POST", url: "/v1/auth/challenge", payload: { walletPubkey: realWallet } })).json();
  const sig = signWithKeypair(kp, ch.message);
  const realUser = (
    await app.inject({
      method: "POST",
      url: "/v1/auth/verify",
      payload: { walletPubkey: realWallet, nonce: ch.nonce, signature: sig },
    })
  ).json();
  const hReal = { authorization: `Bearer ${realUser.token}` };

  const takeover = await app.inject({
    method: "POST",
    url: "/v1/auth/demo",
    payload: { walletPubkey: realWallet },
  });
  assert.equal(takeover.statusCode, 403);
  assert.equal(takeover.json().error, "REAL_WALLET_REQUIRES_SIWS");

  // 2. Second user cannot refund first user's withdrawal voucher (IDOR blocked)
  const other = (await app.inject({ method: "POST", url: "/v1/auth/demo", payload: { label: "Other" } })).json();
  const hOther = { authorization: `Bearer ${other.token}` };
  const vRes = await app.inject({
    method: "POST",
    url: "/v1/bridge/withdraw-voucher",
    headers: hReal,
    payload: { amountBaseUnits: "1500000000" },
  });
  assert.equal(vRes.statusCode, 200);
  const nonce = vRes.json().nonce;

  // Daily withdraw cap enforced (1500 + 1000 > 2000 cap)
  const capRes = await app.inject({
    method: "POST",
    url: "/v1/bridge/withdraw-voucher",
    headers: hReal,
    payload: { amountBaseUnits: "1000000000" },
  });
  assert.equal(capRes.statusCode, 429);
  assert.equal(capRes.json().error, "WITHDRAW_CAP_EXCEEDED");

  // Other user trying to refund realUser's voucher is rejected with 403
  const idor = await app.inject({
    method: "POST",
    url: `/v1/bridge/vouchers/${nonce}/refund`,
    headers: hOther,
  });
  assert.equal(idor.statusCode, 403);

  // ClaimEvent webhook reconciles locked balance and marks voucher claimed
  const claimHook = await app.inject({
    method: "POST",
    url: "/v1/webhooks/helius",
    headers: { "x-helius-signature": config.heliusWebhookSecret },
    payload: {
      eventType: "claim",
      eventId: "evt_claim_1",
      commitment: "finalized",
      programId: config.vaultProgramId,
      signature: "tx_claim_sig_1",
      recipientWallet: realWallet,
      nonce,
      amountBaseUnits: "1500000000",
    },
  });
  assert.equal(claimHook.statusCode, 200);
  const myVouchers = (await app.inject({ method: "GET", url: "/v1/bridge/vouchers", headers: hReal })).json().vouchers;
  assert.equal(myVouchers[0].status, "claimed");
  assert.ok(myVouchers[0].signerPubkey);
  assert.ok(myVouchers[0].accountIdHashHex);

  // 3. Farm grid bounds + mine floor progression lock + compost + smelt + craft + mailbox + land upgrade + season claim
  const farms = (await app.inject({ method: "GET", url: "/v1/farms", headers: hReal })).json();
  const home = farms.owned.find((f: any) => f.land_nft_mint === null);

  const oob = await app.inject({
    method: "POST",
    url: `/v1/farms/${home.id}/actions`,
    headers: hReal,
    payload: { action: "till", gridX: 999, gridY: 999 },
  });
  assert.equal(oob.statusCode, 400);
  assert.equal(oob.json().error, "OUT_OF_BOUNDS");

  const lockedFloor = await app.inject({
    method: "POST",
    url: `/v1/farms/${home.id}/actions`,
    headers: hReal,
    payload: { action: "mine_swing", floor: 20 },
  });
  assert.equal(lockedFloor.statusCode, 403);
  assert.equal(lockedFloor.json().error, "MINE_FLOOR_LOCKED");

  const farmBeforeMine = store.db.prepare("SELECT stone FROM farms WHERE id = ?").get(home.id) as { stone: number };
  const mine1 = await app.inject({
    method: "POST",
    url: `/v1/farms/${home.id}/actions`,
    headers: hReal,
    payload: { action: "mine_swing", floor: 1 },
  });
  assert.equal(mine1.statusCode, 200);
  const mineBody = mine1.json();
  assert.ok(typeof mineBody.stoneQty === "number" && mineBody.stoneQty >= 1);
  const farmAfterMine = store.db.prepare("SELECT stone FROM farms WHERE id = ?").get(home.id) as { stone: number };
  assert.equal(farmAfterMine.stone, farmBeforeMine.stone + mineBody.stoneQty);

  // Mine elevator checkpoint verification
  const invalidElev = await app.inject({
    method: "POST",
    url: `/v1/farms/${home.id}/actions`,
    headers: hReal,
    payload: { action: "mine_elevator", floor: 3 },
  });
  assert.equal(invalidElev.statusCode, 400);
  assert.equal(invalidElev.json().error, "INVALID_ELEVATOR_FLOOR");

  const lockedElev = await app.inject({
    method: "POST",
    url: `/v1/farms/${home.id}/actions`,
    headers: hReal,
    payload: { action: "mine_elevator", floor: 5 },
  });
  assert.equal(lockedElev.statusCode, 403);
  assert.equal(lockedElev.json().error, "MINE_ELEVATOR_LOCKED");

  store.db.prepare("UPDATE accounts SET mine_deepest_floor = 10 WHERE id = ?").run(realUser.account.id);
  const elev10 = await app.inject({
    method: "POST",
    url: `/v1/farms/${home.id}/actions`,
    headers: hReal,
    payload: { action: "mine_elevator", floor: 10 },
  });
  assert.equal(elev10.statusCode, 200);
  assert.deepEqual(elev10.json().unlockedCheckpoints, [1, 5, 10]);

  const mine10 = await app.inject({
    method: "POST",
    url: `/v1/farms/${home.id}/actions`,
    headers: hReal,
    payload: { action: "mine_swing", floor: 10 },
  });
  assert.equal(mine10.statusCode, 200);

  const lockedElev15 = await app.inject({
    method: "POST",
    url: `/v1/farms/${home.id}/actions`,
    headers: hReal,
    payload: { action: "mine_elevator", floor: 15 },
  });
  assert.equal(lockedElev15.statusCode, 403);
  assert.equal(lockedElev15.json().error, "MINE_ELEVATOR_LOCKED");

  const stillLocked20 = await app.inject({
    method: "POST",
    url: `/v1/farms/${home.id}/actions`,
    headers: hReal,
    payload: { action: "mine_swing", floor: 20 },
  });
  assert.equal(stillLocked20.statusCode, 403);
  assert.equal(stillLocked20.json().error, "MINE_FLOOR_LOCKED");

  // Compost & smelt & craft
  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'ore-bronze', 3)").run(realUser.account.id);
  const smeltRes = await app.inject({
    method: "POST",
    url: `/v1/farms/${home.id}/actions`,
    headers: hReal,
    payload: { action: "smelt", itemId: "bar-bronze" },
  });
  assert.equal(smeltRes.statusCode, 200);

  const craftCompost = await app.inject({
    method: "POST",
    url: `/v1/farms/${home.id}/actions`,
    headers: hReal,
    payload: { action: "craft", itemId: "compost" },
  });
  assert.equal(craftCompost.statusCode, 200);

  const applyCompost = await app.inject({
    method: "POST",
    url: `/v1/farms/${home.id}/actions`,
    headers: hReal,
    payload: { action: "compost", gridX: 5, gridY: 13 },
  });
  assert.equal(applyCompost.statusCode, 200);

  // Land tier upgrade (T2 -> T3 = 450 HEARTH) & Soil Attunement
  const mint = farms.landNfts[0].mint_pubkey;
  const upLand = await app.inject({ method: "POST", url: `/v1/lands/${mint}/upgrade`, headers: hReal });
  assert.equal(upLand.statusCode, 200);
  assert.equal(upLand.json().tier, 3);

  const attune = await app.inject({ method: "POST", url: `/v1/lands/${mint}/attune`, headers: hReal, payload: { weeks: 1 } });
  assert.equal(attune.statusCode, 200);

  // Season claim after rolling forward 8 days (next week)
  const curSeason = (await app.inject({ method: "GET", url: "/v1/seasons/current", headers: hReal })).json();
  assert.ok(curSeason.myPoints.total > 0);
  store.setDebugTimeOffsetMs(8 * 24 * HOUR_MS);
  const claimSeason = await app.inject({
    method: "POST",
    url: `/v1/seasons/${curSeason.weekIndex}/claim`,
    headers: hReal,
  });
  assert.equal(claimSeason.statusCode, 200);
  assert.equal(claimSeason.json().claimed, true);

  // Mailbox claim
  store.db
    .prepare("INSERT INTO mailbox_items (id, account_id, reason, item_id, qty, coins_amount, created_at_utc) VALUES ('mb_1', ?, 'test', 'sprinkler-bronze', 1, 75, ?)")
    .run(realUser.account.id, new Date().toISOString());
  const mbRes = await app.inject({ method: "POST", url: "/v1/mailbox/claim", headers: hReal });
  assert.equal(mbRes.statusCode, 200);
  assert.equal(mbRes.json().claimedItems, 1);
  assert.equal(mbRes.json().claimedCoins, 75);

  store.setDebugTimeOffsetMs(0);
});

test("Sprint 1 economy, shop lockdown, market validation, voucher metadata, and mine B30 bounds", async (t) => {
  const { app, store } = await buildServer({ sqlitePath: ":memory:" });
  t.after(async () => {
    await app.close();
  });

  const demo = (await app.inject({ method: "POST", url: "/v1/auth/demo", payload: { label: "Merchant" } })).json();
  const h = { authorization: `Bearer ${demo.token}` };
  const farm = (await app.inject({ method: "GET", url: "/v1/farms", headers: h })).json().owned.find((f: any) => f.land_nft_mint === null);

  // 1. buy_item rejects non-shop items (e.g. diamond) with 400
  const badBuy = await app.inject({
    method: "POST",
    url: `/v1/farms/${farm.id}/actions`,
    headers: h,
    payload: { action: "buy_item", itemId: "diamond", qty: 1 },
  });
  assert.equal(badBuy.statusCode, 400);
  assert.equal(badBuy.json().error, "ITEM_NOT_FOR_SALE");

  // 2. buy_item adds stamina food ("berry-tart") to inventory instead of auto-consuming
  const tartBuy = await app.inject({
    method: "POST",
    url: `/v1/farms/${farm.id}/actions`,
    headers: h,
    payload: { action: "buy_item", itemId: "berry-tart", qty: 2 },
  });
  assert.equal(tartBuy.statusCode, 200);
  assert.equal(tartBuy.json().itemId, "berry-tart");
  const tartRow = store.db
    .prepare("SELECT qty FROM inventory_items WHERE account_id = ? AND item_id = 'berry-tart'")
    .get(demo.account.id) as { qty: number } | undefined;
  assert.equal(tartRow?.qty, 2);

  // 3. sell_item and sell_fish credit COINS cleanly (fish gets +20 G Captain Finn dock bonus)
  store.db
    .prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'flower-pink', 2)")
    .run(demo.account.id);
  store.db
    .prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'fish-small', 2)")
    .run(demo.account.id);

  const coinsBeforeSell = store.getBalances(demo.account.id).coins;
  const sellItemRes = await app.inject({
    method: "POST",
    url: `/v1/farms/${farm.id}/actions`,
    headers: h,
    payload: { action: "sell_item", itemId: "flower-pink", qty: 2 },
  });
  assert.equal(sellItemRes.statusCode, 200);
  assert.equal(sellItemRes.json().earnedCoins, 70);

  const sellFishRes = await app.inject({
    method: "POST",
    url: `/v1/farms/${farm.id}/actions`,
    headers: h,
    payload: { action: "sell_fish", itemId: "fish-small", qty: 2 },
  });
  assert.equal(sellFishRes.statusCode, 200);
  assert.equal(sellFishRes.json().earnedCoins, 140); // (50 + 20) * 2
  assert.equal(sellFishRes.json().balances.coins, coinsBeforeSell + 70 + 140);

  // 4. upgrade_tool rejects invalid toolId (400)
  const badTool = await app.inject({
    method: "POST",
    url: `/v1/farms/${farm.id}/actions`,
    headers: h,
    payload: { action: "upgrade_tool", toolId: "bazooka" },
  });
  assert.equal(badTool.statusCode, 400);
  assert.equal(badTool.json().error, "UNKNOWN_TOOL");

  // 5. listUserVouchers() & idempotent withdraw retry include signerPubkey and accountIdHashHex
  const idemKey = "sprint1-idem-1";
  const w1 = await app.inject({
    method: "POST",
    url: "/v1/bridge/withdraw-voucher",
    headers: { ...h, "idempotency-key": idemKey },
    payload: { amountBaseUnits: "100000000" },
  });
  assert.equal(w1.statusCode, 200);
  const wRetry = await app.inject({
    method: "POST",
    url: "/v1/bridge/withdraw-voucher",
    headers: { ...h, "idempotency-key": idemKey },
    payload: { amountBaseUnits: "100000000" },
  });
  assert.equal(wRetry.statusCode, 200);
  assert.ok(wRetry.json().signerPubkey);
  assert.ok(wRetry.json().accountIdHashHex);
  const vouchers = store.listUserVouchers(demo.account.id);
  assert.equal(vouchers.length, 1);
  assert.equal(vouchers[0].signerPubkey, w1.json().signerPubkey);
  assert.equal(vouchers[0].accountIdHashHex, w1.json().accountIdHashHex);

  // Invalid recipientPubkey & bad BigInt return 400 (not 500)
  const badPk = await app.inject({
    method: "POST",
    url: "/v1/bridge/withdraw-voucher",
    headers: h,
    payload: { recipientPubkey: "not-a-valid-key", amountBaseUnits: "100000000" },
  });
  assert.equal(badPk.statusCode, 400);
  assert.equal(badPk.json().error, "INVALID_PUBKEY");

  const badBigInt = await app.inject({
    method: "POST",
    url: "/v1/bridge/withdraw-voucher",
    headers: h,
    payload: { amountBaseUnits: "abc" },
  });
  assert.equal(badBigInt.statusCode, 400);
  assert.equal(badBigInt.json().error, "INVALID_AMOUNT");

  // 6. createSellOrder rejects fractional qty & seed:* (400)
  const fracOrder = await app.inject({
    method: "POST",
    url: "/v1/market/orders",
    headers: h,
    payload: { itemId: "diamond", qty: 1.5, unitPriceHearth: "25000000" },
  });
  assert.equal(fracOrder.statusCode, 400);
  assert.equal(fracOrder.json().error, "INVALID_QTY");

  const seedOrder = await app.inject({
    method: "POST",
    url: "/v1/market/orders",
    headers: h,
    payload: { itemId: "seed:turnip", qty: 1, unitPriceHearth: "2000000" },
  });
  assert.equal(seedOrder.statusCode, 400);
  assert.equal(seedOrder.json().error, "INVALID_ITEM");

  // 7. mine_swing on floor 30 returns ladderFound: false (even on 4th rock)
  await app.inject({
    method: "POST",
    url: `/v1/farms/${farm.id}/actions`,
    headers: h,
    payload: { action: "mine_swing", floor: 1 },
  });
  store.db.prepare("UPDATE accounts SET mine_deepest_floor = 30 WHERE id = ?").run(demo.account.id);
  store.db
    .prepare("UPDATE mine_progress SET max_floor = 30, rocks_broken = 3 WHERE account_id = ?")
    .run(demo.account.id);
  const m4 = await app.inject({
    method: "POST",
    url: `/v1/farms/${farm.id}/actions`,
    headers: h,
    payload: { action: "mine_swing", floor: 30 },
  });
  assert.equal(m4.statusCode, 200);
  assert.equal(m4.json().ladderFound, false);
});

test("Sprint 2 API parity: cooking, compost on crop, T3 stamina, mine variants, fish season points, inn/grass/forage, livestock & NPC bonds", async (t) => {
  const { app, store } = await buildServer({ sqlitePath: ":memory:" });
  t.after(async () => {
    await app.close();
  });

  const demo = (await app.inject({ method: "POST", url: "/v1/auth/demo", payload: { label: "Homesteader" } })).json();
  const h = { authorization: `Bearer ${demo.token}` };
  const farm = (await app.inject({ method: "GET", url: "/v1/farms", headers: h })).json().owned.find((f: any) => f.land_nft_mint === null);
  const act = (payload: Record<string, unknown>) =>
    app.inject({ method: "POST", url: `/v1/farms/${farm.id}/actions`, headers: h, payload });

  // 1. Cook blocked at House Tier 1; succeeds at Tier 2+
  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'egg', 2)").run(demo.account.id);
  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'fresh-milk', 2)").run(demo.account.id);

  const cookLocked = await act({ action: "cook", itemId: "farm-omelette" });
  assert.equal(cookLocked.statusCode, 403);
  assert.equal(cookLocked.json().error, "KITCHEN_LOCKED");

  // Upgrade house Tier 1 -> Tier 2 -> Tier 3
  store.db.prepare("UPDATE farms SET wood = 200, stone = 200 WHERE id = ?").run(farm.id);
  store.db.prepare("UPDATE account_balances SET available = '25000' WHERE account_id = ? AND currency = 'COINS'").run(demo.account.id);
  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'bar-silver', 5)").run(demo.account.id);

  const up2 = await act({ action: "upgrade_house" });
  assert.equal(up2.statusCode, 200);
  assert.equal(up2.json().houseTier, 2);

  const cookOk = await act({ action: "cook", itemId: "farm-omelette" });
  assert.equal(cookOk.statusCode, 200);
  assert.equal(cookOk.json().cooked, "farm-omelette");
  assert.equal(cookOk.json().inventory["farm-omelette"], 1);
  assert.equal(cookOk.json().inventory.egg, 1);
  assert.equal(cookOk.json().inventory["fresh-milk"], 1);

  // 2. House Tier 3 grants max_stamina = 125 and rest restores to 125
  const up3 = await act({ action: "upgrade_house" });
  assert.equal(up3.statusCode, 200);
  assert.equal(up3.json().houseTier, 3);
  assert.equal(up3.json().maxStamina, HOUSE_WELL_RESTED_MAX_STAMINA);

  store.db.prepare("UPDATE farms SET stamina = 30 WHERE id = ?").run(farm.id);
  const restT3 = await act({ action: "rest" });
  assert.equal(restT3.statusCode, 200);
  assert.equal(restT3.json().stamina, HOUSE_WELL_RESTED_MAX_STAMINA);
  assert.equal(restT3.json().maxStamina, HOUSE_WELL_RESTED_MAX_STAMINA);

  // 3. Inn rest charges 40G and restores to max_stamina (125)
  store.db.prepare("UPDATE farms SET stamina = 20 WHERE id = ?").run(farm.id);
  const coinsBeforeInn = store.getBalances(demo.account.id).coins;
  const innRes = await act({ action: "inn_rest" });
  assert.equal(innRes.statusCode, 200);
  assert.equal(innRes.json().stamina, HOUSE_WELL_RESTED_MAX_STAMINA);
  assert.equal(innRes.json().balances.coins, coinsBeforeInn - 40);

  // 4. Compost on growing crop speeds up targetMs and prevents double-composting
  const ws = weeklyState(store.nowMs(), WORLD_EPOCH_UTC);
  const seasonCrop = SEED_ORDER.find((k) => CROPS[k].seasons.includes(ws.season)) || "turnip";
  const tillRes = await act({ action: "till", gridX: 7, gridY: 13 });
  assert.equal(tillRes.statusCode, 200);
  const plantRes = await act({ action: "plant", gridX: 7, gridY: 13, cropId: seasonCrop });
  assert.equal(plantRes.statusCode, 200);
  const tileBefore = store.db
    .prepare("SELECT crop_json FROM farm_tiles WHERE farm_id = ? AND grid_x = 7 AND grid_y = 13")
    .get(farm.id) as { crop_json: string };
  const cropBefore = JSON.parse(tileBefore.crop_json);

  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'compost', 2)").run(demo.account.id);
  const compCrop = await act({ action: "compost", gridX: 7, gridY: 13 });
  assert.equal(compCrop.statusCode, 200);
  assert.equal(compCrop.json().fertile, true);
  assert.equal(compCrop.json().crop.composted, true);
  assert.ok(compCrop.json().crop.targetMs < cropBefore.targetMs);

  const compTwice = await act({ action: "compost", gridX: 7, gridY: 13 });
  assert.equal(compTwice.statusCode, 400);
  assert.equal(compTwice.json().error, "ALREADY_FERTILE");

  // 5. mine_swing with hammer tier and crystal variant
  store.db
    .prepare("UPDATE farms SET tools_json = ? WHERE id = ?")
    .run(JSON.stringify({ hoe: 0, water: 0, sickle: 0, axe: 0, hammer: 5, rod: 0 }), farm.id);
  const crystalSwing = await act({ action: "mine_swing", floor: 1, variant: "crystal" });
  assert.equal(crystalSwing.statusCode, 200);
  assert.equal(crystalSwing.json().variant, "crystal");
  assert.equal(crystalSwing.json().staminaCost, 1); // ceil(6 / 10) = 1
  assert.equal(crystalSwing.json().stoneQty, 2); // 1 base + 1 crystal bonus

  // 6. fish_reel awards season_points
  const cast = (await act({ action: "fish_cast" })).json();
  store.setDebugTimeOffsetMs(cast.biteInMs + 100);
  const hook = (await act({ action: "fish_hook" })).json();
  store.setDebugTimeOffsetMs(cast.biteInMs + 100 + comboTiming(hook.fishId).minMs + 50);
  const reel = await act({ action: "fish_reel" });
  assert.equal(reel.statusCode, 200);
  assert.equal(reel.json().result, "caught");
  assert.ok(reel.json().seasonPointsEarned >= 5);
  const seasonAfterFish = (await app.inject({ method: "GET", url: "/v1/seasons/current", headers: h })).json();
  assert.ok(seasonAfterFish.myPoints.harvest >= reel.json().seasonPointsEarned);
  store.setDebugTimeOffsetMs(0);

  // 7. cut_grass grants fodder and prevents same-tile same-day re-cut
  const cut1 = await act({ action: "cut_grass", zone: "farm", gridX: 2, gridY: 2 });
  assert.equal(cut1.statusCode, 200);
  assert.equal(cut1.json().fodderAdded, 1);
  const cutDup = await act({ action: "cut_grass", zone: "farm", gridX: 2, gridY: 2 });
  assert.equal(cutDup.statusCode, 409);
  assert.equal(cutDup.json().error, "ALREADY_CUT");

  // 8. forage_pickup validates allowlist and enforces daily dedupe
  const badForage = await act({ action: "forage_pickup", itemId: "diamond", pickupKey: "hack:1,1:diamond" });
  assert.equal(badForage.statusCode, 400);
  assert.equal(badForage.json().error, "INVALID_FORAGE_ITEM");

  const okForage = await act({ action: "forage_pickup", itemId: "seashell", pickupKey: "harbor:6,16:seashell" });
  assert.equal(okForage.statusCode, 200);
  const dupForage = await act({ action: "forage_pickup", itemId: "seashell", pickupKey: "harbor:6,16:seashell" });
  assert.equal(dupForage.statusCode, 409);
  assert.equal(dupForage.json().error, "ALREADY_PICKED_UP");

  // 9. buy_animal, LIVESTOCK_CAPS enforcement, feed_trough, pet_collect_animal
  const cowBuy = await act({ action: "buy_animal", kind: "cow", itemId: "cow_white", name: "Daisy" });
  assert.equal(cowBuy.statusCode, 200);
  const cowId = cowBuy.json().animal.id;
  assert.equal(cowBuy.json().animal.zone, "barn");

  for (let i = 0; i < LIVESTOCK_CAPS.ranch; i++) {
    const horseBuy = await act({ action: "buy_animal", kind: "horse", name: `Spirit ${i + 1}` });
    assert.equal(horseBuy.statusCode, 200);
  }
  const overCapHorse = await act({ action: "buy_animal", kind: "horse", name: "Extra" });
  assert.equal(overCapHorse.statusCode, 409);
  assert.equal(overCapHorse.json().error, "LIVESTOCK_CAP_REACHED");

  const feedRes = await act({ action: "feed_trough", zone: "barn", qty: 2 });
  assert.equal(feedRes.statusCode, 200);
  assert.equal(feedRes.json().feederQty, 2);

  const petRes = await act({ action: "pet_collect_animal", animalId: cowId });
  assert.equal(petRes.statusCode, 200);
  assert.equal(petRes.json().pettedNow, true);
  assert.equal(petRes.json().affection, 2);
  assert.equal(petRes.json().collectedItem, "fresh-milk");

  // Same-day second pet/collect does not grant extra affection or produce
  const petDup = await act({ action: "pet_collect_animal", animalId: cowId });
  assert.equal(petDup.statusCode, 200);
  assert.equal(petDup.json().pettedNow, false);
  assert.equal(petDup.json().collectedItem, null);

  // 10. gift_npc updates npc_bonds & enforces daily 2-gift cap
  const giftMult = activeWeeklyEvent(store.nowMs(), WORLD_EPOCH_UTC).giftBonusMult;
  const expectedGift1 = Math.round(40 * giftMult);
  const expectedGift2 = expectedGift1 + Math.round(10 * giftMult);
  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'flower-pink', 3)").run(demo.account.id);
  const gift1 = await act({ action: "gift_npc", npcId: "mei", itemId: "flower-pink" });
  assert.equal(gift1.statusCode, 200);
  assert.equal(gift1.json().giftsToday, 1);
  assert.equal(gift1.json().hearts, expectedGift1);

  const gift2 = await act({ action: "gift_npc", npcId: "mei", itemId: "flower-pink" });
  assert.equal(gift2.statusCode, 200);
  assert.equal(gift2.json().giftsToday, 2);
  assert.equal(gift2.json().hearts, expectedGift2);

  const gift3 = await act({ action: "gift_npc", npcId: "mei", itemId: "flower-pink" });
  assert.equal(gift3.statusCode, 429);
  assert.equal(gift3.json().error, "GIFT_DAILY_CAP");

  // 11. rename_animal & rehome_animal online parity + getFarmState hydration
  const renameRes = await act({ action: "rename_animal", animalId: cowId, name: "Buttercup" });
  assert.equal(renameRes.statusCode, 200);
  assert.equal(renameRes.json().name, "Buttercup");

  const extraHorse = await act({ action: "buy_animal", kind: "horse", name: "Extra" }).catch(() => null);
  assert.equal(extraHorse?.statusCode, 409);

  const hydratedBeforeRehome = (await app.inject({ method: "GET", url: `/v1/farms/${farm.id}`, headers: h })).json();
  const cowAfterRename = hydratedBeforeRehome.animals.find((a: any) => a.id === cowId);
  assert.equal(cowAfterRename?.name, "Buttercup");
  assert.ok(hydratedBeforeRehome.pickupsToday.includes("harbor:6,16:seashell"));
  assert.ok(hydratedBeforeRehome.pickups.includes("harbor:6,16:seashell"));
  assert.equal(hydratedBeforeRehome.feeders.barn, 2);
  assert.equal(hydratedBeforeRehome.npcBonds.mei.hearts, expectedGift2);
  assert.equal(hydratedBeforeRehome.npcBonds.mei.giftsToday, 2);
  assert.deepEqual(hydratedBeforeRehome.livestockCaps, LIVESTOCK_CAPS);

  const rehomeRes = await act({ action: "rehome_animal", animalId: cowId });
  assert.equal(rehomeRes.statusCode, 200);
  assert.equal(rehomeRes.json().rehomed, true);
  const hydrated = (await app.inject({ method: "GET", url: `/v1/farms/${farm.id}`, headers: h })).json();
  assert.equal(hydrated.animals.length, LIVESTOCK_CAPS.ranch);
});

test("Sprint 3 API parity: feed_trough penId, set_relationship (dating/married/single-spouse/ring/house), npcBonds.relationship hydration & weekly events", async (t) => {
  const { app, store } = await buildServer({ sqlitePath: ":memory:" });
  t.after(async () => {
    await app.close();
  });

  const demo = (await app.inject({ method: "POST", url: "/v1/auth/demo", payload: { label: "Townsfolk" } })).json();
  const h = { authorization: `Bearer ${demo.token}` };
  const farm = (await app.inject({ method: "GET", url: "/v1/farms", headers: h })).json().owned.find((f: any) => f.land_nft_mint === null);
  const act = (payload: Record<string, unknown>) =>
    app.inject({ method: "POST", url: `/v1/farms/${farm.id}/actions`, headers: h, payload });

  // 1. feed_trough accepts penId as well as zone
  store.db.prepare("UPDATE farms SET fodder = 10 WHERE id = ?").run(farm.id);
  const feedPen = await act({ action: "feed_trough", penId: "coop", qty: 2 });
  assert.equal(feedPen.statusCode, 200);
  assert.equal(feedPen.json().zone, "coop");
  assert.equal(feedPen.json().feederQty, 2);

  const feedZone = await act({ action: "feed_trough", zone: "barn", qty: 1 });
  assert.equal(feedZone.statusCode, 200);
  assert.equal(feedZone.json().zone, "barn");
  assert.equal(feedZone.json().feederQty, 1);

  // 2. set_relationship: dating requires >= 600 hearts
  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'flower-pink', 2)").run(demo.account.id);
  await act({ action: "gift_npc", npcId: "mei", itemId: "flower-pink" });

  // Default hydrated relationship is 'friend'
  const stateFriend = (await app.inject({ method: "GET", url: `/v1/farms/${farm.id}`, headers: h })).json();
  assert.equal(stateFriend.npcBonds.mei.relationship, "friend");

  const earlyDate = await act({ action: "set_relationship", npcId: "mei", relationship: "dating" });
  assert.equal(earlyDate.statusCode, 422);
  assert.equal(earlyDate.json().error, "INSUFFICIENT_HEARTS");

  // Raise Mei to 600 hearts -> dating succeeds
  store.db.prepare("UPDATE npc_bonds SET hearts = 600 WHERE farm_id = ? AND npc_id = 'mei'").run(farm.id);
  const okDate = await act({ action: "set_relationship", npcId: "mei", relationship: "dating" });
  assert.equal(okDate.statusCode, 200);
  assert.equal(okDate.json().relationship, "dating");

  const stateDating = (await app.inject({ method: "GET", url: `/v1/farms/${farm.id}`, headers: h })).json();
  assert.equal(stateDating.npcBonds.mei.relationship, "dating");

  // 3. set_relationship: married requires >= 800 hearts, Tier 2 house, and a ring
  const lowHeartsMarry = await act({ action: "set_relationship", npcId: "mei", relationship: "married" });
  assert.equal(lowHeartsMarry.statusCode, 422);
  assert.equal(lowHeartsMarry.json().error, "INSUFFICIENT_HEARTS");

  store.db.prepare("UPDATE npc_bonds SET hearts = 850 WHERE farm_id = ? AND npc_id = 'mei'").run(farm.id);
  const needHouse = await act({ action: "set_relationship", npcId: "mei", relationship: "married" });
  assert.equal(needHouse.statusCode, 403);
  assert.equal(needHouse.json().error, "COZY_COTTAGE_REQUIRED");

  // Upgrade to Tier 2 house
  store.db.prepare("UPDATE farms SET wood = 100, stone = 100 WHERE id = ?").run(farm.id);
  store.db.prepare("UPDATE account_balances SET available = '5000' WHERE account_id = ? AND currency = 'COINS'").run(demo.account.id);
  const upHouse = await act({ action: "upgrade_house" });
  assert.equal(upHouse.statusCode, 200);

  // Without ring -> 422 RING_REQUIRED
  const needRing = await act({ action: "set_relationship", npcId: "mei", relationship: "married" });
  assert.equal(needRing.statusCode, 422);
  assert.equal(needRing.json().error, "RING_REQUIRED");

  // Give Silver Ring & Diamond Ring, propose with explicit Silver Ring
  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'jewel-silver', 1)").run(demo.account.id);
  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'jewel-diamond', 1)").run(demo.account.id);
  const okMarry = await act({ action: "set_relationship", npcId: "mei", relationship: "married", itemId: "jewel-silver" });
  assert.equal(okMarry.statusCode, 200);
  assert.equal(okMarry.json().relationship, "married");
  assert.equal(okMarry.json().hearts, 1000);
  assert.equal(okMarry.json().ringUsed, "jewel-silver");

  // Hydrated npcBonds reflects married + 1000 hearts, and silver ring was consumed
  const stateMarried = (await app.inject({ method: "GET", url: `/v1/farms/${farm.id}`, headers: h })).json();
  assert.equal(stateMarried.npcBonds.mei.relationship, "married");
  assert.equal(stateMarried.npcBonds.mei.hearts, 1000);
  assert.equal(stateMarried.inventory["jewel-silver"] ?? 0, 0);
  assert.equal(stateMarried.inventory["jewel-diamond"], 1);

  // Cannot downgrade married -> dating
  const downgrade = await act({ action: "set_relationship", npcId: "mei", relationship: "dating" });
  assert.equal(downgrade.statusCode, 409);
  assert.equal(downgrade.json().error, "ALREADY_MARRIED");

  // Cannot marry a second villager while already married (409 ALREADY_MARRIED)
  store.db
    .prepare("INSERT INTO npc_bonds (farm_id, npc_id, hearts, relationship) VALUES (?, 'taro', 900, 'dating')")
    .run(farm.id);
  const secondSpouse = await act({ action: "set_relationship", npcId: "taro", relationship: "married" });
  assert.equal(secondSpouse.statusCode, 409);
  assert.equal(secondSpouse.json().error, "ALREADY_MARRIED");

  // 4. Weekly event bonuses: Harvest Festival (Saturday UTC) boosts gift hearts (+25%) and harvest Season Points (+5)
  const baseNow = Date.now();
  const baseWs = weeklyState(baseNow, WORLD_EPOCH_UTC);
  const satStartMs = baseWs.weekStartMs + 6 * DAY_MS + 60 * 60 * 1000; // Saturday 01:00 UTC of current week
  store.setDebugTimeOffsetMs(satStartMs - baseNow);

  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'flower-blue', 1)").run(demo.account.id);
  const festGift = await act({ action: "gift_npc", npcId: "clara", itemId: "flower-blue" });
  assert.equal(festGift.statusCode, 200);
  assert.equal(festGift.json().hearts, 50); // 40 * 1.25 = 50

  // Harvest pre-seeded ripe crop at (5,12) on Harvest Festival -> awards baseSeasonPoints + 5
  const festHarvest = await act({ action: "harvest", gridX: 5, gridY: 12 });
  assert.equal(festHarvest.statusCode, 200);
  const satWs = weeklyState(store.nowMs(), WORLD_EPOCH_UTC);
  const ptsRow = store.db
    .prepare("SELECT harvest_points FROM season_points WHERE week_index = ? AND account_id = ?")
    .get(satWs.weekIndex, demo.account.id) as { harvest_points: number };
  assert.ok(ptsRow.harvest_points >= CROPS[festHarvest.json().harvestedItem].baseSeasonPoints + 5);

  store.setDebugTimeOffsetMs(0);
});

test("Phase 4 API mastery: sickle upgrade & winter grass block, animal-medicine, brush_animal, treat_animal, brushed hydration, and Tier 4 harvest echoBonus", async (t) => {
  const { app, store } = await buildServer({ sqlitePath: ":memory:" });
  t.after(async () => {
    await app.close();
  });

  const demo = (await app.inject({ method: "POST", url: "/v1/auth/demo", payload: { label: "MasteryFarmer" } })).json();
  const h = { authorization: `Bearer ${demo.token}` };
  const farm = (await app.inject({ method: "GET", url: "/v1/farms", headers: h })).json().owned.find((f: any) => f.land_nft_mint === null);
  const act = (payload: Record<string, unknown>) =>
    app.inject({ method: "POST", url: `/v1/farms/${farm.id}/actions`, headers: h, payload });

  // Ensure a non-Winter season for grass-cutting yield checks
  const baseNow = Date.now();
  const baseWs = weeklyState(baseNow, WORLD_EPOCH_UTC);
  if (baseWs.season === 3) {
    store.setDebugTimeOffsetMs(WEEK_MS);
  }

  // 1. upgrade_tool with "sickle" up to Tier 2 -> cut_grass yields 2 fodder (sickleFodderYield(2) === 2)
  store.db.prepare("UPDATE farms SET wood = 500, stone = 500 WHERE id = ?").run(farm.id);
  store.db.prepare("UPDATE account_balances SET available = '100000' WHERE account_id = ? AND currency = 'COINS'").run(demo.account.id);
  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'bar-bronze', 5)").run(demo.account.id);
  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'bar-silver', 5)").run(demo.account.id);

  const sicUp1 = await act({ action: "upgrade_tool", toolId: "sickle" });
  assert.equal(sicUp1.statusCode, 200);
  assert.equal(sicUp1.json().toolId, "sickle");
  assert.equal(sicUp1.json().tier, 1);

  const sicUp2 = await act({ action: "upgrade_tool", toolId: "sickle" });
  assert.equal(sicUp2.statusCode, 200);
  assert.equal(sicUp2.json().tier, 2);
  assert.equal(sicUp2.json().tools.sickle, 2);

  const cutT2 = await act({ action: "cut_grass", zone: "farm", gridX: 3, gridY: 3 });
  assert.equal(cutT2.statusCode, 200);
  assert.equal(cutT2.json().fodderAdded, sickleFodderYield(2));
  assert.equal(cutT2.json().fodderAdded, 2);

  // Winter blocks cut_grass with WINTER_FROZEN_GRASS
  const curWs = weeklyState(store.nowMs(), WORLD_EPOCH_UTC);
  const weeksToWinter = (3 - curWs.season + 4) % 4 || 4;
  store.setDebugTimeOffsetMs(weeksToWinter * WEEK_MS);
  const winterCut = await act({ action: "cut_grass", zone: "farm", gridX: 4, gridY: 4 });
  assert.equal(winterCut.statusCode, 400);
  assert.equal(winterCut.json().error, "WINTER_FROZEN_GRASS");
  store.setDebugTimeOffsetMs(0);

  // 2. buy_item "animal-medicine"
  const buyMed = await act({ action: "buy_item", itemId: "animal-medicine", qty: 2 });
  assert.equal(buyMed.statusCode, 200);
  assert.equal(buyMed.json().itemId, "animal-medicine");
  assert.equal(buyMed.json().qty, 2);

  // 3. brush_animal (1/UTC day affection increment + idempotent same-day) & getFarmState().animals[i].brushed hydration
  const cowBuy = await act({ action: "buy_animal", kind: "cow", name: "Clover" });
  assert.equal(cowBuy.statusCode, 200);
  const cowId = cowBuy.json().animal.id;
  assert.equal(cowBuy.json().animal.brushed, false);

  const beforeBrushState = (await app.inject({ method: "GET", url: `/v1/farms/${farm.id}`, headers: h })).json();
  const cowBefore = beforeBrushState.animals.find((a: any) => a.id === cowId);
  assert.equal(cowBefore?.brushed, false);

  const brush1 = await act({ action: "brush_animal", animalId: cowId });
  assert.equal(brush1.statusCode, 200);
  assert.equal(brush1.json().brushedNow, true);
  assert.equal(brush1.json().brushed, true);
  assert.equal(brush1.json().affection, 2);

  const brush2 = await act({ action: "brush_animal", animalId: cowId });
  assert.equal(brush2.statusCode, 200);
  assert.equal(brush2.json().brushedNow, false);
  assert.equal(brush2.json().brushed, true);
  assert.equal(brush2.json().affection, 2);

  const afterBrushState = (await app.inject({ method: "GET", url: `/v1/farms/${farm.id}`, headers: h })).json();
  const cowAfterBrush = afterBrushState.animals.find((a: any) => a.id === cowId);
  assert.equal(cowAfterBrush?.brushed, true);

  // 4. treat_animal consumes "animal-medicine", clears daysUnfed & sets fedToday: true
  store.db
    .prepare("UPDATE farm_animals SET fed_today = 0, days_unfed = 3 WHERE id = ?")
    .run(cowId);
  const treatRes = await act({ action: "treat_animal", animalId: cowId });
  assert.equal(treatRes.statusCode, 200);
  assert.equal(treatRes.json().fedToday, true);
  assert.equal(treatRes.json().daysUnfed, 0);
  assert.equal(treatRes.json().affection, 3);
  assert.equal(treatRes.json().inventory["animal-medicine"], 1);

  const afterTreatState = (await app.inject({ method: "GET", url: `/v1/farms/${farm.id}`, headers: h })).json();
  const cowAfterTreat = afterTreatState.animals.find((a: any) => a.id === cowId);
  assert.equal(cowAfterTreat?.fedToday, true);
  assert.equal(cowAfterTreat?.daysUnfed, 0);

  // 5. upgrade_house to Tier 4 verifying harvest returns numeric echoBonus (0 | 1)
  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'bar-silver', 10)").run(demo.account.id);
  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'bar-gold', 10)").run(demo.account.id);
  store.db.prepare("INSERT OR REPLACE INTO inventory_items (account_id, item_id, qty) VALUES (?, 'diamond', 5)").run(demo.account.id);

  for (const expectedTier of [2, 3, 4]) {
    const up = await act({ action: "upgrade_house" });
    assert.equal(up.statusCode, 200);
    assert.equal(up.json().houseTier, expectedTier);
  }
  assert.equal(HOUSE_GRAND_ESTATE_TIER, 4);

  const harvestT4 = await act({ action: "harvest", gridX: 5, gridY: 12 });
  assert.equal(harvestT4.statusCode, 200);
  assert.ok(harvestT4.json().echoBonus === 0 || harvestT4.json().echoBonus === 1);

  // 6. SIWS challenge uses requesting Origin/domain and Phantom-compliant ABNF layout
  const siwsRes = await app.inject({
    method: "POST",
    url: "/v1/auth/challenge",
    headers: { origin: "https://hearthcroft.xyz" },
    payload: { walletPubkey: demo.account.walletPubkey },
  });
  assert.equal(siwsRes.statusCode, 200);
  const siwsMsg = siwsRes.json().message as string;
  assert.ok(siwsMsg.startsWith(`hearthcroft.xyz wants you to sign in with your Solana account:\n${demo.account.walletPubkey}\n\n`));
  assert.ok(!siwsMsg.includes("Chain ID:"));
  assert.ok(siwsMsg.includes("\n\nURI: https://hearthcroft.xyz\nVersion: 1\nNonce: "));
  assert.ok(siwsMsg.includes("\nExpiration Time: "));
});
