// Run: node MineralTown2D/tests/characters.test.js
const assert = require("node:assert");
const path = require("node:path");
const { CHARACTERS, scheduleSlot, heartsOf, giftReaction, giftPoints } = require("../characters.js");
const world = require(path.join(__dirname, "../assets/world_maps.json"));

const ITEMS = ["turnip", "potato", "strawberry", "corn", "cabbage", "cucumber", "tomato", "melon", "carrot", "pumpkin", "radish", "kale", "flower-pink", "flower-blue", "fish-small", "fish-trout",
  "fish-bream", "fish-gold", "egg", "fresh-milk", "gold-milk"];

// Mirrors game.js isBlockedPoint for terrain + building collision boxes.
function blocked(z, sx, sy) {
  const tx = Math.floor(sx / 16), ty = Math.floor(sy / 16);
  if (z.stone[ty][tx]) return true;
  const v = z.vx;
  if (v[ty][tx] === 0 && v[ty][tx + 1] === 0 && v[ty + 1][tx] === 0 && v[ty + 1][tx + 1] === 0) return true;
  return z.objects.some((o) => o.col && sx >= o.col.x && sx <= o.col.x + o.col.w && sy >= o.col.y && sy <= o.col.y + o.col.h);
}

const ids = new Set();
for (const c of CHARACTERS) {
  assert.ok(!ids.has(c.id), `duplicate id ${c.id}`);
  ids.add(c.id);
  assert.strictEqual(c.lines.length, 3, `${c.id} needs lines for 3 heart tiers`);
  for (const it of [...c.loves, ...c.likes, ...c.dislikes]) assert.ok(ITEMS.includes(it), `${c.id} unknown item ${it}`);
  assert.ok(c.birthday[0] >= 0 && c.birthday[0] < 12 && c.birthday[1] >= 1 && c.birthday[1] <= 28);
  for (const s of c.schedule) {
    const z = world.zones[s.zone];
    assert.ok(z, `${c.id} unknown zone ${s.zone}`);
    assert.ok(!blocked(z, s.x, s.y), `${c.id} stands somewhere blocked in ${s.zone} at ${s.x},${s.y}`);
  }
  // Shops must actually be staffed whenever they are open.
  if (c.hours) {
    for (let wd = 0; wd < 7; wd++) {
      if (wd === c.hours.closedDay) continue;
      for (let h = c.hours.open; h < c.hours.close; h++) {
        assert.ok(scheduleSlot(c, wd, h)?.shop, `${c.id} not at shop on day ${wd} hour ${h}`);
      }
    }
  }
}

// Nobody stands on top of anybody else.
for (let wd = 0; wd < 7; wd++) {
  for (let h = 6; h < 26; h++) {
    const here = CHARACTERS.map((c) => [c.id, scheduleSlot(c, wd, h)]).filter(([, s]) => s);
    for (let i = 0; i < here.length; i++) {
      for (let j = i + 1; j < here.length; j++) {
        const [a, sa] = here[i], [b, sb] = here[j];
        if (sa.zone === sb.zone) assert.ok(Math.hypot(sa.x - sb.x, sa.y - sb.y) >= 24, `${a} and ${b} overlap (day ${wd}, ${h}h)`);
      }
    }
  }
}

const mei = CHARACTERS.find((c) => c.id === "mei");
assert.strictEqual(scheduleSlot(mei, 0, 12).zone, "forest"); // Sundays in the forest
assert.strictEqual(scheduleSlot(mei, 3, 23), null); // home at night
assert.strictEqual(giftReaction(mei, "strawberry"), "love");
assert.strictEqual(giftReaction(mei, "fish-small"), "dislike");
assert.strictEqual(giftReaction(mei, "corn"), "neutral");
for (const c of CHARACTERS) assert.strictEqual(giftReaction(c, "jewel-silver"), "love", `${c.id} should love rings`);
assert.strictEqual(giftPoints("love", true), 240);
assert.strictEqual(giftPoints("dislike", true), -30);
assert.strictEqual(heartsOf(399), 3);
assert.strictEqual(heartsOf(5000), 10);
console.log("characters ok");
