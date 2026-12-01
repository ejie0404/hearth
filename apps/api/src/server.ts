import Fastify from "fastify";
import cors from "@fastify/cors";
import { loadConfig, type AppConfig } from "./config.js";
import { HearthStore, HttpError } from "./db/store.js";
import { SolanaService } from "./services/solanaService.js";
import { registerWsHub } from "./routes/ws.js";
import { registerWorldRoutes } from "./routes/world.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerFarmRoutes } from "./routes/farms.js";
import { registerMarketRoutes } from "./routes/market.js";
import { registerRentalRoutes } from "./routes/rentals.js";
import { registerBridgeRoutes } from "./routes/bridge.js";

export async function buildServer(opts: { configOverrides?: Partial<AppConfig>; sqlitePath?: string } = {}) {
  const config = loadConfig(opts.configOverrides);
  const solana = new SolanaService(config);
  const store = new HearthStore(config, solana, opts.sqlitePath);

  const app = Fastify({ logger: false });
  await app.register(cors, {
    origin: config.corsOrigin,
    credentials: true,
  });

  // Lightweight per-IP sliding-window rate limiter
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  app.addHook("onRequest", async (req, reply) => {
    if (req.url === "/v1/health" || req.url.startsWith("/v1/stream")) return;
    const now = Date.now();
    const key = req.ip || "local";
    let b = rateBuckets.get(key);
    if (!b || now >= b.resetAt) {
      b = { count: 0, resetAt: now + config.rateLimitWindowMs };
      rateBuckets.set(key, b);
    }
    b.count += 1;
    if (b.count > config.rateLimitMax) {
      return reply.code(429).send({ error: "RATE_LIMITED", message: "Too many requests; please slow down." });
    }
  });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof HttpError) {
      return reply.code(err.status).send({ error: err.code, message: err.message });
    }
    const status = (err as { statusCode?: number })?.statusCode || 500;
    return reply.code(status).send({ error: "INTERNAL_ERROR", message: (err as Error).message });
  });

  const broadcast = await registerWsHub(app, store);
  registerWorldRoutes(app, store);
  registerAuthRoutes(app, store);
  registerFarmRoutes(app, store, broadcast);
  registerMarketRoutes(app, store, broadcast);
  registerRentalRoutes(app, store);
  registerBridgeRoutes(app, store, broadcast);

  app.addHook("onClose", async () => {
    store.close();
  });

  return { app, store, solana, config };
}
