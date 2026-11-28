import type { FastifyInstance } from "fastify";
import { cosmeticMinuteOfDay, isRainActive, weeklyState, weeklyWeather } from "@hearthroot/shared";
import type { HearthStore } from "../db/store.js";

export function registerWorldRoutes(app: FastifyInstance, store: HearthStore) {
  app.get("/v1/health", async () => ({
    ok: true,
    cluster: store.config.solanaCluster,
    serverNowUtcMs: store.nowMs(),
  }));

  app.get("/v1/world/clock", async () => {
    const now = store.nowMs();
    const ws = weeklyState(now, store.config.worldEpochUtcMs);
    const wx = weeklyWeather(ws.weekIndex);
    return {
      serverNowUtcMs: now,
      worldEpochUtcMs: store.config.worldEpochUtcMs,
      weekIndex: ws.weekIndex,
      season: ws.season,
      seasonName: ws.seasonName,
      year: ws.year,
      seasonDay: ws.seasonDay,
      msLeftInSeason: ws.msLeftInSeason,
      inGraceWindow: ws.inGraceWindow,
      graceEndsMs: ws.graceEndsMs,
      cosmeticMinute: cosmeticMinuteOfDay(now, store.config.worldEpochUtcMs),
      weather: {
        ...wx,
        rainActive: isRainActive(now, store.config.worldEpochUtcMs),
      },
    };
  });
}
