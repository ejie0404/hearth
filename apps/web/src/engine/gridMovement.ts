// Exact tile-by-tile (movement-per-square) engine matching MineralTown2D (localhost:8765).
// All coordinates here are in source pixels (1 tile = 16 src px = 32 rendered px at SCALE = 2).

export type Dir = "up" | "down" | "left" | "right";

export const SRC_TILE = 16;
export const TILE_CENTER_X = SRC_TILE / 2; // 8 src px (= 16 rendered px)
export const TILE_FOOT_Y = 12; // 12 src px (= 24 rendered px, boots & shadow inside the 32x32 square)
export const WALK_SPEED_SRC = 64; // 128 rendered px/s = 4.0 squares/s (matches 8765)
export const RUN_SPEED_SRC = 100; // 200 rendered px/s = 6.25 squares/s with Shift (matches 8765)

export const DIR_VEC: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

export const KEY_TO_DIR: Record<string, Dir> = {
  w: "up",
  arrowup: "up",
  s: "down",
  arrowdown: "down",
  a: "left",
  arrowleft: "left",
  d: "right",
  arrowright: "right",
};

export const DIR_KEYS: Record<Dir, readonly string[]> = {
  up: ["w", "arrowup"],
  down: ["s", "arrowdown"],
  left: ["a", "arrowleft"],
  right: ["d", "arrowright"],
};

export interface StepState {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  toTx: number;
  toTy: number;
  dir: Dir;
  dist: number; // 0..SRC_TILE
}

export interface GridPlayerState {
  tx: number;
  ty: number;
  x: number;
  y: number;
  dir: Dir;
  moving: boolean;
  running: boolean;
  step: StepState | null;
}

export function pushDirStack(dirStack: Dir[], dir: Dir): void {
  const idx = dirStack.indexOf(dir);
  if (idx !== -1) dirStack.splice(idx, 1);
  dirStack.push(dir);
}

export function releaseDirStack(dirStack: Dir[], dir: Dir, heldKeys: ReadonlySet<string>): void {
  if (!DIR_KEYS[dir].some((dk) => heldKeys.has(dk))) {
    const idx = dirStack.indexOf(dir);
    if (idx !== -1) dirStack.splice(idx, 1);
  }
}

export function heldMoveDir(dirStack: readonly Dir[], touchDir: Dir | null): Dir | null {
  if (dirStack.length > 0) return dirStack[dirStack.length - 1];
  return touchDir;
}

export function snapToWalkableTile(
  p: GridPlayerState,
  tx: number,
  ty: number,
  zoneW: number,
  zoneH: number,
  canEnterTile: (x: number, y: number) => boolean
): void {
  let bestTx = Math.max(0, Math.min(zoneW - 1, Math.floor(tx)));
  let bestTy = Math.max(0, Math.min(zoneH - 1, Math.floor(ty)));

  if (!canEnterTile(bestTx, bestTy)) {
    const seen = new Set<string>([`${bestTx},${bestTy}`]);
    const q: Array<[number, number]> = [[bestTx, bestTy]];
    let head = 0;
    while (head < q.length && seen.size < 64) {
      const [cx, cy] = q[head++];
      if (canEnterTile(cx, cy)) {
        bestTx = cx;
        bestTy = cy;
        break;
      }
      for (const [dx, dy] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ]) {
        const nx = cx + dx;
        const ny = cy + dy;
        const key = `${nx},${ny}`;
        if (nx >= 0 && ny >= 0 && nx < zoneW && ny < zoneH && !seen.has(key)) {
          seen.add(key);
          q.push([nx, ny]);
        }
      }
    }
  }

  p.tx = bestTx;
  p.ty = bestTy;
  p.x = bestTx * SRC_TILE + TILE_CENTER_X;
  p.y = bestTy * SRC_TILE + TILE_FOOT_Y;
  p.step = null;
  p.moving = false;
}

export function tryStartStep(
  p: GridPlayerState,
  dir: Dir,
  canEnterTile: (tx: number, ty: number) => boolean
): boolean {
  p.dir = dir;
  const [dx, dy] = DIR_VEC[dir];
  const ntx = p.tx + dx;
  const nty = p.ty + dy;
  if (!canEnterTile(ntx, nty)) return false;
  p.step = {
    fromX: p.x,
    fromY: p.y,
    toX: ntx * SRC_TILE + TILE_CENTER_X,
    toY: nty * SRC_TILE + TILE_FOOT_Y,
    toTx: ntx,
    toTy: nty,
    dir,
    dist: 0,
  };
  return true;
}

export function getTargetTile(p: GridPlayerState): { tx: number; ty: number; key: string; cx: number; cy: number } {
  const [dx, dy] = DIR_VEC[p.dir];
  const baseTx = p.step ? p.step.toTx : p.tx;
  const baseTy = p.step ? p.step.toTy : p.ty;
  const tx = baseTx + dx;
  const ty = baseTy + dy;
  return {
    tx,
    ty,
    key: `${tx},${ty}`,
    cx: tx * SRC_TILE + TILE_CENTER_X,
    cy: ty * SRC_TILE + SRC_TILE / 2,
  };
}

/**
 * Advances grid-stepped movement for one frame (exact match to MineralTown2D/game.js lines 3542–3592).
 * `onTileArrived` returns `true` to stop chaining further steps this frame (e.g., zone transition or pending action).
 */
export function advanceGridStep(
  p: GridPlayerState,
  dt: number,
  running: boolean,
  wantDir: () => Dir | null,
  canEnterTile: (tx: number, ty: number) => boolean,
  onTileArrived: () => boolean,
  onStepStarted?: () => void,
  speedMult = 1
): void {
  p.running = running;
  const mult = Number.isFinite(speedMult) && speedMult > 0 ? speedMult : 1;
  const spd = (running ? RUN_SPEED_SRC : WALK_SPEED_SRC) * mult;
  let moveBudget = spd * dt;

  const initialDir = wantDir();
  if (!p.step && initialDir) {
    if (tryStartStep(p, initialDir, canEnterTile)) {
      onStepStarted?.();
    }
  }

  let stepsThisFrame = 0;
  while (p.step && moveBudget > 0 && stepsThisFrame < 2) {
    const st = p.step;
    const remain = SRC_TILE - st.dist;
    if (moveBudget < remain) {
      st.dist += moveBudget;
      moveBudget = 0;
      const frac = st.dist / SRC_TILE;
      p.x = st.fromX + (st.toX - st.fromX) * frac;
      p.y = st.fromY + (st.toY - st.fromY) * frac;
    } else {
      moveBudget -= remain;
      p.tx = st.toTx;
      p.ty = st.toTy;
      p.x = st.toX;
      p.y = st.toY;
      p.step = null;
      stepsThisFrame++;

      if (onTileArrived()) break;

      const nextDir = wantDir();
      if (!nextDir || !tryStartStep(p, nextDir, canEnterTile)) break;
      onStepStarted?.();
    }
  }

  p.moving = Boolean(p.step);
}
