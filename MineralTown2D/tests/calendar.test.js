// Run: node MineralTown2D/tests/calendar.test.js
const assert = require("node:assert");
const cal = require("../calendar.js");

const E = cal.WORLD_EPOCH_UTC;

// 1. World epoch is Sunday 00:00:00 UTC.
assert.strictEqual(new Date(E).getUTCDay(), 0);
assert.strictEqual(new Date(E).getUTCHours(), 0);
assert.strictEqual(cal.formatUtcDate(E, true), "Sun, Jan 4");

// 2. Weekly season rotation across 8 consecutive weeks (2 Hearthroot Years).
for (let w = 0; w < 8; w++) {
  const start = E + w * cal.WEEK_MS;
  const wsStart = cal.weeklyState(start);
  assert.strictEqual(wsStart.weekIndex, w);
  assert.strictEqual(wsStart.season, w % 4);
  assert.strictEqual(wsStart.seasonName, cal.SEASON_NAMES[w % 4]);
  assert.strictEqual(wsStart.year, Math.floor(w / 4) + 1);
  assert.strictEqual(wsStart.seasonDay, 1);
  assert.strictEqual(wsStart.weekday, 0);
  assert.strictEqual(wsStart.inGraceWindow, true);

  // Just before Monday 00:00 UTC: still in grace window.
  const endGrace = cal.weeklyState(start + cal.GRACE_MS - 1);
  assert.strictEqual(endGrace.inGraceWindow, true);
  assert.strictEqual(endGrace.seasonDay, 1);

  // Exactly Monday 00:00 UTC: grace window ends, day 2 of 7.
  const mon = cal.weeklyState(start + cal.GRACE_MS);
  assert.strictEqual(mon.inGraceWindow, false);
  assert.strictEqual(mon.seasonDay, 2);
  assert.strictEqual(mon.weekday, 1);

  // 1 ms before Sunday rollover: still same season, day 7 (Saturday).
  const satEnd = cal.weeklyState(start + cal.WEEK_MS - 1);
  assert.strictEqual(satEnd.season, w % 4);
  assert.strictEqual(satEnd.seasonDay, 7);
  assert.strictEqual(satEnd.weekday, 6);
}

// 3. Cosmetic day/night cycle wraps cleanly over 90 minutes starting at 06:00 (360).
assert.strictEqual(cal.cosmeticMinuteOfDay(E), 360);
assert.strictEqual(cal.cosmeticMinuteOfDay(E + cal.COSMETIC_DAY_MS / 2), 1080); // 18:00
assert.strictEqual(cal.cosmeticMinuteOfDay(E + cal.COSMETIC_DAY_MS), 360);

// 4. Countdown formatting.
assert.strictEqual(cal.formatCountdown(3 * cal.DAY_MS + 5 * cal.HOUR_MS), "3d 5h");
assert.strictEqual(cal.formatCountdown(4 * cal.HOUR_MS + 15 * 60000), "4h 15m");
assert.strictEqual(cal.formatCountdown(42 * 60000), "42m");
assert.strictEqual(cal.formatCountdown(15000), "<1m");

// 5. Real-time crop growth integration: unwatered, partial watered buff, compost, and rain.
const turnipDef = { name: "Turnip", growthHours: 4, sellPrice: 60, seasons: [0] };
const c1 = cal.createCropState("turnip", turnipDef, E, { fertile: false, wateredUntilMs: 0 });
assert.strictEqual(c1.targetMs, 4 * cal.HOUR_MS);
cal.advanceCrop(c1, turnipDef, E + 2 * cal.HOUR_MS);
assert.strictEqual(c1.progressMs, 2 * cal.HOUR_MS);
assert.strictEqual(c1.stage, 1);
cal.advanceCrop(c1, turnipDef, E + 4 * cal.HOUR_MS);
assert.strictEqual(c1.stage, 3);

