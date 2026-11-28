import { buildServer } from "./server.js";

async function start() {
  const { app, config } = await buildServer();
  await app.listen({ port: config.port, host: config.host });
  console.log(`[hearthroot-api] listening on http://localhost:${config.port} (cluster=${config.solanaCluster})`);
}

start().catch((err) => {
  console.error("[hearthroot-api] fatal startup error:", err);
  process.exit(1);
});
