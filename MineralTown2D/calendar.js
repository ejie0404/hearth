/* Hearthroot calendar: real dates and weekdays, with seasons that start on a random day
   of their month (Mar / Jun / Sep / Dec), re-rolled every year from the save's worldSeed.
   dayNum = days since Jan 1 of Year 1. */

const BASE_YEAR = 2027; // Year 1 follows 2027's real weekdays and leap years
const SEASON_NAMES = ["Spring", "Summer", "Autumn", "Winter"];
const SEASON_MONTH = [2, 5, 8, 11];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_MS = 86400000;
const FORECAST_DAYS = 28; // how far ahead Sable can sense the next season

function seedRand(seed, a, b) {
  let n = (seed ^ Math.imul(a, 374761393) ^ Math.imul(b, 668265263)) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function dateOf(dayNum) {
  const d = new Date(Date.UTC(BASE_YEAR, 0, 1 + dayNum));
  return { year: d.getUTCFullYear() - BASE_YEAR + 1, month: d.getUTCMonth(), day: d.getUTCDate(), weekday: d.getUTCDay() };
}

function dayNumOf(year, month, day) {
  return Math.round((Date.UTC(BASE_YEAR + year - 1, month, day) - Date.UTC(BASE_YEAR, 0, 1)) / DAY_MS);
}

function formatDate(dayNum, withWeekday = false) {
  const d = dateOf(dayNum);
  return `${withWeekday ? WEEKDAYS[d.weekday] + ", " : ""}${MONTHS[d.month]} ${d.day}`;
}

function seasonStart(seed, year, idx) {
  const m = SEASON_MONTH[idx];
  const monthLen = new Date(Date.UTC(BASE_YEAR + year - 1, m + 1, 0)).getUTCDate();
  return dayNumOf(year, m, 1 + Math.floor(seedRand(seed, year, idx) * monthLen));
}

function seasonAt(seed, dayNum) {
  const { year } = dateOf(dayNum);
  for (let idx = 3; idx >= 0; idx--) {
    if (dayNum >= seasonStart(seed, year, idx)) return idx;
  }
  return 3; // Jan–Mar before spring: still last year's winter
}

function nextSeasonChange(seed, dayNum) {
  const { year } = dateOf(dayNum);
  for (let y = year; y <= year + 1; y++) {
    for (let idx = 0; idx < 4; idx++) {
      const day = seasonStart(seed, y, idx);
      if (day > dayNum) return { idx, day };
    }
  }
}

// Sable's forecast: a window that always contains the real change day and narrows as it nears.
function forecastWindow(seed, dayNum) {
  const next = nextSeasonChange(seed, dayNum);
  const until = next.day - dayNum;
  if (until > FORECAST_DAYS) return { idx: next.idx, until, lo: null, hi: null };
  const width = Math.floor(until / 3);
  const off = Math.floor(seedRand(seed, next.day, 7) * (width + 1));
  return {
    idx: next.idx,
    until,
    lo: Math.max(dayNum + 1, next.day - off),
    hi: next.day + (width - off),
  };
}

if (typeof module !== "undefined") {
  module.exports = { BASE_YEAR, SEASON_NAMES, dateOf, dayNumOf, formatDate, seasonStart, seasonAt, nextSeasonChange, forecastWindow };
}
