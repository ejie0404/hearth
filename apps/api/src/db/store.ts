import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  BAG_TIERS,
  CRAFTS,
  CROPS,
  FISH_BITE_DELAY_MS,
  FISH_BITE_WINDOW_MS,
  FISH_DAILY_CATCH_CAP,
  HOUSE_TIERS,
  HOUR_MS,
  ITEMS,
  MINE_MAX_FLOOR,
  SEED_ORDER,
  SMELT,
  UPGRADE_COST,
  WATER_BUFF_MS,
  WATER_CAP,
  advanceCrop,
  comboTiming,
  createCropState,
  fishCatch,
  isMineElevatorFloor,
  isRainActive,
  mineRockHp,
  mineUnlockedCheckpoints,
  resolveSeasonRollover,
  rollMineBreakDrops,
  sprinklerTiles,
  weeklyState,
  type CropRuntime,
  type LandLeaseDTO,
  type LeaseType,
  type LeaseVisibility,
  type MarketLevelDTO,
  type ReclaimMode,
} from "@hearthroot/shared";
import type { AppConfig } from "../config.js";
import type { SolanaService } from "../services/solanaService.js";

export class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const REFERENCE_PRICES_HEARTH: Record<string, bigint> = {
  diamond: 25_000_000n,
  "sprinkler-gold": 60_000_000n,
  "sprinkler-silver": 20_000_000n,
  "sprinkler-bronze": 8_000_000n,
  "bar-platinum": 18_000_000n,
  "bar-gold": 10_000_000n,
  "bar-silver": 5_000_000n,
  "bar-bronze": 2_500_000n,
  pumpkin: 4_000_000n,
  melon: 3_500_000n,
  turnip: 1_000_000n,
};

const FISH_REEL_LATENCY_GRACE_MS = 600; // the client reacts to what a round trip showed it, so allow for one back
const STAMINA_REGEN_MS = 3 * 60_000; // +1 passive stamina every 3 real minutes
const FARM_GRID_MAX = 48;
const LAND_TIER_UPGRADE_COST_HEARTH: Record<number, bigint> = {
  2: 150_000_000n,
  3: 450_000_000n,
  4: 1_200_000_000n,
  5: 3_000_000_000n,
};
const LAND_ATTUNEMENT_WEEK_HEARTH = 60_000_000n; // 60 $HEARTH per week (50% burn / 50% reward pool)

export class HearthStore {
  readonly db: DatabaseSync;
  readonly config: AppConfig;
  readonly solana: SolanaService;
  private nowOffsetMs = 0;
  // shortcut: pending fishing casts live in memory (a restart just drops them), move to a table if the API ever runs on more than one process.
  private fishingCasts = new Map<string, { biteAtMs: number; expiresAtMs: number; hooked: { fishId: string; atMs: number } | null }>();

  constructor(config: AppConfig, solana: SolanaService, sqlitePathOverride?: string) {
    this.config = config;
    this.solana = solana;
    const targetPath = sqlitePathOverride ?? config.sqlitePath;
    if (targetPath !== ":memory:") {
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    }
    this.db = new DatabaseSync(targetPath);
    this.db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    this.initSchema();
  }

  nowMs(): number {
    return Date.now() + this.nowOffsetMs;
  }

  /** Used in automated tests to simulate time progression (e.g. AFK, Sunday rollovers). */
  setDebugTimeOffsetMs(offsetMs: number) {
    this.nowOffsetMs = offsetMs;
  }

  close() {
    this.db.close();
  }

