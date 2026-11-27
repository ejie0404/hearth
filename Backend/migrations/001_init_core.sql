-- Hearthroot PostgreSQL Schema (Core Gameplay, Land NFTs, Ledger, P2P Market, Solana Bridge)
-- Requires PostgreSQL 15+

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Accounts & Optional Linked Solana Wallets
CREATE TABLE IF NOT EXISTS accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE,
    display_name TEXT NOT NULL,
    auth_provider TEXT NOT NULL DEFAULT 'email', -- 'email' | 'google' | 'discord' | 'privy' | 'guest'
    sybil_tier SMALLINT NOT NULL DEFAULT 0 CHECK (sybil_tier BETWEEN 0 AND 3),
    withdraw_eligible BOOLEAN NOT NULL DEFAULT FALSE,
    created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS linked_wallets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    pubkey TEXT NOT NULL UNIQUE,
    is_embedded BOOLEAN NOT NULL DEFAULT FALSE,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    verified_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_linked_wallets_account ON linked_wallets(account_id);

-- 2. Static Reference Definitions (Seeded in 002_seed_reference_data.sql)
CREATE TABLE IF NOT EXISTS biome_definitions (
    id TEXT PRIMARY KEY, -- 'wickstead_hollow' | 'meadowcrest' | 'suncoast' | 'mistwood' | 'ember_ridge' | 'frostpeak' | 'town_stall' | 'town_mill' | 'town_forge'
    name TEXT NOT NULL,
    is_onchain BOOLEAN NOT NULL DEFAULT TRUE,
    is_commercial BOOLEAN NOT NULL DEFAULT FALSE,
    genesis_supply INTEGER,
    base_tillable_tiles INTEGER NOT NULL,
    max_tillable_tiles INTEGER NOT NULL,
    base_helper_slots SMALLINT NOT NULL DEFAULT 0,
    max_helper_slots SMALLINT NOT NULL DEFAULT 0,
    offseason_capable BOOLEAN NOT NULL DEFAULT FALSE,
    affinity_json JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS crop_definitions (
    id TEXT PRIMARY KEY, -- matches MineralTown2D key ('turnip', 'potato', ...)
    name TEXT NOT NULL,
    seasons SMALLINT[] NOT NULL, -- 0=Spring, 1=Summer, 2=Autumn, 3=Winter
    seed_price_coins INTEGER NOT NULL CHECK (seed_price_coins >= 0),
    sell_price_coins INTEGER NOT NULL CHECK (sell_price_coins >= 0),
    growth_hours NUMERIC(6, 2) NOT NULL CHECK (growth_hours > 0),
    regrow_hours NUMERIC(6, 2),
    max_picks SMALLINT NOT NULL DEFAULT 1 CHECK (max_picks >= 1),
    base_season_points INTEGER NOT NULL DEFAULT 10
);

-- 3. On-Chain Land Deeds (Synced from Solana Metaplex Core via Helius DAS + Webhooks)
CREATE TABLE IF NOT EXISTS land_nfts (
    mint_pubkey TEXT PRIMARY KEY,
    biome_id TEXT NOT NULL REFERENCES biome_definitions(id),
    tier SMALLINT NOT NULL DEFAULT 1 CHECK (tier BETWEEN 1 AND 5),
    owner_wallet TEXT NOT NULL,
    owner_account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
    attuned_until_utc TIMESTAMPTZ,
    transfer_cooldown_until_utc TIMESTAMPTZ, -- 48h settling cooldown after on-chain transfer
    relist_cooldown_until_utc TIMESTAMPTZ, -- 0h after AFK reclaim; 24h after active early recall
    weekly_season_points_used BIGINT NOT NULL DEFAULT 0 CHECK (weekly_season_points_used >= 0), -- per-estate weekly cap
    locked_hearth BIGINT NOT NULL DEFAULT 0 CHECK (locked_hearth >= 0), -- base units (6 decimals)
    metadata_version INTEGER NOT NULL DEFAULT 1,
    last_synced_slot BIGINT NOT NULL DEFAULT 0,
    updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_land_nfts_owner_account ON land_nfts(owner_account_id);
CREATE INDEX IF NOT EXISTS idx_land_nfts_owner_wallet ON land_nfts(owner_wallet);

-- 4. Farms & Authoritative Grid Tiles
CREATE TABLE IF NOT EXISTS farms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
    land_nft_mint TEXT UNIQUE REFERENCES land_nfts(mint_pubkey) ON DELETE RESTRICT,
    biome_id TEXT NOT NULL REFERENCES biome_definitions(id),
    tier SMALLINT NOT NULL DEFAULT 1 CHECK (tier BETWEEN 1 AND 5),
    width SMALLINT NOT NULL DEFAULT 48,
    height SMALLINT NOT NULL DEFAULT 48,
    rested_utc_day INTEGER NOT NULL DEFAULT -1,
    rest_cooldown_until_utc TIMESTAMPTZ, -- prevents unlimited farmhouse rest stamina loops
    weekly_points_earned BIGINT NOT NULL DEFAULT 0 CHECK (weekly_points_earned >= 0),
    last_utc_day INTEGER NOT NULL DEFAULT 0,
    created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_farms_owner ON farms(owner_account_id);

CREATE TABLE IF NOT EXISTS farm_tiles (
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    grid_x SMALLINT NOT NULL,
    grid_y SMALLINT NOT NULL,
    tilled BOOLEAN NOT NULL DEFAULT FALSE,
    fertile BOOLEAN NOT NULL DEFAULT FALSE, -- compost applied for current planting
    sprinkler_id TEXT, -- NULL | 'sprinkler-bronze' | 'sprinkler-silver' | 'sprinkler-gold'
    placed_by_account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
    last_crop_ids TEXT[3] NOT NULL DEFAULT ARRAY[NULL, NULL, NULL]::TEXT[], -- Soil Memory ring
    crop_id TEXT REFERENCES crop_definitions(id),
    planted_at_utc TIMESTAMPTZ,
    last_tick_utc TIMESTAMPTZ,
    watered_until_utc TIMESTAMPTZ,
    ready_at_utc TIMESTAMPTZ,
    progress_ms BIGINT NOT NULL DEFAULT 0 CHECK (progress_ms >= 0),
    target_ms BIGINT NOT NULL DEFAULT 0 CHECK (target_ms >= 0),
    picks_left SMALLINT NOT NULL DEFAULT 0 CHECK (picks_left >= 0),
    planted_season SMALLINT,
    in_grace BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (farm_id, grid_x, grid_y)
);
CREATE INDEX IF NOT EXISTS idx_farm_tiles_active_crops ON farm_tiles(farm_id) WHERE crop_id IS NOT NULL;

-- 5. Social Land Permissions, Dual Land Rentals (Direct P2P & Public) & Trust Scores
CREATE TABLE IF NOT EXISTS land_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    guest_account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('visitor', 'friend', 'co_owner')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
    created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (farm_id, guest_account_id)
);

CREATE TABLE IF NOT EXISTS land_leases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    land_nft_mint TEXT NOT NULL REFERENCES land_nfts(mint_pubkey) ON DELETE RESTRICT,
    owner_account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    renter_account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
    invited_account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
    visibility TEXT NOT NULL CHECK (visibility IN ('direct_p2p', 'public')),
    invite_code TEXT UNIQUE,
    lease_type TEXT NOT NULL CHECK (lease_type IN ('profit_share', 'fixed_rent')),
    renter_share_bps SMALLINT NOT NULL CHECK (renter_share_bps BETWEEN 0 AND 10000), -- owner sets any % split freely
    fixed_rent_hearth BIGINT NOT NULL DEFAULT 0 CHECK (fixed_rent_hearth >= 0),
    rent_escrow_remaining_hearth BIGINT NOT NULL DEFAULT 0 CHECK (rent_escrow_remaining_hearth >= 0),
    duration_hours INTEGER CHECK (duration_hours IS NULL OR duration_hours > 0), -- NULL allowed for open-ended P2P scholar contracts
    min_renter_activity_pct SMALLINT NOT NULL DEFAULT 0 CHECK (min_renter_activity_pct BETWEEN 0 AND 100),
    afk_threshold_hours SMALLINT NOT NULL DEFAULT 24 CHECK (afk_threshold_hours BETWEEN 24 AND 72),
    last_renter_action_utc TIMESTAMPTZ,
    recall_requested_at_utc TIMESTAMPTZ,
    wind_down_ends_utc TIMESTAMPTZ,
    relist_cooldown_until_utc TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'open' CHECK (
        status IN ('open', 'active', 'recalling', 'completed', 'terminated_afk', 'terminated_early', 'cancelled')
    ),
    starts_at_utc TIMESTAMPTZ,
    ends_at_utc TIMESTAMPTZ,
    created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_land_leases_one_live_per_nft
    ON land_leases(land_nft_mint)
    WHERE status IN ('active', 'recalling');
CREATE INDEX IF NOT EXISTS idx_land_leases_public_board
    ON land_leases(visibility, status, renter_share_bps DESC)
    WHERE visibility = 'public' AND status = 'open';
CREATE INDEX IF NOT EXISTS idx_land_leases_owner ON land_leases(owner_account_id, status);
CREATE INDEX IF NOT EXISTS idx_land_leases_renter ON land_leases(renter_account_id, status);

CREATE TABLE IF NOT EXISTS rental_reputation (
    account_id UUID PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    owner_completed_leases INTEGER NOT NULL DEFAULT 0 CHECK (owner_completed_leases >= 0),
    owner_early_recalls INTEGER NOT NULL DEFAULT 0 CHECK (owner_early_recalls >= 0),
    renter_completed_leases INTEGER NOT NULL DEFAULT 0 CHECK (renter_completed_leases >= 0),
    renter_afk_terminations INTEGER NOT NULL DEFAULT 0 CHECK (renter_afk_terminations >= 0),
    renter_activity_7d_pct SMALLINT NOT NULL DEFAULT 100 CHECK (renter_activity_7d_pct BETWEEN 0 AND 100),
    updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Server-Authoritative Inventory & Safe Transfer Mailbox Escrow
CREATE TABLE IF NOT EXISTS inventory_stacks (
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    container TEXT NOT NULL DEFAULT 'bag', -- 'bag' | 'seeds' | 'shipping_bin'
    slot_idx SMALLINT NOT NULL,
    item_id TEXT NOT NULL,
    qty INTEGER NOT NULL CHECK (qty > 0),
    quality SMALLINT NOT NULL DEFAULT 0 CHECK (quality BETWEEN 0 AND 4),
    metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    PRIMARY KEY (account_id, container, slot_idx)
);

CREATE TABLE IF NOT EXISTS mailbox_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    reason TEXT NOT NULL, -- 'land_transfer_escrow' | 'grace_auto_ship' | 'season_reward'
    item_id TEXT,
    qty INTEGER NOT NULL DEFAULT 1 CHECK (qty > 0),
    coins_amount BIGINT NOT NULL DEFAULT 0 CHECK (coins_amount >= 0),
    claimed_at_utc TIMESTAMPTZ,
    created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mailbox_unclaimed ON mailbox_items(account_id) WHERE claimed_at_utc IS NULL;

-- 7. Double-Entry Ledger (COINS off-chain + HEARTH base units)
CREATE TABLE IF NOT EXISTS account_balances (
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    currency TEXT NOT NULL CHECK (currency IN ('COINS', 'HEARTH')),
    available BIGINT NOT NULL DEFAULT 0 CHECK (available >= 0),
    locked BIGINT NOT NULL DEFAULT 0 CHECK (locked >= 0),
    updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (account_id, currency)
);

CREATE TABLE IF NOT EXISTS ledger_entries (
    id BIGSERIAL PRIMARY KEY,
    tx_group_id UUID NOT NULL,
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    currency TEXT NOT NULL CHECK (currency IN ('COINS', 'HEARTH')),
    delta BIGINT NOT NULL CHECK (delta <> 0),
    balance_after BIGINT NOT NULL CHECK (balance_after >= 0),
    reason TEXT NOT NULL, -- 'deposit' | 'withdraw_lock' | 'withdraw_refund' | 'market_buy' | 'market_sell' | 'market_fee' | 'land_upgrade' | 'soil_attunement' | 'season_reward' | 'shipping_bin'
    reference_id TEXT,
    idempotency_key TEXT NOT NULL UNIQUE,
    created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ledger_account_time ON ledger_entries(account_id, created_at_utc DESC);

-- 8. P2P Marketplace Orderbook (Escrowed & Anonymously Auto-Matched in PostgreSQL)
CREATE TABLE IF NOT EXISTS market_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seller_account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    item_id TEXT NOT NULL,
    quality SMALLINT NOT NULL DEFAULT 0,
    qty_total INTEGER NOT NULL CHECK (qty_total > 0),
    qty_remaining INTEGER NOT NULL CHECK (qty_remaining >= 0 AND qty_remaining <= qty_total),
    unit_price_hearth BIGINT NOT NULL CHECK (unit_price_hearth > 0),
    matched_anonymously BOOLEAN NOT NULL DEFAULT TRUE,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'filled', 'cancelled')),
    created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_market_orders_fifo_match
    ON market_orders(item_id, quality, unit_price_hearth ASC, created_at_utc ASC)
    WHERE status = 'open';

CREATE TABLE IF NOT EXISTS market_trades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES market_orders(id) ON DELETE RESTRICT,
    buyer_account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    seller_account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    qty INTEGER NOT NULL CHECK (qty > 0),
    gross_hearth BIGINT NOT NULL CHECK (gross_hearth > 0),
    fee_hearth BIGINT NOT NULL CHECK (fee_hearth >= 0), -- 4% total (50% pool / 25% burn / 25% treasury)
    created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Solana Ed25519 Withdrawal Vouchers & Helius Webhook Idempotency
CREATE TABLE IF NOT EXISTS withdrawal_vouchers (
    nonce BIGSERIAL PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    recipient_pubkey TEXT NOT NULL,
    amount_hearth BIGINT NOT NULL CHECK (amount_hearth > 0),
    signature_hex TEXT NOT NULL,
    expiry_utc TIMESTAMPTZ NOT NULL,
    refund_eligible_after_utc TIMESTAMPTZ NOT NULL, -- must be >= expiry_utc + 5 minutes + RPC ClaimNonce check
    onchain_nonce_checked_at_utc TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'claimed', 'expired', 'refunded')),
    claim_tx_signature TEXT UNIQUE,
    created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (refund_eligible_after_utc >= expiry_utc + INTERVAL '5 minutes')
);
CREATE INDEX IF NOT EXISTS idx_vouchers_account ON withdrawal_vouchers(account_id, created_at_utc DESC);

