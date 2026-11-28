import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { buildRequireAuth, type JwtPayload } from "../auth/jwt.js";
import type { HearthStore } from "../db/store.js";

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

  app.get("/v1/seasons/current", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    return store.getSeasonSummary(user.sub);
  });

  app.post("/v1/bridge/withdraw-voucher", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const body = (req.body || {}) as { recipientPubkey?: string; amountBaseUnits: string };
    const idemKey = String(req.headers["idempotency-key"] || crypto.randomUUID());
    return store.issueWithdrawVoucher(
      user.sub,
      body.recipientPubkey || user.wallet,
      BigInt(body.amountBaseUnits || "0"),
      idemKey
    );
  });

  app.post("/v1/bridge/vouchers/:nonce/refund", { preHandler: requireAuth }, async (req) => {
    const { nonce } = req.params as { nonce: string };
    return store.refundExpiredVoucher(Number(nonce));
  });

  /** Verified finalized Helius deposit webhook consumer */
  app.post("/v1/webhooks/helius", async (req, reply) => {
    const sig = String(req.headers["x-helius-signature"] || "");
    if (sig !== store.config.heliusWebhookSecret) {
      return reply.code(401).send({ error: "INVALID_WEBHOOK_SECRET", message: "Invalid webhook signature." });
    }
    const payload = req.body as any;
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
