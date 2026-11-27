# Hearthroot REST & WebSocket API Contract (v1)

**Base URL:** `/v1`  
**Auth:** Bearer JWT (`Authorization: Bearer <jwt>`) obtained via email/social login or wallet signature.  
**Idempotency:** All state-mutating financial endpoints (`POST /v1/market/*`, `POST /v1/lands/*/upgrade`, `POST /v1/bridge/withdraw-voucher`) require an `Idempotency-Key` header (UUIDv4).  
**Token Precision:** `` `$HEARTH` `` amounts are serialized as integer strings in base units (`1 HEARTH = 1_000_000` base units, 6 decimals).

---

## 1. World Clock & Almanac

### `GET /v1/world/clock` *(Public)*
Returns the authoritative Sunday `00:00:00 UTC` weekly clock, 90-minute cosmetic time, and Sable's global weekly weather schedule.

```json
{
  "serverNowUtcMs": 1795785600000,
  "worldEpochUtcMs": 1767484800000,
  "weekIndex": 46,
  "season": 2,
  "seasonName": "Autumn",
  "year": 12,
  "seasonDay": 6,
  "msLeftInSeason": 142800000,
  "inGraceWindow": false,
  "graceEndsMs": 1795478400000,
  "cosmeticMinute": 814.5,
  "weather": {
    "rainDays": [2, 4],
    "rainActive": false,
    "harvestMoonDay": 6,
    "festivalDay": 7
  }
}
```

---

## 2. Authentication & Optional Wallet Linking

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/v1/auth/session` | Create or resume email/social/Privy session (wallet not required) |
| `POST` | `/v1/wallet/challenge` | Issue nonce message for Solana wallet ownership signature |
| `POST` | `/v1/wallet/link` | Verify Ed25519 signature and bind `pubkey` to `account_id` |
| `DELETE` | `/v1/wallet/link/:pubkey` | Unlink a non-primary wallet |

---

## 3. Farms, Real-Time Crops & Land NFTs

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/v1/farms` | List accessible farms (free Wickstead Hollow, owned Land NFTs, active Helper contracts) |
| `GET` | `/v1/farms/:farmId` | Fetch authoritative grid tiles, active crops, sprinklers, inventory, and balances |
| `POST` | `/v1/farms/:farmId/actions` | Execute validated farming action (`till`, `plant`, `water`, `compost`, `harvest`, `place_sprinkler`, `ship`, `rest`) |
| `POST` | `/v1/lands/:mintPubkey/upgrade` | Burn/route off-chain materials + `` `$HEARTH` `` to upgrade Land Tier (T1 → T5) and update Metaplex Core `Attributes` |
| `POST` | `/v1/lands/:mintPubkey/attune` | Pay weekly/monthly `$HEARTH` Soil Attunement upkeep |
| `POST` | `/v1/lands/:mintPubkey/permissions` | Manage non-rental social permissions (`visitor`, `friend`, `co_owner`) |

### 3.1 Dual Land Rentals (Direct P2P Manager ↔ Scholar & Public Marketplace)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/v1/rentals/public` | Browse public Pegaxy-style Land Rental listings (filter by biome, tier, `leaseType`, `renterShareBps`; includes Owner Reliability & Renter 7d Activity badges) |
| `POST` | `/v1/lands/:mintPubkey/leases` | Create a **Direct P2P invite** (`visibility: "direct_p2p"`, target username/wallet or 1-use `inviteCode`) or **Public listing** (`visibility: "public"`, optional `minRenterActivityPct`) with any `renterShareBps` (`0..10000`) or `fixed_rent` |
| `POST` | `/v1/rentals/leases/:leaseId/accept` | Accept a public listing or direct invite (or redeem `inviteCode`); locks NFT via `FreezeDelegate` and escrows upfront rent if `fixed_rent` |
| `POST` | `/v1/rentals/leases/:leaseId/reclaim` | Owner reclaims Land anytime (`mode: "afk_instant" \| "wind_down" \| "force_instant"`): AFK (`>= afk_threshold_hours` idle) = instant with `0` cooldown; active `wind_down` = 24h finish window; active `force_instant` = Zero-Theft Escrow + `24h` relist cooldown |
| `GET` | `/v1/rentals/manager-dashboard` | Guild/Manager view of all owned Land NFTs, active Scholars/Renters, `lastRenterActionUtc`, weekly Season Points, and auto-split earnings |

> **Anti-Exploit Rules for Farm & Mine Actions:**
> * **Server-Only RNG & Fog-of-War:** Old Mine floor rock drops and ladder locations are generated with a server-only secret seed and revealed only *after* a validated Hammer swing deducts stamina.
> * **Strict Stamina Caps:** Farmhouse `rest` is capped to **once per UTC day** (enforced via `rested_utc_day` / `rest_cooldown_until_utc`) paired with slow passive regen and `Coins`/foraged Tonics.
> * **Soil Memory Integrity:** `last_crop_ids[3]` only updates when a crop is harvested at full maturity (`stage = 3`), never on planting or sickling.

