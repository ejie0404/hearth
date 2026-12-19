import crypto from "node:crypto";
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

export function registerMarketRoutes(
  app: FastifyInstance,
  store: HearthStore,
  broadcast: (channel: string, payload: unknown) => void
) {
  const requireAuth = buildRequireAuth(store.config.jwtSecret);

  app.get("/v1/market/orderbook", async (req) => {
    const q = (req.query || {}) as { itemId?: string };
    return { levels: store.getOrderbook(q.itemId) };
  });

  app.get("/v1/market/my-orders", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    return { orders: store.listUserSellOrders(user.sub) };
  });

  app.post("/v1/market/orders", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const body = (req.body || {}) as {
      itemId: string;
      qty: number;
      unitPriceHearth: string;
      quality?: number;
    };
    const order = store.createSellOrder(
      user.sub,
      body.itemId,
      Number(body.qty),
      parsePositiveBigInt(body.unitPriceHearth, "unitPriceHearth"),
      Number(body.quality || 0)
    );
    broadcast("market:global", { type: "market.order_created", itemId: body.itemId });
    return order;
  });

  app.post("/v1/market/buy", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const body = (req.body || {}) as {
      itemId: string;
      qty: number;
      maxUnitPriceHearth: string;
    };
    const idemKey = String(req.headers["idempotency-key"] || crypto.randomUUID());
    const result = store.buyMarketFifo(
      user.sub,
      body.itemId,
      Number(body.qty),
      parsePositiveBigInt(body.maxUnitPriceHearth, "maxUnitPriceHearth"),
      idemKey
    );
    broadcast("market:global", { type: "market.trade_filled", itemId: body.itemId });
    return result;
  });

  app.delete("/v1/market/orders/:orderId", { preHandler: requireAuth }, async (req) => {
    const user = (req as typeof req & { user: JwtPayload }).user;
    const { orderId } = req.params as { orderId: string };
    const res = store.cancelSellOrder(user.sub, orderId);
    broadcast("market:global", { type: "market.order_cancelled", orderId });
    return res;
  });
}
