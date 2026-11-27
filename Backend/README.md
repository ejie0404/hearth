# Hearthroot Shared Backend Scaffold

Authoritative backend specification and PostgreSQL schema serving **Hearthroot 2D (`MineralTown2D`)** as the browser Web3 MVP (and compatible with future Unity 3D `ServerSaveService` clients).

## Responsibilities

1. **Global Weekly Clock (`ServerWeeklyClock`):** Computes deterministic Sunday `00:00:00 UTC` seasons (`Spring -> Summer -> Autumn -> Winter`), 24-hour Monday Frost grace window, 90-minute cosmetic lighting cycle, and weekly weather schedules.
2. **Authoritative Gameplay State:** Validates farm tile tilling, planting, watering, compost, harvesting, Soil Memory (`last_crop_ids[3]`), Old Mine loot, animal collection, and Shipping Bin sales.
3. **Dual-Currency Double-Entry Ledger:** Separates off-chain `COINS` from in-game `` `$HEARTH` `` balances using immutable `ledger_entries` rows inside serializable/atomic transactions.
4. **Land NFT & Sharecropping Authority:** Syncs Solana **Metaplex Core** ownership via Helius DAS + webhooks, manages Tier 1–5 estate upgrades, and enforces `Farm Helper` sharecropping contracts (`50%–85%` helper split).
5. **Solana Vault Bridge:** Consumes finalized deposit webhooks and signs KMS-backed Ed25519 withdrawal vouchers for the `hearthroot_vault` Anchor program.

## Directory Layout

```text
Backend/
├── .env.example
├── README.md
├── docs/
│   └── API_CONTRACT.md
└── migrations/
    ├── 001_init_core.sql
    └── 002_seed_reference_data.sql
```

## Applying Migrations Locally (PostgreSQL 15+)

```bash
cp .env.example .env
createdb hearthroot
psql "$DATABASE_URL" -f migrations/001_init_core.sql
psql "$DATABASE_URL" -f migrations/002_seed_reference_data.sql
```
