// Run: node MineralTown2D/tests/characters.test.js
const assert = require("node:assert");
const path = require("node:path");
const { CHARACTERS, HEART_TIERS, BOND_TIERS, scheduleSlot, heartsOf, bondsOf, heartTierOf, bondTierOf, giftReaction, giftPoints, getChatTopics } = require("../characters.js");
const world = require(path.join(__dirname, "../assets/world_maps.json"));
Object.assign(world.zones, require("../interiors.js").INTERIOR_ZONES);

// Crop ids live in game.js (not a module), so they're listed here; everything else comes from items.js.
const CROP_IDS = ["turnip", "potato", "strawberry", "corn", "cabbage", "cucumber", "tomato", "melon", "carrot", "pumpkin", "radish", "kale"];
const ITEMS = [...CROP_IDS, ...Object.keys(require("../items.js").ITEMS)];

// Mirrors game.js isBlockedPoint for terrain + building collision boxes.
function blocked(z, sx, sy) {
  const tx = Math.floor(sx / 16), ty = Math.floor(sy / 16);
  if (z.stone[ty][tx]) return true;
  if (z.isInterior) return z.furniture.some((f) => f.solid && tx >= f.tx && tx < f.tx + f.w && ty >= f.ty && ty < f.ty + f.h);
  const v = z.vx;
  const onBridge = (z.bridges || []).some((b) => b.tx === tx && b.ty === ty);
  if (!onBridge && v[ty][tx] === 0 && v[ty][tx + 1] === 0 && v[ty + 1][tx] === 0 && v[ty + 1][tx + 1] === 0) return true;
  return z.objects.some((o) => o.col && sx >= o.col.x && sx <= o.col.x + o.col.w && sy >= o.col.y && sy <= o.col.y + o.col.h);
}

