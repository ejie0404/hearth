/**
 * Canonical 152-byte Ed25519 claim message matching Solana/programs/hearthroot_vault/src/lib.rs:
 *   program_id (32) + vault_config (32) + recipient (32)
 *   + amount (8 LE u64) + nonce (8 LE u64) + expiry_unix (8 LE i64) + account_id_hash (32)
 */
export const CLAIM_MESSAGE_LEN = 152;
export const HEARTH_DECIMALS = 6;
export const HEARTH_BASE_UNIT = 1_000_000n;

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

export function buildSiwsChallengeMessage(params: {
  walletPubkey: string;
  nonce: string;
  issuedAtIso: string;
  domain?: string;
}): string {
  const domain = params.domain || "hearthroot.game";
  return [
    `${domain} wants you to sign in with your Solana account:`,
    params.walletPubkey,
    "",
    "Sign in to Wickstead Hollow (gasless authentication).",
    `Nonce: ${params.nonce}`,
    `Issued At: ${params.issuedAtIso}`,
  ].join("\n");
}