CREATE TABLE IF NOT EXISTS webhook_events (
    event_id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    slot BIGINT NOT NULL,
    tx_signature TEXT,
    payload_json JSONB NOT NULL,
    processed_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Closed-Loop Weekly & 4-Week Year-End Seasonal Reward Pools
CREATE TABLE IF NOT EXISTS season_epochs (
    week_index INTEGER PRIMARY KEY,
    season_index SMALLINT NOT NULL CHECK (season_index BETWEEN 0 AND 3),
    year_number INTEGER NOT NULL CHECK (year_number >= 1),
    is_year_end BOOLEAN NOT NULL DEFAULT FALSE,
    pool_budget_hearth BIGINT NOT NULL CHECK (pool_budget_hearth >= 0),
    total_points BIGINT NOT NULL DEFAULT 0 CHECK (total_points >= 0),
    finalized_at_utc TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS season_points (
    week_index INTEGER NOT NULL REFERENCES season_epochs(week_index) ON DELETE CASCADE,
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    harvest_points BIGINT NOT NULL DEFAULT 0 CHECK (harvest_points >= 0),
    mining_points BIGINT NOT NULL DEFAULT 0 CHECK (mining_points >= 0),
    quest_points BIGINT NOT NULL DEFAULT 0 CHECK (quest_points >= 0),
    festival_points BIGINT NOT NULL DEFAULT 0 CHECK (festival_points >= 0),
    points BIGINT NOT NULL DEFAULT 0 CHECK (points >= 0),
    claimed_hearth BIGINT NOT NULL DEFAULT 0 CHECK (claimed_hearth >= 0),
    PRIMARY KEY (week_index, account_id)
);
