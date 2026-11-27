# Hearthroot — Web3 Economy, Land NFT & Weekly Season Blueprint

**Status:** Companion Web3 & Live-Economy Blueprint (v1.0) to [PREPRODUCTION_DESIGN_PACKAGE.md](PREPRODUCTION_DESIGN_PACKAGE.md)  
**Target Chain:** Solana (`SPL Token` + `Metaplex Core` + `Anchor` vault program)  
**Clients:** Shared authoritative backend serving **Hearthroot 2D** (`MineralTown2D/`) as the fast browser Web3 MVP and **Hearthroot 3D** (Unity 2022.3 LTS) via isolated `Hearthroot.Web3` + `ServerSaveService`  
**Primary Off-Chain Currency:** `Coins` (everyday farming)  
**Optional On-Chain Token:** `$HEARTH` (fixed-supply SPL token for Land, P2P market, cosmetics, and closed-loop seasonal rewards)

---

## 1. Core Pillars & Non-Negotiable Rules

1. **Free Starter Farm Always:** Every player starts with a free, private, off-chain **Wickstead Hollow** homestead. No wallet, token, or NFT is required to play, farm, mine, fish, or finish the core progression loop.
2. **Dual-Currency Separation:** `Coins` power everyday farming (seeds, basic tools, animal feed, bag/tool upgrades) and never convert 1:1 into `$HEARTH`. `$HEARTH` powers the upper player economy (Land Deeds, estate upgrades, P2P trading, seasonal passes, cosmetics).
3. **No Infinite Crop Minting:** Harvesting crops never mints `$HEARTH` out of thin air. Token rewards flow from a **bounded, closed-loop seasonal reward pool** funded by real economic sinks and a decaying bootstrap reserve.
4. **Land-First Ownership:** On-chain **Land Deeds** (Biome Estates and Brindlewick Commercial Plots) are the centerpiece of Web3 utility—anchored to Hearthroot's **Soil Memory**, **Living Buildings**, and **Farm Helper** sharecropping loops.
5. **Steam & App Store Safety:** `Hearthroot.Web3` remains strictly isolated behind compile-time and interface seams so a clean, non-Web3 Steam build (`Coins` only) can ship alongside the Web3 browser and standalone PC builds.

---

## 2. Global Weekly Real-Time Calendar & Time System

In single-player builds (`GameTimeService.cs` and `MineralTown2D/calendar.js`), players click **Sleep** to advance days at will. In a shared multiplayer token economy, local day-skipping must be replaced by a **synchronized real-time global calendar** so all players experience the exact same season simultaneously and bots cannot speed-farm seasons.

### 2.1 Deterministic UTC Epoch Math

The server computes the global season deterministically from a fixed **World Launch Epoch** (`worldEpochUtc`, anchored to a Sunday `00:00:00 UTC`):

```text
elapsedSeconds = serverNowUtc - worldEpochUtc
elapsedWeeks   = floor(elapsedSeconds / 604800)   // 7 days * 86400s
currentSeason  = elapsedWeeks % 4                 // 0=Spring, 1=Summer, 2=Autumn, 3=Winter
currentYear    = floor(elapsedWeeks / 4) + 1      // 4 real weeks = 1 Hearthroot Year
seasonDay      = floor((elapsedSeconds % 604800) / 86400) + 1   // 1..7 (Sun..Sat)
```

* **Sunday 00:00 UTC Rollover:** Every Sunday at `00:00:00 UTC`, the entire world flips together: Spring → Summer → Autumn → Winter.
* **4-Week Year = 1 Competitive Epoch:** Four real-time weeks form one full **Hearthroot Year**, aligning naturally with a monthly **Seasonal Hearth Pass** and a **Year-End Harvest** reward distribution.

### 2.2 Decoupled Clocks Table

| Clock Layer | Cadence | Authority | What Changes |
| --- | --- | --- | --- |
| **Global Season Clock** | **7 real days** (flips Sunday `00:00 UTC`) | Server UTC | Active season (`Spring` / `Summer` / `Autumn` / `Winter`), seasonal crop eligibility, festival windows, weekly weather table |
| **Daily Server Reset** | **24 real hours** (`00:00 UTC`) | Server UTC | NPC shop inventory refresh, animal daily milk/egg eligibility, daily Town Quests, Old Mine floor resource refresh, daily stamina rest bonus |
| **Cosmetic Day/Night Cycle** | **90 real minutes** per full loop (Dawn → Day → Evening → Night) | Deterministic UTC modulo | Lighting mood, lantern glow, ambient SFX, Twilight Window visual events (no impact on crop dates) |
| **Real-Time Crop Timers** | **UTC Timestamps** (`plantedAtUtc`, `wateredUntilUtc`, `readyAtUtc`, `lastHarvestedAtUtc`) | Server UTC | Continuous real-time growth; watering and compost apply server-validated time compression |

### 2.3 Sunday Rollover Protection (Zero "Wither Shock")

Because players live in different timezones around `Sunday 00:00 UTC`, sudden crop deletion feels punitive:

