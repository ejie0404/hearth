export type WildSpecies = "rabbit" | "fox" | "seagull" | "crab";

export interface WildAnimal {
  id: string;
  zone: "forest" | "harbor";
  species: WildSpecies;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: "left" | "right";
  hopPhase: number;
  waitTimer: number;
  homeX: number;
  homeY: number;
}

const OUTLINE = "#2b1a14";

export function createWildAnimals(): WildAnimal[] {
  return [
    { id: "w_rab1", zone: "forest", species: "rabbit", x: 184, y: 118, vx: 0, vy: 0, dir: "right", hopPhase: 0.2, waitTimer: 1.2, homeX: 184, homeY: 118 },
    { id: "w_rab2", zone: "forest", species: "rabbit", x: 292, y: 168, vx: 0, vy: 0, dir: "left", hopPhase: 1.4, waitTimer: 0.6, homeX: 292, homeY: 168 },
    { id: "w_rab3", zone: "forest", species: "rabbit", x: 152, y: 268, vx: 0, vy: 0, dir: "right", hopPhase: 2.1, waitTimer: 1.8, homeX: 152, homeY: 268 },
    { id: "w_fox1", zone: "forest", species: "fox", x: 356, y: 108, vx: 0, vy: 0, dir: "left", hopPhase: 0.5, waitTimer: 0.9, homeX: 356, homeY: 108 },
    { id: "w_fox2", zone: "forest", species: "fox", x: 220, y: 204, vx: 0, vy: 0, dir: "right", hopPhase: 1.9, waitTimer: 1.5, homeX: 220, homeY: 204 },

    { id: "w_crab1", zone: "harbor", species: "crab", x: 148, y: 318, vx: 0, vy: 0, dir: "right", hopPhase: 0, waitTimer: 0.4, homeX: 148, homeY: 318 },
    { id: "w_crab2", zone: "harbor", species: "crab", x: 344, y: 326, vx: 0, vy: 0, dir: "left", hopPhase: 1.2, waitTimer: 0.9, homeX: 344, homeY: 326 },
    { id: "w_crab3", zone: "harbor", species: "crab", x: 520, y: 312, vx: 0, vy: 0, dir: "left", hopPhase: 2.3, waitTimer: 0.7, homeX: 520, homeY: 312 },
    { id: "w_gull1", zone: "harbor", species: "seagull", x: 224, y: 274, vx: 0, vy: 0, dir: "right", hopPhase: 0.7, waitTimer: 1.4, homeX: 224, homeY: 274 },
    { id: "w_gull2", zone: "harbor", species: "seagull", x: 432, y: 268, vx: 0, vy: 0, dir: "left", hopPhase: 2.0, waitTimer: 1.1, homeX: 432, homeY: 268 },
  ];
}

export function updateWildAnimals(
  animals: WildAnimal[],
  activeZoneId: string,
  playerXSrc: number,
  playerYSrc: number,
  dt: number
): void {
  for (const a of animals) {
    if (a.zone !== activeZoneId) continue;
    const dx = a.x - playerXSrc;
    const dy = a.y - playerYSrc;
    const dist = Math.hypot(dx, dy);

    if (dist < 42 && dist > 1) {
      const speed = a.species === "fox" ? 40 : a.species === "rabbit" ? 44 : 34;
      a.vx = (dx / dist) * speed;
      a.vy = (dy / dist) * speed * 0.65;
      a.waitTimer = 0.6;
    } else if (a.waitTimer > 0) {
      a.waitTimer -= dt;
      a.vx = 0;
      a.vy = 0;
      if (a.waitTimer <= 0) {
        const angle = Math.random() * Math.PI * 2;
        const speed = a.species === "crab" ? 16 : a.species === "seagull" ? 18 : 22;
        const toHomeX = a.homeX - a.x;
        const toHomeY = a.homeY - a.y;
        const homeDist = Math.hypot(toHomeX, toHomeY);
        if (homeDist > 72) {
          a.vx = (toHomeX / homeDist) * speed;
          a.vy = (toHomeY / homeDist) * speed;
        } else {
          a.vx = Math.cos(angle) * speed;
          a.vy = Math.sin(angle) * speed * (a.species === "crab" ? 0.35 : 0.7);
        }
        a.waitTimer = -(0.7 + Math.random() * 1.1);
      }
    } else {
      a.waitTimer += dt;
      if (a.waitTimer >= 0) {
        a.vx = 0;
        a.vy = 0;
        a.waitTimer = 0.9 + Math.random() * 1.8;
      }
    }

    const nextX = a.x + a.vx * dt;
    const nextY = a.y + a.vy * dt;
    const minY = a.zone === "harbor" ? 248 : 56;
    const maxY = a.zone === "harbor" ? 284 : 400;
    a.x = Math.max(40, Math.min(592, nextX));
    a.y = Math.max(minY, Math.min(maxY, nextY));
    if (Math.abs(a.vx) > 2) a.dir = a.vx >= 0 ? "right" : "left";
    if (Math.hypot(a.vx, a.vy) > 2) a.hopPhase += dt * 11;
  }
}

