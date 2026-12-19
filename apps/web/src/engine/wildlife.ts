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

interface RabbitPalette {
  base: string;
  hi: string;
  shade: string;
}

function getRabbitPalette(id: string): RabbitPalette {
  if (id === "w_rab2") {
    return { base: "#d4a678", hi: "#f0c99e", shade: "#a6774d" };
  }
  if (id === "w_rab3") {
    return { base: "#d6d1ca", hi: "#f0ece4", shade: "#a8a097" };
  }
  return { base: "#efe4d2", hi: "#fffaf2", shade: "#cbb9a3" };
}

export function createWildAnimals(): WildAnimal[] {
  return [
    // Whispering Woods & Mine Cave Entrance (stay west of the x=368 river)
    { id: "w_rab1", zone: "forest", species: "rabbit", x: 144, y: 88, vx: 0, vy: 0, dir: "right", hopPhase: 0.2, waitTimer: 1.0, homeX: 144, homeY: 88 },
    { id: "w_rab2", zone: "forest", species: "rabbit", x: 236, y: 168, vx: 0, vy: 0, dir: "left", hopPhase: 1.4, waitTimer: 0.6, homeX: 236, homeY: 168 },
    { id: "w_rab3", zone: "forest", species: "rabbit", x: 168, y: 268, vx: 0, vy: 0, dir: "right", hopPhase: 2.1, waitTimer: 1.6, homeX: 168, homeY: 268 },
    { id: "w_fox1", zone: "forest", species: "fox", x: 312, y: 118, vx: 0, vy: 0, dir: "left", hopPhase: 0.5, waitTimer: 0.9, homeX: 312, homeY: 118 },
    { id: "w_fox2", zone: "forest", species: "fox", x: 212, y: 224, vx: 0, vy: 0, dir: "right", hopPhase: 1.9, waitTimer: 1.4, homeX: 212, homeY: 224 },

    // Harbor Sandy Beach (shore sand spans y=192..272 above ocean y>=288)
    { id: "w_crab1", zone: "harbor", species: "crab", x: 128, y: 266, vx: 0, vy: 0, dir: "right", hopPhase: 0, waitTimer: 0.4, homeX: 128, homeY: 266 },
    { id: "w_crab2", zone: "harbor", species: "crab", x: 364, y: 264, vx: 0, vy: 0, dir: "left", hopPhase: 1.2, waitTimer: 0.9, homeX: 364, homeY: 264 },
    { id: "w_crab3", zone: "harbor", species: "crab", x: 508, y: 264, vx: 0, vy: 0, dir: "left", hopPhase: 2.3, waitTimer: 0.7, homeX: 508, homeY: 264 },
    { id: "w_gull1", zone: "harbor", species: "seagull", x: 252, y: 252, vx: 0, vy: 0, dir: "right", hopPhase: 0.7, waitTimer: 1.3, homeX: 252, homeY: 252 },
    { id: "w_gull2", zone: "harbor", species: "seagull", x: 424, y: 254, vx: 0, vy: 0, dir: "left", hopPhase: 2.0, waitTimer: 1.0, homeX: 424, homeY: 254 },
  ];
}

export interface WildObstacle {
  x: number;
  y: number;
  w: number;
  h: number;
}

const CRITTER_HALF_W = 5;
const CRITTER_TOP = 4;
const CRITTER_BOTTOM = 2;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function collidesWithObstacles(
  cx: number,
  cy: number,
  obstacles: ReadonlyArray<WildObstacle>
): boolean {
  const x0 = cx - CRITTER_HALF_W;
  const x1 = cx + CRITTER_HALF_W;
  const y0 = cy - CRITTER_TOP;
  const y1 = cy + CRITTER_BOTTOM;
  for (const o of obstacles) {
    if (o.w <= 0 || o.h <= 0) continue;
    if (x1 > o.x && x0 < o.x + o.w && y1 > o.y && y0 < o.y + o.h) {
      return true;
    }
  }
  return false;
}

function pathBlocked(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  obstacles: ReadonlyArray<WildObstacle>
): boolean {
  const dist = Math.hypot(toX - fromX, toY - fromY);
  const steps = Math.max(1, Math.ceil(dist / 4));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (collidesWithObstacles(fromX + (toX - fromX) * t, fromY + (toY - fromY) * t, obstacles)) {
      return true;
    }
  }
  return false;
}