// Watering for 6h speeds up growth by 1.25x during those 6h only.
const melonDef = { name: "Melon", growthHours: 10, sellPrice: 300, seasons: [1] };
const c2 = cal.createCropState("melon", melonDef, E, { wateredUntilMs: E + cal.WATER_BUFF_MS });
cal.advanceCrop(c2, melonDef, E + 8 * cal.HOUR_MS); // 6h * 1.25 + 2h * 1.0 = 9.5h
assert.strictEqual(c2.progressMs, 9.5 * cal.HOUR_MS);
assert.strictEqual(c2.stage, 2);
assert.strictEqual(cal.remainingCropMs(c2, E + 8 * cal.HOUR_MS), 0.5 * cal.HOUR_MS);

// Compost reduces targetMs by 33%.
const c3 = cal.createCropState("turnip", turnipDef, E, { fertile: true });
assert.strictEqual(c3.targetMs, Math.round(4 * cal.HOUR_MS * cal.COMPOST_DURATION_MULT));

// Rain applies 1.25x across the full interval even without wateredUntilMs.
const c4 = cal.createCropState("turnip", turnipDef, E);
cal.advanceCrop(c4, turnipDef, E + 3.2 * cal.HOUR_MS, { rainActive: true });
assert.strictEqual(c4.progressMs, 4 * cal.HOUR_MS);
assert.strictEqual(c4.stage, 3);

// 6. Late-Saturday planting check.
const satLate = E + cal.WEEK_MS - 2 * cal.HOUR_MS;
const check = cal.willFinishBeforeSeasonEnd(turnipDef, satLate);
assert.strictEqual(check.finishesInSeason, false);
assert.strictEqual(check.finishesWithGrace, true);

// 7. Season rollover + 24h Monday Frost grace window + auto-ship of ripe out-of-season crops.
const defs = {
  turnip: { name: "Turnip", growthHours: 3, sellPrice: 60, seasons: [0] },
  tomato: { name: "Tomato", growthHours: 10, sellPrice: 55, seasons: [1] },
};
const summerStart = E + cal.WEEK_MS; // Week 1 = Summer
const crops = {
  "1,1": { ...cal.createCropState("turnip", defs.turnip, E), progressMs: 3 * cal.HOUR_MS, stage: 3 },
  "1,2": { ...cal.createCropState("turnip", defs.turnip, E), progressMs: 1 * cal.HOUR_MS, stage: 1 },
  "1,3": cal.createCropState("tomato", defs.tomato, summerStart),
};

// During Sunday grace window: out-of-season crops survive with inGrace = true.
const duringGrace = cal.resolveSeasonRollover(crops, defs, summerStart + 2 * cal.HOUR_MS);
assert.strictEqual(duringGrace.autoShipped.length, 0);
assert.strictEqual(duringGrace.withered.length, 0);
assert.strictEqual(crops["1,1"].inGrace, true);
assert.strictEqual(crops["1,2"].inGrace, true);
assert.strictEqual(crops["1,3"].inGrace, false);

// After Monday 00:00 UTC grace ends: ripe turnip auto-ships, unripe turnip withers, tomato stays.
const afterGrace = cal.resolveSeasonRollover(crops, defs, summerStart + cal.GRACE_MS + 1000);
assert.strictEqual(afterGrace.autoShipped.length, 1);
assert.strictEqual(afterGrace.autoShipped[0].type, "turnip");
assert.strictEqual(afterGrace.withered.length, 1);
assert.strictEqual(afterGrace.withered[0].type, "turnip");
assert.ok(!crops["1,1"] && !crops["1,2"] && crops["1,3"]);

// 8. Deterministic global weekly weather & Sable forecast.
assert.deepStrictEqual(cal.weeklyWeather(5), cal.weeklyWeather(5));
const forecast = cal.sableForecast(E + 2 * cal.HOUR_MS);
assert.ok(forecast.length === 3 && forecast[0].includes("Spring") && forecast[0].includes("Summer"));

console.log("calendar ok");
