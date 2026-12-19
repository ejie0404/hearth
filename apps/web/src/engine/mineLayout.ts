import { isMineElevatorFloor, mineDepthInfo, mineRockHp, type MineNodeVariant } from "@hearthroot/shared";

export const MINE_WIDTH = 24;
export const MINE_HEIGHT = 18;
export const MINE_TILE_SRC = 16;
export const MINE_SCALE = 2;
export const MINE_TILE_REN = MINE_TILE_SRC * MINE_SCALE; // 32px
export const MINE_EXIT_TILES = { x0: 11, y0: 1, x1: 13, y1: 1 } as const;
export const MINE_ELEVATOR_TILE = { tx: 10, ty: 1 } as const;
export const MINE_SPAWN_TILE = { tx: 12, ty: 3 } as const;

export interface MineRockNode {
  tx: number;
  ty: number;
  hp: number;
  maxHp: number;
  variant: MineNodeVariant;
  crackSeed: number;
}

export interface GeneratedMineFloor {
  walls: boolean[][];
  rocks: MineRockNode[];
  floorProps: Array<{ tx: number; ty: number; kind: "pebble" | "fungi" | "puddle" | "rail" }>;
}

interface StratumPalette {
  wallDark: string;
  wallTop: string;
  wallFace: string;
  wallRim: string;
  floorBase: string;
  floorAlt: string;
  pebble: string;
  shadow: string;
}

const PALETTES: Record<1 | 2 | 3 | 4, StratumPalette> = {
  1: {
    wallDark: "#1a151d",
    wallTop: "#2c242d",
    wallFace: "#42363d",
    wallRim: "#5c4d52",
    floorBase: "#463d40",
    floorAlt: "#3b3337",
    pebble: "#594e50",
    shadow: "rgba(12, 8, 12, 0.45)",
  },
  2: {
    wallDark: "#161522",
    wallTop: "#252436",
    wallFace: "#38374d",
    wallRim: "#52516b",
    floorBase: "#373647",
    floorAlt: "#2d2d3d",
    pebble: "#4b4b61",
    shadow: "rgba(8, 8, 16, 0.5)",
  },
  3: {
    wallDark: "#11101c",
    wallTop: "#1f1d30",
    wallFace: "#2f2c45",
    wallRim: "#484463",
    floorBase: "#2b293b",
    floorAlt: "#232132",
    pebble: "#3f3b54",
    shadow: "rgba(6, 5, 14, 0.55)",
  },
  4: {
    wallDark: "#0e0b18",
    wallTop: "#1c162b",
    wallFace: "#2a2040",
    wallRim: "#463766",
    floorBase: "#221b30",
    floorAlt: "#1a1426",
    pebble: "#3a2e54",
    shadow: "rgba(5, 3, 12, 0.6)",
  },
};

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function isInEntrySafeZone(tx: number, ty: number): boolean {
  return tx >= 10 && tx <= 14 && ty >= 1 && ty <= 4;
}

/**
 * Generates an organic, GBA-style cavern layout with irregular rocky edges, chambers,
 * and depth-appropriate stone pillars, flood-fill verified from the entry ladder.
 */