1. **HUD Season Countdown:** Always display remaining season time (e.g., `Spring · Day 6 · 14h 22m left`).
2. **Pre-Plant Warning:** If `effectiveGrowthHours > hoursLeftInSeason`, show a clear confirmation prompt before planting (unless planted on a compatible **Frostpeak Greenhouse** or **Ember Ridge** bed).
3. **24-Hour Monday Frost Grace Window:**
   * At `Sunday 00:00 UTC`, **new** out-of-season seed planting is blocked immediately.
   * Existing in-ground crops from the previous week enter a **24-hour Grace Window** until `Monday 00:00 UTC` to finish ripening.
   * Any mature crop left unharvested when the grace window closes is **auto-harvested into the player's Shipping Bin / Mailbox** at base quality so players never lose finished work.

### 2.4 Redefined Sleep, Sable's Forecast & Winter Week

* **Cottage Bed ("Rest" instead of Date Skip):** Interacting with the bed in Wickstead Hollow restores stamina, grants a **once-per-UTC-day "Well Rested" buff** (+15% tool efficiency for 2 real hours), and collects overnight Shipping Bin coin payouts.
* **Repurposed Sable Weather Forecast:** Instead of predicting randomized season-start days (`MineralTown2D/calendar.js`), Sable forecasts **global synchronized weekly weather & anomaly windows** across the world:
  * *Tuesday–Wednesday Rainstorm:* Outdoor tiles are automatically watered for 24–48 real hours.
  * *Friday Night Golden Dew / Harvest Moon:* +50% chance for rare **Echo** crop variants and Ancestral Tool trait XP.
  * *Saturday Harvest Festival:* 24-hour community turn-in event right before Sunday's season flip.
* **Keeping Winter Week Engaging (Week 4 of Every Month):**
  * **Outdoor Winter Crops:** `Frost Radish`, `Winter Kale`, and `Snowroot` remain active on free farms.
  * **Winter Old Mine Surge:** +35% `Platinum Ore` and `Diamond` drop weights on Floors 10–20+.
  * **Harbor Ice Fishing:** Exclusive Winter catches (`Brindle Trout` surges, rare Winter trophies).
  * **Artisan Processing Festival:** Players refine Spring–Autumn stockpiles into high-point artisan goods for **Year-End Season Points**.
  * **Land NFT Synergy:** Demand peaks for **Frostpeak Greenhouse** and **Ember Ridge** Biome Estates—and for free-to-play **Farm Helpers** to tend them.

---

## 3. Real-Time Crop Balance Table (7-Day Season Tuning)

Crop durations are tuned to real-time hours so casual players can check in 1–2 times per day while active players can cycle fast crops and manage **Soil Memory** rotations across a 7-day week.

### Growth Modifiers
* **Watering Bonus:** Watering a crop sets `wateredUntilUtc = now + 6 hours`, accelerating remaining growth progress by **+25%** while active. Bronze (`4-tile`), Silver (`8-tile`), and Gold (`5x5`) Sprinklers automatically refresh surrounding tiles every 6 real hours.
* **Compost Modifier:** Applying Compost (`item.compost`) before planting reduces total `Base Growth` duration by **33%** for that single crop lifecycle.
* **Soil Memory Bonus:** Rotating across 3 distinct crop families on the same tile (`LastCropIds[3]` in `FarmTileState`) grants **+15% Fine/Excellent quality chance** and unlocks rare **Echo** variants. Repeating the same crop 3 times triggers **Monoculture Fatigue** (-20% growth speed).

### Core Real-Time Crop Table

| Crop ID | Name | Season(s) | Seed Cost (Coins) | Base Growth (Real Hours) | Regrow (Hours / Max Picks) | Base Sale (Coins) | Soil Memory / Market Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `crop.lettuce` | Buttercrisp | Spring | 8 | 2.0h | — | 14 | Fast rotation filler; clears monoculture fatigue |
| `crop.turnip` | Turnip | Spring | 20 | 3.0h | — | 55 | Fast tutorial & daily-quest cash crop |
| `crop.carrot` | Carrot | Spring, Autumn | 15 | 4.0h | — | 34 | Versatile 2-season staple; cooking ingredient |
| `crop.radish` | Pepper Radish | Spring | 12 | 2.5h | — | 26 | Quick Soil Memory reset crop |
| `crop.potato` | Potato | Spring | 30 | 8.0h | — | 95 | Multi-yield overnight staple (avg 1.8x) |
| `crop.cucumber` | Cucumber | Spring | 40 | 10.0h | 6.0h / 4 picks | 55 | Early regrow workhorse |
| `crop.strawberry` | Strawberry | Spring, Summer | 80 | 12.0h | 6.0h / 5 picks | 68 | High-demand cross-season berry |
| `crop.tomato` | Tomato | Summer | 45 | 10.0h | 5.0h / 5 picks | 52 | Summer regrow + sauce/artisan input |
| `crop.corn` | Corn | Summer, Autumn | 65 | 18.0h | 8.0h / 4 picks | 88 | Multi-week regrow + chicken feed craft |
| `crop.melon` | Pond Melon | Summer | 100 | 28.0h | — | 310 | High-value Summer prestige harvest |
| `crop.cabbage` | Drum Cabbage | Spring, Autumn | 50 | 16.0h | — | 195 | Heavy single-head cooking staple |
| `crop.grape` | Lindel Grape | Autumn | 75 | 20.0h | 8.0h / 4 picks | 85 | Artisan jam/wine processor input |
| `crop.pumpkin` | Hearth Gourd | Autumn | 95 | 36.0h | — | 360 | Autumn festival centerpiece; rare `Golden Pumpkin` roll |
| `crop.tea` | Softwood Tea | Spring, Autumn | 120 | 40.0h | 10.0h / 4 picks | 125 | Mistwood affinity; high Season Point multiplier |
| `crop.radish_frost` | Frost Radish | Winter | 30 | 6.0h | — | 80 | Fast Winter outdoor cash crop |
| `crop.kale` | Winter Kale | Winter | 50 | 12.0h | 6.0h / 4 picks | 65 | Reliable Winter regrow + animal feed |
| `crop.snowroot` | Snowroot | Winter | 85 | 24.0h | — | 230 | Rare Winter artisan & Frostpeak specialty |

