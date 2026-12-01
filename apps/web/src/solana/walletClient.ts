import bs58 from "bs58";
import {
  encodeVaultClaimIxData,
  encodeVaultDepositIxData,
  hexToBytes,
} from "@hearthroot/shared";
import { api, type AuthSession, type BridgeConfigDTO, type VoucherDTO, saveStoredSession } from "../net/apiClient.js";

export type WalletKind = "phantom" | "solflare" | "backpack" | "demo";

const TOKEN_PROGRAM_ID_STR = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const ASSOCIATED_TOKEN_PROGRAM_ID_STR = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";

interface SolanaBrowserProvider {
  publicKey?: { toBase58(): string };
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: { toBase58(): string } }>;
  disconnect?(): Promise<void>;
  signMessage(message: Uint8Array, display?: string): Promise<{ signature: Uint8Array } | Uint8Array>;
  signAndSendTransaction?(tx: unknown): Promise<{ signature: string } | string>;
  signTransaction?(tx: unknown): Promise<{ serialize(): Uint8Array }>;
}

export interface DetectedWallet {
  kind: Exclude<WalletKind, "demo">;
  label: string;
  installed: boolean;
}

function getProvider(kind: Exclude<WalletKind, "demo">): SolanaBrowserProvider | null {
  const w = window as unknown as {
    phantom?: { solana?: SolanaBrowserProvider };
    solflare?: SolanaBrowserProvider;
    backpack?: { solana?: SolanaBrowserProvider } & SolanaBrowserProvider;
    solana?: SolanaBrowserProvider & { isPhantom?: boolean };
  };
  if (kind === "phantom") return w.phantom?.solana || (w.solana?.isPhantom ? w.solana : null);
  if (kind === "solflare") return w.solflare || null;
  if (kind === "backpack") return w.backpack?.solana || w.backpack || null;
  return null;
}

function getAnyInstalledProvider(preferred?: WalletKind): SolanaBrowserProvider | null {
  if (preferred && preferred !== "demo") {
    const p = getProvider(preferred);
    if (p) return p;
  }
  return getProvider("phantom") || getProvider("solflare") || getProvider("backpack");
}

async function loadSolanaWeb3() {
  if (typeof (globalThis as { Buffer?: unknown }).Buffer === "undefined") {
    const mod = await import("buffer");
    (globalThis as unknown as { Buffer: typeof mod.Buffer }).Buffer = mod.Buffer;
  }
  return await import("@solana/web3.js");
}

async function sha256Bytes(text: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return new Uint8Array(digest);
}

export function detectWallets(): DetectedWallet[] {
  return [
    { kind: "phantom", label: "Phantom", installed: Boolean(getProvider("phantom")) },
    { kind: "solflare", label: "Solflare", installed: Boolean(getProvider("solflare")) },
    { kind: "backpack", label: "Backpack", installed: Boolean(getProvider("backpack")) },
  ];
}

async function resolvePrimaryFarmId(token: string): Promise<string | undefined> {
  try {
    const farms = await api.listFarms(token);
    return farms.owned.find((f) => f.land_nft_mint === null)?.id || farms.owned[0]?.id;
  } catch {
    return undefined;
  }
}

export async function signInWithWallet(kind: WalletKind, demoLabel?: string): Promise<AuthSession> {
  if (kind === "demo") {
    const res = await api.loginDemo(demoLabel || "wickstead-farmer");
    const farmId = await resolvePrimaryFarmId(res.token);
    const session: AuthSession = {
      token: res.token,
      accountId: res.account.id,
      walletPubkey: res.account.walletPubkey,
      displayName: res.account.displayName,
      farmId,
      demoMode: true,
      walletKind: "demo",
    };
    saveStoredSession(session);
    return session;
  }

  const provider = getProvider(kind);
  if (!provider) {
    throw new Error(`${kind} wallet extension not detected. Install it or use Devnet Demo Wallet.`);
  }
  const connected = await provider.connect();
  const walletPubkey = connected.publicKey.toBase58();
  const challenge = await api.requestSiwsChallenge(walletPubkey);
  const msgBytes = new TextEncoder().encode(challenge.message);
  const signed = await provider.signMessage(msgBytes, "utf8");
  const sigBytes = signed instanceof Uint8Array ? signed : signed.signature;
  const sigBase58 = bs58.encode(sigBytes);

  const verified = await api.verifySiws({
    walletPubkey,
    nonce: challenge.nonce,
    signature: sigBase58,
  });
  const farmId = await resolvePrimaryFarmId(verified.token);
  const session: AuthSession = {
    token: verified.token,
    accountId: verified.account.id,
    walletPubkey: verified.account.walletPubkey,
    displayName: verified.account.displayName,
    farmId,
    demoMode: false,
    walletKind: kind,
  };
  saveStoredSession(session);
  return session;
}

