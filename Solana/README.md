# Hearthroot Solana Programs & Metaplex Core Spec

Anchor workspace and on-chain specifications for Hearthroot's Land-first Solana integration (`Devnet` → `Mainnet-beta`).

## Contents

```text
Solana/
├── Anchor.toml
├── README.md
├── docs/
│   └── METAPLEX_CORE_SPEC.md
└── programs/
    └── hearthroot_vault/
        ├── Cargo.toml
        └── src/
            └── lib.rs
```

## Build & Test (Anchor 0.30.x + Solana CLI 1.18+)

```bash
cd Solana
anchor keys list
anchor build
anchor test
```

## Production Security Checklist

1. **Fixed Supply SPL Token (`` `$HEARTH` ``):** Mint `1,000,000,000` tokens (6 decimals) to the **Squads Multisig** treasury, then permanently **revoke mint authority** (`spl-token authorize <MINT> mint --disable`).
2. **Squads Multisig Admin:** Set `VaultConfig.admin` to the Squads Multisig address—never a single developer keypair.
3. **Operational Liquidity Cap:** Hold only 48–72 hours of expected payout liquidity in `vault_token_account`; keep long-term reserves in Squads.
4. **KMS Ed25519 Voucher Signer:** Store `signer_pubkey`'s private key in cloud KMS/HSM; rotate via `update_config`.
5. **Continuous Reconciliation:** Backend worker asserts `onchain_vault_balance >= sum(claimable_user_balances)` every 60 seconds and triggers `set_paused(true)` on any anomaly.