*(Note: Unwatered crops still mature at base real-time hours so casual players never return to dead fields, while active watering/sprinklers reward attentive play.)*

---

## 4. Priority #1: Land NFT System (Metaplex Core)

On-chain Land Deeds use **Metaplex Core** on Solana (single-account NFTs with native royalty enforcement and built-in `Attributes` / `FreezeDelegate` plugins for clean on-chain upgrades and staking).

### 4.1 Free Starter Farm vs. On-Chain Land Deeds
* **Wickstead Hollow (Free, Off-Chain):** Every account receives a 48x48 private homestead (`~32` starting tillable tiles, expandable via Coins/Wood/Stone). Never tokenized; cannot be traded.
* **On-Chain Land Deeds (Optional, Scarce):** Unlock specialized biomes, larger footprints, Soil Memory affinities, off-season microclimates, Helper sharecropping slots, and commercial town stalls.

### 4.2 Genesis Biome Estates (Total Genesis Supply: 5,500)

| Biome Estate | Genesis Supply | Base Tillable Plots (T1 → T5) | Soil Memory & Biome Affinity | Unique Advantage | Base Helper Slots |
| --- | --- | --- | --- | --- | --- |
| **Meadowcrest Estate** | 2,500 | 48 → 128 tiles | +10% Soil Memory quality bonus across all Spring/Autumn crops | Balanced flagship estate; lowest upgrade cost | 1 → 4 |
| **Suncoast Terrace** | 1,000 | 40 → 112 tiles | +15% yield on Summer & regrow crops (`Tomato`, `Melon`, `Strawberry`) | Built-in private Harbor pier (+10% rare fish odds) | 1 → 4 |
| **Mistwood Orchard** | 1,000 | 40 → 112 tiles | +20% `Softwood Tea`, Hardwood, Sap, and rare wild Mushroom spawns | Natural shade reduces moisture decay by 25% | 1 → 4 |
| **Ember Ridge** | 600 | 36 → 100 tiles | +25% rare **Echo** crop mutation rate; geothermal beds resist Winter frost | Warm-season crops (`Chili`, `Corn`, `Tomato`) survive Winter | 2 → 5 |
| **Frostpeak Greenhouse** | 400 | 32 → 96 tiles | +25% `Snowroot` / Winter value; enclosed glasshouse soil | **Year-round off-season growing** on glasshouse tiles | 2 → 5 |

### 4.3 Brindlewick Commercial Plots (Total Supply: 150)

Placed in the shared **Brindlewick Town Hub** rather than private farm instances:
* **Plot Types:** **Player Market Stalls** (75 plots), **Community Grain & Artisan Mills** (45 plots), **Master Forges** (30 plots).
* **Utility:** Owners can configure public crafting/refining stations or featured market listings. When visiting players use a Commercial Plot's upgraded machines or buy from its stall, the owner earns a **1%–3% service fee share** (paid in `Coins` or `$HEARTH` depending on station tier).

### 4.4 Upgradeable Land Metadata (Tier 1 → Tier 5)

Upgrading a Land NFT permanently mutates its on-chain Metaplex Core `Attributes` plugin (`tier`, `tillable_tiles`, `helper_slots`, `building_slots`, `soil_attunement`), increasing both gameplay capacity and verifiable secondary-market provenance.