/**
 * Constructs and submits the real 2-instruction Solana transaction for `hearthroot_vault::claim`:
 *   ix[0]: Ed25519Program.createInstructionWithPublicKey(signer, 152-byte message, signature)
 *   ix[1]: hearthroot_vault::claim(amount, nonce, expiry_unix, account_id_hash)
 */
export async function submitOnchainVaultClaim(params: {
  session: AuthSession;
  bridge: BridgeConfigDTO;
  voucher: VoucherDTO;
}): Promise<string> {
  const provider = getAnyInstalledProvider(params.session.walletKind);
  if (!provider) {
    throw new Error("Install Phantom, Solflare, or Backpack to submit an on-chain Devnet claim transaction.");
  }
  if (!params.voucher.signerPubkey || !params.voucher.accountIdHashHex) {
    throw new Error("Voucher metadata missing signerPubkey or accountIdHashHex.");
  }
  const web3 = await loadSolanaWeb3();
  const TOKEN_PROGRAM_ID = new web3.PublicKey(TOKEN_PROGRAM_ID_STR);
  const ASSOCIATED_TOKEN_PROGRAM_ID = new web3.PublicKey(ASSOCIATED_TOKEN_PROGRAM_ID_STR);
  const deriveAta = (owner: InstanceType<typeof web3.PublicKey>, mint: InstanceType<typeof web3.PublicKey>) =>
    web3.PublicKey.findProgramAddressSync(
      [owner.toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), mint.toBuffer()],
      ASSOCIATED_TOKEN_PROGRAM_ID
    )[0];

  const connected = await provider.connect();
  const recipient = new web3.PublicKey(connected.publicKey.toBase58());
  const programId = new web3.PublicKey(params.bridge.vaultProgramId);
  const mint = new web3.PublicKey(params.bridge.hearthMintPubkey);
  const [vaultConfig] = web3.PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("vault_config"), mint.toBuffer()],
    programId
  );
  const [vaultAuthority] = web3.PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("vault_authority"), vaultConfig.toBuffer()],
    programId
  );
  const vaultTokenAccount = deriveAta(vaultAuthority, mint);
  const recipientTokenAccount = deriveAta(recipient, mint);

  const nonceBuf = new Uint8Array(8);
  new DataView(nonceBuf.buffer).setBigUint64(0, BigInt(params.voucher.nonce), true);
  const [claimNonce] = web3.PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("claim_nonce"), vaultConfig.toBuffer(), nonceBuf],
    programId
  );

  const ed25519Ix = web3.Ed25519Program.createInstructionWithPublicKey({
    publicKey: bs58.decode(params.voucher.signerPubkey),
    message: hexToBytes(params.voucher.messageHex),
    signature: hexToBytes(params.voucher.ed25519SignatureHex),
  });

  const claimData = encodeVaultClaimIxData({
    amount: BigInt(params.voucher.amountBaseUnits),
    nonce: BigInt(params.voucher.nonce),
    expiryUnix: BigInt(params.voucher.expiryUnix),
    accountIdHashBytes: hexToBytes(params.voucher.accountIdHashHex),
  });

  const claimIx = new web3.TransactionInstruction({
    programId,
    keys: [
      { pubkey: recipient, isSigner: true, isWritable: true },
      { pubkey: vaultConfig, isSigner: false, isWritable: true },
      { pubkey: vaultAuthority, isSigner: false, isWritable: false },
      { pubkey: vaultTokenAccount, isSigner: false, isWritable: true },
      { pubkey: recipientTokenAccount, isSigner: false, isWritable: true },
      { pubkey: mint, isSigner: false, isWritable: false },
      { pubkey: claimNonce, isSigner: false, isWritable: true },
      { pubkey: web3.SYSVAR_INSTRUCTIONS_PUBKEY, isSigner: false, isWritable: false },
      { pubkey: web3.SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: ASSOCIATED_TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    ],
    data: Buffer.from(claimData),
  });

  const conn = new web3.Connection(params.bridge.rpcUrl, "confirmed");
  const { blockhash } = await conn.getLatestBlockhash("confirmed");
  const tx = new web3.Transaction({ feePayer: recipient, recentBlockhash: blockhash }).add(ed25519Ix, claimIx);

  if (provider.signAndSendTransaction) {
    const res = await provider.signAndSendTransaction(tx);
    return typeof res === "string" ? res : res.signature;
  }
  if (provider.signTransaction) {
    const signed = await provider.signTransaction(tx);
    return await conn.sendRawTransaction(signed.serialize());
  }
  throw new Error("Connected Solana wallet does not support transaction signing.");
}