function p(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  ctx.fillStyle = col;
  ctx.fillRect(x, y, w, h);
}

export function drawWildAnimal(
  ctx: CanvasRenderingContext2D,
  a: WildAnimal,
  nowMs: number,
  scale = 2
): void {
  const moving = Math.hypot(a.vx, a.vy) > 2;
  const hop = moving ? Math.abs(Math.sin(a.hopPhase)) * (a.species === "rabbit" ? 3 : 1.5) : 0;
  const x = Math.round(a.x * scale);
  const y = Math.round(a.y * scale);

  ctx.fillStyle = "rgba(25, 20, 15, 0.25)";
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y - Math.round(hop * scale));
  ctx.scale(a.dir === "left" ? -scale : scale, scale);

  if (a.species === "rabbit") {
    // Rounded GBA woodland rabbit with shaded ears & cotton tail
    p(ctx, -4, -6, 8, 5, OUTLINE);
    p(ctx, -5, -5, 9, 4, OUTLINE);
    p(ctx, -3, -5, 6, 3, "#efe6d8");
    p(ctx, -2, -5, 4, 1, "#fffaf2");
    p(ctx, -5, -4, 2, 2, "#ffffff"); // cotton tail
    p(ctx, 1, -10, 2, 5, OUTLINE);
    p(ctx, 3, -9, 2, 4, OUTLINE);
    p(ctx, 1, -9, 1, 3, "#efe6d8");
    p(ctx, 3, -8, 1, 2, "#f2b8b5");
    p(ctx, 3, -5, 1, 1, "#2b1a14");
    p(ctx, 4, -3, 1, 1, "#e68a8a");
  } else if (a.species === "fox") {
    // Shaded GBA red pinewood fox with fluffy white-tipped tail
    p(ctx, -6, -7, 11, 6, OUTLINE);
    p(ctx, -5, -6, 9, 4, "#d96b27");
    p(ctx, -4, -6, 6, 2, "#eb8b42");
    // Tail
    p(ctx, -10, -7, 5, 4, OUTLINE);
    p(ctx, -9, -6, 4, 2, "#d96b27");
    p(ctx, -10, -6, 2, 2, "#fff7ec");
    // Head & ears
    p(ctx, 1, -10, 6, 5, OUTLINE);
    p(ctx, 1, -12, 2, 2, OUTLINE);
    p(ctx, 4, -12, 2, 2, OUTLINE);
    p(ctx, 2, -9, 4, 3, "#d96b27");
    p(ctx, 4, -7, 3, 2, "#fff7ec");
    p(ctx, 5, -9, 1, 1, "#1a110b");
    p(ctx, 6, -7, 1, 1, "#1a110b");
  } else if (a.species === "crab") {
    const sc = moving ? Math.round(Math.sin(a.hopPhase * 1.4)) : 0;
    p(ctx, -5, -5, 10, 4, OUTLINE);
    p(ctx, -4, -4, 8, 3, "#e04f3a");
    p(ctx, -3, -4, 6, 1, "#f28168");
    p(ctx, -6, -6 + sc, 2, 2, "#e04f3a");
    p(ctx, 4, -6 - sc, 2, 2, "#e04f3a");
    p(ctx, -2, -6, 1, 1, OUTLINE);
    p(ctx, 1, -6, 1, 1, OUTLINE);
  } else {
    const peck = !moving && Math.sin(nowMs * 0.004 + a.homeX) > 0.78 ? 1 : 0;
    p(ctx, -4, -7, 8, 5, OUTLINE);
    p(ctx, -3, -6, 6, 3, "#f5f7fa");
    p(ctx, -2, -5, 4, 2, "#b4c2d1");
    p(ctx, 4, -5 + peck, 3, 2, "#e8982c");
    p(ctx, -1, -2, 1, 2, "#e8982c");
    p(ctx, 1, -2, 1, 2, "#e8982c");
    p(ctx, 2, -6, 1, 1, "#17202b");
  }

  ctx.restore();
}