| Target Tier | Off-Chain Resource Cost (Played & Farmed In-Game) | `$HEARTH` Sink | Unlocks |
| --- | --- | --- | --- |
| **Tier 1 (Base)** | Genesis Mint | 0 | Base plots, 1–2 Helper slots, 1 Living Building slot |
| **Tier 2** | 2,500 Coins + 80 Wood + 40 Stone + 6 Bronze Bars | 150 `$HEARTH` | +20% plots, +1 Helper slot, Tier 2 Sprinklers/Barn slot |
| **Tier 3** | 8,000 Coins + 150 Hardwood + 12 Silver Bars | 450 `$HEARTH` | +20% plots, +1 Helper slot, Artisan Machine slot |
| **Tier 4** | 20,000 Coins + 16 Gold Bars + 4 Diamonds | 1,200 `$HEARTH` | +20% plots, +1 Helper slot, Soil Attunement slot |
| **Tier 5 (Master)** | 50,000 Coins + 20 Platinum Bars + 10 Diamonds | 3,000 `$HEARTH` | Max plots, max Helper slots, Ancestral Shrine (+Echo odds) |

*(Exact `$HEARTH` amounts may be dynamically USD-banded via governance/oracle before Mainnet so upgrade costs stay fair across market cycles.)*

### 4.5 Dual Land Rental System: Direct P2P (Manager ↔ Scholar) & Public Marketplace

Land NFT owners can rent out their Biome Estates through **both** private **Direct P2P Manager ↔ Scholar** invites and an open **Public Pegaxy-style Rental Marketplace**—with the Land NFT never leaving the owner's wallet and zero password sharing:

* **Open Market Splits (Any `%` You Want) + Fixed Rent:**
  * **Profit-Share Lease (`0` upfront):** Owners freely set any profit-sharing ratio (`0%–100%` Scholar / Renter, e.g., `60/40`, `70/30`, `50/50`) with automatic backend payroll splitting earned Season Points and produce (`Coins`/materials).
  * **Fixed-Rent Lease:** Renters pay an upfront `$HEARTH` fee for a fixed term (e.g., `7 days`), streamed daily from escrow to the owner, and keep `100%` of the estate's output.
* **Two Rental Channels:**
  1. **Direct P2P Manager ↔ Scholar:** Managers invite a specific player by username/wallet or generate a 1-use Discord/Telegram invite link, then track all Scholars in a **Manager Dashboard** (`Last Active`, `Plots Watered`, `Weekly Season Points`, `Earned Split`).
  2. **Public Rental Marketplace:** Solo owners post open listings filtered by biome, tier, split `%`, and `min_renter_activity_pct`, displaying transparent **Owner Reliability** (`Completed Leases` / `Early Recalls`) and **Renter 7-Day Activity %** badges.
* **Owner's Right to Reclaim Anytime + 5 Anti-Rug Guardrails:**
  1. **AFK Instant Reclaim (`0` Cooldown):** If a Renter/Scholar has `0` farming actions for `24h–36h`, the owner can reclaim immediately with zero cooldown or penalty.
  2. **Active Wind-Down Recall (`24h`):** If the renter is active, the owner can trigger a `24h` wind-down that blocks new planting while letting in-ground crops finish ripening.
  3. **Force Instant Recall with Zero-Theft Escrow:** Even if the owner reclaims immediately from an active renter, they can never steal crops or gear—placed Sprinklers return to the Renter's Mailbox, ripe crops auto-split at the original agreed `%`, and unripe seed/`Coins` + Compost costs refund to the Renter.
  4. **Streamed Fixed-Rent Refund + `24h` Relist Cooldown:** Unused days of a `fixed_rent` escrow refund pro-rata on early recall, and force-recalling an active renter imposes a `24-hour` relist cooldown on the Land NFT.
  5. **Hard Anti-Griefing Rules:** Renters/Scholars can only plant approved seeds, water, fertilize, and harvest designated beds; they can **never** demolish buildings, uproot perennial trees, empty private storage chests, or alter land permissions.

### 4.6 Secondary NFT Collections
* **Cosmetic Collection (Metaplex Core):** Farmhouse/barn skins, fence styles, Ancestral Tool skins, Character Outfits (extending `OUTFITS` in `MineralTown2D/game.js`), and Hearth Spirit familiars. Zero pay-to-win stats.
* **Mint-on-Export Rare Discoveries:** Ultra-rare off-chain finds (`Golden Pumpkin`, `Diamond Ring`, `Perfect` quality Echo crops, Festival Trophies) live in the backend database until a player chooses to pay a small `$HEARTH` forging fee to mint them as tradable NFTs.

---

## 5. Dual-Currency Tokenomics (`$HEARTH` + `Coins`)

* **Token Standard:** Solana SPL Token (`$HEARTH`, 6 or 9 decimals)
* **Fixed Max Supply:** `1,000,000,000` `$HEARTH` — **mint authority permanently revoked** after genesis mint; treasury held in a **Squads Multisig**.

### 5.1 Genesis Token Allocation (100% Total)

