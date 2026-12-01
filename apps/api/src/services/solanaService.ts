import crypto from "node:crypto";
import bs58 from "bs58";
import { Connection, PublicKey } from "@solana/web3.js";
import { buildClaimMessageBytes } from "@hearthroot/shared";
import type { AppConfig } from "../config.js";

const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

export class SolanaService {
  readonly connection: Connection;
  readonly config: AppConfig;

  constructor(config: AppConfig) {
    this.config = config;
    this.connection = new Connection(config.solanaRpcUrl, "confirmed");
  }

  verifySiwsSignature(walletPubkey: string, message: string, signatureBase58OrBase64: string): boolean {
    try {
      const pubBytes = new PublicKey(walletPubkey).toBytes();
      const spkiKey = crypto.createPublicKey({
        key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(pubBytes)]),
        format: "der",
        type: "spki",
      });
      let sigBytes: Uint8Array;
      try {
        sigBytes = bs58.decode(signatureBase58OrBase64);
      } catch {
        sigBytes = Buffer.from(signatureBase58OrBase64, "base64");
      }
      if (sigBytes.length !== 64) return false;
      return crypto.verify(null, Buffer.from(message, "utf8"), spkiKey, Buffer.from(sigBytes));
    } catch {
      return false;
    }
  }

  signClaimVoucher(params: {
    recipientPubkey: string;
    amountBaseUnits: bigint;
    nonce: bigint;
    expiryUnix: bigint;
    accountId: string;
  }) {
    const programIdBytes = new PublicKey(this.config.vaultProgramId).toBytes();
    const vaultConfigBytes = new PublicKey(this.config.vaultConfigPubkey).toBytes();
    const recipientBytes = new PublicKey(params.recipientPubkey).toBytes();
    const accountIdHashBytes = new Uint8Array(
      crypto.createHash("sha256").update(params.accountId).digest()
    );

    const msg = buildClaimMessageBytes({
      programIdBytes,
      vaultConfigBytes,
      recipientBytes,
      amount: params.amountBaseUnits,
      nonce: params.nonce,
      expiryUnix: params.expiryUnix,
      accountIdHashBytes,
    });

    const sig = crypto.sign(null, Buffer.from(msg), this.config.kmsPrivateKey);
    return {
      messageHex: Buffer.from(msg).toString("hex"),
      signatureHex: Buffer.from(sig).toString("hex"),
      signerPubkey: bs58.encode(this.config.kmsSignerPubkeyBytes),
      accountIdHashHex: Buffer.from(accountIdHashBytes).toString("hex"),
    };
  }

  verifyVoucherSignature(messageHex: string, signatureHex: string): boolean {
    const spkiKey = crypto.createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(this.config.kmsSignerPubkeyBytes)]),
      format: "der",
      type: "spki",
    });
    return crypto.verify(
      null,
      Buffer.from(messageHex, "hex"),
      spkiKey,
      Buffer.from(signatureHex, "hex")
    );
  }

  async getDevnetBalances(walletPubkey: string) {
    try {
      const owner = new PublicKey(walletPubkey);
      const lamports = await this.connection.getBalance(owner);
      let hearthOnchainBase = "0";
      try {
        const mint = new PublicKey(this.config.hearthMintPubkey);
        const accounts = await this.connection.getParsedTokenAccountsByOwner(owner, { mint });
        let sum = 0n;
        for (const acc of accounts.value) {
          const raw = acc.account.data.parsed?.info?.tokenAmount?.amount;
          if (raw) sum += BigInt(raw);
        }
        hearthOnchainBase = sum.toString();
      } catch {
        hearthOnchainBase = "0";
      }
      return {
        cluster: this.config.solanaCluster,
        rpcConnected: true,
        solBalance: Number((lamports / 1_000_000_000).toFixed(4)),
        hearthOnchainBase,
      };
    } catch {
      return {
        cluster: this.config.solanaCluster,
        rpcConnected: false,
        solBalance: 0,
        hearthOnchainBase: "0",
      };
    }
  }

  /**
   * Checks finalized on-chain ClaimNonce PDA existence.
   * SECURITY: MUST fail closed (throw) on RPC failure — never return false on network error,
   * otherwise an already-claimed voucher could be refunded and double-spent.
   */
  async claimNonceExists(nonce: bigint): Promise<boolean> {
    const programId = new PublicKey(this.config.vaultProgramId);
    const vaultConfig = new PublicKey(this.config.vaultConfigPubkey);
    const nonceBuf = Buffer.alloc(8);
    nonceBuf.writeBigUInt64LE(nonce, 0);
    const [pda] = PublicKey.findProgramAddressSync(
      [Buffer.from("claim_nonce"), vaultConfig.toBuffer(), nonceBuf],
      programId
    );
    const info = await this.connection.getAccountInfo(pda, "finalized");
    return info !== null;
  }

  /**
   * Validates a Helius webhook deposit payload against strict anti-spoof rules:
   * - finalized commitment only
   * - matching VAULT_PROGRAM_ID
   * - matching HEARTH_MINT_PUBKEY and vault_token_account positive SPL token balance delta
   */
  extractVerifiedDeposit(payload: any): {
    txSignature: string;
    senderWallet: string;
    amountBaseUnits: bigint;
    slot: number;
  } | null {
    if (!payload || payload.commitment !== "finalized") return null;
    if (payload.programId !== this.config.vaultProgramId) return null;
    const txSignature = String(payload.signature || "");
    const senderWallet = String(payload.feePayer || payload.senderWallet || "");
    const slot = Number(payload.slot || 0);
    if (!txSignature || !senderWallet) return null;

    const pre = Array.isArray(payload.preTokenBalances) ? payload.preTokenBalances : [];
    const post = Array.isArray(payload.postTokenBalances) ? payload.postTokenBalances : [];

    const postEntry = post.find(
      (b: any) =>
        b.mint === this.config.hearthMintPubkey &&
        (b.account === this.config.vaultTokenAccount || b.owner === this.config.vaultConfigPubkey)
    );
    if (!postEntry) return null;
    const preEntry = pre.find(
      (b: any) => b.accountIndex === postEntry.accountIndex && b.mint === this.config.hearthMintPubkey
    );
    const postAmt = BigInt(postEntry.uiTokenAmount?.amount || "0");
    const preAmt = BigInt(preEntry?.uiTokenAmount?.amount || "0");
    const delta = postAmt - preAmt;
    if (delta <= 0n) return null;

    return { txSignature, senderWallet, amountBaseUnits: delta, slot };
  }

  extractVerifiedClaim(payload: any): {
    txSignature: string;
    nonce: number;
    recipientWallet: string;
    amountBaseUnits: bigint;
  } | null {
    if (!payload || payload.commitment !== "finalized") return null;
    if (payload.programId !== this.config.vaultProgramId) return null;
    const txSignature = String(payload.signature || "");
    const nonce = Number(payload.nonce);
    const recipientWallet = String(payload.recipientWallet || payload.feePayer || "");
    const amountBaseUnits = BigInt(payload.amountBaseUnits || "0");
    if (!txSignature || !Number.isInteger(nonce) || nonce <= 0 || !recipientWallet) return null;
    return { txSignature, nonce, recipientWallet, amountBaseUnits };
  }
}
