import test from "node:test";
import assert from "node:assert/strict";
import {
  RUN_SPEED_SRC,
  SRC_TILE,
  TILE_CENTER_X,
  TILE_FOOT_Y,
  WALK_SPEED_SRC,
  advanceGridStep,
  getTargetTile,
  heldMoveDir,
  pushDirStack,
  releaseDirStack,
  snapToWalkableTile,
  type Dir,
  type GridPlayerState,
} from "../src/engine/gridMovement.js";

function makePlayer(tx = 5, ty = 5): GridPlayerState {
  return {
    tx,
    ty,
    x: tx * SRC_TILE + TILE_CENTER_X,
    y: ty * SRC_TILE + TILE_FOOT_Y,
    dir: "down",
    moving: false,
    running: false,
    step: null,
  };
}

test("8765 movement-per-square: exact 1-tile walk (4 sq/s) and Shift sprint (6.25 sq/s)", () => {
  const p = makePlayer(5, 5);
  const open = () => true;

  // Walking 1 square at WALK_SPEED_SRC (64 src px/s) takes exactly 16 / 64 = 0.25s
  let arrivals = 0;
  for (let i = 0; i < 5; i++) {
    advanceGridStep(p, 0.05, false, () => "right", open, () => {
      arrivals++;
      return true; // stop after 1 square
    });
  }
  assert.equal(arrivals, 1);
  assert.equal(p.tx, 6);
  assert.equal(p.ty, 5);
  assert.equal(p.x, 6 * SRC_TILE + TILE_CENTER_X);
  assert.equal(p.y, 5 * SRC_TILE + TILE_FOOT_Y);
  assert.equal(p.step, null);

  // Sprinting 1 square at RUN_SPEED_SRC (100 src px/s) takes exactly 16 / 100 = 0.16s
  arrivals = 0;
  for (let i = 0; i < 4; i++) {
    advanceGridStep(p, 0.04, true, () => "down", open, () => {
      arrivals++;
      return true;
    });
  }
  assert.equal(arrivals, 1);
  assert.equal(p.tx, 6);
  assert.equal(p.ty, 6);
  assert.equal(p.running, true);
  assert.equal(WALK_SPEED_SRC / SRC_TILE, 4);
  assert.equal(RUN_SPEED_SRC / SRC_TILE, 6.25);
});

test("8765 movement-per-square: blocked square turns player without leaving current square", () => {
  const p = makePlayer(5, 5);
  const blockRight = (tx: number) => tx !== 6;
  advanceGridStep(p, 0.05, false, () => "right", blockRight, () => false);
  assert.equal(p.dir, "right");
  assert.equal(p.tx, 5);
  assert.equal(p.step, null);
  assert.equal(p.moving, false);
  assert.deepEqual(getTargetTile(p), {
    tx: 6,
    ty: 5,
    key: "6,5",
    cx: 6 * SRC_TILE + TILE_CENTER_X,
    cy: 5 * SRC_TILE + SRC_TILE / 2,
  });
});

test("8765 movement-per-square: dirStack prioritizes latest held key and restores prior key on release", () => {
  const stack: Dir[] = [];
  const held = new Set<string>(["d"]);
  pushDirStack(stack, "right");
  assert.equal(heldMoveDir(stack, null), "right");

  held.add("w");
  pushDirStack(stack, "up");
  assert.equal(heldMoveDir(stack, null), "up");

  held.delete("w");
  releaseDirStack(stack, "up", held);
  assert.equal(heldMoveDir(stack, null), "right");
});

test("8765 movement-per-square: snapToWalkableTile BFS escapes blocked spawn cleanly", () => {
  const p = makePlayer(2, 2);
  snapToWalkableTile(p, 2, 2, 10, 10, (x, y) => !(x === 2 && y === 2));
  assert.notEqual(`${p.tx},${p.ty}`, "2,2");
  assert.equal(Math.abs(p.tx - 2) + Math.abs(p.ty - 2), 1);
  assert.equal(p.x, p.tx * SRC_TILE + TILE_CENTER_X);
  assert.equal(p.y, p.ty * SRC_TILE + TILE_FOOT_Y);
});
