/**
 * Canonical 152-byte Ed25519 claim message matching Solana/programs/hearthroot_vault/src/lib.rs:
 *   program_id (32) + vault_config (32) + recipient (32)
 *   + amount (8 LE u64) + nonce (8 LE u64) + expiry_unix (8 LE i64) + account_id_hash (32)
 */
export const CLAIM_MESSAGE_LEN = 152;
export const HEARTH_DECIMALS = 6;
export const HEARTH_BASE_UNIT = 1_000_000n;
export const DEFAULT_VAULT_PROGRAM_ID = "J5UXpvXnBHzptRiyj6qsmXYTWQaHx6BmYW62zfE3wdQM";

// Anchor instruction discriminators = sha256("global:<ix_name>")[0..8]
export const ANCHOR_CLAIM_DISCRIMINATOR = new Uint8Array([62, 198, 214, 193, 213, 159, 108, 210]);
export const ANCHOR_DEPOSIT_DISCRIMINATOR = new Uint8Array([242, 35, 198, 137, 82, 225, 242, 182]);

export interface ClaimMessageInput {
  programIdBytes: Uint8Array;
  vaultConfigBytes: Uint8Array;
  recipientBytes: Uint8Array;
  amount: bigint;
  nonce: bigint;
  expiryUnix: bigint;
  accountIdHashBytes: Uint8Array;
}

export function buildClaimMessageBytes(input: ClaimMessageInput): Uint8Array {
  if (input.programIdBytes.length !== 32) throw new Error("programIdBytes must be 32 bytes");
  if (input.vaultConfigBytes.length !== 32) throw new Error("vaultConfigBytes must be 32 bytes");
  if (input.recipientBytes.length !== 32) throw new Error("recipientBytes must be 32 bytes");
  if (input.accountIdHashBytes.length !== 32) throw new Error("accountIdHashBytes must be 32 bytes");

  const out = new Uint8Array(CLAIM_MESSAGE_LEN);
  const view = new DataView(out.buffer);
  out.set(input.programIdBytes, 0);
  out.set(input.vaultConfigBytes, 32);
  out.set(input.recipientBytes, 64);
  view.setBigUint64(96, input.amount, true);
  view.setBigUint64(104, input.nonce, true);
  view.setBigInt64(112, input.expiryUnix, true);
  out.set(input.accountIdHashBytes, 120);
  return out;
}

/** Encodes Anchor `claim(amount: u64, nonce: u64, expiry_unix: i64, account_id_hash: [u8; 32])` instruction data. */
export function encodeVaultClaimIxData(params: {
  amount: bigint;
  nonce: bigint;
  expiryUnix: bigint;
  accountIdHashBytes: Uint8Array;
}): Uint8Array {
  if (params.accountIdHashBytes.length !== 32) throw new Error("accountIdHashBytes must be 32 bytes");
  const out = new Uint8Array(8 + 8 + 8 + 8 + 32);
  const view = new DataView(out.buffer);
  out.set(ANCHOR_CLAIM_DISCRIMINATOR, 0);
  view.setBigUint64(8, params.amount, true);
  view.setBigUint64(16, params.nonce, true);
  view.setBigInt64(24, params.expiryUnix, true);
  out.set(params.accountIdHashBytes, 32);
  return out;
}

/** Encodes Anchor `deposit(amount: u64, account_id_hash: [u8; 32])` instruction data. */
export function encodeVaultDepositIxData(params: {
  amount: bigint;
  accountIdHashBytes: Uint8Array;
}): Uint8Array {
  if (params.accountIdHashBytes.length !== 32) throw new Error("accountIdHashBytes must be 32 bytes");
  const out = new Uint8Array(8 + 8 + 32);
  const view = new DataView(out.buffer);
  out.set(ANCHOR_DEPOSIT_DISCRIMINATOR, 0);
  view.setBigUint64(8, params.amount, true);
  out.set(params.accountIdHashBytes, 16);
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (clean.length % 2 !== 0) throw new Error("Invalid hex length");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function buildSiwsChallengeMessage(params: {
  walletPubkey: string;
  nonce: string;
  issuedAtIso: string;
  expirationTimeIso?: string;
  domain?: string;
  uri?: string;
  chainId?: string;
  statement?: string;
}): string {
  const domain = params.domain || "hearthcroft.xyz";
  const uri = params.uri || `https://${domain}`;
  const statement = params.statement || "Sign in to Hearthcroft - Wickstead Hollow.";
  const lines = [
    `${domain} wants you to sign in with your Solana account:`,
    params.walletPubkey,
    "",
    statement,
    "",
    `URI: ${uri}`,
    "Version: 1",
  ];
  if (params.chainId) {
    lines.push(`Chain ID: ${params.chainId}`);
  }
  lines.push(`Nonce: ${params.nonce}`, `Issued At: ${params.issuedAtIso}`);
  if (params.expirationTimeIso) {
    lines.push(`Expiration Time: ${params.expirationTimeIso}`);
  }
  return lines.join("\n");
}
