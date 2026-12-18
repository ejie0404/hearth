import { SRC_TILE } from "./gridMovement.js";
import type { WorldZone } from "./worldEnhancer.js";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a daily set of random wild grass / weed tufts (`"tx,ty": true`)
 * across walkable, pure-grass tiles on the player's farm.
 * Never spawns on dirt roads, water, cliffs, bridges, exits, door aprons,
 * solid object footprints, or tilled/planted crop plots.
 */
export function generateDailyFarmGrass(
  farmZone: WorldZone,
  utcDay: number,
  occupiedPlotKeys: Set<string> = new Set(),
  targetCount = 28
): Record<string, boolean> {
  const candidates: Array<{ tx: number; ty: number }> = [];
  const bridgeSet = new Set((farmZone.bridges || []).map((b) => `${b.tx},${b.ty}`));
  const fb = farmZone.fieldBounds;

  for (let ty = 2; ty < farmZone.height - 1; ty++) {
    for (let tx = 1; tx < farmZone.width - 1; tx++) {
      // Keep tilled/planted crop field clear of weeds
      if (fb && tx >= fb.x0 && tx <= fb.x1 && ty >= fb.y0 && ty <= fb.y1) continue;
      if (occupiedPlotKeys.has(`${tx},${ty}`)) continue;

      const tl = farmZone.vx?.[ty]?.[tx] ?? 1;
      const tr = farmZone.vx?.[ty]?.[tx + 1] ?? 1;
      const br = farmZone.vx?.[ty + 1]?.[tx + 1] ?? 1;
      const bl = farmZone.vx?.[ty + 1]?.[tx] ?? 1;
      if (tl !== 1 || tr !== 1 || br !== 1 || bl !== 1) continue;

      if (farmZone.pavement?.[ty]?.[tx]) continue;
      if (farmZone.stone?.[ty]?.[tx]) continue;
      if (bridgeSet.has(`${tx},${ty}`)) continue;

      // Keep exits and building door aprons clear
      const nearExit = (farmZone.exits || []).some(
        (ex) => tx >= ex.x0 - 1 && tx <= ex.x1 + 1 && ty >= ex.y0 - 1 && ty <= ex.y1 + 1
      );
      if (nearExit) continue;

      // Keep clear of solid objects, ranch gates, and feeders
      const cx = tx * SRC_TILE + SRC_TILE / 2;
      const cy = ty * SRC_TILE + SRC_TILE / 2;
      const hitsObj = (farmZone.objects || []).some((o) => {
        if (o.kind === "ranch-gate" || o.kind === "animal-feeder") {
          const ox = o.x - 4;
          const oy = o.y - 4;
          const ow = (o.w || 32) + 8;
          const oh = 24;
          return cx >= ox && cx <= ox + ow && cy >= oy && cy <= oy + oh;
        }
        if (!o.col) return false;
        return cx >= o.col.x && cx <= o.col.x + o.col.w && cy >= o.col.y && cy <= o.col.y + o.col.h;
      });
      if (hitsObj) continue;

      candidates.push({ tx, ty });
    }
  }

  // Deterministic Fisher-Yates shuffle seeded by UTC day
  const rng = mulberry32((utcDay + 1) * 2654435761);
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  const out: Record<string, boolean> = {};
  const limit = Math.min(targetCount, candidates.length);
  for (let i = 0; i < limit; i++) {
    const { tx, ty } = candidates[i];
    out[`${tx},${ty}`] = true;
  }
  return out;
}
