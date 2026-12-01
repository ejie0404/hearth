import assert from "node:assert/strict";
import test from "node:test";
import {
  MINE_HEIGHT,
  MINE_SPAWN_TILE,
  MINE_WIDTH,
  generateMineFloor,
} from "../src/engine/mineLayout.js";

test("generateMineFloor builds a connected cavern with clear spawn and harder mid/deep rocks", () => {
  const b1 = generateMineFloor(1);
  const b12 = generateMineFloor(12);
  const b25 = generateMineFloor(25);

  for (const layout of [b1, b12, b25]) {
    assert.equal(layout.walls.length, MINE_HEIGHT);
    assert.equal(layout.walls[0].length, MINE_WIDTH);
    assert.equal(layout.walls[MINE_SPAWN_TILE.ty][MINE_SPAWN_TILE.tx], false);
    assert.ok(layout.rocks.length >= 10);

    // Every rock sits on an open tile and is reachable from MINE_SPAWN_TILE without clipping cave walls
    const visited = new Set<string>();
    const q: Array<[number, number]> = [[MINE_SPAWN_TILE.tx, MINE_SPAWN_TILE.ty]];
    visited.add(`${MINE_SPAWN_TILE.tx},${MINE_SPAWN_TILE.ty}`);
    while (q.length > 0) {
      const [cx, cy] = q.shift()!;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = cx + dx;
        const ny = cy + dy;
        const key = `${nx},${ny}`;
        if (nx <= 0 || nx >= MINE_WIDTH - 1 || ny <= 0 || ny >= MINE_HEIGHT - 1) continue;
        if (layout.walls[ny][nx] || visited.has(key)) continue;
        visited.add(key);
        q.push([nx, ny]);
      }
    }
    for (const r of layout.rocks) {
      assert.equal(layout.walls[r.ty][r.tx], false);
      assert.ok(visited.has(`${r.tx},${r.ty}`), `Rock at (${r.tx},${r.ty}) should be reachable`);
    }
  }

  const avgHp = (rocks: typeof b1.rocks) => rocks.reduce((s, r) => s + r.maxHp, 0) / rocks.length;
  assert.ok(avgHp(b12.rocks) > avgHp(b1.rocks));
  assert.ok(avgHp(b25.rocks) > avgHp(b12.rocks));
});
