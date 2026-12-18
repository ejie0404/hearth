import { SRC_TILE, TILE_CENTER_X, TILE_FOOT_Y, type Dir, type GridPlayerState } from "./gridMovement.js";

export interface RanchGateLike {
  kind?: string;
  gateLabel?: string;
  x: number;
  y: number;
  w?: number;
}

export interface NpcPointLike {
  x: number;
  y: number;
}

export interface AnimalTouchLike {
  id: string;
  zone: string;
  kind: "cow" | "chicken" | "pig" | "horse";
  x: number;
  y: number;
}

export const ANIMAL_TOUCH_RADIUS: Record<AnimalTouchLike["kind"], number> = {
  cow: 23,
  horse: 23,
  pig: 19,
  chicken: 18,
};

export const ANIMAL_TOUCH_COOLDOWN_MS = 2800;

/**
 * Returns farm animals the player just touched/bumped into whose sound cooldown has elapsed.
 * Uses boundary hysteresis (`radius + 5`) so standing near an animal never spams audio.
 */
export function collectNewlyTouchedAnimals<T extends AnimalTouchLike>(
  player: Pick<GridPlayerState, "x" | "y">,
  zoneId: string,
  animals: readonly T[],
  nowMs: number,
  cooldownUntilMs: Map<string, number>,
  currentlyTouching: Set<string>,
  cooldownMs = ANIMAL_TOUCH_COOLDOWN_MS
): T[] {
  const triggered: T[] = [];
  for (const a of animals) {
    if (a.zone !== zoneId) {
      currentlyTouching.delete(a.id);
      continue;
    }
    const radius = ANIMAL_TOUCH_RADIUS[a.kind] ?? 20;
    const dist = Math.hypot(a.x - player.x, a.y - player.y);
    const wasTouching = currentlyTouching.has(a.id);

    if (dist <= radius) {
      currentlyTouching.add(a.id);
      const nextAllowed = cooldownUntilMs.get(a.id) ?? 0;
      if (!wasTouching && nowMs >= nextAllowed) {
        cooldownUntilMs.set(a.id, nowMs + cooldownMs);
        triggered.push(a);
      }
    } else if (dist > radius + 5) {
      currentlyTouching.delete(a.id);
    }
  }
  return triggered;
}

export function ranchGateKey(zoneId: string, gate: RanchGateLike): string {
  return `${zoneId}:${gate.x},${gate.y}`;
}

export function isTileInRanchGate(gate: RanchGateLike, tx: number, ty: number): boolean {
  if (gate.kind !== "ranch-gate") return false;
  const gtx = Math.floor(gate.x / SRC_TILE);
  const gty = Math.floor(gate.y / SRC_TILE);
  const tilesWide = Math.max(1, Math.round((gate.w || 32) / SRC_TILE));
  return ty === gty && tx >= gtx && tx < gtx + tilesWide;
}

export function findTargetedRanchGate<T extends RanchGateLike>(
  objects: T[],
  tx: number,
  ty: number
): T | null {
  for (const obj of objects) {
    if (isTileInRanchGate(obj, tx, ty)) return obj;
  }
  return null;
}

const DIR_DELTA: Record<Dir, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

/**
 * Finds an NPC the player can interact with (talk / gift / sell fish).
 * Requires either:
 *  - Standing directly facing the NPC on the adjacent tile (within 1 tile of the facing square),
 *  - Overlapping/touching the NPC's own square (<= 14 src px), or
 *  - Facing across a 1-tile interior shop counter/desk when `allowAcrossCounter` is true.
 */
export function findInteractableNpc<T extends NpcPointLike>(
  player: Pick<GridPlayerState, "tx" | "ty" | "x" | "y" | "dir">,
  npcs: T[],
  allowAcrossCounter = false
): T | null {
  const { dx, dy } = DIR_DELTA[player.dir];
  const faceX = (player.tx + dx) * SRC_TILE + TILE_CENTER_X;
  const faceY = (player.ty + dy) * SRC_TILE + TILE_FOOT_Y;

  let best: T | null = null;
  let bestScore = Infinity;

  for (const npc of npcs) {
    const distToFace = Math.hypot(npc.x - faceX, npc.y - faceY);
    const distToPlayer = Math.hypot(npc.x - player.x, npc.y - player.y);

    if (distToFace <= 12) {
      if (distToFace < bestScore) {
        bestScore = distToFace;
        best = npc;
      }
      continue;
    }

    if (distToPlayer <= 12) {
      const score = distToPlayer + 12;
      if (score < bestScore) {
        bestScore = score;
        best = npc;
      }
    }
  }

  if (best || !allowAcrossCounter) return best;

  const acrossX = faceX + dx * SRC_TILE;
  const acrossY = faceY + dy * SRC_TILE;
  let counterBest: T | null = null;
  let counterBestDist = 14;
  for (const npc of npcs) {
    const d = Math.hypot(npc.x - acrossX, npc.y - acrossY);
    if (d <= counterBestDist) {
      counterBestDist = d;
      counterBest = npc;
    }
  }
  return counterBest;
}