  private runTx<T>(fn: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const res = fn();
      this.db.exec("COMMIT");
      return res;
    } catch (err) {
      try {
        this.db.exec("ROLLBACK");
      } catch {}
      throw err;
    }
  }

  private initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        primary_wallet_pubkey TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        sybil_tier INTEGER NOT NULL DEFAULT 1,
        withdraw_eligible INTEGER NOT NULL DEFAULT 1,
        is_demo INTEGER NOT NULL DEFAULT 0,
        mine_deepest_floor INTEGER NOT NULL DEFAULT 1,
        created_at_utc TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS auth_challenges (
        nonce TEXT PRIMARY KEY,
        wallet_pubkey TEXT NOT NULL,
        message TEXT NOT NULL,
        expires_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS account_balances (
        account_id TEXT NOT NULL,
        currency TEXT NOT NULL CHECK (currency IN ('COINS', 'HEARTH')),
        available TEXT NOT NULL DEFAULT '0',
        locked TEXT NOT NULL DEFAULT '0',
        PRIMARY KEY (account_id, currency)
      );

      CREATE TABLE IF NOT EXISTS ledger_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tx_group_id TEXT NOT NULL,
        account_id TEXT NOT NULL,
        currency TEXT NOT NULL,
        delta TEXT NOT NULL,
        balance_after TEXT NOT NULL,
        reason TEXT NOT NULL,
        reference_id TEXT,
        idempotency_key TEXT NOT NULL UNIQUE,
        created_at_utc TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS farms (
        id TEXT PRIMARY KEY,
        owner_account_id TEXT NOT NULL,
        land_nft_mint TEXT UNIQUE,
        biome_id TEXT NOT NULL,
        tier INTEGER NOT NULL DEFAULT 1,
        house_tier INTEGER NOT NULL DEFAULT 1,
        stamina REAL NOT NULL DEFAULT 100,
        max_stamina INTEGER NOT NULL DEFAULT 100,
        stamina_updated_at_ms INTEGER NOT NULL DEFAULT 0,
        water INTEGER NOT NULL DEFAULT 10,
        bag_tier INTEGER NOT NULL DEFAULT 0,
        tools_json TEXT NOT NULL DEFAULT '{"hoe":0,"water":0,"sickle":0,"axe":0,"hammer":0,"rod":0}',
        has_lantern INTEGER NOT NULL DEFAULT 0,
        hot_spring_utc_day INTEGER NOT NULL DEFAULT -1,
        wood INTEGER NOT NULL DEFAULT 0,
        stone INTEGER NOT NULL DEFAULT 0,
        fodder INTEGER NOT NULL DEFAULT 0,
        rested_utc_day INTEGER NOT NULL DEFAULT -1,
        rest_cooldown_until_ms INTEGER NOT NULL DEFAULT 0,
        weekly_points_earned INTEGER NOT NULL DEFAULT 0,
        created_at_utc TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS mine_progress (
        account_id TEXT NOT NULL,
        utc_day INTEGER NOT NULL,
        max_floor INTEGER NOT NULL DEFAULT 1,
        rocks_broken INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (account_id, utc_day)
      );

      CREATE TABLE IF NOT EXISTS farm_tiles (
        farm_id TEXT NOT NULL,
        grid_x INTEGER NOT NULL,
        grid_y INTEGER NOT NULL,
        tilled INTEGER NOT NULL DEFAULT 0,
        fertile INTEGER NOT NULL DEFAULT 0,
        sprinkler_id TEXT,
        placed_by_account_id TEXT,
        last_crop_ids_json TEXT NOT NULL DEFAULT '[null,null,null]',
        crop_json TEXT,
        watered_until_ms INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (farm_id, grid_x, grid_y)
      );

      CREATE TABLE IF NOT EXISTS inventory_items (
        account_id TEXT NOT NULL,
        item_id TEXT NOT NULL,
        qty INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (account_id, item_id)
      );

      CREATE TABLE IF NOT EXISTS fishing_daily (
        account_id TEXT NOT NULL,
        utc_day INTEGER NOT NULL,
        catches INTEGER NOT NULL DEFAULT 0, -- fish hooked today, landed or lost
        PRIMARY KEY (account_id, utc_day)
      );

      CREATE TABLE IF NOT EXISTS mailbox_items (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        item_id TEXT,
        qty INTEGER NOT NULL DEFAULT 1,
        coins_amount INTEGER NOT NULL DEFAULT 0,
        claimed INTEGER NOT NULL DEFAULT 0,
        created_at_utc TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS land_nfts (
        mint_pubkey TEXT PRIMARY KEY,
        biome_id TEXT NOT NULL,
        tier INTEGER NOT NULL DEFAULT 1,
        owner_wallet TEXT NOT NULL,
        owner_account_id TEXT,
        attuned_until_ms INTEGER NOT NULL DEFAULT 0,
        transfer_cooldown_until_ms INTEGER NOT NULL DEFAULT 0,
        relist_cooldown_until_ms INTEGER NOT NULL DEFAULT 0,
        weekly_season_points_used INTEGER NOT NULL DEFAULT 0,
        weekly_points_week_index INTEGER NOT NULL DEFAULT -1,
        locked_hearth TEXT NOT NULL DEFAULT '0'
      );

      CREATE TABLE IF NOT EXISTS land_leases (
        id TEXT PRIMARY KEY,
        farm_id TEXT NOT NULL,
        land_nft_mint TEXT NOT NULL,
        owner_account_id TEXT NOT NULL,
        renter_account_id TEXT,
        invited_account_id TEXT,
        visibility TEXT NOT NULL CHECK (visibility IN ('direct_p2p', 'public')),
        invite_code TEXT UNIQUE,
        lease_type TEXT NOT NULL CHECK (lease_type IN ('profit_share', 'fixed_rent')),
        renter_share_bps INTEGER NOT NULL CHECK (renter_share_bps BETWEEN 0 AND 10000),
        fixed_rent_hearth TEXT NOT NULL DEFAULT '0',
        rent_escrow_remaining_hearth TEXT NOT NULL DEFAULT '0',
        duration_hours INTEGER,
        min_renter_activity_pct INTEGER NOT NULL DEFAULT 0,
        afk_threshold_hours INTEGER NOT NULL DEFAULT 24,
        last_renter_action_ms INTEGER,
        recall_requested_at_ms INTEGER,
        wind_down_ends_ms INTEGER,
        relist_cooldown_until_ms INTEGER,
        status TEXT NOT NULL DEFAULT 'open',
        starts_at_ms INTEGER,
        ends_at_ms INTEGER,
        created_at_utc TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS rental_reputation (
        account_id TEXT PRIMARY KEY,
        owner_completed_leases INTEGER NOT NULL DEFAULT 0,
        owner_early_recalls INTEGER NOT NULL DEFAULT 0,
        renter_completed_leases INTEGER NOT NULL DEFAULT 0,
        renter_afk_terminations INTEGER NOT NULL DEFAULT 0,
        renter_activity_7d_pct INTEGER NOT NULL DEFAULT 100
      );

      CREATE TABLE IF NOT EXISTS market_orders (
        id TEXT PRIMARY KEY,
        seller_account_id TEXT NOT NULL,
        item_id TEXT NOT NULL,
        quality INTEGER NOT NULL DEFAULT 0,
        qty_total INTEGER NOT NULL,
        qty_remaining INTEGER NOT NULL,
        unit_price_hearth TEXT NOT NULL,
        matched_anonymously INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'open',
        created_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS market_trades (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL,
        buyer_account_id TEXT NOT NULL,
        seller_account_id TEXT NOT NULL,
        item_id TEXT NOT NULL,
        qty INTEGER NOT NULL,
        gross_hearth TEXT NOT NULL,
        fee_hearth TEXT NOT NULL,
        created_at_utc TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS withdrawal_vouchers (
        nonce INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id TEXT NOT NULL,
        recipient_pubkey TEXT NOT NULL,
        amount_hearth TEXT NOT NULL,
        message_hex TEXT NOT NULL,
        signature_hex TEXT NOT NULL,
        expiry_unix INTEGER NOT NULL,
        refund_eligible_after_unix INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'issued',
        claim_tx_signature TEXT UNIQUE,
        created_at_utc TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS webhook_events (
        event_id TEXT PRIMARY KEY,
        event_type TEXT NOT NULL,
        tx_signature TEXT,
        processed_at_utc TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS season_epochs (
        week_index INTEGER PRIMARY KEY,
        season_index INTEGER NOT NULL,
        year_number INTEGER NOT NULL,
        is_year_end INTEGER NOT NULL DEFAULT 0,
        pool_budget_hearth TEXT NOT NULL,
        total_points INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS season_points (
        week_index INTEGER NOT NULL,
        account_id TEXT NOT NULL,
        harvest_points INTEGER NOT NULL DEFAULT 0,
        mining_points INTEGER NOT NULL DEFAULT 0,
        quest_points INTEGER NOT NULL DEFAULT 0,
        festival_points INTEGER NOT NULL DEFAULT 0,
        points INTEGER NOT NULL DEFAULT 0,
        claimed_hearth TEXT NOT NULL DEFAULT '0',
        PRIMARY KEY (week_index, account_id)
      );
    `);

    // Safe additive migrations for existing dev SQLite databases
    for (const stmt of [
      "ALTER TABLE accounts ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE accounts ADD COLUMN mine_deepest_floor INTEGER NOT NULL DEFAULT 1",
      "ALTER TABLE farms ADD COLUMN stamina REAL NOT NULL DEFAULT 100",
      "ALTER TABLE farms ADD COLUMN max_stamina INTEGER NOT NULL DEFAULT 100",
      "ALTER TABLE farms ADD COLUMN stamina_updated_at_ms INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE farms ADD COLUMN water INTEGER NOT NULL DEFAULT 10",
      "ALTER TABLE farms ADD COLUMN bag_tier INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE farms ADD COLUMN tools_json TEXT NOT NULL DEFAULT '{\"hoe\":0,\"water\":0,\"sickle\":0,\"axe\":0,\"hammer\":0,\"rod\":0}'",
      "ALTER TABLE farms ADD COLUMN has_lantern INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE farms ADD COLUMN hot_spring_utc_day INTEGER NOT NULL DEFAULT -1",
      "ALTER TABLE land_nfts ADD COLUMN weekly_points_week_index INTEGER NOT NULL DEFAULT -1",
    ]) {
      try {
        this.db.exec(stmt);
      } catch {
        // Column already exists
      }
    }

    // Seed system sink accounts for double-entry accounting
    const nowIso = new Date(this.nowMs()).toISOString();
    for (const sysId of ["sys:reward_pool", "sys:burn", "sys:treasury"]) {
      this.db
        .prepare(
          "INSERT OR IGNORE INTO accounts (id, primary_wallet_pubkey, display_name, sybil_tier, withdraw_eligible, created_at_utc) VALUES (?, ?, ?, 3, 0, ?)"
        )
        .run(sysId, sysId, sysId, nowIso);
      this.db
        .prepare("INSERT OR IGNORE INTO account_balances (account_id, currency, available, locked) VALUES (?, 'HEARTH', '0', '0')")
        .run(sysId);
    }
  }

  // --- Auth & Account Provisioning ---
  createChallenge(walletPubkey: string) {
    const nonce = crypto.randomBytes(16).toString("hex");
    const issuedAtIso = new Date(this.nowMs()).toISOString();
    const message = [
      "hearthroot.game wants you to sign in with your Solana account:",
      walletPubkey,
      "",
      "Sign in to Wickstead Hollow (gasless authentication).",
      `Nonce: ${nonce}`,
      `Issued At: ${issuedAtIso}`,
    ].join("\n");
    this.db
      .prepare("INSERT INTO auth_challenges (nonce, wallet_pubkey, message, expires_at_ms) VALUES (?, ?, ?, ?)")
      .run(nonce, walletPubkey, message, this.nowMs() + 10 * 60_000);
    return { nonce, message, issuedAtIso };
  }

  consumeChallengeAndVerify(walletPubkey: string, nonce: string, signature: string): boolean {
    const row = this.db
      .prepare("SELECT message, expires_at_ms FROM auth_challenges WHERE nonce = ? AND wallet_pubkey = ?")
      .get(nonce, walletPubkey) as { message: string; expires_at_ms: number } | undefined;
    if (!row || row.expires_at_ms < this.nowMs()) return false;
    const ok = this.solana.verifySiwsSignature(walletPubkey, row.message, signature);
    if (ok) {
      this.db.prepare("DELETE FROM auth_challenges WHERE nonce = ?").run(nonce);
    }
    return ok;
  }

  findAccountByWallet(walletPubkey: string) {
    return this.db
      .prepare("SELECT * FROM accounts WHERE primary_wallet_pubkey = ?")
      .get(walletPubkey) as any;
  }

  getOrCreateAccountByWallet(
    walletPubkey: string,
    opts: { displayName?: string; seedStarterDemoAssets?: boolean; isDemo?: boolean } = {}
  ) {
    return this.runTx(() => this.getOrCreateAccountByWalletRaw(walletPubkey, opts));
  }

  private getOrCreateAccountByWalletRaw(
    walletPubkey: string,
    opts: { displayName?: string; seedStarterDemoAssets?: boolean; isDemo?: boolean } = {}
  ) {
    const existing = this.db
      .prepare("SELECT * FROM accounts WHERE primary_wallet_pubkey = ?")
      .get(walletPubkey) as any;
    if (existing) return existing;

    const accountId = crypto.randomUUID();
    const nowIso = new Date(this.nowMs()).toISOString();
    const shortWallet = `${walletPubkey.slice(0, 4)}...${walletPubkey.slice(-4)}`;
    const displayName = opts.displayName || `Farmer ${shortWallet}`;

    this.db
      .prepare(
        "INSERT INTO accounts (id, primary_wallet_pubkey, display_name, sybil_tier, withdraw_eligible, is_demo, created_at_utc) VALUES (?, ?, ?, 1, 1, ?, ?)"
      )
      .run(accountId, walletPubkey, displayName, opts.isDemo ? 1 : 0, nowIso);
    this.db
      .prepare("INSERT INTO rental_reputation (account_id) VALUES (?)")
      .run(accountId);
    this.db
      .prepare("INSERT INTO account_balances (account_id, currency, available, locked) VALUES (?, 'COINS', '500', '0')")
      .run(accountId);
    this.db
      .prepare("INSERT INTO account_balances (account_id, currency, available, locked) VALUES (?, 'HEARTH', ?, '0')")
      .run(accountId, opts.seedStarterDemoAssets ? "2500000000" : "0");

    const farmId = crypto.randomUUID();
    this.db
      .prepare(
        "INSERT INTO farms (id, owner_account_id, land_nft_mint, biome_id, tier, house_tier, wood, stone, fodder, created_at_utc) VALUES (?, ?, NULL, 'wickstead_hollow', 1, 1, 10, 10, 4, ?)"
      )
      .run(farmId, accountId, nowIso);

    const ws = weeklyState(this.nowMs(), this.config.worldEpochUtcMs);
    const starterKey = SEED_ORDER.find((k) => CROPS[k].seasons.includes(ws.season)) || "turnip";
    const ripe = createCropState(starterKey, CROPS[starterKey], this.nowMs(), { seasonIndex: ws.season });
    ripe.progressMs = ripe.targetMs;
    ripe.stage = 3;
    const growing = createCropState(starterKey, CROPS[starterKey], this.nowMs(), { seasonIndex: ws.season });
    growing.progressMs = Math.round(growing.targetMs * 0.67);
    growing.stage = 2;

    this.db
      .prepare("INSERT INTO farm_tiles (farm_id, grid_x, grid_y, tilled, crop_json) VALUES (?, 5, 11, 1, ?)")
      .run(farmId, JSON.stringify(ripe));
    this.db
      .prepare("INSERT INTO farm_tiles (farm_id, grid_x, grid_y, tilled, crop_json) VALUES (?, 6, 11, 1, ?)")
      .run(farmId, JSON.stringify(growing));
    this.db
      .prepare("INSERT INTO farm_tiles (farm_id, grid_x, grid_y, tilled) VALUES (?, 5, 12, 1), (?, 6, 12, 1)")
      .run(farmId, farmId);

    for (const [itemId, qty] of [
      ["seed:turnip", 4],
      ["seed:potato", 2],
      ["seed:strawberry", 1],
      [`seed:${starterKey}`, 4],
      ["diamond", opts.seedStarterDemoAssets ? 2 : 0],
      ["sprinkler-bronze", opts.seedStarterDemoAssets ? 1 : 0],
    ] as Array<[string, number]>) {
      if (qty > 0) this.addItemRaw(accountId, itemId, qty);
    }

    if (opts.seedStarterDemoAssets) {
      const mint = `HrthLand${crypto.randomBytes(8).toString("hex")}`;
      this.db
        .prepare(
          "INSERT INTO land_nfts (mint_pubkey, biome_id, tier, owner_wallet, owner_account_id) VALUES (?, 'frostpeak', 2, ?, ?)"
        )
        .run(mint, walletPubkey, accountId);
      const landFarmId = crypto.randomUUID();
      this.db
        .prepare(
          "INSERT INTO farms (id, owner_account_id, land_nft_mint, biome_id, tier, house_tier, created_at_utc) VALUES (?, ?, ?, 'frostpeak', 2, 1, ?)"
        )
        .run(landFarmId, accountId, mint, nowIso);
    }

    return this.db.prepare("SELECT * FROM accounts WHERE id = ?").get(accountId);
  }

  // --- Double-Entry Balance Ledger ---
  getBalances(accountId: string) {
    const rows = this.db
      .prepare("SELECT currency, available, locked FROM account_balances WHERE account_id = ?")
      .all(accountId) as Array<{ currency: string; available: string; locked: string }>;
    const coins = rows.find((r) => r.currency === "COINS");
    const hearth = rows.find((r) => r.currency === "HEARTH");
    return {
      coins: Number(coins?.available || "0"),
      hearthAvailable: hearth?.available || "0",
      hearthLocked: hearth?.locked || "0",
    };
  }

  private adjustBalanceRaw(
    txGroupId: string,
    accountId: string,
    currency: "COINS" | "HEARTH",
    delta: bigint,
    reason: string,
    idempotencyKey: string,
    referenceId: string | null = null
  ) {
    if (delta === 0n) return;
    const row = this.db
      .prepare("SELECT available FROM account_balances WHERE account_id = ? AND currency = ?")
      .get(accountId, currency) as { available: string } | undefined;
    const cur = BigInt(row?.available || "0");
    const next = cur + delta;
    if (next < 0n) {
      throw new HttpError(422, "INSUFFICIENT_FUNDS", `Insufficient ${currency} balance.`);
    }
    if (!row) {
      this.db
        .prepare("INSERT INTO account_balances (account_id, currency, available, locked) VALUES (?, ?, ?, '0')")
        .run(accountId, currency, next.toString());
    } else {
      this.db
        .prepare("UPDATE account_balances SET available = ? WHERE account_id = ? AND currency = ?")
        .run(next.toString(), accountId, currency);
    }
    this.db
      .prepare(
        "INSERT INTO ledger_entries (tx_group_id, account_id, currency, delta, balance_after, reason, reference_id, idempotency_key, created_at_utc) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        txGroupId,
        accountId,
        currency,
        delta.toString(),
        next.toString(),
        reason,
        referenceId,
        idempotencyKey,
        new Date(this.nowMs()).toISOString()
      );
  }

  private lockBalanceRaw(accountId: string, currency: "COINS" | "HEARTH", amount: bigint) {
    const row = this.db
      .prepare("SELECT available, locked FROM account_balances WHERE account_id = ? AND currency = ?")
      .get(accountId, currency) as { available: string; locked: string } | undefined;
    const avail = BigInt(row?.available || "0");
    const locked = BigInt(row?.locked || "0");
    if (avail < amount) throw new HttpError(422, "INSUFFICIENT_FUNDS", `Insufficient ${currency} balance.`);
    this.db
      .prepare("UPDATE account_balances SET available = ?, locked = ? WHERE account_id = ? AND currency = ?")
      .run((avail - amount).toString(), (locked + amount).toString(), accountId, currency);
  }

  private unlockBalanceRaw(accountId: string, currency: "COINS" | "HEARTH", amount: bigint, refundToAvailable: boolean) {
    const row = this.db
      .prepare("SELECT available, locked FROM account_balances WHERE account_id = ? AND currency = ?")
      .get(accountId, currency) as { available: string; locked: string } | undefined;
    const avail = BigInt(row?.available || "0");
    const locked = BigInt(row?.locked || "0");
    if (locked < amount) throw new HttpError(500, "LOCKED_UNDERFLOW", "Locked balance underflow.");
    const nextAvail = refundToAvailable ? avail + amount : avail;
    this.db
      .prepare("UPDATE account_balances SET available = ?, locked = ? WHERE account_id = ? AND currency = ?")
      .run(nextAvail.toString(), (locked - amount).toString(), accountId, currency);
  }

  private addItemRaw(accountId: string, itemId: string, qty: number) {
    if (qty <= 0) return;
    const row = this.db
      .prepare("SELECT qty FROM inventory_items WHERE account_id = ? AND item_id = ?")
      .get(accountId, itemId) as { qty: number } | undefined;
    if (!row) {
      this.db.prepare("INSERT INTO inventory_items (account_id, item_id, qty) VALUES (?, ?, ?)").run(accountId, itemId, qty);
    } else {
      this.db
        .prepare("UPDATE inventory_items SET qty = ? WHERE account_id = ? AND item_id = ?")
        .run(row.qty + qty, accountId, itemId);
    }
  }

  private removeItemRaw(accountId: string, itemId: string, qty: number) {
    const row = this.db
      .prepare("SELECT qty FROM inventory_items WHERE account_id = ? AND item_id = ?")
      .get(accountId, itemId) as { qty: number } | undefined;
    if (!row || row.qty < qty) {
      throw new HttpError(422, "INSUFFICIENT_ITEMS", `Need ${qty}x ${itemId}.`);
    }
    const rem = row.qty - qty;
    if (rem === 0) {
      this.db.prepare("DELETE FROM inventory_items WHERE account_id = ? AND item_id = ?").run(accountId, itemId);
    } else {
      this.db.prepare("UPDATE inventory_items SET qty = ? WHERE account_id = ? AND item_id = ?").run(rem, accountId, itemId);
    }
  }

  getInventory(accountId: string): Record<string, number> {
    const rows = this.db
      .prepare("SELECT item_id, qty FROM inventory_items WHERE account_id = ?")
      .all(accountId) as Array<{ item_id: string; qty: number }>;
    return Object.fromEntries(rows.map((r) => [r.item_id, r.qty]));
  }

  getMailbox(accountId: string) {
    return this.db
      .prepare("SELECT * FROM mailbox_items WHERE account_id = ? AND claimed = 0 ORDER BY created_at_utc DESC")
      .all(accountId);
  }

  // --- Farms & Authoritative Gameplay Actions ---
  listAccessibleFarms(accountId: string) {
    const owned = this.db
      .prepare("SELECT * FROM farms WHERE owner_account_id = ? ORDER BY created_at_utc ASC")
      .all(accountId) as any[];
    const rented = this.db
      .prepare(
        `SELECT f.*, l.id as lease_id, l.renter_share_bps, l.status as lease_status
         FROM farms f
         JOIN land_leases l ON l.farm_id = f.id
         WHERE l.renter_account_id = ? AND l.status IN ('active', 'recalling')`
      )
      .all(accountId) as any[];
    const landNfts = this.db
      .prepare("SELECT * FROM land_nfts WHERE owner_account_id = ?")
      .all(accountId);
    return { owned, rented, landNfts };
  }

  canAccessFarm(accountId: string, farmId: string): boolean {
    const farm = this.db.prepare("SELECT * FROM farms WHERE id = ?").get(farmId) as any;
    if (!farm) return false;
    try {
      this.assertFarmAccess(accountId, farm);
      return true;
    } catch {
      return false;
    }
  }

  private refreshFarmStaminaRaw(farm: any, now: number): number {
    const maxSta = Number(farm.max_stamina || 100);
    const cur = Number(farm.stamina ?? maxSta);
    const last = Number(farm.stamina_updated_at_ms || 0);
    if (last <= 0) {
      this.db.prepare("UPDATE farms SET stamina_updated_at_ms = ? WHERE id = ?").run(now, farm.id);
      return cur;
    }
    const gained = Math.floor(Math.max(0, now - last) / STAMINA_REGEN_MS);
    if (gained <= 0) return cur;
    const next = Math.min(maxSta, cur + gained);
    const consumedMs = gained * STAMINA_REGEN_MS;
    this.db
      .prepare("UPDATE farms SET stamina = ?, stamina_updated_at_ms = ? WHERE id = ?")
      .run(next, last + consumedMs, farm.id);
    farm.stamina = next;
    farm.stamina_updated_at_ms = last + consumedMs;
    return next;
  }

  private spendFarmStaminaRaw(farm: any, cost: number, now: number): number {
    const cur = this.refreshFarmStaminaRaw(farm, now);
    if (cur < cost) {
      throw new HttpError(422, "INSUFFICIENT_STAMINA", "Not enough stamina! Rest in your Farmhouse or eat food.");
    }
    const next = Math.max(0, cur - cost);
    this.db.prepare("UPDATE farms SET stamina = ?, stamina_updated_at_ms = ? WHERE id = ?").run(next, now, farm.id);
    farm.stamina = next;
    return next;
  }

  private assertValidGridCoords(gx: number, gy: number) {
    if (!Number.isInteger(gx) || !Number.isInteger(gy) || gx < 0 || gx >= FARM_GRID_MAX || gy < 0 || gy >= FARM_GRID_MAX) {
      throw new HttpError(400, "OUT_OF_BOUNDS", `Grid coordinates (${gx},${gy}) are outside farm bounds.`);
    }
  }

  /**
   * Advances real-time sprinklers, crops, season rollover (auto-shipping ripe out-of-season crops
   * to mailbox), and finalizes expired wind-down / fixed-rent leases for this farm.
   */
  private tickFarmStateRaw(farm: any, now: number) {
    // 1. Finalize expired recalling or fixed_rent leases on this farm
    const expiring = this.db
      .prepare(
        `SELECT * FROM land_leases
         WHERE farm_id = ?
           AND ((status = 'recalling' AND wind_down_ends_ms IS NOT NULL AND wind_down_ends_ms <= ?)
             OR (status = 'active' AND ends_at_ms IS NOT NULL AND ends_at_ms <= ?))`
      )
      .all(farm.id, now, now) as any[];
    for (const l of expiring) {
      const nextStatus = l.status === "recalling" ? "completed" : "completed";
      this.zeroTheftEscrowResolveRaw(l, nextStatus, now, `auto_expire:${l.id}:${now}`);
      this.db
        .prepare("UPDATE rental_reputation SET owner_completed_leases = owner_completed_leases + 1 WHERE account_id = ?")
        .run(l.owner_account_id);
      if (l.renter_account_id) {
        this.db
          .prepare("UPDATE rental_reputation SET renter_completed_leases = renter_completed_leases + 1 WHERE account_id = ?")
          .run(l.renter_account_id);
      }
    }

    // 2. Apply active sprinklers to adjacent tilled tiles (6h rolling water buff)
    const tiles = this.db.prepare("SELECT * FROM farm_tiles WHERE farm_id = ?").all(farm.id) as any[];
    const tileByKey = new Map<string, any>();
    for (const t of tiles) tileByKey.set(`${t.grid_x},${t.grid_y}`, t);

    for (const t of tiles) {
      if (!t.sprinkler_id) continue;
      for (const [nx, ny] of sprinklerTiles(t.sprinkler_id, t.grid_x, t.grid_y)) {
        const adj = tileByKey.get(`${nx},${ny}`);
        if (!adj || !adj.tilled) continue;
        const until = Math.max(Number(adj.watered_until_ms || 0), now + WATER_BUFF_MS);
        if (until > Number(adj.watered_until_ms || 0)) {
          adj.watered_until_ms = until;
          let cropObj: CropRuntime | null = adj.crop_json ? JSON.parse(adj.crop_json) : null;
          if (cropObj) {
            cropObj.wateredUntilMs = Math.max(cropObj.wateredUntilMs || 0, until);
            adj.crop_json = JSON.stringify(cropObj);
          }
          this.db
            .prepare("UPDATE farm_tiles SET watered_until_ms = ?, crop_json = ? WHERE farm_id = ? AND grid_x = ? AND grid_y = ?")
            .run(until, adj.crop_json, farm.id, adj.grid_x, adj.grid_y);
        }
      }
    }

    // 3. Advance crops and resolve Sunday 00:00 UTC rollover + Monday Frost 24h grace window
    const ws = weeklyState(now, this.config.worldEpochUtcMs);
    const rainActive = isRainActive(now, this.config.worldEpochUtcMs) && ws.season !== 3;
    const cropsMap: Record<string, CropRuntime> = {};
    for (const t of tiles) {
      if (!t.crop_json) continue;
      const crop: CropRuntime = JSON.parse(t.crop_json);
      const def = CROPS[crop.type];
      if (!def) continue;
      advanceCrop(crop, def, now, { rainActive });
      const offSeasonSafe =
        farm.biome_id === "frostpeak" ||
        (farm.biome_id === "ember_ridge" && ["corn", "tomato"].includes(crop.type));
      if (!offSeasonSafe) {
        cropsMap[`${t.grid_x},${t.grid_y}`] = crop;
      } else {
        this.db
          .prepare("UPDATE farm_tiles SET crop_json = ? WHERE farm_id = ? AND grid_x = ? AND grid_y = ?")
          .run(JSON.stringify(crop), farm.id, t.grid_x, t.grid_y);
      }
    }

    const { autoShipped, withered } = resolveSeasonRollover(cropsMap, CROPS, now, this.config.worldEpochUtcMs);
    const nowIso = new Date(now).toISOString();
    const clearedKeys = new Set<string>([
      ...autoShipped.map((a) => a.key),
      ...withered.map((w) => w.key),
    ]);
    for (const item of autoShipped) {
      this.db
        .prepare(
          "INSERT INTO mailbox_items (id, account_id, reason, coins_amount, created_at_utc) VALUES (?, ?, 'season_rollover_autoship', ?, ?)"
        )
        .run(crypto.randomUUID(), farm.owner_account_id, item.price, nowIso);
    }
    for (const [k, crop] of Object.entries(cropsMap)) {
      const [gx, gy] = k.split(",").map(Number);
      this.db
        .prepare("UPDATE farm_tiles SET crop_json = ? WHERE farm_id = ? AND grid_x = ? AND grid_y = ?")
        .run(JSON.stringify(crop), farm.id, gx, gy);
    }
    for (const k of clearedKeys) {
      const [gx, gy] = k.split(",").map(Number);
      this.db
        .prepare("UPDATE farm_tiles SET crop_json = NULL WHERE farm_id = ? AND grid_x = ? AND grid_y = ?")
        .run(farm.id, gx, gy);
    }
  }

  getFarmState(accountId: string, farmId: string) {
    return this.runTx(() => {
      const farm = this.db.prepare("SELECT * FROM farms WHERE id = ?").get(farmId) as any;
      if (!farm) throw new HttpError(404, "FARM_NOT_FOUND", "Farm not found.");
      const now = this.nowMs();
      this.tickFarmStateRaw(farm, now);
      this.assertFarmAccess(accountId, farm);
      this.refreshFarmStaminaRaw(farm, now);

      const rawTiles = this.db.prepare("SELECT * FROM farm_tiles WHERE farm_id = ?").all(farmId) as any[];
      const tiles = rawTiles.map((t: any) => ({
        gridX: t.grid_x,
        gridY: t.grid_y,
        tilled: Boolean(t.tilled),
        fertile: Boolean(t.fertile),
        sprinklerId: t.sprinkler_id,
        lastCropIds: JSON.parse(t.last_crop_ids_json),
        crop: t.crop_json ? JSON.parse(t.crop_json) : null,
        wateredUntilMs: t.watered_until_ms,
      }));
      const sprinklers = rawTiles
        .filter((t) => Boolean(t.sprinkler_id))
        .map((t) => ({ tx: t.grid_x, ty: t.grid_y, id: t.sprinkler_id }));
      const activeLeaseRow = this.db
        .prepare("SELECT id FROM land_leases WHERE farm_id = ? AND status IN ('active', 'recalling')")
        .get(farmId) as { id: string } | undefined;

      const tools = (() => {
        try {
          return JSON.parse(farm.tools_json || "{}");
        } catch {
          return { hoe: 0, water: 0, sickle: 0, axe: 0, hammer: 0, rod: 0 };
        }
      })();

      const acctRow = this.db
        .prepare("SELECT mine_deepest_floor FROM accounts WHERE id = ?")
        .get(accountId) as { mine_deepest_floor: number } | undefined;

      return {
        farm: {
          ...farm,
          tools,
          water_cap: WATER_CAP[tools.water || 0] || 10,
          has_lantern: Boolean(farm.has_lantern),
          mine_deepest_floor: Math.max(1, Number(acctRow?.mine_deepest_floor || 1)),
        },
        tiles,
        sprinklers,
        inventory: this.getInventory(accountId),
        balances: this.getBalances(accountId),
        mailbox: this.getMailbox(accountId),
        activeLease: activeLeaseRow ? this.getLeaseById(activeLeaseRow.id) : null,
      };
    });
  }

  private assertFarmAccess(accountId: string, farm: any): { role: "owner" | "renter"; lease?: any } {
    if (farm.owner_account_id === accountId) return { role: "owner" };
    const lease = this.db
      .prepare(
        "SELECT * FROM land_leases WHERE farm_id = ? AND renter_account_id = ? AND status IN ('active', 'recalling')"
      )
      .get(farm.id, accountId) as any;
    if (lease) return { role: "renter", lease };
    throw new HttpError(403, "INSUFFICIENT_PERMISSION", "No active access to this farm.");
  }

  executeFarmAction(
    accountId: string,
    farmId: string,
    input: {
      action: string;
      gridX?: number;
      gridY?: number;
      cropId?: string;
      itemId?: string;
      toolId?: string;
      qty?: number;
      floor?: number;
    }
  ) {
    return this.runTx(() => {
      const farm = this.db.prepare("SELECT * FROM farms WHERE id = ?").get(farmId) as any;
      if (!farm) throw new HttpError(404, "FARM_NOT_FOUND", "Farm not found.");
      const now = this.nowMs();
      this.tickFarmStateRaw(farm, now);
      const access = this.assertFarmAccess(accountId, farm);
      this.refreshFarmStaminaRaw(farm, now);
      const ws = weeklyState(now, this.config.worldEpochUtcMs);

      if (access.role === "renter" && access.lease) {
        this.db
          .prepare("UPDATE land_leases SET last_renter_action_ms = ? WHERE id = ?")
          .run(now, access.lease.id);
      }

      const gx = Number(input.gridX ?? 0);
      const gy = Number(input.gridY ?? 0);
      const getTile = () =>
        (this.db
          .prepare("SELECT * FROM farm_tiles WHERE farm_id = ? AND grid_x = ? AND grid_y = ?")
          .get(farmId, gx, gy) as any) || {
          farm_id: farmId,
          grid_x: gx,
          grid_y: gy,
          tilled: 0,
          fertile: 0,
          sprinkler_id: null,
          placed_by_account_id: null,
          last_crop_ids_json: "[null,null,null]",
          crop_json: null,
          watered_until_ms: 0,
        };

      if (input.action === "till") {
        this.assertValidGridCoords(gx, gy);
        const stamina = this.spendFarmStaminaRaw(farm, 2, now);
        const t = getTile();
        this.db
          .prepare(
            "INSERT INTO farm_tiles (farm_id, grid_x, grid_y, tilled) VALUES (?, ?, ?, 1) ON CONFLICT(farm_id, grid_x, grid_y) DO UPDATE SET tilled = 1"
          )
          .run(farmId, gx, gy);
        return { accepted: true, stamina, tile: { ...t, tilled: 1 }, balances: this.getBalances(accountId) };
      }

      if (input.action === "untill") {
        this.assertValidGridCoords(gx, gy);
        const t = getTile();
        if (t.crop_json) throw new HttpError(400, "HAS_CROP", "Clear the crop before untilling.");
        const stamina = this.spendFarmStaminaRaw(farm, 1, now);
        this.db
          .prepare("UPDATE farm_tiles SET tilled = 0, fertile = 0, watered_until_ms = 0 WHERE farm_id = ? AND grid_x = ? AND grid_y = ?")
          .run(farmId, gx, gy);
        return { accepted: true, stamina, balances: this.getBalances(accountId) };
      }

      if (input.action === "compost") {
        this.assertValidGridCoords(gx, gy);
        const t = getTile();
        if (!t.tilled) throw new HttpError(400, "INVALID_TILE", "Till the soil before applying compost.");
        if (t.fertile) throw new HttpError(400, "ALREADY_FERTILE", "Tile is already composted.");
        this.removeItemRaw(accountId, "compost", 1);
        this.db
          .prepare("UPDATE farm_tiles SET fertile = 1 WHERE farm_id = ? AND grid_x = ? AND grid_y = ?")
          .run(farmId, gx, gy);
        return { accepted: true, fertile: true, balances: this.getBalances(accountId) };
      }

      if (input.action === "plant") {
        this.assertValidGridCoords(gx, gy);
        if (access.role === "renter" && access.lease?.status === "recalling") {
          throw new HttpError(403, "LEASE_WINDING_DOWN", "New planting is locked while owner recall winds down.");
        }
        const cropId = String(input.cropId || "");
        const def = CROPS[cropId];
        if (!def) throw new HttpError(400, "UNKNOWN_CROP", "Unknown crop.");
        const offSeasonAllowed = farm.biome_id === "frostpeak" || (farm.biome_id === "ember_ridge" && ["corn", "tomato"].includes(cropId));
        if (!def.seasons.includes(ws.season) && !offSeasonAllowed) {
          throw new HttpError(400, "OUT_OF_SEASON", `${def.name} cannot be planted in ${ws.seasonName}.`);
        }
        const t = getTile();
        if (!t.tilled || t.crop_json) {
          throw new HttpError(400, "INVALID_TILE", "Tile must be tilled and empty.");
        }
        this.removeItemRaw(accountId, `seed:${cropId}`, 1);
        const crop = createCropState(cropId, def, now, {
          fertile: Boolean(t.fertile),
          wateredUntilMs: t.watered_until_ms > now ? t.watered_until_ms : 0,
          seasonIndex: ws.season,
        });
        this.db
          .prepare("UPDATE farm_tiles SET crop_json = ? WHERE farm_id = ? AND grid_x = ? AND grid_y = ?")
          .run(JSON.stringify(crop), farmId, gx, gy);
        return { accepted: true, crop, balances: this.getBalances(accountId) };
      }

      if (input.action === "water") {
        this.assertValidGridCoords(gx, gy);
        const t = getTile();
        if (!t.tilled) throw new HttpError(400, "INVALID_TILE", "Till soil first.");
        const stamina = this.spendFarmStaminaRaw(farm, 1, now);
        const until = now + WATER_BUFF_MS;
        let crop: CropRuntime | null = t.crop_json ? JSON.parse(t.crop_json) : null;
        if (crop && CROPS[crop.type]) {
          advanceCrop(crop, CROPS[crop.type], now);
          crop.wateredUntilMs = Math.max(crop.wateredUntilMs || 0, until);
        }
        this.db
          .prepare("UPDATE farm_tiles SET watered_until_ms = ?, crop_json = ? WHERE farm_id = ? AND grid_x = ? AND grid_y = ?")
          .run(until, crop ? JSON.stringify(crop) : null, farmId, gx, gy);
        return { accepted: true, stamina, wateredUntilMs: until, crop, balances: this.getBalances(accountId) };
      }

      if (input.action === "sickle") {
        this.assertValidGridCoords(gx, gy);
        const t = getTile();
        const stamina = this.spendFarmStaminaRaw(farm, 1, now);
        // Anti-exploit: clearing a crop with a sickle MUST NOT record into last_crop_ids (Soil Memory)!
        this.db
          .prepare("UPDATE farm_tiles SET crop_json = NULL WHERE farm_id = ? AND grid_x = ? AND grid_y = ?")
          .run(farmId, gx, gy);
        return { accepted: true, stamina, lastCropIds: JSON.parse(t.last_crop_ids_json), balances: this.getBalances(accountId) };
      }

      if (input.action === "harvest") {
        this.assertValidGridCoords(gx, gy);
        const t = getTile();
        if (!t.crop_json) throw new HttpError(400, "NO_CROP", "No crop on tile.");
        const crop: CropRuntime = JSON.parse(t.crop_json);
        const def = CROPS[crop.type];
        if (!def) throw new HttpError(400, "UNKNOWN_CROP", "Unknown crop.");
        advanceCrop(crop, def, now);
        if (crop.stage < 3) {
          throw new HttpError(400, "NOT_MATURE", "Crop is not ripe yet.");
        }

        // Soil Memory updates ONLY on mature harvest!
        const mem: Array<string | null> = JSON.parse(t.last_crop_ids_json);
        const updatedMem = [crop.type, mem[0] ?? null, mem[1] ?? null];

        // Award Season Points (respecting per-estate cap if Land NFT)
        this.awardSeasonPointsRaw(accountId, farm.land_nft_mint, "harvest", def.baseSeasonPoints, access.lease);
        this.addItemRaw(accountId, crop.type, 1);

        let nextCrop: CropRuntime | null = null;
        if (def.regrowHours && crop.picksLeft > 1) {
          nextCrop = {
            ...crop,
            picksLeft: crop.picksLeft - 1,
            progressMs: 0,
            targetMs: Math.max(1000, Math.round(def.regrowHours * HOUR_MS * (t.fertile ? 0.67 : 1))),
            lastTickMs: now,
            stage: 0,
          };
        }
        this.db
          .prepare("UPDATE farm_tiles SET crop_json = ?, last_crop_ids_json = ? WHERE farm_id = ? AND grid_x = ? AND grid_y = ?")
          .run(nextCrop ? JSON.stringify(nextCrop) : null, JSON.stringify(updatedMem), farmId, gx, gy);

        return { accepted: true, harvestedItem: crop.type, soilMemory: updatedMem, nextCrop, balances: this.getBalances(accountId) };
      }

      if (input.action === "place_sprinkler") {
        this.assertValidGridCoords(gx, gy);
        const sprinklerId = String(input.itemId || "sprinkler-bronze");
        if (!sprinklerId.startsWith("sprinkler-")) throw new HttpError(400, "INVALID_ITEM", "Not a sprinkler.");
        const existing = getTile();
        if (existing.crop_json || existing.sprinkler_id) {
          throw new HttpError(400, "TILE_OCCUPIED", "Tile already has a crop or sprinkler.");
        }
        this.removeItemRaw(accountId, sprinklerId, 1);
        this.db
          .prepare(
            "INSERT INTO farm_tiles (farm_id, grid_x, grid_y, tilled, sprinkler_id, placed_by_account_id) VALUES (?, ?, ?, 0, ?, ?) ON CONFLICT(farm_id, grid_x, grid_y) DO UPDATE SET tilled = 0, fertile = 0, sprinkler_id = ?, placed_by_account_id = ?"
          )
          .run(farmId, gx, gy, sprinklerId, accountId, sprinklerId, accountId);
        return { accepted: true, sprinklerId, balances: this.getBalances(accountId) };
      }

      if (input.action === "remove_sprinkler") {
        this.assertValidGridCoords(gx, gy);
        const existing = getTile();
        if (!existing.sprinkler_id) throw new HttpError(400, "NO_SPRINKLER", "No sprinkler on tile.");
        if (existing.placed_by_account_id && existing.placed_by_account_id !== accountId && access.role !== "owner") {
          throw new HttpError(403, "FORBIDDEN", "Cannot remove another player's sprinkler.");
        }
        this.db
          .prepare("UPDATE farm_tiles SET sprinkler_id = NULL, placed_by_account_id = NULL WHERE farm_id = ? AND grid_x = ? AND grid_y = ?")
          .run(farmId, gx, gy);
        this.addItemRaw(accountId, existing.sprinkler_id, 1);
        return { accepted: true, removedId: existing.sprinkler_id, balances: this.getBalances(accountId) };
      }

      if (input.action === "ship") {
        const itemId = String(input.itemId || "");
        const qty = Math.max(1, Math.floor(Number(input.qty || 1)));
        const def = ITEMS[itemId];
        if (!def) throw new HttpError(400, "UNKNOWN_ITEM", "Unknown item.");
        this.removeItemRaw(accountId, itemId, qty);
        const coinsEarned = BigInt(def.price * qty);
        this.adjustBalanceRaw(
          crypto.randomUUID(),
          accountId,
          "COINS",
          coinsEarned,
          "shipping_bin",
          `ship:${accountId}:${now}:${Math.random()}`,
          itemId
        );
        return { accepted: true, coinsEarned: Number(coinsEarned), balances: this.getBalances(accountId) };
      }

      if (input.action === "buy_seed") {
        const cropId = String(input.cropId || "");
        const qty = Math.max(1, Math.min(50, Math.floor(Number(input.qty || 1))));
        const def = CROPS[cropId];
        if (!def) throw new HttpError(400, "UNKNOWN_CROP", "Unknown seed.");
        const cost = BigInt(def.seedPrice * qty);
        this.adjustBalanceRaw(crypto.randomUUID(), accountId, "COINS", -cost, "buy_seed", `seed:${accountId}:${now}:${Math.random()}`, cropId);
        this.addItemRaw(accountId, `seed:${cropId}`, qty);
        return { accepted: true, itemId: `seed:${cropId}`, qty, balances: this.getBalances(accountId) };
      }

      if (input.action === "buy_item") {
        const itemId = String(input.itemId || "");
        const qty = Math.max(1, Math.min(20, Math.floor(Number(input.qty || 1))));
        if (itemId === "fodder") {
          this.adjustBalanceRaw(crypto.randomUUID(), accountId, "COINS", -BigInt(40 * qty), "buy_fodder", `fodder:${accountId}:${now}:${Math.random()}`, "fodder");
          this.db.prepare("UPDATE farms SET fodder = fodder + ? WHERE id = ?").run(3 * qty, farmId);
          return { accepted: true, fodderAdded: 3 * qty, balances: this.getBalances(accountId) };
        }
        if (itemId === "wood_bundle") {
          this.adjustBalanceRaw(crypto.randomUUID(), accountId, "COINS", -BigInt(80 * qty), "buy_wood", `wood:${accountId}:${now}:${Math.random()}`, "wood");
          this.db.prepare("UPDATE farms SET wood = wood + ? WHERE id = ?").run(10 * qty, farmId);
          return { accepted: true, woodAdded: 10 * qty, balances: this.getBalances(accountId) };
        }
        if (itemId === "stone_bundle") {
          this.adjustBalanceRaw(crypto.randomUUID(), accountId, "COINS", -BigInt(90 * qty), "buy_stone", `stone:${accountId}:${now}:${Math.random()}`, "stone");
          this.db.prepare("UPDATE farms SET stone = stone + ? WHERE id = ?").run(10 * qty, farmId);
          return { accepted: true, stoneAdded: 10 * qty, balances: this.getBalances(accountId) };
        }
        const def = ITEMS[itemId];
        if (!def || !def.price) throw new HttpError(400, "UNKNOWN_ITEM", "Item cannot be purchased.");
        this.adjustBalanceRaw(crypto.randomUUID(), accountId, "COINS", -BigInt(def.price * qty), "buy_item", `buy:${accountId}:${now}:${Math.random()}`, itemId);
        if (def.use?.stamina) {
          const nextSta = Math.min(Number(farm.max_stamina || 100), Number(farm.stamina) + def.use.stamina * qty);
          this.db.prepare("UPDATE farms SET stamina = ?, stamina_updated_at_ms = ? WHERE id = ?").run(nextSta, now, farmId);
          return { accepted: true, stamina: nextSta, balances: this.getBalances(accountId) };
        }
        this.addItemRaw(accountId, itemId, qty);
        return { accepted: true, itemId, qty, balances: this.getBalances(accountId) };
      }

      if (input.action === "buy_bag") {
        const nextTier = Number(farm.bag_tier || 0) + 1;
        const spec = BAG_TIERS[nextTier];
        if (!spec) throw new HttpError(400, "MAX_BAG", "Bag is already max tier.");
        this.adjustBalanceRaw(crypto.randomUUID(), accountId, "COINS", -BigInt(spec.price), "buy_bag", `bag:${farmId}:t${nextTier}`, String(nextTier));
        this.db.prepare("UPDATE farms SET bag_tier = ? WHERE id = ?").run(nextTier, farmId);
        return { accepted: true, bagTier: nextTier, balances: this.getBalances(accountId) };
      }

      if (input.action === "smelt") {
        const barId = String(input.itemId || "");
        const recipe = SMELT.find((s) => s.out === barId);
        if (!recipe) throw new HttpError(400, "UNKNOWN_SMELT", "Unknown smelting recipe.");
        if (farm.wood < recipe.wood) throw new HttpError(422, "INSUFFICIENT_MATERIALS", `Need ${recipe.wood} Wood.`);
        for (const [id, n] of Object.entries(recipe.needs)) this.removeItemRaw(accountId, id, n);
        this.db.prepare("UPDATE farms SET wood = wood - ? WHERE id = ?").run(recipe.wood, farmId);
        this.addItemRaw(accountId, recipe.out, 1);
        return { accepted: true, smelted: recipe.out, balances: this.getBalances(accountId) };
      }

      if (input.action === "craft") {
        const outId = String(input.itemId || "");
        const recipe = CRAFTS.find((c) => c.out === outId);
        if (!recipe) throw new HttpError(400, "UNKNOWN_RECIPE", "Unknown craft recipe.");
        if (recipe.key && farm.has_lantern) throw new HttpError(400, "ALREADY_OWNED", "Already crafted.");
        const needWood = recipe.res.wood || 0;
        const needStone = recipe.res.stone || 0;
        const needFodder = recipe.res.fodder || 0;
        if (farm.wood < needWood || farm.stone < needStone || farm.fodder < needFodder) {
          throw new HttpError(422, "INSUFFICIENT_MATERIALS", "Missing Wood / Stone / Fodder.");
        }
        for (const [id, n] of Object.entries(recipe.needs)) this.removeItemRaw(accountId, id, n);
        this.db
          .prepare("UPDATE farms SET wood = wood - ?, stone = stone - ?, fodder = fodder - ? WHERE id = ?")
          .run(needWood, needStone, needFodder, farmId);
        if (recipe.key) {
          this.db.prepare("UPDATE farms SET has_lantern = 1 WHERE id = ?").run(farmId);
        } else {
          this.addItemRaw(accountId, recipe.out, 1);
        }
        return { accepted: true, crafted: recipe.out, balances: this.getBalances(accountId) };
      }

      if (input.action === "upgrade_tool") {
        const toolId = String(input.toolId || input.itemId || "");
        const tools = (() => {
          try {
            return JSON.parse(farm.tools_json || "{}");
          } catch {
            return { hoe: 0, water: 0, sickle: 0, axe: 0, hammer: 0, rod: 0 };
          }
        })();
        const cur = Number(tools[toolId] || 0);
        const cost = UPGRADE_COST[cur + 1];
        if (!cost) throw new HttpError(400, "MAX_TOOL", "Tool already at max tier.");
        if (farm.wood < cost.wood) throw new HttpError(422, "INSUFFICIENT_MATERIALS", `Need ${cost.wood} Wood.`);
        for (const [id, n] of Object.entries(cost.needs)) this.removeItemRaw(accountId, id, n);
        this.adjustBalanceRaw(crypto.randomUUID(), accountId, "COINS", -BigInt(cost.gold), "upgrade_tool", `tool:${farmId}:${toolId}:${cur + 1}`, toolId);
        tools[toolId] = cur + 1;
        this.db
          .prepare("UPDATE farms SET wood = wood - ?, tools_json = ? WHERE id = ?")
          .run(cost.wood, JSON.stringify(tools), farmId);
        return { accepted: true, toolId, tier: cur + 1, tools, balances: this.getBalances(accountId) };
      }

      if (input.action === "eat") {
        const itemId = String(input.itemId || "");
        const def = ITEMS[itemId];
        if (!def?.use?.stamina) throw new HttpError(400, "NOT_EDIBLE", "Item cannot be eaten.");
        this.removeItemRaw(accountId, itemId, 1);
        const nextSta = Math.min(Number(farm.max_stamina || 100), Number(farm.stamina) + def.use.stamina);
        this.db.prepare("UPDATE farms SET stamina = ?, stamina_updated_at_ms = ? WHERE id = ?").run(nextSta, now, farmId);
        return { accepted: true, stamina: nextSta, balances: this.getBalances(accountId) };
      }

      if (input.action === "hot_spring") {
        if (farm.hot_spring_utc_day === ws.utcDay) {
          throw new HttpError(429, "HOT_SPRING_COOLDOWN", "Already soaked in the hot spring today (UTC).");
        }
        const nextSta = Math.min(Number(farm.max_stamina || 100), Number(farm.stamina) + 50);
        this.db
          .prepare("UPDATE farms SET stamina = ?, stamina_updated_at_ms = ?, hot_spring_utc_day = ? WHERE id = ?")
          .run(nextSta, now, ws.utcDay, farmId);
        return { accepted: true, stamina: nextSta, balances: this.getBalances(accountId) };
      }

      if (input.action === "chop_wood" || input.action === "break_rock") {
        const qty = Math.max(1, Math.min(4, Math.floor(Number(input.qty || 1))));
        const stamina = this.spendFarmStaminaRaw(farm, 3, now);
        const col = input.action === "chop_wood" ? "wood" : "stone";
        this.db.prepare(`UPDATE farms SET ${col} = ${col} + ? WHERE id = ?`).run(qty, farmId);
        return { accepted: true, stamina, added: { [col]: qty }, balances: this.getBalances(accountId) };
      }

      if (input.action === "rest") {
        if (farm.rested_utc_day === ws.utcDay) {
          throw new HttpError(429, "REST_COOLDOWN", "You already took your daily full farmhouse rest today (UTC).");
        }
        const maxSta = Number(farm.max_stamina || 100);
        this.db
          .prepare("UPDATE farms SET rested_utc_day = ?, rest_cooldown_until_ms = ?, stamina = ?, stamina_updated_at_ms = ? WHERE id = ?")
          .run(ws.utcDay, now + 6 * HOUR_MS, maxSta, now, farmId);
        return { accepted: true, restoredStamina: maxSta, stamina: maxSta, restedUtcDay: ws.utcDay, balances: this.getBalances(accountId) };
      }

      if (input.action === "upgrade_house") {
        if (access.role !== "owner") {
          throw new HttpError(403, "OWNER_ONLY", "Only the farm owner can upgrade the farmhouse.");
        }
        const nextTierNum = farm.house_tier + 1;
        const spec = HOUSE_TIERS.find((h) => h.tier === nextTierNum);
        if (!spec) throw new HttpError(400, "MAX_HOUSE_TIER", "Farmhouse is already Valley Manor (Tier 4).");
        if (farm.wood < spec.wood || farm.stone < spec.stone) {
          throw new HttpError(422, "INSUFFICIENT_MATERIALS", `Need ${spec.wood} Wood and ${spec.stone} Stone.`);
        }
        for (const [itemId, n] of Object.entries(spec.needs)) {
          this.removeItemRaw(accountId, itemId, n);
        }
        if (spec.gold > 0) {
          this.adjustBalanceRaw(
            crypto.randomUUID(),
            accountId,
            "COINS",
            -BigInt(spec.gold),
            "house_upgrade",
            `house:${farmId}:t${spec.tier}`,
            String(spec.tier)
          );
        }
        this.db
          .prepare("UPDATE farms SET house_tier = ?, wood = wood - ?, stone = stone - ? WHERE id = ?")
          .run(spec.tier, spec.wood, spec.stone, farmId);
        return {
          accepted: true,
          houseTier: spec.tier,
          houseName: spec.name,
          unlocks: spec.unlocks,
          balances: this.getBalances(accountId),
        };
      }

      if (input.action === "mine_swing") {
        // Server-enforced floor progression & stamina deduction (prevents jumping directly to Floor 30)
        const prog = (this.db
          .prepare("SELECT max_floor, rocks_broken FROM mine_progress WHERE account_id = ? AND utc_day = ?")
          .get(accountId, ws.utcDay) as { max_floor: number; rocks_broken: number } | undefined) || {
          max_floor: 1,
          rocks_broken: 0,
        };
        const acctRow = this.db
          .prepare("SELECT mine_deepest_floor FROM accounts WHERE id = ?")
          .get(accountId) as { mine_deepest_floor: number } | undefined;
        const deepestFloor = Math.max(1, Number(acctRow?.mine_deepest_floor || 1));
        const unlockedHighest = Math.max(...mineUnlockedCheckpoints(deepestFloor));
        const effectiveMaxFloor = Math.max(prog.max_floor, unlockedHighest);

        const requestedFloor = Math.max(1, Math.min(MINE_MAX_FLOOR, Math.floor(Number(input.floor || 1))));
        if (requestedFloor > effectiveMaxFloor) {
          throw new HttpError(403, "MINE_FLOOR_LOCKED", `Reach floor ${requestedFloor} via ladders first (unlocked up to B${effectiveMaxFloor}).`);
        }
        // Harder rocks on middle & deeper levels require more effort
        const staminaCost = Math.max(2, Math.min(8, Math.floor(mineRockHp(requestedFloor, "rock") / 2)));
        const stamina = this.spendFarmStaminaRaw(farm, staminaCost, now);
        const roll = crypto.randomInt(0, 1_000_000) / 1_000_000;
        const { stoneQty, bonusItemId } = rollMineBreakDrops(requestedFloor, roll);
        // Breaking cave rocks always yields stone; rare / very-rare ores are scarce bonus drops
        this.db.prepare("UPDATE farms SET stone = stone + ? WHERE id = ?").run(stoneQty, farmId);
        if (bonusItemId) {
          this.addItemRaw(accountId, bonusItemId, 1);
        }
        const nextBroken = prog.rocks_broken + 1;
        const ladderFound = nextBroken % 4 === 0 || crypto.randomInt(0, 100) < 22;
        const nextMaxFloor = ladderFound ? Math.min(MINE_MAX_FLOOR, Math.max(effectiveMaxFloor, requestedFloor + 1)) : effectiveMaxFloor;
        const nextDeepestFloor = Math.max(deepestFloor, requestedFloor, nextMaxFloor);
        this.db
          .prepare(
            "INSERT INTO mine_progress (account_id, utc_day, max_floor, rocks_broken) VALUES (?, ?, ?, ?) ON CONFLICT(account_id, utc_day) DO UPDATE SET max_floor = ?, rocks_broken = ?"
          )
          .run(accountId, ws.utcDay, nextMaxFloor, nextBroken, nextMaxFloor, nextBroken);
        if (nextDeepestFloor > deepestFloor) {
          this.db.prepare("UPDATE accounts SET mine_deepest_floor = ? WHERE id = ?").run(nextDeepestFloor, accountId);
        }
        this.awardSeasonPointsRaw(accountId, null, "mining", requestedFloor >= 15 ? 8 : 3, undefined);
        return {
          accepted: true,
          stamina,
          dropId: bonusItemId ?? "stone",
          bonusItemId,
          stoneQty,
          floor: requestedFloor,
          ladderFound,
          maxFloor: nextMaxFloor,
          deepestFloor: nextDeepestFloor,
          unlockedCheckpoints: mineUnlockedCheckpoints(nextDeepestFloor),
          balances: this.getBalances(accountId),
        };
      }

      if (input.action === "mine_elevator") {
        const targetFloor = Math.floor(Number(input.floor || 1));
        if (!isMineElevatorFloor(targetFloor)) {
          throw new HttpError(400, "INVALID_ELEVATOR_FLOOR", "Mine elevator only stops at B1, B5, B10, B15, B20, and B25.");
        }
        const acctRow = this.db
          .prepare("SELECT mine_deepest_floor FROM accounts WHERE id = ?")
          .get(accountId) as { mine_deepest_floor: number } | undefined;
        const deepestFloor = Math.max(1, Number(acctRow?.mine_deepest_floor || 1));
        if (targetFloor > deepestFloor) {
          throw new HttpError(
            403,
            "MINE_ELEVATOR_LOCKED",
            `Reach B${targetFloor} via cave ladders first to unlock this elevator stop (deepest: B${deepestFloor}).`
          );
        }
        const prog = (this.db
          .prepare("SELECT max_floor, rocks_broken FROM mine_progress WHERE account_id = ? AND utc_day = ?")
          .get(accountId, ws.utcDay) as { max_floor: number; rocks_broken: number } | undefined) || {
          max_floor: 1,
          rocks_broken: 0,
        };
        const nextMaxFloor = Math.max(prog.max_floor, targetFloor);
        this.db
          .prepare(
            "INSERT INTO mine_progress (account_id, utc_day, max_floor, rocks_broken) VALUES (?, ?, ?, ?) ON CONFLICT(account_id, utc_day) DO UPDATE SET max_floor = ?"
          )
          .run(accountId, ws.utcDay, nextMaxFloor, prog.rocks_broken, nextMaxFloor);
        return {
          accepted: true,
          floor: targetFloor,
          deepestFloor,
          unlockedCheckpoints: mineUnlockedCheckpoints(deepestFloor),
        };
      }

      if (input.action === "fish_cast") {
        // The server picks when the fish bites; the client only learns how long to wait.
        // One pending cast per account and the count only rises on a hook, so checking the cap here is enough.
        const hooked = this.fishCatchesToday(accountId, ws.utcDay);
        if (hooked >= FISH_DAILY_CATCH_CAP) {
          throw new HttpError(429, "FISH_DAILY_CAP", `The fish have stopped biting for today (${FISH_DAILY_CATCH_CAP} fish). Try again after 00:00 UTC.`);
        }
        const stamina = this.spendFarmStaminaRaw(farm, 3, now);
        const biteInMs = crypto.randomInt(FISH_BITE_DELAY_MS[0], FISH_BITE_DELAY_MS[1] + 1);
        this.fishingCasts.set(accountId, {
          biteAtMs: now + biteInMs,
          expiresAtMs: now + biteInMs + FISH_BITE_WINDOW_MS + FISH_REEL_LATENCY_GRACE_MS,
          hooked: null,
        });
        return { accepted: true, stamina, biteInMs, windowMs: FISH_BITE_WINDOW_MS, catchesToday: hooked, balances: this.getBalances(accountId) };
      }

      if (input.action === "fish_hook") {
        // Authoritative server-only RNG: the fish is rolled when it's hooked, because rarer fish get a harder
        // timing combo. Every hooked fish counts toward today's cap, landed or not, so letting common fish go
        // to fish only for rare ones doesn't stretch the cap.
        const cast = this.fishingCasts.get(accountId);
        if (!cast || cast.hooked) throw new HttpError(400, "NO_CAST", "Cast your line first.");
        if (now < cast.biteAtMs || now > cast.expiresAtMs) {
          this.fishingCasts.delete(accountId);
          return { accepted: true, result: now < cast.biteAtMs ? "too_early" : "got_away", balances: this.getBalances(accountId) };
        }
        const fishId = fishCatch(crypto.randomInt(0, 1_000_000) / 1_000_000);
        cast.hooked = { fishId, atMs: now };
        this.db
          .prepare(
            "INSERT INTO fishing_daily (account_id, utc_day, catches) VALUES (?, ?, 1) ON CONFLICT(account_id, utc_day) DO UPDATE SET catches = catches + 1"
          )
          .run(accountId, ws.utcDay);
        return { accepted: true, result: "hooked", fishId, catchesToday: this.fishCatchesToday(accountId, ws.utcDay), balances: this.getBalances(accountId) };
      }

      if (input.action === "fish_reel") {
        // Landing after the timing combo. The server can't see the key presses, only that the combo took a
        // believable time for this fish (comboTiming). A hooked fish is used up by any landing attempt.
        const cast = this.fishingCasts.get(accountId);
        this.fishingCasts.delete(accountId);
        if (!cast?.hooked) throw new HttpError(400, "NO_HOOK", "Hook a fish first.");
        const { fishId, atMs } = cast.hooked;
        const { minMs, maxMs } = comboTiming(fishId);
        if (now - atMs < minMs) return { accepted: true, result: "too_early", balances: this.getBalances(accountId) };
        if (now - atMs > maxMs + FISH_REEL_LATENCY_GRACE_MS) return { accepted: true, result: "got_away", balances: this.getBalances(accountId) };
        this.addItemRaw(accountId, fishId, 1);
        return { accepted: true, result: "caught", fishId, balances: this.getBalances(accountId) };
      }

      throw new HttpError(400, "UNKNOWN_ACTION", `Unsupported action: ${input.action}`);
    });
  }

  private fishCatchesToday(accountId: string, utcDay: number): number {
    const row = this.db
      .prepare("SELECT catches FROM fishing_daily WHERE account_id = ? AND utc_day = ?")
      .get(accountId, utcDay) as { catches: number } | undefined;
    return row?.catches ?? 0;
  }

  private awardSeasonPointsRaw(
    accountId: string,
    landMint: string | null,
    bucket: "harvest" | "mining" | "quest" | "festival",
    rawPoints: number,
    lease?: any
  ) {
    const ws = weeklyState(this.nowMs(), this.config.worldEpochUtcMs);
    this.db
      .prepare(
        "INSERT OR IGNORE INTO season_epochs (week_index, season_index, year_number, is_year_end, pool_budget_hearth, total_points) VALUES (?, ?, ?, ?, ?, 0)"
      )
      .run(
        ws.weekIndex,
        ws.season,
        ws.year,
        ws.season === 3 ? 1 : 0,
        ws.season === 3 ? "500000000000" : "150000000000"
      );

    let grant = rawPoints;
    if (landMint) {
      const land = this.db.prepare("SELECT * FROM land_nfts WHERE mint_pubkey = ?").get(landMint) as any;
      if (land) {
        if (land.transfer_cooldown_until_ms > this.nowMs()) {
          grant = 0; // Settling cooldown prevents Land NFT "musical chairs"
        } else {
          // Reset weekly Land NFT point cap automatically on new weekIndex
          const used = land.weekly_points_week_index === ws.weekIndex ? Number(land.weekly_season_points_used || 0) : 0;
          const cap = land.tier * 2_500;
          const room = Math.max(0, cap - used);
          grant = Math.min(grant, room);
          this.db
            .prepare(
              "UPDATE land_nfts SET weekly_season_points_used = ?, weekly_points_week_index = ? WHERE mint_pubkey = ?"
            )
            .run(used + grant, ws.weekIndex, landMint);
        }
      }
    }
    if (grant <= 0) return;

    const recipients: Array<{ id: string; pts: number }> = [];
    if (lease && lease.lease_type === "profit_share" && lease.renter_account_id === accountId) {
      const renterPts = Math.floor((grant * lease.renter_share_bps) / 10_000);
      const ownerPts = grant - renterPts;
      if (renterPts > 0) recipients.push({ id: lease.renter_account_id, pts: renterPts });
      if (ownerPts > 0) recipients.push({ id: lease.owner_account_id, pts: ownerPts });
    } else {
      recipients.push({ id: accountId, pts: grant });
    }

    const col = `${bucket}_points`;
    for (const r of recipients) {
      this.db
        .prepare("INSERT OR IGNORE INTO season_points (week_index, account_id) VALUES (?, ?)")
        .run(ws.weekIndex, r.id);
      this.db
        .prepare(`UPDATE season_points SET ${col} = ${col} + ?, points = points + ? WHERE week_index = ? AND account_id = ?`)
        .run(r.pts, r.pts, ws.weekIndex, r.id);
      this.db
        .prepare("UPDATE season_epochs SET total_points = total_points + ? WHERE week_index = ?")
        .run(r.pts, ws.weekIndex);
    }
  }

  // --- Anonymous FIFO P2P Marketplace ---
  getOrderbook(itemId?: string): MarketLevelDTO[] {
    const sql = itemId
      ? `SELECT item_id, quality, unit_price_hearth, SUM(qty_remaining) as total_qty, COUNT(*) as order_count
         FROM market_orders WHERE status = 'open' AND item_id = ?
         GROUP BY item_id, quality, unit_price_hearth
         ORDER BY CAST(unit_price_hearth AS INTEGER) ASC`
      : `SELECT item_id, quality, unit_price_hearth, SUM(qty_remaining) as total_qty, COUNT(*) as order_count
         FROM market_orders WHERE status = 'open'
         GROUP BY item_id, quality, unit_price_hearth
         ORDER BY item_id ASC, CAST(unit_price_hearth AS INTEGER) ASC`;
    const rows = (itemId ? this.db.prepare(sql).all(itemId) : this.db.prepare(sql).all()) as any[];
    return rows.map((r) => ({
      itemId: r.item_id,
      quality: r.quality,
      unitPriceHearth: r.unit_price_hearth,
      totalQty: Number(r.total_qty),
      orderCount: Number(r.order_count),
    }));
  }

  createSellOrder(accountId: string, itemId: string, qty: number, unitPriceHearth: bigint, quality = 0) {
    return this.runTx(() => {
      if (qty <= 0 || unitPriceHearth <= 0n) {
        throw new HttpError(400, "INVALID_ORDER", "Quantity and unit price must be positive.");
      }
      const ref = REFERENCE_PRICES_HEARTH[itemId] ?? 2_000_000n;
      const minBand = ref / 5n;
      const maxBand = ref * 10n;
      if (unitPriceHearth < minBand || unitPriceHearth > maxBand) {
        throw new HttpError(
          400,
          "PRICE_OUT_OF_BAND",
          `Unit price must stay within sanity band (${minBand}..${maxBand} base units).`
        );
      }
      this.removeItemRaw(accountId, itemId, qty);
      const id = crypto.randomUUID();
      this.db
        .prepare(
          "INSERT INTO market_orders (id, seller_account_id, item_id, quality, qty_total, qty_remaining, unit_price_hearth, matched_anonymously, status, created_at_ms) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'open', ?)"
        )
        .run(id, accountId, itemId, quality, qty, qty, unitPriceHearth.toString(), this.nowMs());
      return { id, itemId, qty, unitPriceHearth: unitPriceHearth.toString(), status: "open" };
    });
  }

  buyMarketFifo(buyerAccountId: string, itemId: string, qtyWanted: number, maxUnitPriceHearth: bigint, idempotencyKey: string) {
    return this.runTx(() => {
      if (qtyWanted <= 0 || maxUnitPriceHearth <= 0n) {
        throw new HttpError(400, "INVALID_BUY", "Invalid quantity or max price.");
      }
      const orders = this.db
        .prepare(
          `SELECT * FROM market_orders
           WHERE status = 'open' AND item_id = ? AND seller_account_id <> ? AND CAST(unit_price_hearth AS INTEGER) <= ?
           ORDER BY CAST(unit_price_hearth AS INTEGER) ASC, created_at_ms ASC`
        )
        .all(itemId, buyerAccountId, maxUnitPriceHearth.toString()) as any[];

      let remaining = qtyWanted;
      let totalGross = 0n;
      let totalFee = 0n;
      const fills: Array<{ orderId: string; qty: number; unitPriceHearth: string }> = [];
      const txGroupId = crypto.randomUUID();

      for (const o of orders) {
        if (remaining <= 0) break;
        const take = Math.min(remaining, Number(o.qty_remaining));
        const unit = BigInt(o.unit_price_hearth);
        const gross = unit * BigInt(take);
        const fee = (gross * 400n) / 10_000n; // 4% total fee
        const netSeller = gross - fee;

        // 4% fee split: 50% Reward Pool / 25% Burn / 25% Treasury
        const toPool = (fee * 50n) / 100n;
        const toBurn = (fee * 25n) / 100n;
        const toTreasury = fee - toPool - toBurn;

        this.adjustBalanceRaw(buyerAccountId === o.seller_account_id ? txGroupId : txGroupId, buyerAccountId, "HEARTH", -gross, "market_buy", `${idempotencyKey}:buy:${o.id}`, o.id);
        this.adjustBalanceRaw(txGroupId, o.seller_account_id, "HEARTH", netSeller, "market_sell", `${idempotencyKey}:sell:${o.id}`, o.id);
        this.adjustBalanceRaw(txGroupId, "sys:reward_pool", "HEARTH", toPool, "market_fee", `${idempotencyKey}:pool:${o.id}`, o.id);
        this.adjustBalanceRaw(txGroupId, "sys:burn", "HEARTH", toBurn, "market_fee", `${idempotencyKey}:burn:${o.id}`, o.id);
        this.adjustBalanceRaw(txGroupId, "sys:treasury", "HEARTH", toTreasury, "market_fee", `${idempotencyKey}:treasury:${o.id}`, o.id);

        const nextRem = Number(o.qty_remaining) - take;
        this.db
          .prepare("UPDATE market_orders SET qty_remaining = ?, status = ? WHERE id = ?")
          .run(nextRem, nextRem === 0 ? "filled" : "open", o.id);
        this.db
          .prepare(
            "INSERT INTO market_trades (id, order_id, buyer_account_id, seller_account_id, item_id, qty, gross_hearth, fee_hearth, created_at_utc) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
          )
          .run(
            crypto.randomUUID(),
            o.id,
            buyerAccountId,
            o.seller_account_id,
            itemId,
            take,
            gross.toString(),
            fee.toString(),
            new Date(this.nowMs()).toISOString()
          );

        remaining -= take;
        totalGross += gross;
        totalFee += fee;
        fills.push({ orderId: o.id, qty: take, unitPriceHearth: o.unit_price_hearth });
      }

      const bought = qtyWanted - remaining;
      if (bought === 0) {
        throw new HttpError(404, "NO_MATCHING_ORDERS", "No open sell orders within max price.");
      }
      this.addItemRaw(buyerAccountId, itemId, bought);
      return {
        boughtQty: bought,
        totalGrossHearth: totalGross.toString(),
        totalFeeHearth: totalFee.toString(),
        fills,
        balances: this.getBalances(buyerAccountId),
      };
    });
  }

  listUserSellOrders(accountId: string) {
    const rows = this.db
      .prepare(
        `SELECT id, item_id, quality, qty_total, qty_remaining, unit_price_hearth, status, created_at_ms
         FROM market_orders WHERE seller_account_id = ? AND status = 'open'
         ORDER BY created_at_ms DESC`
      )
      .all(accountId) as any[];
    return rows.map((r) => ({
      id: r.id,
      itemId: r.item_id,
      quality: Number(r.quality),
      qtyTotal: Number(r.qty_total),
      qtyRemaining: Number(r.qty_remaining),
      unitPriceHearth: r.unit_price_hearth,
      status: r.status,
      createdAtMs: Number(r.created_at_ms),
    }));
  }

  cancelSellOrder(accountId: string, orderId: string) {
    return this.runTx(() => {
      const o = this.db.prepare("SELECT * FROM market_orders WHERE id = ?").get(orderId) as any;
      if (!o) throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found.");
      if (o.seller_account_id !== accountId) throw new HttpError(403, "FORBIDDEN", "Not your order.");
      if (o.status !== "open") throw new HttpError(400, "ORDER_NOT_OPEN", "Order cannot be cancelled.");
      this.db.prepare("UPDATE market_orders SET status = 'cancelled' WHERE id = ?").run(orderId);
      if (o.qty_remaining > 0) this.addItemRaw(accountId, o.item_id, Number(o.qty_remaining));
      return { cancelled: true, returnedQty: Number(o.qty_remaining) };
    });
  }

  // --- Dual Land Rentals: Direct P2P (Manager <-> Scholar) & Public Marketplace ---
  listPublicLeases(): LandLeaseDTO[] {
    const rows = this.db
      .prepare(
        `SELECT l.*, f.biome_id, f.tier, a.primary_wallet_pubkey as owner_wallet,
                rep.owner_completed_leases, rep.owner_early_recalls
         FROM land_leases l
         JOIN farms f ON f.id = l.farm_id
         JOIN accounts a ON a.id = l.owner_account_id
         LEFT JOIN rental_reputation rep ON rep.account_id = l.owner_account_id
         WHERE l.visibility = 'public' AND l.status = 'open'
         ORDER BY l.renter_share_bps DESC, l.created_at_utc DESC`
      )
      .all() as any[];
    return rows.map(this.mapLeaseRow);
  }

  createLandLease(
    ownerAccountId: string,
    mintPubkey: string,
    input: {
      visibility: LeaseVisibility;
      leaseType: LeaseType;
      renterShareBps: number;
      fixedRentHearth?: string;
      durationHours?: number | null;
      minRenterActivityPct?: number;
      afkThresholdHours?: number;
      invitedWalletOrAccount?: string;
    }
  ): LandLeaseDTO {
    return this.runTx(() => {
      const land = this.db.prepare("SELECT * FROM land_nfts WHERE mint_pubkey = ?").get(mintPubkey) as any;
      if (!land) throw new HttpError(404, "LAND_NOT_FOUND", "Land NFT not found.");
      if (land.owner_account_id !== ownerAccountId) {
        throw new HttpError(403, "OWNER_ONLY", "Only the Land NFT owner can create a lease.");
      }
      if (land.relist_cooldown_until_ms > this.nowMs()) {
        throw new HttpError(429, "RELIST_COOLDOWN", "Land NFT is in 24h cooldown after an active early recall.");
      }
      const existingLive = this.db
        .prepare("SELECT id FROM land_leases WHERE land_nft_mint = ? AND status IN ('open', 'active', 'recalling')")
        .get(mintPubkey);
      if (existingLive) {
        throw new HttpError(409, "LEASE_EXISTS", "This Land NFT already has an open or active lease.");
      }
      const farm = this.db.prepare("SELECT * FROM farms WHERE land_nft_mint = ?").get(mintPubkey) as any;
      if (!farm) throw new HttpError(404, "FARM_NOT_FOUND", "Associated farm missing.");

      const bps = Math.floor(Number(input.renterShareBps));
      if (bps < 0 || bps > 10000) {
        throw new HttpError(400, "INVALID_SPLIT", "renterShareBps must be between 0 and 10000.");
      }
      const fixedRent = BigInt(input.fixedRentHearth || "0");
      if (input.leaseType === "fixed_rent" && (fixedRent <= 0n || !input.durationHours)) {
        throw new HttpError(400, "INVALID_FIXED_RENT", "Fixed-rent leases require positive rent and durationHours.");
      }

      let invitedAccountId: string | null = null;
      if (input.visibility === "direct_p2p" && input.invitedWalletOrAccount) {
        const target = this.db
          .prepare("SELECT id FROM accounts WHERE id = ? OR primary_wallet_pubkey = ?")
          .get(input.invitedWalletOrAccount, input.invitedWalletOrAccount) as { id: string } | undefined;
        invitedAccountId = target?.id ?? null;
      }

      const id = crypto.randomUUID();
      const inviteCode = input.visibility === "direct_p2p" ? `HR-${crypto.randomBytes(4).toString("hex").toUpperCase()}` : null;
      const afkHours = Math.max(24, Math.min(72, Math.floor(Number(input.afkThresholdHours || 24))));

      this.db
        .prepare(
          `INSERT INTO land_leases (
            id, farm_id, land_nft_mint, owner_account_id, invited_account_id,
            visibility, invite_code, lease_type, renter_share_bps, fixed_rent_hearth,
            rent_escrow_remaining_hearth, duration_hours, min_renter_activity_pct,
            afk_threshold_hours, status, created_at_utc
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '0', ?, ?, ?, 'open', ?)`
        )
        .run(
          id,
          farm.id,
          mintPubkey,
          ownerAccountId,
          invitedAccountId,
          input.visibility,
          inviteCode,
          input.leaseType,
          bps,
          fixedRent.toString(),
          input.durationHours ?? null,
          Math.max(0, Math.min(100, Number(input.minRenterActivityPct || 0))),
          afkHours,
          new Date(this.nowMs()).toISOString()
        );

      return this.getLeaseById(id)!;
    });
  }

  acceptLandLease(renterAccountId: string, leaseIdOrInviteCode: string, idempotencyKey: string): LandLeaseDTO {
    return this.runTx(() => {
      const lease = this.db
        .prepare("SELECT * FROM land_leases WHERE id = ? OR invite_code = ?")
        .get(leaseIdOrInviteCode, leaseIdOrInviteCode) as any;
      if (!lease) throw new HttpError(404, "LEASE_NOT_FOUND", "Lease or invite code not found.");
      if (lease.status !== "open") throw new HttpError(409, "LEASE_NOT_OPEN", "Lease is no longer open.");
      if (lease.owner_account_id === renterAccountId) {
        throw new HttpError(400, "SELF_RENT_FORBIDDEN", "Cannot rent your own Land NFT.");
      }
      if (lease.visibility === "direct_p2p" && lease.invited_account_id && lease.invited_account_id !== renterAccountId) {
        throw new HttpError(403, "INVITE_RESTRICTED", "This direct P2P invite is for another account.");
      }

      const rep = this.db
        .prepare("SELECT renter_activity_7d_pct FROM rental_reputation WHERE account_id = ?")
        .get(renterAccountId) as { renter_activity_7d_pct: number } | undefined;
      if ((rep?.renter_activity_7d_pct ?? 100) < lease.min_renter_activity_pct) {
        throw new HttpError(403, "ACTIVITY_TOO_LOW", "Your 7-day activity is below the owner's minimum filter.");
      }

      const now = this.nowMs();
      const fixedRent = BigInt(lease.fixed_rent_hearth || "0");
      if (lease.lease_type === "fixed_rent" && fixedRent > 0n) {
        this.adjustBalanceRaw(
          crypto.randomUUID(),
          renterAccountId,
          "HEARTH",
          -fixedRent,
          "fixed_rent_escrow",
          `${idempotencyKey}:rent:${lease.id}`,
          lease.id
        );
      }

      const endsAtMs = lease.duration_hours ? now + Number(lease.duration_hours) * HOUR_MS : null;
      this.db
        .prepare(
          `UPDATE land_leases
           SET renter_account_id = ?, rent_escrow_remaining_hearth = ?, last_renter_action_ms = ?,
               status = 'active', starts_at_ms = ?, ends_at_ms = ?
           WHERE id = ?`
        )
        .run(renterAccountId, fixedRent.toString(), now, now, endsAtMs, lease.id);

      return this.getLeaseById(lease.id)!;
    });
  }

  reclaimLandLease(ownerAccountId: string, leaseId: string, mode: ReclaimMode, idempotencyKey: string) {
    return this.runTx(() => {
      const lease = this.db.prepare("SELECT * FROM land_leases WHERE id = ?").get(leaseId) as any;
      if (!lease) throw new HttpError(404, "LEASE_NOT_FOUND", "Lease not found.");
      if (lease.owner_account_id !== ownerAccountId) {
        throw new HttpError(403, "OWNER_ONLY", "Only the Land owner can reclaim this lease.");
      }
      if (!["active", "recalling", "open"].includes(lease.status)) {
        throw new HttpError(400, "LEASE_NOT_ACTIVE", "Lease is already finished.");
      }
      if (lease.status === "open") {
        this.db.prepare("UPDATE land_leases SET status = 'cancelled' WHERE id = ?").run(lease.id);
        return { reclaimed: true, mode: "cancelled_open", escrowReport: null };
      }

      const now = this.nowMs();
      const lastAction = lease.last_renter_action_ms || lease.starts_at_ms || now;
      const idleMs = now - lastAction;
      const afkMs = Number(lease.afk_threshold_hours || 24) * HOUR_MS;

      if (mode === "afk_instant") {
        if (idleMs < afkMs) {
          throw new HttpError(
            400,
            "RENTER_NOT_AFK",
            `Renter was active ${Math.floor(idleMs / 3600000)}h ago; AFK threshold is ${lease.afk_threshold_hours}h. Use wind_down or force_instant.`
          );
        }
        const escrowReport = this.zeroTheftEscrowResolveRaw(lease, "terminated_afk", now, idempotencyKey);
        this.db
          .prepare("UPDATE rental_reputation SET renter_afk_terminations = renter_afk_terminations + 1 WHERE account_id = ?")
          .run(lease.renter_account_id);
        return { reclaimed: true, mode, cooldownHours: 0, escrowReport };
      }

      if (mode === "wind_down") {
        const windEnd = now + 24 * HOUR_MS;
        this.db
          .prepare("UPDATE land_leases SET status = 'recalling', recall_requested_at_ms = ?, wind_down_ends_ms = ? WHERE id = ?")
          .run(now, windEnd, lease.id);
        return { reclaimed: false, mode, windDownEndsMs: windEnd };
      }

      // mode === "force_instant": Zero-Theft Escrow + 24h relist cooldown
      const escrowReport = this.zeroTheftEscrowResolveRaw(lease, "terminated_early", now, idempotencyKey);
      const cooldownUntil = now + 24 * HOUR_MS;
      this.db
        .prepare("UPDATE land_nfts SET relist_cooldown_until_ms = ? WHERE mint_pubkey = ?")
        .run(cooldownUntil, lease.land_nft_mint);
      this.db
        .prepare("UPDATE land_leases SET relist_cooldown_until_ms = ? WHERE id = ?")
        .run(cooldownUntil, lease.id);
      this.db
        .prepare("UPDATE rental_reputation SET owner_early_recalls = owner_early_recalls + 1 WHERE account_id = ?")
        .run(ownerAccountId);

      return { reclaimed: true, mode, cooldownHours: 24, escrowReport };
    });
  }

  private zeroTheftEscrowResolveRaw(lease: any, nextStatus: string, now: number, idempotencyKey: string) {
    const renterId = lease.renter_account_id as string;
    const ownerId = lease.owner_account_id as string;
    const nowIso = new Date(now).toISOString();
    const tiles = this.db.prepare("SELECT * FROM farm_tiles WHERE farm_id = ?").all(lease.farm_id) as any[];

    let sprinklersReturned = 0;
    let ripeAutoSplitCount = 0;
    let unripeSeedRefundCoins = 0;

    for (const t of tiles) {
      // 1. Return renter-placed Sprinklers to Renter's Mailbox
      if (t.sprinkler_id && t.placed_by_account_id === renterId) {
        this.db
          .prepare(
            "INSERT INTO mailbox_items (id, account_id, reason, item_id, qty, created_at_utc) VALUES (?, ?, 'lease_zero_theft_escrow', ?, 1, ?)"
          )
          .run(crypto.randomUUID(), renterId, t.sprinkler_id, nowIso);
        this.db
          .prepare("UPDATE farm_tiles SET sprinkler_id = NULL, placed_by_account_id = NULL WHERE farm_id = ? AND grid_x = ? AND grid_y = ?")
          .run(lease.farm_id, t.grid_x, t.grid_y);
        sprinklersReturned++;
      }

      // 2. Resolve crops: ripe -> split value at agreed %; unripe -> refund seed cost in Coins to Renter
      if (t.crop_json) {
        const crop: CropRuntime = JSON.parse(t.crop_json);
        const def = CROPS[crop.type];
        if (def) {
          advanceCrop(crop, def, now);
          if (crop.stage >= 3) {
            const renterShare = Math.round((def.sellPrice * lease.renter_share_bps) / 10_000);
            const ownerShare = def.sellPrice - renterShare;
            if (renterShare > 0) {
              this.db
                .prepare(
                  "INSERT INTO mailbox_items (id, account_id, reason, coins_amount, created_at_utc) VALUES (?, ?, 'lease_ripe_split', ?, ?)"
                )
                .run(crypto.randomUUID(), renterId, renterShare, nowIso);
            }
            if (ownerShare > 0) {
              this.db
                .prepare(
                  "INSERT INTO mailbox_items (id, account_id, reason, coins_amount, created_at_utc) VALUES (?, ?, 'lease_ripe_split', ?, ?)"
                )
                .run(crypto.randomUUID(), ownerId, ownerShare, nowIso);
            }
            ripeAutoSplitCount++;
          } else {
            unripeSeedRefundCoins += def.seedPrice + (t.fertile ? 10 : 0);
          }
        }
        this.db
          .prepare("UPDATE farm_tiles SET crop_json = NULL WHERE farm_id = ? AND grid_x = ? AND grid_y = ?")
          .run(lease.farm_id, t.grid_x, t.grid_y);
      }
    }

    if (unripeSeedRefundCoins > 0) {
      this.db
        .prepare(
          "INSERT INTO mailbox_items (id, account_id, reason, coins_amount, created_at_utc) VALUES (?, ?, 'lease_unripe_seed_refund', ?, ?)"
        )
        .run(crypto.randomUUID(), renterId, unripeSeedRefundCoins, nowIso);
    }

    // 3. Pro-rata refund of remaining streamed fixed_rent escrow on early recall
    let fixedRentRefundedHearth = "0";
    let fixedRentEarnedHearth = "0";
    const escrowed = BigInt(lease.rent_escrow_remaining_hearth || "0");
    if (lease.lease_type === "fixed_rent" && escrowed > 0n && lease.starts_at_ms && lease.ends_at_ms) {
      const totalDur = Math.max(1, Number(lease.ends_at_ms) - Number(lease.starts_at_ms));
      const remainingDur = Math.max(0, Number(lease.ends_at_ms) - now);
      const refund = nextStatus === "terminated_early" ? (escrowed * BigInt(remainingDur)) / BigInt(totalDur) : 0n;
      const earned = escrowed - refund;
      const txId = crypto.randomUUID();
      if (refund > 0n) {
        this.adjustBalanceRaw(txId, renterId, "HEARTH", refund, "lease_rent_refund", `${idempotencyKey}:rrefund:${lease.id}`, lease.id);
      }
      if (earned > 0n) {
        this.adjustBalanceRaw(txId, ownerId, "HEARTH", earned, "lease_rent_payout", `${idempotencyKey}:opayout:${lease.id}`, lease.id);
      }
      fixedRentRefundedHearth = refund.toString();
      fixedRentEarnedHearth = earned.toString();
    }

    this.db
      .prepare("UPDATE land_leases SET status = ?, rent_escrow_remaining_hearth = '0', ends_at_ms = ? WHERE id = ?")
      .run(nextStatus, now, lease.id);

    return {
      sprinklersReturned,
      ripeAutoSplitCount,
      unripeSeedRefundCoins,
      fixedRentRefundedHearth,
      fixedRentEarnedHearth,
    };
  }

  getManagerDashboard(ownerAccountId: string) {
    const leases = this.db
      .prepare(
        `SELECT l.*, f.biome_id, f.tier, a.primary_wallet_pubkey as owner_wallet,
                ra.primary_wallet_pubkey as renter_wallet,
                rrep.renter_activity_7d_pct
         FROM land_leases l
         JOIN farms f ON f.id = l.farm_id
         JOIN accounts a ON a.id = l.owner_account_id
         LEFT JOIN accounts ra ON ra.id = l.renter_account_id
         LEFT JOIN rental_reputation rrep ON rrep.account_id = l.renter_account_id
         WHERE l.owner_account_id = ? OR l.renter_account_id = ? OR l.invited_account_id = ?
         ORDER BY l.created_at_utc DESC`
      )
      .all(ownerAccountId, ownerAccountId, ownerAccountId) as any[];
    const ownedLands = this.db
      .prepare("SELECT * FROM land_nfts WHERE owner_account_id = ?")
      .all(ownerAccountId);
    return { ownedLands, leases: leases.map(this.mapLeaseRow) };
  }

  private getLeaseById(leaseId: string): LandLeaseDTO | null {
    const row = this.db
      .prepare(
        `SELECT l.*, f.biome_id, f.tier, a.primary_wallet_pubkey as owner_wallet,
                ra.primary_wallet_pubkey as renter_wallet,
                rep.owner_completed_leases, rep.owner_early_recalls,
                rrep.renter_activity_7d_pct
         FROM land_leases l
         JOIN farms f ON f.id = l.farm_id
         JOIN accounts a ON a.id = l.owner_account_id
         LEFT JOIN accounts ra ON ra.id = l.renter_account_id
         LEFT JOIN rental_reputation rep ON rep.account_id = l.owner_account_id
         LEFT JOIN rental_reputation rrep ON rrep.account_id = l.renter_account_id
         WHERE l.id = ?`
      )
      .get(leaseId) as any;
    return row ? this.mapLeaseRow(row) : null;
  }

  private mapLeaseRow = (r: any): LandLeaseDTO => ({
    id: r.id,
    farmId: r.farm_id,
    landNftMint: r.land_nft_mint,
    biomeId: r.biome_id,
    tier: Number(r.tier),
    ownerAccountId: r.owner_account_id,
    ownerWallet: r.owner_wallet || "",
    renterAccountId: r.renter_account_id || null,
    renterWallet: r.renter_wallet || null,
    visibility: r.visibility,
    inviteCode: r.invite_code || null,
    leaseType: r.lease_type,
    renterShareBps: Number(r.renter_share_bps),
    fixedRentHearth: r.fixed_rent_hearth || "0",
    rentEscrowRemainingHearth: r.rent_escrow_remaining_hearth || "0",
    durationHours: r.duration_hours ?? null,
    minRenterActivityPct: Number(r.min_renter_activity_pct || 0),
    afkThresholdHours: Number(r.afk_threshold_hours || 24),
    lastRenterActionUtc: r.last_renter_action_ms ? new Date(r.last_renter_action_ms).toISOString() : null,
    windDownEndsUtc: r.wind_down_ends_ms ? new Date(r.wind_down_ends_ms).toISOString() : null,
    status: r.status,
    startsAtUtc: r.starts_at_ms ? new Date(r.starts_at_ms).toISOString() : null,
    endsAtUtc: r.ends_at_ms ? new Date(r.ends_at_ms).toISOString() : null,
    ownerCompletedLeases: r.owner_completed_leases ?? 0,
    ownerEarlyRecalls: r.owner_early_recalls ?? 0,
    renterActivity7dPct: r.renter_activity_7d_pct ?? 100,
  });

  // --- Mailbox, Land Upgrades & Soil Attunement ---
  claimMailbox(accountId: string) {
    return this.runTx(() => {
      const rows = this.db
        .prepare("SELECT * FROM mailbox_items WHERE account_id = ? AND claimed = 0")
        .all(accountId) as any[];
      let claimedItems = 0;
      let claimedCoins = 0;
      const now = this.nowMs();
      for (const r of rows) {
        if (r.item_id && r.qty > 0) {
          this.addItemRaw(accountId, r.item_id, Number(r.qty));
          claimedItems += Number(r.qty);
        }
        if (r.coins_amount && r.coins_amount > 0) {
          claimedCoins += Number(r.coins_amount);
        }
        this.db.prepare("UPDATE mailbox_items SET claimed = 1 WHERE id = ?").run(r.id);
      }
      if (claimedCoins > 0) {
        this.adjustBalanceRaw(
          crypto.randomUUID(),
          accountId,
          "COINS",
          BigInt(claimedCoins),
          "mailbox_claim",
          `mailbox:${accountId}:${now}:${crypto.randomBytes(4).toString("hex")}`,
          null
        );
      }
      return {
        claimedCount: rows.length,
        claimedItems,
        claimedCoins,
        inventory: this.getInventory(accountId),
        balances: this.getBalances(accountId),
      };
    });
  }

  upgradeLandTier(ownerAccountId: string, mintPubkey: string, idempotencyKey: string) {
    return this.runTx(() => {
      const land = this.db.prepare("SELECT * FROM land_nfts WHERE mint_pubkey = ?").get(mintPubkey) as any;
      if (!land) throw new HttpError(404, "LAND_NOT_FOUND", "Land NFT not found.");
      if (land.owner_account_id !== ownerAccountId) {
        throw new HttpError(403, "OWNER_ONLY", "Only the Land NFT owner can upgrade this estate.");
      }
      const nextTier = Number(land.tier) + 1;
      const cost = LAND_TIER_UPGRADE_COST_HEARTH[nextTier];
      if (!cost) throw new HttpError(400, "MAX_LAND_TIER", "Land NFT is already at Tier 5.");

      // 70% Burn / 30% Reward Pool sink routing (matching EconomySim/simulate_economy.py)
      const toBurn = (cost * 70n) / 100n;
      const toPool = cost - toBurn;
      const txId = crypto.randomUUID();
      this.adjustBalanceRaw(txId, ownerAccountId, "HEARTH", -cost, "land_upgrade", `${idempotencyKey}:debit`, mintPubkey);
      this.adjustBalanceRaw(txId, "sys:burn", "HEARTH", toBurn, "land_upgrade_burn", `${idempotencyKey}:burn`, mintPubkey);
      this.adjustBalanceRaw(txId, "sys:reward_pool", "HEARTH", toPool, "land_upgrade_pool", `${idempotencyKey}:pool`, mintPubkey);

      this.db.prepare("UPDATE land_nfts SET tier = ? WHERE mint_pubkey = ?").run(nextTier, mintPubkey);
      this.db.prepare("UPDATE farms SET tier = ? WHERE land_nft_mint = ?").run(nextTier, mintPubkey);
      return { upgraded: true, mintPubkey, tier: nextTier, costHearth: cost.toString(), balances: this.getBalances(ownerAccountId) };
    });
  }

  attuneLand(ownerAccountId: string, mintPubkey: string, weeks: number, idempotencyKey: string) {
    return this.runTx(() => {
      const land = this.db.prepare("SELECT * FROM land_nfts WHERE mint_pubkey = ?").get(mintPubkey) as any;
      if (!land) throw new HttpError(404, "LAND_NOT_FOUND", "Land NFT not found.");
      if (land.owner_account_id !== ownerAccountId) {
        throw new HttpError(403, "OWNER_ONLY", "Only the Land NFT owner can attune this estate.");
      }
      const cost = LAND_ATTUNEMENT_WEEK_HEARTH * BigInt(weeks);
      const toBurn = cost / 2n;
      const toPool = cost - toBurn;
      const txId = crypto.randomUUID();
      this.adjustBalanceRaw(txId, ownerAccountId, "HEARTH", -cost, "soil_attunement", `${idempotencyKey}:debit`, mintPubkey);
      this.adjustBalanceRaw(txId, "sys:burn", "HEARTH", toBurn, "soil_attunement_burn", `${idempotencyKey}:burn`, mintPubkey);
      this.adjustBalanceRaw(txId, "sys:reward_pool", "HEARTH", toPool, "soil_attunement_pool", `${idempotencyKey}:pool`, mintPubkey);

      const base = Math.max(this.nowMs(), Number(land.attuned_until_ms || 0));
      const nextUntil = base + weeks * 7 * 24 * HOUR_MS;
      this.db.prepare("UPDATE land_nfts SET attuned_until_ms = ? WHERE mint_pubkey = ?").run(nextUntil, mintPubkey);
      return { attuned: true, mintPubkey, attunedUntilUtc: new Date(nextUntil).toISOString(), balances: this.getBalances(ownerAccountId) };
    });
  }

  // --- Solana Bridge: Deposit, Ed25519 Voucher & Safe Refund ---
  listUserVouchers(accountId: string) {
    const rows = this.db
      .prepare(
        `SELECT nonce, recipient_pubkey, amount_hearth, message_hex, signature_hex, expiry_unix, refund_eligible_after_unix, status, claim_tx_signature, created_at_utc
         FROM withdrawal_vouchers WHERE account_id = ? ORDER BY nonce DESC LIMIT 25`
      )
      .all(accountId) as any[];
    return rows.map((r) => ({
      nonce: Number(r.nonce),
      recipientPubkey: r.recipient_pubkey,
      amountBaseUnits: r.amount_hearth,
      messageHex: r.message_hex,
      ed25519SignatureHex: r.signature_hex,
      expiryUnix: Number(r.expiry_unix),
      refundEligibleAfterUnix: Number(r.refund_eligible_after_unix),
      status: r.status,
      claimTxSignature: r.claim_tx_signature || null,
      createdAtUtc: r.created_at_utc,
    }));
  }

  issueWithdrawVoucher(accountId: string, recipientPubkey: string, amountBaseUnits: bigint, idempotencyKey: string) {
    return this.runTx(() => {
      if (amountBaseUnits <= 0n) throw new HttpError(400, "INVALID_AMOUNT", "Amount must be positive.");
      if (amountBaseUnits > this.config.maxClaimPerTxBase) {
        throw new HttpError(429, "EXCEEDS_MAX_TX", "Exceeds max claim per transaction.");
      }

      const existing = this.db
        .prepare("SELECT * FROM ledger_entries WHERE idempotency_key = ?")
        .get(`${idempotencyKey}:withdraw_lock`) as any;
      if (existing) {
        const voucher = this.db
          .prepare("SELECT * FROM withdrawal_vouchers WHERE nonce = ?")
          .get(Number(existing.reference_id)) as any;
        return voucher;
      }

      const acc = this.db.prepare("SELECT withdraw_eligible FROM accounts WHERE id = ?").get(accountId) as any;
      if (!acc?.withdraw_eligible) {
        throw new HttpError(403, "WITHDRAW_GATED", "Account has not cleared withdrawal eligibility yet.");
      }

      // Enforce per-account rolling 24-hour withdrawal cap
      const sinceIso = new Date(this.nowMs() - 24 * HOUR_MS).toISOString();
      const recentRows = this.db
        .prepare(
          "SELECT amount_hearth FROM withdrawal_vouchers WHERE account_id = ? AND status IN ('issued', 'claimed') AND created_at_utc >= ?"
        )
        .all(accountId, sinceIso) as Array<{ amount_hearth: string }>;
      let used24h = 0n;
      for (const r of recentRows) used24h += BigInt(r.amount_hearth || "0");
      if (used24h + amountBaseUnits > this.config.dailyWithdrawCapBase) {
        throw new HttpError(429, "WITHDRAW_CAP_EXCEEDED", "Daily withdrawal cap exceeded. Try again tomorrow.");
      }

      const expiryUnix = BigInt(Math.floor(this.nowMs() / 1000) + this.config.voucherTtlSeconds);
      const refundEligibleAfter = expiryUnix + 300n; // +5 minutes safety buffer

      // Atomic lock + debit
      this.lockBalanceRaw(accountId, "HEARTH", amountBaseUnits);
      const placeholder = this.db
        .prepare(
          "INSERT INTO withdrawal_vouchers (account_id, recipient_pubkey, amount_hearth, message_hex, signature_hex, expiry_unix, refund_eligible_after_unix, status, created_at_utc) VALUES (?, ?, ?, '', '', ?, ?, 'issued', ?)"
        )
        .run(
          accountId,
          recipientPubkey,
          amountBaseUnits.toString(),
          Number(expiryUnix),
          Number(refundEligibleAfter),
          new Date(this.nowMs()).toISOString()
        );
      const nonce = BigInt(placeholder.lastInsertRowid);
      const signed = this.solana.signClaimVoucher({
        recipientPubkey,
        amountBaseUnits,
        nonce,
        expiryUnix,
        accountId,
      });

      this.db
        .prepare("UPDATE withdrawal_vouchers SET message_hex = ?, signature_hex = ? WHERE nonce = ?")
        .run(signed.messageHex, signed.signatureHex, Number(nonce));

      this.db
        .prepare(
          "INSERT INTO ledger_entries (tx_group_id, account_id, currency, delta, balance_after, reason, reference_id, idempotency_key, created_at_utc) VALUES (?, ?, 'HEARTH', ?, ?, 'withdraw_lock', ?, ?, ?)"
        )
        .run(
          crypto.randomUUID(),
          accountId,
          (-amountBaseUnits).toString(),
          this.getBalances(accountId).hearthAvailable,
          String(nonce),
          `${idempotencyKey}:withdraw_lock`,
          new Date(this.nowMs()).toISOString()
        );

      return {
        nonce: Number(nonce),
        recipientPubkey,
        amountBaseUnits: amountBaseUnits.toString(),
        expiryUnix: Number(expiryUnix),
        refundEligibleAfterUnix: Number(refundEligibleAfter),
        signerPubkey: signed.signerPubkey,
        accountIdHashHex: signed.accountIdHashHex,
        messageHex: signed.messageHex,
        ed25519SignatureHex: signed.signatureHex,
      };
    });
  }

  async refundExpiredVoucher(requesterAccountId: string, nonce: number) {
    const v = this.db.prepare("SELECT * FROM withdrawal_vouchers WHERE nonce = ?").get(nonce) as any;
    if (!v) throw new HttpError(404, "VOUCHER_NOT_FOUND", "Voucher not found.");
    if (v.account_id !== requesterAccountId) {
      throw new HttpError(403, "FORBIDDEN", "Cannot refund another account's withdrawal voucher.");
    }
    if (v.status !== "issued") throw new HttpError(409, "VOUCHER_NOT_ISSUED", `Voucher status is ${v.status}.`);

    const nowSec = Math.floor(this.nowMs() / 1000);
    if (nowSec < Number(v.refund_eligible_after_unix)) {
      throw new HttpError(
        409,
        "REFUND_SAFETY_WINDOW_ACTIVE",
        "Must wait until expiry_utc + 5 minutes before checking on-chain ClaimNonce for refund."
      );
    }

    let existsOnChain: boolean;
    try {
      existsOnChain = await this.solana.claimNonceExists(BigInt(nonce));
    } catch {
      throw new HttpError(
        503,
        "RPC_UNAVAILABLE",
        "Could not verify ClaimNonce PDA on Solana RPC (fail-closed to prevent double-spend). Retry shortly."
      );
    }
    if (existsOnChain) {
      this.db.prepare("UPDATE withdrawal_vouchers SET status = 'claimed' WHERE nonce = ?").run(nonce);
      throw new HttpError(409, "ALREADY_CLAIMED_ONCHAIN", "ClaimNonce PDA exists on-chain; refund blocked.");
    }

    return this.runTx(() => {
      const fresh = this.db.prepare("SELECT status, account_id, amount_hearth FROM withdrawal_vouchers WHERE nonce = ?").get(nonce) as any;
      if (fresh.status !== "issued") throw new HttpError(409, "ALREADY_RESOLVED", "Already resolved.");
      this.unlockBalanceRaw(fresh.account_id, "HEARTH", BigInt(fresh.amount_hearth), true);
      this.db.prepare("UPDATE withdrawal_vouchers SET status = 'refunded' WHERE nonce = ?").run(nonce);
      return { refunded: true, nonce, balances: this.getBalances(fresh.account_id) };
    });
  }

  reconcileVerifiedClaim(eventId: string, txSignature: string, nonce: number) {
    return this.runTx(() => {
      const seen = this.db.prepare("SELECT event_id FROM webhook_events WHERE event_id = ?").get(eventId);
      if (seen) return { duplicate: true };
      const v = this.db.prepare("SELECT * FROM withdrawal_vouchers WHERE nonce = ?").get(nonce) as any;
      if (!v) throw new HttpError(404, "VOUCHER_NOT_FOUND", "Voucher nonce not found.");
      if (v.status === "issued") {
        this.unlockBalanceRaw(v.account_id, "HEARTH", BigInt(v.amount_hearth), false);
        this.db
          .prepare("UPDATE withdrawal_vouchers SET status = 'claimed', claim_tx_signature = ? WHERE nonce = ?")
          .run(txSignature, nonce);
      }
      this.db
        .prepare("INSERT INTO webhook_events (event_id, event_type, tx_signature, processed_at_utc) VALUES (?, 'claim', ?, ?)")
        .run(eventId, txSignature, new Date(this.nowMs()).toISOString());
      return { duplicate: false, nonce, accountId: v.account_id };
    });
  }

  reconcileLandTransfer(eventId: string, txSignature: string, mintPubkey: string, newOwnerWallet: string) {
    return this.runTx(() => {
      const seen = this.db.prepare("SELECT event_id FROM webhook_events WHERE event_id = ?").get(eventId);
      if (seen) return { duplicate: true };
      const land = this.db.prepare("SELECT * FROM land_nfts WHERE mint_pubkey = ?").get(mintPubkey) as any;
      if (!land) throw new HttpError(404, "LAND_NOT_FOUND", "Land NFT not found.");
      const nextOwner = this.getOrCreateAccountByWalletRaw(newOwnerWallet);
      const cooldownUntil = this.nowMs() + 24 * HOUR_MS;
      this.db
        .prepare("UPDATE land_nfts SET owner_wallet = ?, owner_account_id = ?, transfer_cooldown_until_ms = ? WHERE mint_pubkey = ?")
        .run(newOwnerWallet, nextOwner.id, cooldownUntil, mintPubkey);
      this.db
        .prepare("UPDATE farms SET owner_account_id = ? WHERE land_nft_mint = ?")
        .run(nextOwner.id, mintPubkey);
      this.db
        .prepare("INSERT INTO webhook_events (event_id, event_type, tx_signature, processed_at_utc) VALUES (?, 'land_transfer', ?, ?)")
        .run(eventId, txSignature || eventId, new Date(this.nowMs()).toISOString());
      return { duplicate: false, mintPubkey, newOwnerAccountId: nextOwner.id };
    });
  }

  creditVerifiedDeposit(eventId: string, txSignature: string, senderWallet: string, amountBaseUnits: bigint) {
    return this.runTx(() => {
      const seen = this.db.prepare("SELECT event_id FROM webhook_events WHERE event_id = ?").get(eventId);
      if (seen) return { duplicate: true };
      const acc = this.getOrCreateAccountByWalletRaw(senderWallet);
      this.adjustBalanceRaw(
        crypto.randomUUID(),
        acc.id,
        "HEARTH",
        amountBaseUnits,
        "deposit",
        `deposit:${txSignature}`,
        txSignature
      );
      this.db
        .prepare("INSERT INTO webhook_events (event_id, event_type, tx_signature, processed_at_utc) VALUES (?, 'deposit', ?, ?)")
        .run(eventId, txSignature, new Date(this.nowMs()).toISOString());
      return { duplicate: false, creditedAccountId: acc.id, amountBaseUnits: amountBaseUnits.toString() };
    });
  }

  claimSeasonReward(accountId: string, weekIndex: number) {
    return this.runTx(() => {
      const ws = weeklyState(this.nowMs(), this.config.worldEpochUtcMs);
      if (!Number.isInteger(weekIndex) || weekIndex >= ws.weekIndex) {
        throw new HttpError(400, "SEASON_NOT_FINALIZED", "Can only claim rewards after a season week closes (Sunday 00:00 UTC).");
      }
      const acc = this.db.prepare("SELECT withdraw_eligible FROM accounts WHERE id = ?").get(accountId) as any;
      if (!acc?.withdraw_eligible) {
        throw new HttpError(403, "CLAIM_GATED", "Account is not eligible to claim seasonal $HEARTH payouts.");
      }
      const epoch = this.db.prepare("SELECT * FROM season_epochs WHERE week_index = ?").get(weekIndex) as any;
      const my = this.db
        .prepare("SELECT * FROM season_points WHERE week_index = ? AND account_id = ?")
        .get(weekIndex, accountId) as any;
      if (!epoch || !my || Number(my.points || 0) <= 0) {
        throw new HttpError(404, "NO_SEASON_POINTS", "No claimable points recorded for that season week.");
      }
      if (BigInt(my.claimed_hearth || "0") > 0n) {
        throw new HttpError(409, "ALREADY_CLAIMED", "Season reward already claimed for that week.");
      }
      const totalPts = BigInt(Math.max(1, Number(epoch.total_points || 1)));
      const myPts = BigInt(Number(my.points));
      const budget = BigInt(epoch.pool_budget_hearth || "150000000000");
      const payout = (budget * myPts) / totalPts;
      if (payout <= 0n) throw new HttpError(400, "ZERO_PAYOUT", "Calculated payout is zero.");

      this.adjustBalanceRaw(
        crypto.randomUUID(),
        accountId,
        "HEARTH",
        payout,
        "season_reward_claim",
        `season_claim:${weekIndex}:${accountId}`,
        String(weekIndex)
      );
      this.db
        .prepare("UPDATE season_points SET claimed_hearth = ? WHERE week_index = ? AND account_id = ?")
        .run(payout.toString(), weekIndex, accountId);

      return {
        claimed: true,
        weekIndex,
        payoutBaseUnits: payout.toString(),
        balances: this.getBalances(accountId),
      };
    });
  }

  getSeasonSummary(accountId: string) {
    const ws = weeklyState(this.nowMs(), this.config.worldEpochUtcMs);
    const epoch = this.db.prepare("SELECT * FROM season_epochs WHERE week_index = ?").get(ws.weekIndex) as any;
    const my = this.db
      .prepare("SELECT * FROM season_points WHERE week_index = ? AND account_id = ?")
      .get(ws.weekIndex, accountId) as any;
    const pastClaimable = this.db
      .prepare(
        `SELECT sp.week_index, sp.points, sp.claimed_hearth, se.pool_budget_hearth, se.total_points, se.season_index, se.year_number
         FROM season_points sp
         JOIN season_epochs se ON se.week_index = sp.week_index
         WHERE sp.account_id = ? AND sp.week_index < ? AND sp.points > 0
         ORDER BY sp.week_index DESC LIMIT 8`
      )
      .all(accountId, ws.weekIndex) as any[];
    return {
      weekIndex: ws.weekIndex,
      seasonName: ws.seasonName,
      year: ws.year,
      poolBudgetHearth: epoch?.pool_budget_hearth || "150000000000",
      totalPoints: Number(epoch?.total_points || 0),
      myPoints: {
        total: Number(my?.points || 0),
        harvest: Number(my?.harvest_points || 0),
        mining: Number(my?.mining_points || 0),
        quest: Number(my?.quest_points || 0),
        festival: Number(my?.festival_points || 0),
      },
      pastWeeks: pastClaimable.map((r) => {
        const total = BigInt(Math.max(1, Number(r.total_points || 1)));
        const est = (BigInt(r.pool_budget_hearth || "0") * BigInt(Number(r.points))) / total;
        return {
          weekIndex: Number(r.week_index),
          seasonIndex: Number(r.season_index),
          year: Number(r.year_number),
          points: Number(r.points),
          estimatedPayoutBaseUnits: est.toString(),
          claimedHearth: r.claimed_hearth || "0",
        };
      }),
    };
  }
}
