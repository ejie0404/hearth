// Tool-in-hand poses ported from the 8765 build (MineralTown2D/game.js, "Tools in hand").
// Tool icons are drawn head-up-left with the handle at the bottom-right, so each tool pivots on its
// grip and its head is aimed with an angle. Angles are canvas radians in right-facing terms; left-facing
// farmer frames mirror the right-facing ones, so they reuse those poses flipped.
import type { SheetFrame } from "./gbaCharacterSprites.js";

type Dir = "down" | "up" | "left" | "right";
type Face = "down" | "up" | "right";
type Pt = [number, number];

const TOOL_SCALE = 1.75;
const TOOL_GRIP: Record<string, [number, number, number]> = {
  "tool-rod": [3, 11, -0.84],
  default: [11, 11, -2.36],
}; // [gripX, gripY, grip→head angle]
const CARRIED_ICONS = new Set(["tool-watering-can", "tool-seeds", "tool-brush", "tool-milker"]);
const FLIP_ICONS = new Set(["tool-watering-can"]); // icon's spout faces left; flip so it faces forward

// Hand pixel in the 24×32 farmer frame: animation row (0 idle, 1 walk) → facing → column.
const HAND: Record<number, Record<Face, Pt[]>> = {
  0: { down: [[17.5, 21.5], [17.5, 22.5]], up: [[17.5, 21.5], [17.5, 22.5]], right: [[10.5, 21.5], [10.5, 22.5]] },
  1: {
    down: [[18.0, 23.0], [17.5, 21.5], [18.0, 21.5], [17.5, 21.5]],
    up: [[18.0, 23.0], [17.5, 21.5], [18.0, 21.5], [17.5, 21.5]],
    right: [[15.0, 21.0], [11.0, 21.5], [16.5, 22.5], [11.0, 21.5]],
  },
};
// Swing (row 5): wind-up overhead → strike → impact → recover. [handX, handY, headAngle, drawBehindBody]
const SWING_POSE: Record<Face, Array<[number, number, number, boolean?]>> = {
  down: [[5.0, 4.5, -1.75, true], [9.5, 19.5, 1.75], [9.5, 20.5, 1.57], [9.5, 22.5, 1.2]],
  up: [[17.5, 4.5, -1.4], [12, 6, -1.57, true], [12, 8, -1.57, true], [17.5, 21.5, -1.3, true]], // hands hidden; head shows above
  right: [[4.0, 4.5, -2.1, true], [18.5, 22.5, -0.35], [18.5, 22.5, 0.6], [18.0, 21.5, 0.15]],
};
// Work row (6): columns 0–1 watering/sowing, 2 = rod waiting, 3 = rod jerked up on a bite.
const WORK_HAND: Record<Face, Pt[]> = {
  down: [[16.0, 21.5], [16.0, 22.5], [16.0, 21.5], [5.0, 5.5]],
  up: [[17, 14], [17, 15], [17, 14], [17.5, 5.5]],
  right: [[19.0, 21.5], [19.0, 22.5], [19.0, 21.5], [15.5, 21.5]],
};
const ROD_ANGLE: Record<Face, [number, number]> = { down: [1.2, -1.6], up: [-1.57, -1.3], right: [-0.7, -1.25] }; // [waiting, bite]

export interface FarmerToolPose {
  stateRow: number; // farmer sheet state row (0 idle, 1 walk, 5 swing, 6 work)
  col: number;
  hand: Pt;
  angle: number;
  behind: boolean; // draw the tool before the body
  trail: boolean; // swing arc on the strike frames
}

/** Body frame + tool placement. `actionProg` is 0..1 through a tool use, or null when not using it. */
export function farmerToolPose(
  toolFrame: string,
  dir: Dir,
  actionProg: number | null,
  moving: boolean,
  nowMs: number,
  running = false
): FarmerToolPose {
  const face: Face = dir === "left" ? "right" : dir;
  const carried = CARRIED_ICONS.has(toolFrame);
  if (actionProg === null) {
    const stateRow = moving ? (running ? 2 : 1) : 0;
    const col = moving ? Math.floor(nowMs / (running ? 105 : 140)) % 4 : Math.floor(nowMs / 420) % 2;
    const hands = HAND[moving ? 1 : 0][face];
    return { stateRow, col, hand: hands[col % hands.length], angle: carried ? 0 : -1.4, behind: dir === "up", trail: false };
  }
  const p = Math.max(0, Math.min(0.999, actionProg));
  if (carried) {
    const col = Math.floor(p * 4) % 2;
    const angle = toolFrame === "tool-watering-can" ? (face === "right" ? 0.65 : 0.25) : Math.sin(p * Math.PI * 4) * 0.2;
    return { stateRow: 6, col, hand: WORK_HAND[face][col], angle, behind: dir === "up", trail: false };
  }
  const col = Math.floor(p * 4);
  const [hx, hy, angle, behind] = SWING_POSE[face][col];
  return { stateRow: 5, col, hand: [hx, hy], angle, behind: Boolean(behind), trail: col === 1 || col === 2 };
}

/** Rod held out while the line is in the water; jerked up when a fish bites. */
export function farmerFishingPose(dir: Dir, bite: boolean): FarmerToolPose {
  const face: Face = dir === "left" ? "right" : dir;
  const col = bite ? 3 : 2;
  return { stateRow: 6, col, hand: WORK_HAND[face][col], angle: ROD_ANGLE[face][bite ? 1 : 0], behind: dir === "up", trail: false };
}

