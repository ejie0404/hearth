import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import bs58 from "bs58";
import { Keypair } from "@solana/web3.js";
import {
  CLAIM_MESSAGE_LEN,
  FISH_BITE_DELAY_MS,
  FISH_BITE_WINDOW_MS,
  FISH_DAILY_CATCH_CAP,
  FISH_TABLE,
  comboTiming,
  HOUR_MS,
  WORLD_EPOCH_UTC,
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

  // Harvest pre-seeded ripe crop at (5,11) -> updates Soil Memory
  const harv = await app.inject({
    method: "POST",
    url: `/v1/farms/${homeFarm.id}/actions`,
    headers: h1,
    payload: { action: "harvest", gridX: 5, gridY: 11 },
  });
  assert.equal(harv.statusCode, 200);
  assert.ok(harv.json().soilMemory[0]);

  // Sickle empty/growing crop at (6,11) -> MUST NOT touch Soil Memory
  const sic = await app.inject({
    method: "POST",
    url: `/v1/farms/${homeFarm.id}/actions`,
    headers: h1,
    payload: { action: "sickle", gridX: 6, gridY: 11 },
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
    payload: { action: "place_sprinkler", gridX: 10, gridY: 10, itemId: "sprinkler-bronze" },
  });
  assert.equal(placeSpr.statusCode, 200);
  await app.inject({
    method: "POST",
    url: `/v1/farms/${p2pLease.farmId}/actions`,
    headers: h2,
    payload: { action: "till", gridX: 11, gridY: 10 },
  });
  await app.inject({
    method: "POST",
    url: `/v1/farms/${p2pLease.farmId}/actions`,
    headers: h2,
    payload: { action: "plant", gridX: 11, gridY: 10, cropId: "turnip" },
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
    payload: { action: "compost", gridX: 5, gridY: 12 },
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
