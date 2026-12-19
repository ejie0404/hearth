import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { MineNodeVariant } from "@hearthroot/shared";
import { buildRequireAuth, type JwtPayload } from "../auth/jwt.js";
import type { HearthStore } from "../db/store.js";

export function registerFarmRoutes(
  app: FastifyInstance,
  store: HearthStore,
  broadcast: (channel: string, payload: unknown) => void
) {
  const requireAuth = buildRequireAuth(store.config.jwtSecret);

  app.get("/v1/farms", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    return store.listAccessibleFarms(user.sub);
  });

  app.get("/v1/farms/:farmId", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const { farmId } = req.params as { farmId: string };
    return store.getFarmState(user.sub, farmId);
  });

  app.post("/v1/farms/:farmId/actions", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const { farmId } = req.params as { farmId: string };
    const body = (req.body || {}) as {
      action: string;
      gridX?: number;
      gridY?: number;
      cropId?: string;
      itemId?: string;
      toolId?: string;
      qty?: number;
      floor?: number;
      variant?: MineNodeVariant;
      kind?: string;
      name?: string;
      zone?: string;
      penId?: string;
      animalId?: string;
      npcId?: string;
      relationship?: string;
      pickupKey?: string;
    };
    const result = store.executeFarmAction(user.sub, farmId, body);
    if (body.action !== "hot_spring") {
      broadcast(`farm:${farmId}`, { type: "farm.tile_updated", farmId, action: body.action });
    }
    return result;
  });

  app.post("/v1/mailbox/claim", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const res = store.claimMailbox(user.sub);
    broadcast(`account:${user.sub}`, { type: "ledger.balance_updated" });
    return res;
  });

  app.post("/v1/lands/:mintPubkey/upgrade", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const { mintPubkey } = req.params as { mintPubkey: string };
    const idemKey = String(req.headers["idempotency-key"] || crypto.randomUUID());
    const res = store.upgradeLandTier(user.sub, mintPubkey, idemKey);
    broadcast(`account:${user.sub}`, { type: "ledger.balance_updated" });
    return res;
  });

  app.post("/v1/lands/:mintPubkey/attune", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const { mintPubkey } = req.params as { mintPubkey: string };
    const body = (req.body || {}) as { weeks?: number };
    const idemKey = String(req.headers["idempotency-key"] || crypto.randomUUID());
    const res = store.attuneLand(user.sub, mintPubkey, Math.max(1, Math.min(4, Number(body.weeks || 1))), idemKey);
    broadcast(`account:${user.sub}`, { type: "ledger.balance_updated" });
    return res;
  });
}