| Allocation Bucket | Share | Token Amount | Vesting / Release Rule |
| --- | --- | --- | --- |
| **Seasonal Player Rewards Pool** | 40% | 400,000,000 | Multi-year decaying emission curve; replenished by protocol fee inflows |
| **Ecosystem, Land & Builder Incentives** | 15% | 150,000,000 | Milestone-unlocked grants, community events, creator/modding rewards |
| **Protocol Treasury & Operations** | 15% | 150,000,000 | Controlled by Squads Multisig; 24-month+ operational runway |
| **Team & Advisors** | 15% | 150,000,000 | 12-month cliff, followed by 36-month linear monthly vesting |
| **DEX Liquidity & Market Making** | 10% | 100,000,000 | Paired liquidity pools + launch market stability |
| **Early Community & Beta Playtesters** | 5% | 50,000,000 | Distributed to verified Hearthroot 2D / 3D testnet & early players |
| **Total** | **100%** | **1,000,000,000** | **Hard Cap (Mint Authority Revoked)** |

### 5.2 Faucets (How Players Earn `$HEARTH`)

| Faucet | Mechanism | Anti-Inflation Control |
| --- | --- | --- |
| **Closed-Loop Weekly & Year-End Pool** | Players earn **Season Points** from Soil Memory streaks, Town Quests, Old Mine depth, Rare Echo harvests, and Festival placements. Every Sunday (small weekly split: 20%) and every 4th Sunday Year-End (major split: 80%), players claim a proportional share of the fixed pool. | Pool size is **fixed per epoch** regardless of player/bot count; more farmers = smaller slice per point, never more tokens minted. |
| **P2P Player Marketplace** | Players trade scarce crafted items (`Gold Sprinklers`, `Diamond Rings`), rare Echo crops, Biome seeds, and Cosmetics directly with other players for `$HEARTH`. | Zero net token emission; transfers existing `$HEARTH` from buyers to sellers minus a 4% sink fee. |
| **Sharecropping & Commercial Plots** | Helpers earn split Season Points/fees on Biome Estates; Town Stall/Mill/Forge owners earn 1%–3% service fees. | Bounded by real player demand and physical plot supply. |

### 5.3 Sinks (What Consumes `$HEARTH` — All Splits Sum to 100%)

| Sink | Purpose | Fee / Cost Routing |
| --- | --- | --- |
| **Land Tier Upgrades (T2–T5)** | Expand plots, Living Building slots, and Helper capacity on Biome Estates | **70% Burn / 30% Seasonal Reward Pool** |
| **Seasonal Soil Attunement** | Optional weekly/monthly `$HEARTH` upkeep on Tier 2+ Land NFTs to activate peak Echo mutation & off-season boosts | **50% Burn / 50% Seasonal Reward Pool** |
| **P2P Marketplace Fee (4%)** | Charged automatically on all off-chain & on-chain `$HEARTH` marketplace settlements | **50% Seasonal Reward Pool / 25% Burn / 25% Treasury** |
| **Hearth Pass & Cosmetic Store** | USD-pegged store items (10% discount when paying in `$HEARTH` vs. USDC) | **50% Treasury / 30% Seasonal Reward Pool / 20% Burn** |
| **Rare Asset Forging (Mint-on-Export)** | Minting rare off-chain discoveries (`Golden Pumpkin`, trophies) onto Solana | **50% Burn / 50% Seasonal Reward Pool** |
| **Land Token Lockups (Soft Staking)** | Temporarily locking `$HEARTH` onto a Land NFT unlocks extra Helper slots, Commercial Stall listings, or 1% marketplace fee discounts (no inflationary yield) | **Locked / Removed from Active Circulation** |

### 5.4 Token Policy Gate Verification

Answering the 8 mandatory policy questions from [unity_farming_rpg_solana_master_prompt.txt](../unity_farming_rpg_solana_master_prompt.txt):

1. **Why does this need blockchain?** True ownership and open secondary trading of scarce Biome Estates, Commercial Plots, and rare forged collectibles—plus transparent, verifiable fixed-supply rules.
2. **Why does this need a transferable token?** Unified settlement across P2P item/craft markets, Land upgrades, Helper payouts, and cross-client (`2D` + `3D`) store/pass purchases without fragmented payment rails.
3. **What consumes the token?** Land Tier upgrades, Seasonal Soil Attunement, 4% P2P marketplace fees, Rare Asset Forging, Hearth Passes, Cosmetics, and Land lockups.
4. **Where does demand originate?** Landowners needing rare crafted inputs (`Diamonds`, `Gold Sprinklers`, artisan goods) and `$HEARTH` for estate upgrades; collectors buying scarce Biomes/Cosmetics; players purchasing discounted Hearth Passes.
5. **How is inflation controlled?** Mint authority is revoked at genesis; seasonal rewards come from a fixed, decaying epoch budget replenished by sinks—never per-crop emissions.
6. **How are bots prevented?** Server-authoritative actions, rate/stamina limits, **withdrawal gating** (not play gating) via Land NFT / Hearth Pass / account maturity & Sybil checks, and progressive daily withdrawal caps.
7. **What happens if token price crashes?** Store prices are USD-pegged; `Coins`, Wickstead Hollow farming, animals, mining, and quests are 100% insulated and remain playable and fun.
8. **Is the game still enjoyable without it?** Yes—Phase 0–13 gameplay is designed first as a complete cozy farming RPG before `$HEARTH` is ever introduced.

---

## 6. Technical Architecture: Shared Backend + Solana + Both Clients

