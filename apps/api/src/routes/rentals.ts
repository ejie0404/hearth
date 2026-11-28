import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { LeaseType, LeaseVisibility, ReclaimMode } from "@hearthroot/shared";
import { buildRequireAuth, type JwtPayload } from "../auth/jwt.js";
import type { HearthStore } from "../db/store.js";

export function registerRentalRoutes(app: FastifyInstance, store: HearthStore) {
  const requireAuth = buildRequireAuth(store.config.jwtSecret);

  app.get("/v1/rentals/public", async () => ({
    leases: store.listPublicLeases(),
  }));

  app.post("/v1/lands/:mintPubkey/leases", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const { mintPubkey } = req.params as { mintPubkey: string };
    const body = (req.body || {}) as {
      visibility: LeaseVisibility;
      leaseType: LeaseType;
      renterShareBps: number;
      fixedRentHearth?: string;
      durationHours?: number | null;
      minRenterActivityPct?: number;
      afkThresholdHours?: number;
      invitedWalletOrAccount?: string;
    };
    return store.createLandLease(user.sub, mintPubkey, body);
  });

  app.post("/v1/rentals/leases/:leaseId/accept", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const { leaseId } = req.params as { leaseId: string };
    const idemKey = String(req.headers["idempotency-key"] || crypto.randomUUID());
    return store.acceptLandLease(user.sub, leaseId, idemKey);
  });

  app.post("/v1/rentals/leases/:leaseId/reclaim", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const { leaseId } = req.params as { leaseId: string };
    const body = (req.body || {}) as { mode: ReclaimMode };
    const idemKey = String(req.headers["idempotency-key"] || crypto.randomUUID());
    return store.reclaimLandLease(user.sub, leaseId, body.mode || "afk_instant", idemKey);
  });

  app.get("/v1/rentals/manager-dashboard", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    return store.getManagerDashboard(user.sub);
  });
}