export function generateMineFloor(floor: number): GeneratedMineFloor {
  const f = Math.max(1, Math.min(30, Math.floor(floor || 1)));
  const walls: boolean[][] = Array.from({ length: MINE_HEIGHT }, () =>
    Array.from({ length: MINE_WIDTH }, () => false)
  );

  // Perimeter rocky cavern walls (irregular 1-3 tiles thick)
  const archOffset = Math.floor(Math.random() * 100);
  for (let ty = 0; ty < MINE_HEIGHT; ty++) {
    for (let tx = 0; tx < MINE_WIDTH; tx++) {
      if (tx === 0 || tx === MINE_WIDTH - 1 || ty === 0 || ty === MINE_HEIGHT - 1) {
        walls[ty][tx] = true;
        continue;
      }
      const n = hash2(tx + archOffset, ty + f * 17);
      const distEdge = Math.min(tx, MINE_WIDTH - 1 - tx, ty, MINE_HEIGHT - 1 - ty);
      if (distEdge === 1 && n < 0.62) walls[ty][tx] = true;
      else if (distEdge === 2 && n < 0.28) walls[ty][tx] = true;
      else if ((tx < 4 || tx > MINE_WIDTH - 5) && (ty < 4 || ty > MINE_HEIGHT - 5) && n < 0.55) {
        walls[ty][tx] = true;
      }
    }
  }

  // Add 2..5 interior rock pillars / spurs to create distinct rooms and passages
  const pillarCount = f >= 15 ? 4 : f >= 8 ? 3 : 2;
  for (let p = 0; p < pillarCount; p++) {
    const cx = 4 + Math.floor(Math.random() * (MINE_WIDTH - 8));
    const cy = 5 + Math.floor(Math.random() * (MINE_HEIGHT - 8));
    const w = 1 + Math.floor(Math.random() * 3);
    const h = 1 + Math.floor(Math.random() * 2);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const px = cx + dx;
        const py = cy + dy;
        if (px > 1 && px < MINE_WIDTH - 2 && py > 1 && py < MINE_HEIGHT - 2 && !isInEntrySafeZone(px, py)) {
          walls[py][px] = true;
        }
      }
    }
  }

  // Always carve the entry ladder bay & safe landing
  for (let ty = 1; ty <= 4; ty++) {
    for (let tx = 10; tx <= 14; tx++) {
      walls[ty][tx] = false;
    }
  }

  // BFS flood-fill from spawn so there are zero isolated pockets
  const visited: boolean[][] = Array.from({ length: MINE_HEIGHT }, () =>
    Array.from({ length: MINE_WIDTH }, () => false)
  );
  const queue: Array<[number, number]> = [[MINE_SPAWN_TILE.tx, MINE_SPAWN_TILE.ty]];
  visited[MINE_SPAWN_TILE.ty][MINE_SPAWN_TILE.tx] = true;
  let openCount = 0;
  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    openCount++;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx <= 0 || nx >= MINE_WIDTH - 1 || ny <= 0 || ny >= MINE_HEIGHT - 1) continue;
      if (walls[ny][nx] || visited[ny][nx]) continue;
      visited[ny][nx] = true;
      queue.push([nx, ny]);
    }
  }

  // Seal unreachable pockets; if cavern ended up too cramped, carve an east-west gallery
  for (let ty = 1; ty < MINE_HEIGHT - 1; ty++) {
    for (let tx = 1; tx < MINE_WIDTH - 1; tx++) {
      if (!walls[ty][tx] && !visited[ty][tx]) {
        walls[ty][tx] = true;
      }
    }
  }
  if (openCount < 110) {
    for (let ty = 5; ty <= 12; ty++) {
      for (let tx = 5; tx <= 18; tx++) {
        walls[ty][tx] = false;
      }
    }
  }

  // Populate rocks (denser slightly on mid/deep floors, never blocking safe zone or hugging exit)
  const rocks: MineRockNode[] = [];
  const rockChance = f >= 15 ? 0.3 : f >= 8 ? 0.27 : 0.23;
  for (let ty = 2; ty < MINE_HEIGHT - 1; ty++) {
    for (let tx = 1; tx < MINE_WIDTH - 1; tx++) {
      if (walls[ty][tx] || isInEntrySafeZone(tx, ty)) continue;
      if (Math.random() < rockChance) {
        const vr = Math.random();
        let variant: MineNodeVariant = "rock";
        if (f >= 20) {
          variant = vr < 0.28 ? "crystal" : vr < 0.72 ? "dense" : "rock";
        } else if (f >= 14) {
          variant = vr < 0.16 ? "crystal" : vr < 0.6 ? "dense" : "rock";
        } else if (f >= 8) {
          variant = vr < 0.44 ? "dense" : "rock";
        } else {
          variant = vr < 0.12 ? "dense" : "rock";
        }
        const maxHp = mineRockHp(f, variant);
        rocks.push({
          tx,
          ty,
          hp: maxHp,
          maxHp,
          variant,
          crackSeed: Math.floor(Math.random() * 1000),
        });
      }
    }
  }

  // Scatter subtle floor props (pebbles, puddles, ambient fungi on deep layers)
  const floorProps: GeneratedMineFloor["floorProps"] = [];
  for (let ty = 2; ty < MINE_HEIGHT - 1; ty++) {
    for (let tx = 1; tx < MINE_WIDTH - 1; tx++) {
      if (walls[ty][tx]) continue;
      const h = hash2(tx * 13 + f, ty * 29);
      if (h < 0.12) {
        floorProps.push({ tx, ty, kind: "pebble" });
      } else if (h > 0.965 && !isInEntrySafeZone(tx, ty)) {
        floorProps.push({ tx, ty, kind: f >= 12 ? "fungi" : "puddle" });
      }
    }
  }
  floorProps.push({ tx: 11, ty: 2, kind: "rail" }, { tx: 13, ty: 2, kind: "rail" });

  return { walls, rocks, floorProps };
}