const ids = new Set();
for (const c of CHARACTERS) {
  assert.ok(!ids.has(c.id), `duplicate id ${c.id}`);
  ids.add(c.id);
  assert.strictEqual(c.lines.length, 3, `${c.id} needs lines for 3 heart tiers`);
  assert.ok(c.gender === "female" || c.gender === "male", `${c.id} needs valid gender`);
  assert.ok(typeof c.romanceable === "boolean", `${c.id} needs romanceable boolean`);
  assert.ok(c.portrait && c.portrait.hairColor && c.portrait.outfitMain, `${c.id} needs portrait config`);
  assert.ok(getChatTopics(c).length >= 1, `${c.id} needs chat topics`);
  if (c.romanceable) assert.ok(c.romance && c.romance.flirt.length === 3 && c.romance.dateOptions.length >= 2, `${c.id} needs romance data`);
  for (const it of [...c.loves, ...c.likes, ...c.dislikes]) assert.ok(ITEMS.includes(it), `${c.id} unknown item ${it}`);
  assert.ok(c.birthday[0] >= 0 && c.birthday[0] < 12 && c.birthday[1] >= 1 && c.birthday[1] <= 28);
  for (const s of c.schedule) {
    const z = world.zones[s.zone];
    assert.ok(z, `${c.id} unknown zone ${s.zone}`);
    assert.ok(!blocked(z, s.x, s.y), `${c.id} stands somewhere blocked in ${s.zone} at ${s.x},${s.y}`);
  }
  // Shops must actually be staffed (by any of their keepers) whenever they are open.
  if (c.hours) {
    const keepers = CHARACTERS.filter((k) => k.shopMode === c.shopMode);
    for (let wd = 0; wd < 7; wd++) {
      if (wd === c.hours.closedDay) continue;
      for (let h = c.hours.open; h < c.hours.close; h++) {
        assert.ok(keepers.some((k) => scheduleSlot(k, wd, h)?.shop), `${c.shopMode} shop unstaffed on day ${wd} hour ${h}`);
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
assert.strictEqual(scheduleSlot(mei, 3, 23).zone, "int_grocery_2f"); // upstairs apartment at night
assert.strictEqual(giftReaction(mei, "strawberry"), "love");
assert.strictEqual(giftReaction(mei, "fish-small"), "dislike");
assert.strictEqual(giftReaction(mei, "corn"), "neutral");
for (const c of CHARACTERS) assert.strictEqual(giftReaction(c, "jewel-silver"), "love", `${c.id} should love rings`);
assert.strictEqual(giftPoints("love", true), 240);
assert.strictEqual(giftPoints("dislike", true), -30);
assert.strictEqual(heartsOf(399), 3);
assert.strictEqual(heartsOf(5000), 10);
assert.strictEqual(bondsOf(399), 3);
assert.strictEqual(BOND_TIERS, HEART_TIERS);
assert.strictEqual(heartTierOf(250).name, "Silver Bloom");
assert.strictEqual(bondTierOf(300).name, "Sky Bloom");
assert.strictEqual(bondTierOf(400).name, "Meadow Bloom");
assert.strictEqual(bondTierOf(600).name, "Sunbeam Bloom");
assert.strictEqual(bondTierOf(800).name, "Autumn Bloom");
assert.strictEqual(heartTierOf(1000).name, "Starlight Bloom");

// Verify all 34 bespoke conversations, emotion variety, zero heart glyphs, and voicePitch ranges.
const VALID_EXPRS = new Set(["happy", "laughing", "blush", "surprised", "sad", "angry", "worried", "thinking", "neutral"]);
const seenPlayerExprs = new Set();
const seenNpcExprs = new Set();
for (const c of CHARACTERS) {
  assert.strictEqual(typeof c.voicePitch, "number", `${c.id} missing voicePitch`);
  if (c.ageGroup === "child") assert.ok(c.voicePitch >= 1.36 && c.voicePitch <= 1.44, `${c.id} child voicePitch out of range`);
  else if (c.ageGroup === "elder" && c.gender === "female") assert.ok(c.voicePitch >= 1.00 && c.voicePitch <= 1.08, `${c.id} elder_f voicePitch out of range`);
  else if (c.ageGroup === "elder" && c.gender === "male") assert.ok(c.voicePitch >= 0.70 && c.voicePitch <= 0.78, `${c.id} elder_m voicePitch out of range`);
  else if (c.gender === "female") assert.ok(c.voicePitch >= 1.12 && c.voicePitch <= 1.24, `${c.id} female adult voicePitch out of range`);
  else assert.ok(c.voicePitch >= 0.82 && c.voicePitch <= 0.92, `${c.id} male adult voicePitch out of range`);

  const topics = getChatTopics(c);
  assert.strictEqual(topics.length, 2, `${c.id} should have 2 bespoke chat topics`);
  for (const t of topics) {
    assert.ok(!/[♥♡]/.test(t.prompt), `${c.id} prompt has heart symbol`);
    assert.strictEqual(t.options.length, 3, `${c.id} topic should have 3 options`);
    for (const o of t.options) {
      assert.ok(!/[♥♡]/.test(o.label) && !/[♥♡]/.test(o.reply), `${c.id} option has heart symbol`);
      assert.ok(VALID_EXPRS.has(o.playerExpr), `${c.id} invalid playerExpr ${o.playerExpr}`);
      assert.ok(VALID_EXPRS.has(o.expr), `${c.id} invalid expr ${o.expr}`);
      seenPlayerExprs.add(o.playerExpr);
      seenNpcExprs.add(o.expr);
    }
  }
  assert.ok(!/[♥♡]/.test(c.hint || "") && !/[♥♡]/.test(c.intro || ""), `${c.id} hint/intro has heart symbol`);
  for (const tier of c.lines) for (const l of tier) assert.ok(!/[♥♡]/.test(l), `${c.id} line has heart symbol`);
}
for (const e of VALID_EXPRS) {
  assert.ok(seenPlayerExprs.has(e), `missing playerExpr emotion ${e}`);
  assert.ok(seenNpcExprs.has(e), `missing npc expr emotion ${e}`);
}

const loveInterests = CHARACTERS.filter((c) => c.romanceable);
assert.ok(loveInterests.filter((c) => c.gender === "female").length >= 6, "expected >= 6 female love interests");
assert.ok(loveInterests.filter((c) => c.gender === "male").length >= 5, "expected >= 5 male love interests");
console.log("characters ok (" + CHARACTERS.length + " chars, " + loveInterests.length + " love interests)");
