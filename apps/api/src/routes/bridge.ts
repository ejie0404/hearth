import crypto from "node:crypto";
import bs58 from "bs58";
import type { FastifyInstance } from "fastify";
import { buildRequireAuth, type JwtPayload } from "../auth/jwt.js";
import { HttpError, type HearthStore } from "../db/store.js";

function parsePositiveBigInt(raw: unknown, label: string): bigint {
  if (typeof raw !== "string" && typeof raw !== "number" && typeof raw !== "bigint") {
    throw new HttpError(400, "INVALID_AMOUNT", `${label} must be a positive integer.`);
  }
  const str = String(raw).trim();
  if (!/^\d+$/.test(str)) {
    throw new HttpError(400, "INVALID_AMOUNT", `${label} must be a positive integer.`);
  }
  const val = BigInt(str);
  if (val <= 0n) {
    throw new HttpError(400, "INVALID_AMOUNT", `${label} must be positive.`);
  }
  return val;
}

function timingSafeEquals(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export function registerBridgeRoutes(
  app: FastifyInstance,
  store: HearthStore,
  broadcast: (channel: string, payload: unknown) => void
) {
  const requireAuth = buildRequireAuth(store.config.jwtSecret);

  app.get("/v1/ledger/balances", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const onchain = await store.solana.getDevnetBalances(user.wallet);
    return {
      ...store.getBalances(user.sub),
      onchain,
    };
  });

  app.get("/v1/bridge/config", async () => ({
    cluster: store.config.solanaCluster,
    rpcUrl: store.config.solanaRpcUrl,
    hearthMintPubkey: store.config.hearthMintPubkey,
    vaultProgramId: store.config.vaultProgramId,
    vaultConfigPubkey: store.config.vaultConfigPubkey,
    vaultTokenAccount: store.config.vaultTokenAccount,
  }));

  app.get("/v1/bridge/vouchers", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    return { vouchers: store.listUserVouchers(user.sub) };
  });

  app.get("/v1/seasons/current", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    return store.getSeasonSummary(user.sub);
  });

  app.post("/v1/seasons/:weekIndex/claim", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const { weekIndex } = req.params as { weekIndex: string };
    const res = store.claimSeasonReward(user.sub, Number(weekIndex));
    broadcast(`account:${user.sub}`, { type: "ledger.balance_updated" });
    return res;
  });

  app.post("/v1/bridge/withdraw-voucher", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const body = (req.body || {}) as { recipientPubkey?: string; amountBaseUnits: string };
    const recipientPubkey =
      body.recipientPubkey === undefined || body.recipientPubkey === ""
        ? user.wallet
        : String(body.recipientPubkey).trim();
    let decoded: Uint8Array;
    try {
      decoded = bs58.decode(recipientPubkey);
    } catch {
      throw new HttpError(400, "INVALID_PUBKEY", "Invalid Solana recipientPubkey.");
    }
    if (decoded.length !== 32) {
      throw new HttpError(400, "INVALID_PUBKEY", "recipientPubkey must decode to 32 bytes.");
    }
    const amountBaseUnits = parsePositiveBigInt(body.amountBaseUnits, "amountBaseUnits");
    const idemKey = String(req.headers["idempotency-key"] || crypto.randomUUID());
    return store.issueWithdrawVoucher(
      user.sub,
      recipientPubkey,
      amountBaseUnits,
      idemKey
    );
  });

  app.post("/v1/bridge/vouchers/:nonce/refund", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const { nonce } = req.params as { nonce: string };
    return store.refundExpiredVoucher(user.sub, Number(nonce));
  });

  /** Verified finalized Helius webhook consumer: deposits, voucher claims & Metaplex Core land transfers */
  app.post("/v1/webhooks/helius", async (req, reply) => {
    const sig = String(req.headers["x-helius-signature"] || "");
    if (!sig || !timingSafeEquals(sig, store.config.heliusWebhookSecret)) {
      return reply.code(401).send({ error: "INVALID_WEBHOOK_SECRET", message: "Invalid webhook signature." });
    }
    const payload = req.body as any;
    const eventType = String(payload?.eventType || "deposit");

    if (eventType === "claim") {
      const claim = store.solana.extractVerifiedClaim(payload);
      if (!claim) {
        return reply.code(400).send({ error: "UNVERIFIED_CLAIM", message: "Claim webhook failed finalized/program checks." });
      }
      const eventId = String(payload.eventId || claim.txSignature);
      const res = store.reconcileVerifiedClaim(eventId, claim.txSignature, claim.nonce);
      if (!res.duplicate && res.accountId) {
        broadcast(`account:${res.accountId}`, { type: "ledger.balance_updated" });
      }
      return res;
    }

    if (eventType === "land_transfer") {
      if (payload.commitment !== "finalized" || !payload.mintPubkey || !payload.newOwnerWallet) {
        return reply.code(400).send({ error: "UNVERIFIED_TRANSFER", message: "Land transfer webhook requires finalized commitment, mintPubkey, and newOwnerWallet." });
      }
      const eventId = String(payload.eventId || payload.signature || crypto.randomUUID());
      const res = store.reconcileLandTransfer(eventId, String(payload.signature || ""), String(payload.mintPubkey), String(payload.newOwnerWallet));
      if (!res.duplicate) {
        broadcast("market:global", { type: "land.ownership_changed", mintPubkey: payload.mintPubkey });
      }
      return res;
    }

    const deposit = store.solana.extractVerifiedDeposit(payload);
    if (!deposit) {
      return reply.code(400).send({ error: "UNVERIFIED_DEPOSIT", message: "Payload failed finalized/program/mint delta checks." });
    }
    const eventId = String(payload.eventId || deposit.txSignature);
    const res = store.creditVerifiedDeposit(eventId, deposit.txSignature, deposit.senderWallet, deposit.amountBaseUnits);
    if (!res.duplicate && res.creditedAccountId) {
      broadcast(`account:${res.creditedAccountId}`, { type: "ledger.balance_updated" });
    }
    return res;
  });
}