Right now, `LocalSaveService` (Unity) and `localStorage` (`MineralTown2D`) are client-authoritative. **Never enable real tokens or marketplace trading until an authoritative backend validates gameplay state.**

### 6.1 System Topology

```text
+---------------------------+        +-----------------------------------+
|  Hearthroot 2D (Browser)  |        |  Hearthroot 3D (Unity 2022.3 LTS) |
|  MineralTown2D + Privy/   |        |  ServerSaveService + Isolated     |
|  Phantom Wallet Adapter   |        |  Hearthroot.Web3 (HEARTHROOT_WEB3)|
+-------------+-------------+        +-----------------+-----------------+
              | HTTPS / WebSockets (JWT)               |
              +-------------------+--------------------+
                                  v
+------------------------------------------------------------------------+
|               Shared Authoritative Backend (TypeScript/Go)             |
|  - ServerWeeklyClock (UTC Sunday Rollover + 24h Grace Window)          |
|  - Farm / Tile / Crop / Mine / Shipping Validation Engine              |
|  - P2P Orderbook & Sharecropping Contract Settlement                   |
|  - KMS Ed25519 Voucher Signer + Helius Webhook Consumer                |
+-----------------------+------------------------------+-----------------+
                        |                              |
                        v                              v
+----------------------------------+   +---------------------------------+
|   PostgreSQL + Redis             |   |   Solana Mainnet / Devnet       |
|   - Double-entry ledger_entries  |   |   - $HEARTH SPL (Revoked Mint)  |
|   - farms, farm_tiles, inventory |   |   - Metaplex Core Land Deeds    |
|   - land_nfts, market_orders     |   |   - hearthroot_vault (Anchor)   |
+----------------------------------+   +---------------------------------+
```

### 6.2 Solana Program Spec (`hearthroot_vault` Anchor Program)

* **Deposits (Wallet → In-Game Ledger):**
  1. Player approves and calls `vault.deposit(amount, account_id_hash)` transferring `$HEARTH` into the `Vault` PDA.
  2. Backend consumes the **finalized Helius webhook** event, verifies `tx_signature` idempotency, and credits `ledger_entries` inside an atomic PostgreSQL transaction.
* **In-Game Token Spending & P2P Trading:**
  * Executed purely inside PostgreSQL using **double-entry accounting** (`debit` buyer, `credit` seller, `credit` sink buckets) — zero gas fees, instant settlement, immune to RPC congestion.
* **Withdrawals / Claims (In-Game Ledger → Wallet) via Ed25519 Signed Vouchers:**
  1. Player requests withdrawal of `X` `$HEARTH`.
  2. Backend verifies withdrawal eligibility (anti-bot/Sybil score, cooldown, daily limit), atomically debits `X` from available balance into `pending_withdrawal`, and signs `(program_id, vault_pda, player_pubkey, amount, nonce, expiry_unix)` with an HSM/KMS-backed **Ed25519 signer**.
  3. Client submits a Solana transaction containing the `Ed25519Program` signature verification instruction + `hearthroot_vault::claim(...)` (player pays the ~`\$0.0005` SOL network fee).
  4. Program checks signature, `now <= expiry_unix`, and initializes a unique `ClaimNonce` PDA (preventing replay attacks), then transfers `$HEARTH` from the Vault PDA to the player's ATA.
* **Security Guardrails:**
  * Store main treasury in a **Squads Multisig**; keep only 48–72 hours of operational payout liquidity in the `Vault` PDA.
  * Enforce per-user daily caps, global hourly outflow circuit breakers, and an admin `pause()` / `unpause()` switch.
  * Run a continuous reconciliation worker verifying `onchain_vault_balance >= sum(user_claimable_balances)`.
* **Live Land NFT Ownership Sync & Safe Escrow:**
  * **Helius DAS API + Transfer Webhooks** update `land_nfts.owner_wallet` / `owner_account_id` in real time.
  * If a Land NFT sells on Magic Eden or Tensor while crops or removable machines (e.g., `Gold Sprinklers`) are placed on it, the backend **never silently destroys player items**: removable machines/harvested yields are safely mailed to the previous owner's in-game Mailbox, while permanent land tiers/upgrades remain bound to the NFT's Metaplex Core metadata.

### 6.3 PostgreSQL Core Schema Summary