export function drawMineCavern(
  ctx: CanvasRenderingContext2D,
  layout: GeneratedMineFloor,
  floor: number,
  ladder: { tx: number; ty: number } | null,
  nowMs: number,
  deepestFloor = 1
): void {
  const depth = mineDepthInfo(floor);
  const pal = PALETTES[depth.tier];
  const walls = layout.walls;

  // Base deep rock backdrop
  ctx.fillStyle = pal.wallDark;
  ctx.fillRect(0, 0, MINE_WIDTH * MINE_TILE_REN, MINE_HEIGHT * MINE_TILE_REN);

  // Floor tiles & wall bevel cliffs
  for (let ty = 0; ty < MINE_HEIGHT; ty++) {
    for (let tx = 0; tx < MINE_WIDTH; tx++) {
      const px = tx * MINE_TILE_REN;
      const py = ty * MINE_TILE_REN;
      if (walls[ty][tx]) {
        ctx.fillStyle = pal.wallTop;
        ctx.fillRect(px, py, MINE_TILE_REN, MINE_TILE_REN);
        // Subtle bevel rock block lines
        ctx.fillStyle = pal.wallDark;
        if (hash2(tx + floor, ty * 3) < 0.45) {
          ctx.fillRect(px + 4, py + 8, 10, 2);
          ctx.fillRect(px + 18, py + 20, 8, 2);
        }
        // Cliff overhang whenever open floor lies immediately south
        if (ty + 1 < MINE_HEIGHT && !walls[ty + 1][tx]) {
          ctx.fillStyle = pal.wallFace;
          ctx.fillRect(px, py + MINE_TILE_REN - 12, MINE_TILE_REN, 12);
          ctx.fillStyle = pal.wallRim;
          ctx.fillRect(px, py + MINE_TILE_REN - 14, MINE_TILE_REN, 2);
          ctx.fillStyle = pal.wallDark;
          ctx.fillRect(px, py + MINE_TILE_REN - 2, MINE_TILE_REN, 2);
          // Cast cliff drop shadow onto open tile south
          ctx.fillStyle = pal.shadow;
          ctx.fillRect(px, py + MINE_TILE_REN, MINE_TILE_REN, 7);
        }
        // Rim edges along left/right open tiles
        if (tx + 1 < MINE_WIDTH && !walls[ty][tx + 1]) {
          ctx.fillStyle = pal.wallRim;
          ctx.fillRect(px + MINE_TILE_REN - 3, py, 3, MINE_TILE_REN);
        }
        if (tx - 1 >= 0 && !walls[ty][tx - 1]) {
          ctx.fillStyle = pal.wallDark;
          ctx.fillRect(px, py, 3, MINE_TILE_REN);
        }
      } else {
        ctx.fillStyle = (tx + ty) % 2 === 0 || hash2(tx, ty) < 0.65 ? pal.floorBase : pal.floorAlt;
        ctx.fillRect(px, py, MINE_TILE_REN, MINE_TILE_REN);
        // Faint crystal sparkle in Crystal Core floor tiles
        if (depth.tier === 4 && hash2(tx * 7, ty * 19) > 0.92 && Math.sin(nowMs * 0.004 + tx + ty) > 0.3) {
          ctx.fillStyle = "#8a70cf";
          ctx.fillRect(px + 12, py + 14, 2, 2);
        }
      }
    }
  }

  // Floor details
  for (const fp of layout.floorProps) {
    const px = fp.tx * MINE_TILE_REN;
    const py = fp.ty * MINE_TILE_REN;
    if (fp.kind === "pebble") {
      ctx.fillStyle = pal.pebble;
      ctx.fillRect(px + 8, py + 12, 4, 3);
      ctx.fillRect(px + 18, py + 20, 3, 2);
    } else if (fp.kind === "puddle") {
      ctx.fillStyle = "rgba(74, 110, 148, 0.38)";
      ctx.fillRect(px + 6, py + 10, 18, 10);
      ctx.fillStyle = "rgba(165, 210, 245, 0.35)";
      ctx.fillRect(px + 10, py + 12, 6, 2);
    } else if (fp.kind === "fungi") {
      ctx.fillStyle = "#3f7a74";
      ctx.fillRect(px + 12, py + 18, 8, 5);
      ctx.fillStyle = "#76e0d2";
      ctx.fillRect(px + 13, py + 16, 6, 3);
      ctx.fillStyle = "#2b1d18";
      ctx.fillRect(px + 15, py + 21, 2, 4);
    } else if (fp.kind === "rail") {
      // Entry timber beam & brace flanking ladder
      ctx.fillStyle = "#5c3b20";
      ctx.fillRect(px + 10, py - 24, 6, 28);
      ctx.fillStyle = "#855834";
      ctx.fillRect(px + 11, py - 24, 2, 28);
    }
  }

  // Up-ladder / Cave surface exit (tx=11..13, ty=1)
  const ex = MINE_EXIT_TILES.x0 * MINE_TILE_REN;
  const ey = MINE_EXIT_TILES.y0 * MINE_TILE_REN;
  const ew = 3 * MINE_TILE_REN;
  ctx.fillStyle = "#0e090c";
  ctx.fillRect(ex + 6, ey + 2, ew - 12, MINE_TILE_REN + 18);
  // Warm timber frame around up-shaft
  ctx.fillStyle = "#7a4e2a";
  ctx.fillRect(ex + 4, ey, ew - 8, 5);
  ctx.fillStyle = "#b5834c";
  ctx.fillRect(ex + 18, ey + 2, 5, MINE_TILE_REN + 14);
  ctx.fillRect(ex + ew - 23, ey + 2, 5, MINE_TILE_REN + 14);
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(ex + 18, ey + 8 + i * 10, ew - 36, 4);
  }

  // Small GBA wooden floor sign plaque beside exit showing current floor B{floor}
  const sx = 14 * MINE_TILE_REN + 4;
  const sy = 1 * MINE_TILE_REN + 6;
  ctx.fillStyle = "#2b1a12";
  ctx.fillRect(sx + 10, sy + 14, 4, 10);
  ctx.fillRect(sx, sy, 24, 16);
  ctx.fillStyle = "#a6703d";
  ctx.fillRect(sx + 2, sy + 2, 20, 12);
  ctx.fillStyle = "#fff1cf";
  ctx.font = "bold 9px monospace";
  ctx.textAlign = "center";
  ctx.fillText(`B${floor}`, sx + 12, sy + 11);
  ctx.textAlign = "left";

  // Mine Elevator lift cage at tx=10, ty=1 on elevator stops (B1, B5, B10, B15, B20, B25)
  if (isMineElevatorFloor(floor)) {
    const elx = MINE_ELEVATOR_TILE.tx * MINE_TILE_REN;
    const ely = MINE_ELEVATOR_TILE.ty * MINE_TILE_REN;
    // Recessed lift shaft & pulley cable into north rock wall
    ctx.fillStyle = "#0b080e";
    ctx.fillRect(elx + 2, ely - 4, MINE_TILE_REN - 4, MINE_TILE_REN + 4);
    ctx.fillStyle = "#3f3b4a";
    ctx.fillRect(elx + 15, ely - 10, 2, 8);
    // Iron & timber elevator frame
    ctx.fillStyle = "#2b2733";
    ctx.fillRect(elx + 2, ely, MINE_TILE_REN - 4, MINE_TILE_REN);
    ctx.fillStyle = "#7a5330";
    ctx.fillRect(elx + 4, ely + 2, MINE_TILE_REN - 8, MINE_TILE_REN - 2);
    // Dark inner cab + iron grate bars
    ctx.fillStyle = "#1b1621";
    ctx.fillRect(elx + 7, ely + 6, MINE_TILE_REN - 14, MINE_TILE_REN - 8);
    ctx.fillStyle = "#6c7385";
    for (let bx = elx + 10; bx <= elx + 20; bx += 5) {
      ctx.fillRect(bx, ely + 7, 2, MINE_TILE_REN - 10);
    }
    ctx.fillRect(elx + 7, ely + 16, MINE_TILE_REN - 14, 2);
    // Lift header plate & checkpoint lamp bulb (lit amber gold once B5+ unlocked)
    ctx.fillStyle = "#4d4e5e";
    ctx.fillRect(elx + 4, ely + 1, MINE_TILE_REN - 8, 4);
    ctx.fillStyle = deepestFloor >= 5 ? "#f5c85c" : "#5c5866";
    ctx.fillRect(elx + 14, ely + 2, 4, 3);
  }

  // Discovered ladder down
  if (ladder) {
    const lx = ladder.tx * MINE_TILE_REN;
    const ly = ladder.ty * MINE_TILE_REN;
    ctx.fillStyle = "#070509";
    ctx.fillRect(lx + 2, ly + 2, MINE_TILE_REN - 4, MINE_TILE_REN - 4);
    ctx.fillStyle = "#5c4a40";
    ctx.fillRect(lx + 1, ly + 1, MINE_TILE_REN - 2, 2);
    ctx.fillStyle = "#cf9854";
    ctx.fillRect(lx + 7, ly + 2, 4, MINE_TILE_REN - 4);
    ctx.fillRect(lx + MINE_TILE_REN - 11, ly + 2, 4, MINE_TILE_REN - 4);
    for (let r = 6; r < MINE_TILE_REN - 3; r += 7) {
      ctx.fillRect(lx + 7, ly + r, MINE_TILE_REN - 14, 3);
    }
  }
}

