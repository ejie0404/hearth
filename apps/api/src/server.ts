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
  await app.register(cors, { origin: true, credentials: true });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof HttpError) {
      return reply.code(err.status).send({ error: err.code, message: err.message });
    }
    const status = (err as any)?.statusCode || 500;
    return reply.code(status).send({ error: "INTERNAL_ERROR", message: (err as Error).message });
  });

  const broadcast = await registerWsHub(app);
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