| Table | Key Columns | Purpose |
| --- | --- | --- |
| `accounts` | `id`, `email`, `auth_provider`, `sybil_tier`, `created_at` | Core player identity (wallet is never required to start) |
| `linked_wallets` | `account_id`, `pubkey`, `is_embedded`, `verified_at` | Optional Solana Phantom/Privy/Dynamic link |
| `farms` | `id`, `owner_account_id`, `land_nft_mint` (nullable), `biome_id`, `tier` | Wickstead Hollow (`null` mint) or Biome Estate instances |
| `farm_tiles` | `farm_id`, `grid_x`, `grid_y`, `tilled`, `fertilizer_id`, `last_crop_ids[3]`, `crop_id`, `planted_at_utc`, `watered_until_utc`, `ready_at_utc` | Authoritative Soil Memory + real-time crop timestamps |
| `inventory_stacks` | `account_id`, `slot_idx`, `item_id`, `qty`, `quality`, `metadata_json` | Server-authoritative inventory, chests, and mailbox |
| `ledger_entries` | `id`, `tx_group_id`, `account_id`, `currency` (`COINS` / `HEARTH`), `delta`, `reason`, `idempotency_key` | Immutable double-entry financial ledger |
| `land_nfts` | `mint_pubkey`, `biome_id`, `tier`, `attuned_until_utc`, `transfer_cooldown_until_utc`, `relist_cooldown_until_utc`, `owner_wallet`, `locked_hearth` | Synced Metaplex Core Land state & anti-abuse cooldowns |
| `land_permissions` | `farm_id`, `guest_account_id`, `role`, `status` | Non-commercial social roles (`visitor`, `friend`, `co_owner`) |
| `land_leases` | `id`, `land_nft_mint`, `owner_account_id`, `renter_account_id`, `visibility`, `lease_type`, `renter_share_bps`, `status` | Direct P2P Manager ↔ Scholar & Public Marketplace leases (0%–100% splits, streamed escrow, AFK tracking) |
| `rental_reputation` | `account_id`, `owner_completed_leases`, `owner_early_recalls`, `renter_activity_7d_pct` | Marketplace trust scores & minimum-activity filters |
| `market_orders` | `id`, `seller_id`, `item_id`, `qty`, `quality`, `unit_price_hearth`, `status` | P2P marketplace orderbook |
| `withdrawal_vouchers` | `nonce`, `account_id`, `pubkey`, `amount`, `expiry_utc`, `status`, `claim_tx` | Tracks Ed25519 claim lifecycle |
| `season_points` | `epoch_week`, `account_id`, `points`, `claimed_hearth` | Weekly & Year-End closed-loop reward accounting |

### 6.4 Exact Mapping to Existing Codebases

#### A. Hearthroot 2D (`MineralTown2D/`) — Browser Web3 MVP
* **`MineralTown2D/calendar.js`:** Replace `seedRand` random season dates with a lightweight `ServerWeeklyClock` module that reads `worldEpochUtc` from the backend (and falls back to client UTC clock if offline demo mode is active). Keep Sable's `forecastWindow` API for global weekly weather events.
* **`MineralTown2D/game.js`:** Replace direct `localStorage.getItem("mineral_town_v2")` / `localStorage.setItem` mutations with optimistic UI + authenticated REST/WebSocket action calls (`/api/farm/action`, `/api/mine/loot`, `/api/shipping/deposit`).
* **New 2D UI Modules:** Add a **World / Estate Switcher** (jump between Wickstead Hollow, owned Biome Estates, Helper contracts, and Brindlewick Town Stalls) and an optional **Connect Wallet** modal (Privy embedded wallet + Phantom/Solflare).

