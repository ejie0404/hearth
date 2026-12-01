import crypto from "node:crypto";
import path from "node:path";
import { PublicKey } from "@solana/web3.js";

export interface AppConfig {
  nodeEnv: string;
  port: number;
  host: string;
  corsOrigin: boolean | string | string[];
  allowDemoAuth: boolean;
  seedDemoAssetsOnSiws: boolean;
  rateLimitWindowMs: number;
  rateLimitMax: number;
  databaseUrl: string | null;
  sqlitePath: string;
  jwtSecret: string;
  worldEpochUtcMs: number;
  solanaCluster: string;
  solanaRpcUrl: string;
  hearthMintPubkey: string;
  vaultProgramId: string;
  vaultConfigPubkey: string;
  vaultTokenAccount: string;
  heliusWebhookSecret: string;
  voucherTtlSeconds: number;
  dailyWithdrawCapBase: bigint;
  maxClaimPerTxBase: bigint;
  kmsPrivateKey: crypto.KeyObject;
  kmsSignerPubkeyBytes: Uint8Array;
}

const DEFAULT_JWT_SECRET = "hearthroot-dev-jwt-secret-change-in-production";
const DEFAULT_KMS_SEED = "hearthroot-devnet-kms-signer-v1";
const DEFAULT_HELIUS_SECRET = "dev-helius-secret";

function deriveDevEd25519Pair(seedText: string) {
  const seed = crypto.createHash("sha256").update(seedText).digest();
  // PKCS8 DER wrapper for 32-byte Ed25519 private key (RFC 8410)
  const pkcs8Prefix = Buffer.from("302e020100300506032b657004220420", "hex");
  const privKey = crypto.createPrivateKey({
    key: Buffer.concat([pkcs8Prefix, seed]),
    format: "der",
    type: "pkcs8",
  });
  const spki = crypto.createPublicKey(privKey).export({ format: "der", type: "spki" });
  const pubRaw = new Uint8Array(spki.subarray(spki.length - 32));
  return { privKey, pubRaw };
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const nodeEnv = overrides.nodeEnv ?? process.env.NODE_ENV ?? "development";
  const isProd = nodeEnv === "production";

  const jwtSecret = overrides.jwtSecret ?? process.env.JWT_SECRET ?? DEFAULT_JWT_SECRET;
  const kmsSeed = process.env.KMS_DEV_SEED ?? DEFAULT_KMS_SEED;
  const heliusWebhookSecret =
    overrides.heliusWebhookSecret ?? process.env.HELIUS_WEBHOOK_SECRET ?? DEFAULT_HELIUS_SECRET;

  if (isProd) {
    if (jwtSecret === DEFAULT_JWT_SECRET || jwtSecret.length < 32) {
      throw new Error("Production startup blocked: JWT_SECRET must be set to a strong >=32-char secret.");
    }
    if (heliusWebhookSecret === DEFAULT_HELIUS_SECRET || heliusWebhookSecret.length < 24) {
      throw new Error("Production startup blocked: HELIUS_WEBHOOK_SECRET must be explicitly configured.");
    }
    if (kmsSeed === DEFAULT_KMS_SEED && !overrides.kmsPrivateKey) {
      throw new Error("Production startup blocked: KMS_DEV_SEED cannot use the devnet default in production.");
    }
  }

  const devKms = deriveDevEd25519Pair(kmsSeed);
  const worldEpochStr = process.env.WORLD_EPOCH_UTC || "2026-01-04T00:00:00Z";
  const worldEpochUtcMs = Date.parse(worldEpochStr);
  const defaultVaultProgramId = new PublicKey(
    crypto.createHash("sha256").update("hearthroot-vault-program-devnet-v1").digest()
  ).toBase58();

  const corsEnv = process.env.CORS_ORIGIN;
  const corsOrigin: boolean | string | string[] = corsEnv
    ? corsEnv.includes(",")
      ? corsEnv.split(",").map((s) => s.trim()).filter(Boolean)
      : corsEnv
    : isProd
    ? []
    : true;

  const allowDemoAuth =
    process.env.ALLOW_DEMO_AUTH !== undefined
      ? process.env.ALLOW_DEMO_AUTH === "true"
      : !isProd;

  const seedDemoAssetsOnSiws =
    process.env.SEED_DEMO_ASSETS !== undefined
      ? process.env.SEED_DEMO_ASSETS === "true"
      : !isProd;

  return {
    nodeEnv,
    port: Number(process.env.PORT || 8080),
    host: process.env.HOST || "0.0.0.0",
    corsOrigin,
    allowDemoAuth,
    seedDemoAssetsOnSiws,
    rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000),
    rateLimitMax: Number(process.env.RATE_LIMIT_MAX || (isProd ? 180 : 2000)),
    databaseUrl: process.env.DATABASE_URL || null,
    sqlitePath:
      process.env.SQLITE_PATH ||
      path.resolve(process.cwd(), "data", "hearthroot-dev.sqlite"),
    jwtSecret,
    worldEpochUtcMs: Number.isFinite(worldEpochUtcMs) ? worldEpochUtcMs : Date.UTC(2026, 0, 4, 0, 0, 0),
    solanaCluster: process.env.SOLANA_CLUSTER || "devnet",
    solanaRpcUrl: process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com",
    hearthMintPubkey: process.env.HEARTH_MINT_PUBKEY || "So11111111111111111111111111111111111111112",
    vaultProgramId: process.env.VAULT_PROGRAM_ID || defaultVaultProgramId,
    vaultConfigPubkey: process.env.VAULT_CONFIG_PUBKEY || "11111111111111111111111111111111",
    vaultTokenAccount: process.env.VAULT_TOKEN_ACCOUNT || "11111111111111111111111111111111",
    heliusWebhookSecret,
    voucherTtlSeconds: Number(process.env.VOUCHER_TTL_SECONDS || 600),
    dailyWithdrawCapBase: BigInt(process.env.DAILY_WITHDRAW_CAP_HEARTH || "25000") * 1_000_000n,
    maxClaimPerTxBase: BigInt(process.env.MAX_CLAIM_PER_TX_HEARTH || "10000") * 1_000_000n,
    kmsPrivateKey: devKms.privKey,
    kmsSignerPubkeyBytes: devKms.pubRaw,
    ...overrides,
  };
}