### `POST /v1/farms/:farmId/actions` Request / Response
```json
// Request
{
  "action": "plant",
  "gridX": 5,
  "gridY": 11,
  "cropId": "pumpkin",
  "clientNowMs": 1795785600000
}

// Response 200
{
  "accepted": true,
  "warning": "crop_exceeds_season_end_enters_grace",
  "tile": {
    "gridX": 5,
    "gridY": 11,
    "cropId": "pumpkin",
    "plantedAtUtc": "2026-11-27T13:20:00Z",
    "readyAtUtc": "2026-11-29T01:20:00Z",
    "progressMs": 0,
    "targetMs": 129600000,
    "picksLeft": 1
  },
  "balances": { "coins": 405, "hearth": "250000000" }
}
```

---

## 4. P2P Marketplace (Anonymous FIFO Orderbook)

To prevent Sybil wash trading and bot-mule laundering, buyers **never pick a specific seller's listing**—orders auto-match anonymously by lowest price, then earliest timestamp (`price-time FIFO`), within bounded sanity price bands.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/v1/market/orderbook?itemId=...` | Return aggregated price levels (no seller IDs exposed) |
| `POST` | `/v1/market/orders` | Escrow inventory item into open sell order priced in `` `$HEARTH` `` (requires verified/eligible account + price within band) |
| `POST` | `/v1/market/buy` | Anonymous price-time FIFO auto-match up to `maxUnitPriceHearth`; atomic Postgres row-locked settlement (`buyer -> seller` minus 4% fee: 50% Reward Pool / 25% Burn / 25% Treasury) |
| `DELETE` | `/v1/market/orders/:orderId` | Cancel unfilled order and return escrowed items |

---

## 5. Solana Bridge & Helius Webhooks

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/v1/ledger/balances` | Return `COINS` and `` `$HEARTH` `` `available`/`locked` balances + recent ledger entries |
| `POST` | `/v1/bridge/withdraw-voucher` | Verify Sybil/cooldown/daily cap, atomically lock `` `$HEARTH` `` in Postgres (`WHERE available >= $1` / `SELECT ... FOR UPDATE` in `account_id ASC` order), return Ed25519 voucher for `hearthroot_vault::claim` |
| `GET` | `/v1/seasons/current` | Current epoch Season Points (with per-category daily/weekly caps), estimated pool share, and claimable weekly/year-end payouts |
| `POST` | `/v1/seasons/:weekIndex/claim` | Claim finalized closed-loop `` `$HEARTH` `` reward into in-game ledger (requires `withdraw_eligible` or active Land/Pass to prevent bot-mule pooling) |
| `POST` | `/v1/webhooks/helius` | HMAC-verified consumer for **finalized-only** `DepositEvent`, `ClaimEvent`, and Metaplex Core Land transfers |

> **Bridge Security Invariants:**
> * **Deposit Spoof Protection:** Only process **`finalized`** Helius events; verify `programId === VAULT_PROGRAM_ID` AND inspect SPL `postTokenBalances - preTokenBalances` delta on the exact `vault_token_account` + `HEARTH_MINT_PUBKEY`.
> * **Safe Voucher Expiry Refunds:** Never refund expired `withdrawal_vouchers` until `now >= expiry_utc + 5 minutes` **and** an RPC `getAccountInfo(claim_nonce_pda)` confirms the `ClaimNonce` PDA does not exist on-chain.

### `POST /v1/bridge/withdraw-voucher` Response
```json
{
  "nonce": 1042,
  "recipientPubkey": "8x...SolanaPubkey",
  "amountBaseUnits": "500000000",
  "expiryUnix": 1795786200,
  "accountIdHashHex": "3a9f...",
  "signerPubkey": "KmsEd25519...",
  "ed25519SignatureHex": "9c21..."
}
```

---

## 6. WebSocket Stream (`/v1/stream`)

Authenticated clients subscribe to `farm:<farmId>` and `world:clock` channels:
* `world.season_changed` — Emitted globally at `Sunday 00:00:00 UTC` with grace window & auto-ship summary.
* `farm.tile_updated` — Live sync when a `Farm Helper` waters, plants, or harvests on a shared Biome Estate.
* `ledger.balance_updated` — Instant notification when a Solana deposit confirms or a P2P market order fills.
* `land.ownership_changed` — Immediate permission refresh when a Land NFT transfers on-chain.

---

## 7. Standard Error Codes

* `400 OUT_OF_SEASON` — Seed cannot be planted outside its season (unless on compatible Frostpeak/Ember Ridge tile).
* `403 INSUFFICIENT_PERMISSION` — Helper attempted restricted action (demolish, chest withdraw, etc.).
* `409 DUPLICATE_IDEMPOTENCY_KEY` — Safe replay protection on financial endpoints.
* `422 INSUFFICIENT_FUNDS` — Not enough `Coins` or `` `$HEARTH` ``.
* `429 WITHDRAW_CAP_EXCEEDED` — Per-user daily limit or global hourly Vault circuit breaker reached.
