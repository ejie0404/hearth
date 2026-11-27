// Run: node MineralTown2D/tests/calendar.test.js
const assert = require("node:assert");
const cal = require("../calendar.js");

// Real weekdays: Jan 1 2027 is a Friday.
assert.deepStrictEqual(cal.dateOf(0), { year: 1, month: 0, day: 1, weekday: 5 });
assert.strictEqual(cal.dayNumOf(2, 0, 1), 365);
assert.strictEqual(cal.dayNumOf(3, 0, 1), 365 + 366); // Year 2 = 2028, a leap year
assert.strictEqual(cal.formatDate(cal.dayNumOf(1, 2, 14), true), "Sun, Mar 14");

for (let seed = 1; seed < 400; seed++) {
  for (let year = 1; year <= 6; year++) {
    const starts = [0, 1, 2, 3].map((i) => cal.seasonStart(seed, year, i));
    starts.push(cal.seasonStart(seed, year + 1, 0));
    for (let i = 0; i < 4; i++) {
      assert.strictEqual(cal.dateOf(starts[i]).month, [2, 5, 8, 11][i], "season starts in its month");
      const len = starts[i + 1] - starts[i];
      assert.ok(len >= 59 && len <= 122, `season length ${len}`);
      assert.strictEqual(cal.seasonAt(seed, starts[i]), i);
      assert.strictEqual(cal.seasonAt(seed, starts[i] - 1), (i + 3) % 4);
      assert.deepStrictEqual(cal.nextSeasonChange(seed, starts[i] - 1), { idx: i, day: starts[i] });
    }
  }

  // Forecast always contains the true day, never points at today or earlier, and only narrows.
  const spring = cal.seasonStart(seed, 1, 0);
  let lastWidth = Infinity;
  for (let d = spring; d < spring + 140; d++) {
    const f = cal.forecastWindow(seed, d);
    const next = cal.nextSeasonChange(seed, d);
    if (f.lo === null) { lastWidth = Infinity; continue; }
    assert.ok(f.lo > d && f.lo <= next.day && next.day <= f.hi, "window contains the change");
    if (next.day === cal.nextSeasonChange(seed, d - 1).day) assert.ok(f.hi - f.lo <= lastWidth, "window narrows");
    lastWidth = f.hi - f.lo;
  }
}
console.log("calendar ok");
