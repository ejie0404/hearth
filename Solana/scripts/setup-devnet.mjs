#!/usr/bin/env node
/**
 * Hearthroot Solana Devnet Setup & Mint Helper
 * Generates/reads a Devnet authority keypair + $HEARTH mint keypair, derives the VaultConfig
 * and VaultAuthority PDAs matching Solana/programs/hearthroot_vault/src/lib.rs, and prints
 * exact commands to deploy the Anchor program and mint Devnet $HEARTH.
 */
import fs from "node:fs";
import path from "node:path";
import { Keypair, PublicKey } from "@solana/web3.js";

const PROGRAM_ID = new PublicKey(process.env.VAULT_PROGRAM_ID || "J5UXpvXnBHzptRiyj6qsmXYTWQaHx6BmYW62zfE3wdQM");
const OUT_DIR = path.resolve(process.cwd(), "Solana", ".devnet");
fs.mkdirSync(OUT_DIR, { recursive: true });

function loadOrCreateKeypair(name) {
  const file = path.join(OUT_DIR, `${name}.json`);
  if (fs.existsSync(file)) {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    return { kp: Keypair.fromSecretKey(Uint8Array.from(raw)), file, created: false };
  }
  const kp = Keypair.generate();
  fs.writeFileSync(file, JSON.stringify(Array.from(kp.secretKey)));
  return { kp, file, created: true };
}

const mint = loadOrCreateKeypair("hearth-mint");
const [vaultConfigPda] = PublicKey.findProgramAddressSync(
  [Buffer.from("vault_config"), mint.kp.publicKey.toBuffer()],
  PROGRAM_ID
);
const [vaultAuthorityPda] = PublicKey.findProgramAddressSync(
  [Buffer.from("vault_authority"), vaultConfigPda.toBuffer()],
  PROGRAM_ID
);

console.log("=== Hearthroot Solana Devnet Configuration ===");
console.log(`Program ID         : ${PROGRAM_ID.toBase58()}`);
console.log(`$HEARTH Mint       : ${mint.kp.publicKey.toBase58()} (${mint.created ? "newly generated" : "existing"} -> ${mint.file})`);
console.log(`VaultConfig PDA    : ${vaultConfigPda.toBase58()}`);
console.log(`VaultAuthority PDA : ${vaultAuthorityPda.toBase58()}`);
console.log("\n=== Next Commands (run with Solana CLI + Anchor installed) ===");
console.log("solana config set --url devnet");
console.log("solana airdrop 2");
console.log(`spl-token create-token --decimals 6 ${mint.file}`);
console.log(`spl-token create-account ${mint.kp.publicKey.toBase58()}`);
console.log(`spl-token mint ${mint.kp.publicKey.toBase58()} 1000000000`);
console.log("cd Solana && anchor build && anchor deploy --provider.cluster devnet");
console.log("\n=== Paste into Backend/.env ===");
console.log(`SOLANA_CLUSTER=devnet`);
console.log(`HEARTH_MINT_PUBKEY=${mint.kp.publicKey.toBase58()}`);
console.log(`VAULT_PROGRAM_ID=${PROGRAM_ID.toBase58()}`);
console.log(`VAULT_CONFIG_PUBKEY=${vaultConfigPda.toBase58()}`);
