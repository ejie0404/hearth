import type { FastifyInstance } from "fastify";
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
      qty?: number;
      floor?: number;
    };
    const result = store.executeFarmAction(user.sub, farmId, body);
    broadcast(`farm:${farmId}`, { type: "farm.tile_updated", farmId, action: body.action });
    return result;
  });
}