export function drawMineRockNode(
  ctx: CanvasRenderingContext2D,
  rock: MineRockNode,
  floor: number,
  natureImg: HTMLImageElement | undefined,
  rockFrame: { x: number; y: number; w: number; h: number } | undefined
): void {
  const rx = rock.tx * MINE_TILE_REN;
  const ry = rock.ty * MINE_TILE_REN;

  if (rock.variant === "rock" && floor < 8 && natureImg && rockFrame) {
    ctx.drawImage(natureImg, rockFrame.x, rockFrame.y, rockFrame.w, rockFrame.h, rx, ry, MINE_TILE_REN, MINE_TILE_REN);
  } else {
    // Classic 2000s pixel-art denser granite / basalt / crystal-crust boulders
    const outline = "#16111a";
    const body =
      rock.variant === "crystal"
        ? "#3d3359"
        : rock.variant === "dense"
        ? floor >= 15
          ? "#46495c"
          : "#56586b"
        : "#696775";
    const light =
      rock.variant === "crystal"
        ? "#675791"
        : rock.variant === "dense"
        ? "#7b7f96"
        : "#9390a1";
    const shade =
      rock.variant === "crystal"
        ? "#261e3b"
        : rock.variant === "dense"
        ? "#313342"
        : "#454352";

    // Ground shadow
    ctx.fillStyle = "rgba(8, 6, 12, 0.45)";
    ctx.fillRect(rx + 4, ry + 25, 24, 4);

    // Chunky GBA rounded boulder silhouette
    ctx.fillStyle = outline;
    ctx.fillRect(rx + 6, ry + 4, 20, 22);
    ctx.fillRect(rx + 4, ry + 7, 24, 17);
    ctx.fillRect(rx + 2, ry + 11, 28, 11);

    ctx.fillStyle = body;
    ctx.fillRect(rx + 6, ry + 6, 20, 18);
    ctx.fillRect(rx + 4, ry + 10, 24, 12);

    ctx.fillStyle = light;
    ctx.fillRect(rx + 8, ry + 6, 14, 4);
    ctx.fillRect(rx + 6, ry + 9, 8, 4);

    ctx.fillStyle = shade;
    ctx.fillRect(rx + 6, ry + 20, 20, 4);
    ctx.fillRect(rx + 20, ry + 12, 6, 9);

    if (rock.variant === "crystal") {
      // Subtle crystal crust shards (hints at hard deep stone without spoiling loot)
      ctx.fillStyle = "#8776c2";
      ctx.fillRect(rx + 9, ry + 11, 4, 5);
      ctx.fillRect(rx + 18, ry + 14, 3, 4);
      ctx.fillStyle = "#d5cbff";
      ctx.fillRect(rx + 10, ry + 11, 2, 2);
    } else if (rock.variant === "dense") {
      // Jagged granite ridge accent
      ctx.fillStyle = outline;
      ctx.fillRect(rx + 12, ry + 11, 6, 2);
      ctx.fillRect(rx + 17, ry + 13, 2, 4);
    }
  }

  // Damage cracks & crisp HP pip bar once struck
  if (rock.hp < rock.maxHp) {
    const ratio = Math.max(0, rock.hp / rock.maxHp);
    ctx.fillStyle = "#18101c";
    ctx.fillRect(rx + 13, ry + 10, 3, 6);
    ctx.fillRect(rx + 15, ry + 14, 4, 3);
    if (ratio < 0.55) {
      ctx.fillRect(rx + 9, ry + 15, 5, 2);
      ctx.fillRect(rx + 17, ry + 9, 3, 5);
    }
    ctx.fillStyle = "#140e16";
    ctx.fillRect(rx + 5, ry + 26, 22, 4);
    ctx.fillStyle = ratio > 0.5 ? "#e6b84c" : "#e05a47";
    ctx.fillRect(rx + 6, ry + 27, Math.max(1, Math.round(20 * ratio)), 2);
  }
}