function moveWithObstacles(
  a: WildAnimal,
  dt: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  obstacles: ReadonlyArray<WildObstacle>
): void {
  const targetX = clamp(a.x + a.vx * dt, minX, maxX);
  const targetY = clamp(a.y + a.vy * dt, minY, maxY);
  if (targetX === a.x && targetY === a.y) return;

  if (!pathBlocked(a.x, a.y, targetX, targetY, obstacles)) {
    a.x = targetX;
    a.y = targetY;
    return;
  }

  // Axis-separated sliding along fences, walls, and building edges
  const canSlideX = Math.abs(targetX - a.x) > 0.01 && !pathBlocked(a.x, a.y, targetX, a.y, obstacles);
  const canSlideY = Math.abs(targetY - a.y) > 0.01 && !pathBlocked(a.x, a.y, a.x, targetY, obstacles);
  if (canSlideX) {
    a.x = targetX;
    a.vy = 0;
    return;
  }
  if (canSlideY) {
    a.y = targetY;
    a.vx = 0;
    return;
  }

  // Blocked head-on: steer into an unobstructed perpendicular or reverse heading
  const speed = Math.hypot(a.vx, a.vy);
  if (speed > 0.5) {
    const baseAngle = Math.atan2(a.vy, a.vx);
    const yScale = a.species === "crab" ? 0.32 : 0.65;
    const offsets = [Math.PI / 2, -Math.PI / 2, (3 * Math.PI) / 4, (-3 * Math.PI) / 4, Math.PI];
    for (const off of offsets) {
      const ang = baseAngle + off;
      const cvx = Math.cos(ang) * speed;
      const cvy = Math.sin(ang) * speed * yScale;
      const cx = clamp(a.x + cvx * dt, minX, maxX);
      const cy = clamp(a.y + cvy * dt, minY, maxY);
      if ((Math.abs(cx - a.x) > 0.01 || Math.abs(cy - a.y) > 0.01) && !pathBlocked(a.x, a.y, cx, cy, obstacles)) {
        a.vx = cvx;
        a.vy = cvy;
        a.x = cx;
        a.y = cy;
        return;
      }
    }
  }

  // Fully cornered: pause cleanly instead of clipping into the obstacle
  a.vx = 0;
  a.vy = 0;
  a.waitTimer = 0.3 + Math.random() * 0.5;
}

export function updateWildAnimals(
  animals: WildAnimal[],
  activeZoneId: string,
  playerXSrc: number,
  playerYSrc: number,
  dt: number,
  obstacles?: ReadonlyArray<{ x: number; y: number; w: number; h: number }>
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
        if (homeDist > 68) {
          a.vx = (toHomeX / homeDist) * speed;
          a.vy = (toHomeY / homeDist) * speed;
        } else {
          a.vx = Math.cos(angle) * speed;
          a.vy = Math.sin(angle) * speed * (a.species === "crab" ? 0.32 : 0.65);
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

    const minX = a.zone === "harbor" ? 56 : 48;
    const maxX = a.zone === "harbor" ? 576 : 340;
    const minY = a.zone === "harbor" ? 216 : 64;
    const maxY = a.zone === "harbor" ? 268 : 392;
    if (obstacles && obstacles.length > 0) {
      moveWithObstacles(a, dt, minX, maxX, minY, maxY, obstacles);
    } else {
      a.x = clamp(a.x + a.vx * dt, minX, maxX);
      a.y = clamp(a.y + a.vy * dt, minY, maxY);
    }
    if (Math.abs(a.vx) > 2) a.dir = a.vx >= 0 ? "right" : "left";
    if (Math.hypot(a.vx, a.vy) > 2) a.hopPhase += dt * 11;
  }
}

function p(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  ctx.fillStyle = col;
  ctx.fillRect(x, y, w, h);
}

