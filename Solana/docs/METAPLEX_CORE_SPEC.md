# Metaplex Core & Helius Sync Specification

Hearthroot uses **Metaplex Core** (`mpl-core`) for all on-chain NFTs so each Land Deed or Cosmetic occupies a single compact Solana account with native royalty enforcement and upgradable plugins.

---

## 1. Collection: `Hearthroot Land Deeds`

* **Collection Plugins:**
  * `Royalties`: `500 bps` (5%) routed to the Squads Treasury / Reward Pool split.
  * `UpdateDelegate`: Backend authority keypair (allows Tier 1 → Tier 5 attribute updates when the owner pays in-game upgrades).
* **Asset `Attributes` Plugin Keys:**
  * `biome`: `"meadowcrest" | "suncoast" | "mistwood" | "ember_ridge" | "frostpeak" | "town_stall" | "town_mill" | "town_forge"`
  * `tier`: `"1".."5"`
  * `tillable_tiles`: integer string (e.g. `"48".."128"`)
  * `helper_slots`: `"1".."5"`
  * `building_slots`: `"1".."5"`
  * `soil_attuned`: `"true" | "false"`
* **Staking / Lockup Plugin (`FreezeDelegate`):**
  * When a player soft-stakes `$HEARTH` or activates any `land_leases` contract (either **Direct P2P Manager ↔ Scholar** or **Public Rental Marketplace**), `FreezeDelegate` prevents mid-lease secondary NFT transfers until the lease completes or goes through clean AFK/Zero-Theft Escrow termination.

---

## 2. Collection: `Hearthroot Cosmetics & Relics`

* **Cosmetics:** Farmhouse skins, Character Outfits (`Classic`, `Hearthroot`, `Autumn`, seasonal exclusives), Ancestral Tool skins, Hearth Spirit pets.
* **Mint-on-Export Relics:** Ultra-rare off-chain drops (`Golden Pumpkin`, `Diamond Ring`, `Perfect` Echo crops, Saturday Festival trophies) forged on demand when a player pays the `` `$HEARTH` `` export fee.
* **Royalties:** `500 bps` (5%).

---

## 3. Helius DAS & Transfer Webhook Rules

1. **Wallet Link Reconciliation:** Whenever a player links a Solana pubkey (`/v1/wallet/link`), the backend queries **Helius `getAssetsByOwner`** filtered by `LAND_COLLECTION_PUBKEY` and `COSMETIC_COLLECTION_PUBKEY` and upserts `land_nfts`.
2. **Real-Time Transfer Webhook (`/v1/webhooks/helius`):**
   * On any `NFT_SALE` or `TRANSFER` of a `Hearthroot Land Deeds` mint:
     1. Idempotency check against `webhook_events(event_id)` (finalized transactions only).
     2. Update `land_nfts.owner_wallet` and `owner_account_id`.
     3. Set `transfer_cooldown_until_utc = NOW() + 48 hours` so a transferred NFT cannot be used for "musical chairs" daily perk/withdrawal cycling across alt accounts.
     4. Revoke active `land_permissions` / resolve any pending `land_leases` on that `farm_id` and keep `weekly_season_points_used` bound to the NFT (`mint_pubkey`).
     5. **Bare-Soil Transfer & Safe Mailbox Escrow:** Land NFTs transfer **bare soil + permanent Tier 1–5 upgrades only** (preventing secondary-market "harvest bait-and-switch"). Any in-progress crops or removable player-placed sprinklers (`sprinkler-bronze`, `sprinkler-silver`, `sprinkler-gold`) are moved into `mailbox_items` for the **previous owner** (or split/refunded via Zero-Theft Escrow if leased) so nothing is silently destroyed.