/** Constructs and submits an on-chain `hearthroot_vault::deposit` transaction from the player's wallet. */
export async function submitOnchainVaultDeposit(params: {
  session: AuthSession;
  bridge: BridgeConfigDTO;
  amountBaseUnits: bigint;
}): Promise<string> {
  const provider = getAnyInstalledProvider(params.session.walletKind);
  if (!provider) {
    throw new Error("Install Phantom, Solflare, or Backpack to deposit $HEARTH on Solana Devnet.");
  }
  const web3 = await loadSolanaWeb3();
  const TOKEN_PROGRAM_ID = new web3.PublicKey(TOKEN_PROGRAM_ID_STR);
  const ASSOCIATED_TOKEN_PROGRAM_ID = new web3.PublicKey(ASSOCIATED_TOKEN_PROGRAM_ID_STR);
  const deriveAta = (owner: InstanceType<typeof web3.PublicKey>, mint: InstanceType<typeof web3.PublicKey>) =>
    web3.PublicKey.findProgramAddressSync(
      [owner.toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), mint.toBuffer()],
      ASSOCIATED_TOKEN_PROGRAM_ID
    )[0];

  const connected = await provider.connect();
  const user = new web3.PublicKey(connected.publicKey.toBase58());
  const programId = new web3.PublicKey(params.bridge.vaultProgramId);
  const mint = new web3.PublicKey(params.bridge.hearthMintPubkey);
  const [vaultConfig] = web3.PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("vault_config"), mint.toBuffer()],
    programId
  );
  const [vaultAuthority] = web3.PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("vault_authority"), vaultConfig.toBuffer()],
    programId
  );
  const userTokenAccount = deriveAta(user, mint);
  const vaultTokenAccount = deriveAta(vaultAuthority, mint);
  const accountIdHashBytes = await sha256Bytes(params.session.accountId);

  const data = encodeVaultDepositIxData({ amount: params.amountBaseUnits, accountIdHashBytes });
  const ix = new web3.TransactionInstruction({
    programId,
    keys: [
      { pubkey: user, isSigner: true, isWritable: true },
      { pubkey: vaultConfig, isSigner: false, isWritable: true },
      { pubkey: vaultAuthority, isSigner: false, isWritable: false },
      { pubkey: userTokenAccount, isSigner: false, isWritable: true },
      { pubkey: vaultTokenAccount, isSigner: false, isWritable: true },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    ],
    data: Buffer.from(data),
  });

  const conn = new web3.Connection(params.bridge.rpcUrl, "confirmed");
  const { blockhash } = await conn.getLatestBlockhash("confirmed");
  const tx = new web3.Transaction({ feePayer: user, recentBlockhash: blockhash }).add(ix);

  if (provider.signAndSendTransaction) {
    const res = await provider.signAndSendTransaction(tx);
    return typeof res === "string" ? res : res.signature;
  }
  if (provider.signTransaction) {
    const signed = await provider.signTransaction(tx);
    return await conn.sendRawTransaction(signed.serialize());
  }
  throw new Error("Connected Solana wallet does not support transaction signing.");
}

export function shortWallet(pubkey: string | null | undefined): string {
  if (!pubkey) return "Not Connected";
  if (pubkey.length <= 12) return pubkey;
  return `${pubkey.slice(0, 4)}…${pubkey.slice(-4)}`;
}