/**
 * Renders complete pitch-black darkness across the cave with only a tiny personal light cone
 * around the farmer (plus a very faint daylight spill at the B1 surface exit ladder).
 */
export function drawMineDarkness(
  ctx: CanvasRenderingContext2D,
  lightCanvas: HTMLCanvasElement,
  cw: number,
  ch: number,
  playerScreenX: number,
  playerScreenY: number,
  exitScreenX: number,
  exitScreenY: number,
  zoom: number,
  hasLantern: boolean,
  floor: number,
  nowMs: number,
  ladderPos: { tx: number; ty: number } | null = null,
  elevatorPos: { tx: number; ty: number } | null = null,
  glowProps: ReadonlyArray<{ tx: number; ty: number }> = []
): void {
  if (lightCanvas.width !== cw || lightCanvas.height !== ch) {
    lightCanvas.width = Math.max(1, cw);
    lightCanvas.height = Math.max(1, ch);
  }
  const lctx = lightCanvas.getContext("2d");
  if (!lctx) return;

  const flicker = Math.sin(nowMs * 0.011) * 1.4 + Math.cos(nowMs * 0.023) * 0.8;
  const innerR = (hasLantern ? 38 : 24) * zoom + flicker;
  const outerR = (hasLantern ? 114 : 82) * zoom + flicker * 1.5;

  const tileToScreen = (tx: number, ty: number, yFrac = 0.5) => ({
    x: exitScreenX + (tx + 0.5 - 12.5) * MINE_TILE_REN * zoom,
    y: exitScreenY + (ty + yFrac - 1.6) * MINE_TILE_REN * zoom,
  });
  const elevScreen = elevatorPos ? tileToScreen(elevatorPos.tx, elevatorPos.ty, 0.35) : null;
  const ladderScreen = ladderPos ? tileToScreen(ladderPos.tx, ladderPos.ty, 0.5) : null;
  const glowScreens = glowProps.map((gp) => tileToScreen(gp.tx, gp.ty, 0.55));

  lctx.save();
  lctx.globalCompositeOperation = "source-over";
  lctx.clearRect(0, 0, cw, ch);
  // Solid pitch black everywhere outside the tiny light pool
  lctx.fillStyle = "rgba(3, 2, 6, 0.995)";
  lctx.fillRect(0, 0, cw, ch);

  lctx.globalCompositeOperation = "destination-out";
  const cutout = lctx.createRadialGradient(
    playerScreenX,
    playerScreenY,
    Math.max(4, innerR),
    playerScreenX,
    playerScreenY,
    Math.max(12, outerR)
  );
  cutout.addColorStop(0, "rgba(0, 0, 0, 1)");
  cutout.addColorStop(0.55, "rgba(0, 0, 0, 0.72)");
  cutout.addColorStop(1, "rgba(0, 0, 0, 0)");
  lctx.fillStyle = cutout;
  lctx.beginPath();
  lctx.arc(playerScreenX, playerScreenY, outerR, 0, Math.PI * 2);
  lctx.fill();

  // Only B1 surface entrance receives a tiny daylight spill at the exit shaft
  if (floor === 1) {
    const exitR = 54 * zoom;
    const exitCut = lctx.createRadialGradient(exitScreenX, exitScreenY, 8 * zoom, exitScreenX, exitScreenY, exitR);
    exitCut.addColorStop(0, "rgba(0, 0, 0, 0.7)");
    exitCut.addColorStop(1, "rgba(0, 0, 0, 0)");
    lctx.fillStyle = exitCut;
    lctx.beginPath();
    lctx.arc(exitScreenX, exitScreenY, exitR, 0, Math.PI * 2);
    lctx.fill();
  }

  // Soft cutout around the elevator checkpoint lamp so it can be spotted in the dark
  if (elevScreen) {
    const elevR = 26 * zoom;
    const elevCut = lctx.createRadialGradient(elevScreen.x, elevScreen.y, 4 * zoom, elevScreen.x, elevScreen.y, elevR);
    elevCut.addColorStop(0, "rgba(0, 0, 0, 0.68)");
    elevCut.addColorStop(1, "rgba(0, 0, 0, 0)");
    lctx.fillStyle = elevCut;
    lctx.beginPath();
    lctx.arc(elevScreen.x, elevScreen.y, elevR, 0, Math.PI * 2);
    lctx.fill();
  }

  // Soft cutout around a discovered ladder down
  if (ladderScreen) {
    const ladR = 28 * zoom;
    const ladCut = lctx.createRadialGradient(ladderScreen.x, ladderScreen.y, 5 * zoom, ladderScreen.x, ladderScreen.y, ladR);
    ladCut.addColorStop(0, "rgba(0, 0, 0, 0.72)");
    ladCut.addColorStop(1, "rgba(0, 0, 0, 0)");
    lctx.fillStyle = ladCut;
    lctx.beginPath();
    lctx.arc(ladderScreen.x, ladderScreen.y, ladR, 0, Math.PI * 2);
    lctx.fill();
  }

  // Subtle bioluminescent cutouts around glowing fungi props
  for (const gs of glowScreens) {
    const glowR = 16 * zoom;
    const glowCut = lctx.createRadialGradient(gs.x, gs.y, 2 * zoom, gs.x, gs.y, glowR);
    glowCut.addColorStop(0, "rgba(0, 0, 0, 0.65)");
    glowCut.addColorStop(1, "rgba(0, 0, 0, 0)");
    lctx.fillStyle = glowCut;
    lctx.beginPath();
    lctx.arc(gs.x, gs.y, glowR, 0, Math.PI * 2);
    lctx.fill();
  }
  lctx.restore();

  ctx.drawImage(lightCanvas, 0, 0);

  // Subtle warm lantern glow ring inside the lit area
  ctx.save();
  const warmR = outerR * 0.85;
  const warm = ctx.createRadialGradient(playerScreenX, playerScreenY, 2, playerScreenX, playerScreenY, warmR);
  warm.addColorStop(0, hasLantern ? "rgba(255, 200, 115, 0.14)" : "rgba(255, 168, 86, 0.11)");
  warm.addColorStop(1, "rgba(255, 168, 86, 0)");
  ctx.fillStyle = warm;
  ctx.beginPath();
  ctx.arc(playerScreenX, playerScreenY, warmR, 0, Math.PI * 2);
  ctx.fill();

  if (elevScreen) {
    const ewR = 24 * zoom;
    const elevWarm = ctx.createRadialGradient(elevScreen.x, elevScreen.y, 2, elevScreen.x, elevScreen.y, ewR);
    elevWarm.addColorStop(0, "rgba(245, 200, 92, 0.14)");
    elevWarm.addColorStop(1, "rgba(245, 200, 92, 0)");
    ctx.fillStyle = elevWarm;
    ctx.beginPath();
    ctx.arc(elevScreen.x, elevScreen.y, ewR, 0, Math.PI * 2);
    ctx.fill();
  }

  if (ladderScreen) {
    const lwR = 26 * zoom;
    const ladWarm = ctx.createRadialGradient(ladderScreen.x, ladderScreen.y, 2, ladderScreen.x, ladderScreen.y, lwR);
    ladWarm.addColorStop(0, "rgba(255, 190, 105, 0.12)");
    ladWarm.addColorStop(1, "rgba(255, 190, 105, 0)");
    ctx.fillStyle = ladWarm;
    ctx.beginPath();
    ctx.arc(ladderScreen.x, ladderScreen.y, lwR, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const gs of glowScreens) {
    const gwR = 16 * zoom;
    const fungiGlow = ctx.createRadialGradient(gs.x, gs.y, 1, gs.x, gs.y, gwR);
    fungiGlow.addColorStop(0, "rgba(105, 225, 195, 0.14)");
    fungiGlow.addColorStop(1, "rgba(105, 225, 195, 0)");
    ctx.fillStyle = fungiGlow;
    ctx.beginPath();
    ctx.arc(gs.x, gs.y, gwR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