#### B. Hearthroot 3D (Unity 2022.3 LTS — `Assets/_Game/Scripts/`)
* **`Core/Time/GameTimeService.cs`:** Extract an `IGameClock` interface so offline/Steam prototype builds can keep local `AdvanceDay()`, while online builds bind `ServerWeeklyClock` synced to `worldEpochUtc` + 90-minute cosmetic day/night lighting.
* **`Saving/GameSaveData.cs` & `Backend/`:** Implement `ServerSaveService : ISaveService` (as specified in [Backend/README.md](file:///d:/Farm Game V2/Assets/_Game/Scripts/Backend/README.md)). Extend `GameSaveData` / `FarmGridState.cs` with `FarmId`, `LandNftMint`, and `BiomeId`.
* **`Farming/FarmTileState.cs` & `Crops/CropRuntimeState.cs`:** Add `LastCropIds` (3-slot Soil Memory array) and UTC timestamp fields (`PlantedAtUtc`, `WateredUntilUtc`, `ReadyAtUtc`) alongside existing fields.
* **`Economy/Wallet.cs` & `Core/ExternalServiceHub.cs`:** Keep `Wallet` strictly for off-chain `Coins`. Expose server-synced `$HEARTH` balance and Land Deed status as read-only display views through `ExternalServiceHub`.
* **`Web3/` (`Hearthroot.Web3`):** Keep all Solana/wallet code strictly inside `Assets/_Game/Scripts/Web3/` guarded by `#if HEARTHROOT_WEB3`. Use **embedded wallets** (Privy/Dynamic) or **browser-delegated signing** (Unity opens the player's default browser to sign `deposit`/`claim` with Phantom and polls the backend for completion) so private keys never touch the Unity client.
* **Steam Build Separation:** Compile Steam releases with `HEARTHROOT_WEB3` **undefined** (offline/online `Coins`-only mode, zero wallet UI or blockchain SDK references).

---

## 7. Phased Implementation Roadmap & Exit Criteria

| Stage | Scope | Exit Criteria |
| --- | --- | --- |
| **Stage 1: Economy Simulation** | Spreadsheet / Python Monte Carlo model of 7-day crop ROI, Soil Memory, Tier 1–5 Land sinks, and 4-week Year-End `$HEARTH` flows | Net sink/faucet balance verified under 10x bot-pressure stress tests; no runaway inflation |
| **Stage 2: Shared Backend & Weekly Clock** | Auth (email/social + optional wallet link), PostgreSQL double-entry ledger, `ServerWeeklyClock`, server-validated farming/mining actions | Both `MineralTown2D` and a Unity `ServerSaveService` test client sync from the same DB account |
| **Stage 3: Solana Devnet Contracts** | Deploy Devnet `$HEARTH` SPL (revoked mint), Metaplex Core Land & Cosmetic collections, `hearthroot_vault` Anchor program, Helius webhooks | End-to-end Devnet test: deposit → in-game P2P market trade → Ed25519 voucher withdraw → live Land transfer sync |
| **Stage 4: Hearthroot 2D Browser MVP** | Public Devnet playtest in `MineralTown2D` with weekly real-time seasons, Biome Estates, Helper sharecropping, and P2P marketplace | At least 2 full 4-week simulated/live cycles completed with zero ledger mismatches |
| **Stage 5: Unity 3D Integration & Mainnet** | Complete Hearthroot 3D gameplay loop (Phases 2–6+), wire `Hearthroot.Web3` + `ServerSaveService`, third-party smart contract audit, Squads Multisig setup | Audited `hearthroot_vault` deployed to Mainnet; clean Steam build + Web3 standalone/browser launch ready |

---

## 8. Anti-Exploit & Security Architecture

The following guardrails are enforced across the PostgreSQL ledger, REST/WebSocket API, and `hearthroot_vault` Anchor program before any real `` `$HEARTH` `` or marketplace goes live:

| Exploit Vector | Mitigation Implemented |
| --- | --- |
| **Sybil Bot Laundering ("100-Bot / 1-Pass Mule")** | P2P Market uses **anonymous price-time FIFO auto-matching** (`POST /v1/market/buy`) with bounded price bands so bots cannot target a specific seller to wash-trade or snipe `1` `` `$HEARTH` `` Diamonds; claiming `` `$HEARTH` `` from the Seasonal Pool requires withdrawal eligibility. |
| **Unlimited Farmhouse Stamina Loop** | In online mode, Farmhouse `rest` is capped to **once per UTC day** (`rested_utc_day` / `rest_cooldown_until_utc`), paired with slow passive regen and `Coins`/foraged Tonics. |
| **Client Clock, Save & Mine RNG Tampering** | All crop timestamps, seasons, and Old Mine rock/ladder generation run server-side using `serverNowUtc` and a secret server RNG seed; mine drops are revealed only after a validated Hammer swing deducts stamina. |
| **Soil Memory "Sickle Cheating"** | `last_crop_ids[3]` updates **only** when a crop is harvested at maturity (`stage = 3`), never on planting or sickling. |
| **Alt-Account Helper Multiplication** | Total Season Points and yields are capped **per Land Estate (`mint_pubkey`) per week**, preventing a landowner from multiplying rewards with 4 self-owned Scholar/Renter alts. |
| **Rental Bait-and-Switch & Hostage NFTs** | Owners can reclaim AFK renters (`24h+` idle) instantly with `0` cooldown; active-renter early recalls trigger a `24h` wind-down or **Zero-Theft Escrow** (Sprinklers & seed costs refund to Renter, ripe crops split at original `%`, unused fixed rent refunds pro-rata, `24h` relist cooldown). |
| **Land NFT "Musical Chairs" & Bait-and-Switch** | Cooldowns and `weekly_season_points_used` bind to the NFT, newly transferred Land Deeds enter a **48-hour settling cooldown** (`transfer_cooldown_until_utc`), and Land NFTs transfer **bare soil + Tier 1–5 upgrades** while removable sprinklers/crops escrow to the seller's Mailbox. |
| **Solana Fake Deposit Spoofing & Reorgs** | Helius webhook consumer accepts **`finalized`** transactions only, verifies `programId === VAULT_PROGRAM_ID`, and verifies the actual SPL `postTokenBalances - preTokenBalances` delta on the exact `vault_token_account` and `HEARTH_MINT_PUBKEY`. |
| **Voucher Expiry vs. Claim Double-Spend Race** | Backend waits `expiry_utc + 5 minutes` (`refund_eligible_after_utc`) **and** checks on-chain RPC (`getAccountInfo(claim_nonce_pda) == null`) before refunding any expired withdrawal voucher. |
| **Concurrent Request Double-Spend** | All Postgres balance debits use atomic conditional `UPDATE ... WHERE available >= $1` or `SELECT ... FOR UPDATE` in deterministic `account_id ASC` order. |
| **Vault Tumbling Cap Burst & Replay** | `hearthroot_vault` enforces **both hourly and 24-hour on-chain outflow caps**, strict Ed25519 header/signature bounds checks (`data[1] == 0`, `sig_offset + 64 <= len`), and permanent non-closable `ClaimNonce` PDAs. |

