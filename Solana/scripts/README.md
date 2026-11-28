# Solana Devnet Setup Scripts

Run from the repository root after installing npm dependencies (`npm install`):

```bash
node Solana/scripts/setup-devnet.mjs
```

This deterministically derives the `VaultConfig` and `VaultAuthority` PDAs matching `hearthroot_vault` and outputs the exact `spl-token`, `anchor deploy`, and `.env` configuration needed for Devnet.