// The pose's hand pixel in canvas space; (x, y) is the player's feet anchor, body drawn at (x-24, y-62) at 2×.
function handPoint(pose: FarmerToolPose, x: number, y: number, dir: Dir): Pt {
  return [x - 24 + (dir === "left" ? 23 - pose.hand[0] : pose.hand[0]) * 2, y - 62 + pose.hand[1] * 2];
}

/** Draws the tool for `pose`; (x, y) is the player's feet anchor, with the 48×64 body drawn at (x-24, y-62). */
export function drawFarmerTool(
  ctx: CanvasRenderingContext2D,
  toolsImg: CanvasImageSource,
  frame: SheetFrame,
  toolFrame: string,
  pose: FarmerToolPose,
  x: number,
  y: number,
  dir: Dir
): void {
  const mirror = dir === "left";
  const s = TOOL_SCALE;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const [hx, hy] = handPoint(pose, x, y, dir);
  ctx.translate(Math.round(hx), Math.round(hy));
  if (mirror) ctx.scale(-1, 1);
  if (CARRIED_ICONS.has(toolFrame)) {
    ctx.rotate(pose.angle);
    if (FLIP_ICONS.has(toolFrame)) ctx.scale(-1, 1);
    ctx.drawImage(toolsImg, frame.x, frame.y, 16, 16, -8 * s, -3 * s, 16 * s, 16 * s);
  } else {
    const [gx, gy, base] = TOOL_GRIP[toolFrame] || TOOL_GRIP.default;
    ctx.rotate(pose.angle - base);
    ctx.drawImage(toolsImg, frame.x, frame.y, 16, 16, -gx * s, -gy * s, 16 * s, 16 * s);
  }
  ctx.restore();

  if (!pose.trail) return;
  const sickle = toolFrame === "tool-sickle";
  ctx.save();
  ctx.strokeStyle = sickle ? "rgba(255, 252, 220, 0.9)" : "rgba(255, 250, 240, 0.72)";
  ctx.lineWidth = sickle ? 4 : 3;
  ctx.beginPath();
  if (dir === "down") ctx.arc(x, y - 12, 22, 0.15, Math.PI - 0.15);
  else if (dir === "up") ctx.arc(x, y - 38, 22, Math.PI + 0.15, Math.PI * 2 - 0.15);
  else if (dir === "right") ctx.arc(x + 12, y - 20, 20, -1.1, 0.9);
  else ctx.arc(x - 12, y - 20, 20, Math.PI - 0.9, Math.PI + 1.1);
  ctx.stroke();
  ctx.restore();
}

/** Five droplets arcing from the can's spout to the watered tile's centre (tx, ty), `prog` 0..1 through the pour. */
export function drawWaterDroplets(
  ctx: CanvasRenderingContext2D,
  pose: FarmerToolPose,
  x: number,
  y: number,
  dir: Dir,
  prog: number,
  tx: number,
  ty: number
): void {
  const [hx, hy] = handPoint(pose, x, y, dir);
  const side = dir === "right" || dir === "left";
  const sx = hx + (side ? (dir === "left" ? -1 : 1) * 16 : 0);
  const sy = hy + (side ? 14 : 18);
  for (let i = 0; i < 5; i++) {
    const t = (prog * 1.4 + i * 0.16) % 1;
    ctx.fillStyle = i % 2 === 0 ? "#5baae8" : "#c4eeff";
    ctx.fillRect(Math.round(sx + (tx - sx) * t + (i - 2) * 2) - 1, Math.round(sy + (ty - sy) * t - Math.sin(t * Math.PI) * 10) - 1, 3, 3);
  }
}

/** Line from the rod tip to a float at (bx, by) that jerks about when `shake`; a "!" bubble over the farmer when `bubble`. */
export function drawFishingLine(
  ctx: CanvasRenderingContext2D,
  pose: FarmerToolPose,
  x: number,
  y: number,
  dir: Dir,
  bx: number,
  by: number,
  bubble: boolean,
  shake: boolean,
  nowMs: number
): void {
  const [hx, hy] = handPoint(pose, x, y, dir);
  const len = 12 * TOOL_SCALE;
  const tipX = hx + (dir === "left" ? -1 : 1) * Math.cos(pose.angle) * len;
  const tipY = hy + Math.sin(pose.angle) * len;
  const fx = Math.round(bx);
  const fy = Math.round(by + (shake ? Math.sin(nowMs * 0.04) * 4 : Math.sin(nowMs * 0.005) * 2));
  ctx.save();
  ctx.strokeStyle = "#fffcf2";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(Math.round(tipX), Math.round(tipY));
  ctx.lineTo(fx, fy);
  ctx.stroke();
  ctx.fillStyle = "#f0463c";
  ctx.fillRect(fx - 3, fy - 3, 6, 4);
  ctx.fillStyle = "#fffcf2";
  ctx.fillRect(fx - 3, fy + 1, 6, 3);
  if (bubble) {
    ctx.fillStyle = "#ffe999";
    ctx.fillRect(Math.round(x) - 10, Math.round(y - 84), 20, 22);
    ctx.strokeStyle = "#2b1a14";
    ctx.lineWidth = 2;
    ctx.strokeRect(Math.round(x) - 10, Math.round(y - 84), 20, 22);
    ctx.fillStyle = "#d95234";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText("!", Math.round(x) - 3, Math.round(y - 67));
  }
  ctx.restore();
}