function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number
): void {
  ctx.fillStyle = "rgba(22, 16, 10, 0.28)";
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(18, 12, 8, 0.16)";
  ctx.beginPath();
  ctx.ellipse(x, y + 0.5, Math.max(4, rx * 0.68), Math.max(1.5, ry * 0.62), 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawRabbitSprite(ctx: CanvasRenderingContext2D, a: WildAnimal, nowMs: number, moving: boolean, hop: number): void {
  const pal = getRabbitPalette(a.id);
  const earTwitch = !moving && Math.sin(nowMs * 0.005 + a.homeX) > 0.84 ? 1 : 0;
  const airborne = hop >= 0.7;
  const earBack = airborne ? -1 : 0;

  // Fluffy cottontail
  p(ctx, -7, -6, 3, 4, OUTLINE);
  p(ctx, -6, -5, 2, 2, "#ffffff");
  p(ctx, -6, -4, 1, 1, "#dfd5c9");

  // Plump shaded woodland body & haunch
  p(ctx, -5, -8, 10, 7, OUTLINE);
  p(ctx, -4, -7, 8, 5, pal.base);
  p(ctx, -3, -7, 6, 2, pal.hi);
  p(ctx, -4, -4, 7, 2, pal.shade);

  // Rounded cheek & head
  p(ctx, 0, -11, 7, 6, OUTLINE);
  p(ctx, 1, -10, 5, 4, pal.base);
  p(ctx, 2, -10, 3, 2, pal.hi);
  p(ctx, 5, -8, 2, 2, pal.hi);
  p(ctx, 6, -7, 1, 1, "#e88b94"); // pink nose
  p(ctx, 4, -9, 1, 1, "#1c1420"); // glossy dark eye
  p(ctx, 3, -9, 1, 1, "#fffaf0"); // eye glint

  // Long shaded twin ears with pink inner channel
  p(ctx, 0 + earBack, -16 + earTwitch, 3, 6, OUTLINE);
  p(ctx, 3 + earBack, -15, 2, 5, OUTLINE);
  p(ctx, 1 + earBack, -15 + earTwitch, 1, 4, pal.base);
  p(ctx, 3 + earBack, -14, 1, 3, "#f2b1b4");

  if (airborne) {
    // Stretched hind kick & reaching front paws mid-leap
    p(ctx, -5, -2, 3, 2, OUTLINE);
    p(ctx, -4, -1, 2, 1, pal.hi);
    p(ctx, 4, -3, 3, 2, OUTLINE);
    p(ctx, 5, -2, 1, 1, pal.hi);
  } else {
    // Grounded hind foot + front paw planted firmly on y = 0
    p(ctx, -3, -3, 4, 3, OUTLINE);
    p(ctx, -2, -2, 2, 1, pal.hi);
    p(ctx, 2, -2, 3, 2, OUTLINE);
    p(ctx, 3, -1, 1, 1, pal.hi);
  }
}

function drawFoxSprite(ctx: CanvasRenderingContext2D, a: WildAnimal, nowMs: number, moving: boolean): void {
  const swish = Math.round(Math.sin(nowMs * 0.004 + a.homeX + a.hopPhase * 0.35));
  const stride = moving ? Math.round(Math.sin(a.hopPhase)) : 0;

  // Lush sculpted bushy tail with cream-white tip
  p(ctx, -13, -10 + swish, 6, 4, OUTLINE);
  p(ctx, -10, -9 + swish, 6, 4, OUTLINE);
  p(ctx, -9, -8 + swish, 4, 2, "#d96226");
  p(ctx, -8, -9 + swish, 3, 1, "#f0883e");
  p(ctx, -12, -9 + swish, 3, 2, "#fff5e4");
  p(ctx, -11, -8 + swish, 2, 1, "#e6d2b5");

  // Sleek fox torso & fluffy cream chest ruff
  p(ctx, -6, -10, 11, 7, OUTLINE);
  p(ctx, -5, -9, 9, 5, "#d96226");
  p(ctx, -4, -9, 6, 2, "#f0883e");
  p(ctx, -5, -6, 8, 2, "#a84116");
  p(ctx, 2, -8, 3, 4, "#fff5e4");
  p(ctx, 2, -5, 3, 1, "#e6d2b5");

  // Alert fox head, pointed dark-tipped ears & sharp muzzle
  p(ctx, 1, -14, 7, 6, OUTLINE);
  p(ctx, 1, -17, 3, 3, OUTLINE);
  p(ctx, 5, -17, 3, 3, OUTLINE);
  p(ctx, 2, -16, 1, 1, "#2b1a14");
  p(ctx, 6, -16, 1, 1, "#2b1a14");
  p(ctx, 2, -15, 1, 2, "#fff5e4");
  p(ctx, 6, -15, 1, 2, "#d96226");
  p(ctx, 2, -13, 5, 4, "#d96226");
  p(ctx, 3, -13, 3, 2, "#f0883e");
  // Snout + cream cheek + nose + eye glint
  p(ctx, 7, -11, 4, 3, OUTLINE);
  p(ctx, 7, -10, 3, 1, "#d96226");
  p(ctx, 5, -9, 5, 1, "#fff5e4");
  p(ctx, 9, -10, 1, 1, "#1a110b");
  p(ctx, 6, -12, 1, 1, "#1a110b");
  p(ctx, 5, -12, 1, 1, "#fffaf0");

  // Four articulated dark-stocking legs (diagonal pairs plant cleanly on y = 0)
  const liftA = stride > 0 ? -1 : 0;
  const liftB = stride < 0 ? -1 : 0;
  // Far back (-4) & near front (3) pair A
  p(ctx, -4, -4 + liftA, 2, 4, OUTLINE);
  p(ctx, -3, -3 + liftA, 1, 2, "#3a231c");
  p(ctx, 3, -4 + liftA, 2, 4, OUTLINE);
  p(ctx, 4, -3 + liftA, 1, 2, "#3a231c");
  // Near back (-6) & far front (1) pair B
  p(ctx, -6, -4 + liftB, 2, 4, OUTLINE);
  p(ctx, -5, -3 + liftB, 1, 2, "#593428");
  p(ctx, 1, -4 + liftB, 2, 4, OUTLINE);
  p(ctx, 2, -3 + liftB, 1, 2, "#593428");
}

function drawCrabSprite(ctx: CanvasRenderingContext2D, a: WildAnimal, nowMs: number, moving: boolean): void {
  const clawWave = moving
    ? Math.round(Math.sin(a.hopPhase * 1.4))
    : Math.sin(nowMs * 0.004 + a.homeY) > 0.72
      ? 1
      : 0;
  const blink = Math.sin(nowMs * 0.0035 + a.homeX) > 0.94;
  const scuttle = moving ? Math.round(Math.sin(a.hopPhase * 1.6)) : 0;
  const liftA = scuttle > 0 ? -1 : 0;
  const liftB = scuttle < 0 ? -1 : 0;

  // Six jointed shore-crab walking legs (3 per side, planted cleanly on sand at y = 0)
  p(ctx, -8, -5 + liftA, 2, 5, OUTLINE);
  p(ctx, -7, -4 + liftA, 1, 3, "#b83020");
  p(ctx, -6, -4 + liftB, 2, 4, OUTLINE);
  p(ctx, -5, -3 + liftB, 1, 2, "#d9412b");
  p(ctx, -4, -3 + liftA, 2, 3, OUTLINE);
  p(ctx, -3, -3 + liftA, 1, 2, "#d9412b");

  p(ctx, 2, -3 + liftB, 2, 3, OUTLINE);
  p(ctx, 3, -3 + liftB, 1, 2, "#d9412b");
  p(ctx, 4, -4 + liftA, 2, 4, OUTLINE);
  p(ctx, 5, -3 + liftA, 1, 2, "#d9412b");
  p(ctx, 6, -5 + liftB, 2, 5, OUTLINE);
  p(ctx, 7, -4 + liftB, 1, 3, "#b83020");

  // Rounded coral-red carapace with specular highlight
  p(ctx, -6, -9, 12, 7, OUTLINE);
  p(ctx, -7, -7, 14, 4, OUTLINE);
  p(ctx, -5, -8, 10, 5, "#d9412b");
  p(ctx, -6, -6, 12, 2, "#d9412b");
  p(ctx, -4, -8, 8, 2, "#f26b4e");
  p(ctx, -2, -8, 3, 1, "#ff9b7d");
  p(ctx, -4, -4, 8, 1, "#9e281b");
  p(ctx, -2, -6, 1, 1, "#9e281b");
  p(ctx, 1, -6, 1, 1, "#9e281b");

  // Twin raised crab eye-stalks
  p(ctx, -4, -12, 2, 3, OUTLINE);
  p(ctx, 2, -12, 2, 3, OUTLINE);
  p(ctx, -3, -11, 1, 2, blink ? "#d9412b" : "#fffaf0");
  p(ctx, 2, -11, 1, 2, blink ? "#d9412b" : "#fffaf0");
  if (!blink) {
    p(ctx, -3, -11, 1, 1, "#1c1420");
    p(ctx, 2, -11, 1, 1, "#1c1420");
  }

  // Two sculpted raised pincer claws with snapping nipper notch
  // Left claw
  p(ctx, -9, -11 + clawWave, 4, 4, OUTLINE);
  p(ctx, -8, -10 + clawWave, 2, 2, "#f26b4e");
  p(ctx, -8, -11 + clawWave, 1, 1, "#ff9b7d");
  p(ctx, -7, -7 + Math.floor(clawWave / 2), 2, 2, OUTLINE);
  // Right claw
  p(ctx, 5, -11 - clawWave, 4, 4, OUTLINE);
  p(ctx, 6, -10 - clawWave, 2, 2, "#f26b4e");
  p(ctx, 7, -11 - clawWave, 1, 1, "#ff9b7d");
  p(ctx, 5, -7 - Math.floor(clawWave / 2), 2, 2, OUTLINE);
}

function drawSeagullSprite(ctx: CanvasRenderingContext2D, a: WildAnimal, nowMs: number, moving: boolean): void {
  const speed = Math.hypot(a.vx, a.vy);
  const flapping = moving && speed > 26;
  const peck = !moving && Math.sin(nowMs * 0.004 + a.homeX) > 0.72 ? 2 : 0;
  const waddle = moving ? Math.round(Math.sin(a.hopPhase * 1.2)) : 0;
  const flapLift = flapping ? Math.round(Math.abs(Math.sin(nowMs * 0.025)) * 2) : 0;

  // Two golden-orange legs & webbed feet resting cleanly at y = 0
  p(ctx, -2, -3 + (waddle > 0 ? -1 : 0), 1, 3, "#e89424");
  p(ctx, -2, -1 + (waddle > 0 ? -1 : 0), 2, 1, "#c97214");
  p(ctx, 1, -3 + (waddle < 0 ? -1 : 0), 1, 3, "#e89424");
  p(ctx, 1, -1 + (waddle < 0 ? -1 : 0), 2, 1, "#c97214");

  // Rounded snowy-white gull body & charcoal tail feathers
  p(ctx, -7, -8, 4, 3, OUTLINE);
  p(ctx, -6, -7, 2, 1, "#2c3542");
  p(ctx, -5, -10, 10, 7, OUTLINE);
  p(ctx, -4, -9, 8, 5, "#f5f7fa");
  p(ctx, -3, -5, 6, 1, "#dce5f0");

  // Slate-blue wing (folded calmly or raised gently while fluttering)
  if (flapping) {
    p(ctx, -4, -14 - flapLift, 7, 5, OUTLINE);
    p(ctx, -3, -13 - flapLift, 5, 3, "#8fa3b8");
    p(ctx, -3, -11 - flapLift, 4, 1, "#66798f");
    p(ctx, -5, -13 - flapLift, 2, 2, "#2c3542");
  } else {
    p(ctx, -4, -9, 6, 4, OUTLINE);
    p(ctx, -3, -8, 4, 2, "#8fa3b8");
    p(ctx, -2, -7, 3, 1, "#66798f");
    p(ctx, -5, -8, 2, 2, "#2c3542");
  }

  // Snowy head + expressive dark eye + hooked golden beak with red tip
  p(ctx, 1, -14 + peck, 6, 6, OUTLINE);
  p(ctx, 2, -13 + peck, 4, 4, "#f7f9fc");
  p(ctx, 3, -13 + peck, 2, 1, "#ffffff");
  p(ctx, 4, -12 + peck, 1, 1, "#17202b");
  p(ctx, 7, -11 + peck, 4, 3, OUTLINE);
  p(ctx, 7, -10 + peck, 3, 2, "#f2ad2e");
  p(ctx, 9, -9 + peck, 1, 1, "#d9532f");
}

export function drawWildAnimal(
  ctx: CanvasRenderingContext2D,
  a: WildAnimal,
  nowMs: number,
  scale = 2
): void {
  const moving = Math.hypot(a.vx, a.vy) > 2;
  const speed = Math.hypot(a.vx, a.vy);
  // Only rabbits hop across the ground; foxes, crabs, and strolling gulls stay planted
  const hop =
    a.species === "rabbit" && moving
      ? Math.abs(Math.sin(a.hopPhase)) * 3.5
      : a.species === "seagull" && moving && speed > 26
        ? Math.abs(Math.sin(a.hopPhase * 1.1)) * 2
        : 0;
  const x = Math.round(a.x * scale);
  const y = Math.round(a.y * scale);

  const shadowShrink = Math.max(0.7, 1 - hop * 0.07);
  const baseShadow =
    a.species === "fox"
      ? { rx: 13, ry: 4 }
      : a.species === "crab"
        ? { rx: 11, ry: 3.5 }
        : a.species === "seagull"
          ? { rx: 10, ry: 3.5 }
          : { rx: 9.5, ry: 3.5 };
  drawGroundShadow(ctx, x, y, baseShadow.rx * shadowShrink, baseShadow.ry * shadowShrink);

  ctx.save();
  ctx.translate(x, y - Math.round(hop * scale));
  ctx.scale(a.dir === "left" ? -scale : scale, scale);

  if (a.species === "rabbit") {
    drawRabbitSprite(ctx, a, nowMs, moving, hop);
  } else if (a.species === "fox") {
    drawFoxSprite(ctx, a, nowMs, moving);
  } else if (a.species === "crab") {
    drawCrabSprite(ctx, a, nowMs, moving);
  } else {
    drawSeagullSprite(ctx, a, nowMs, moving);
  }

  ctx.restore();
}
