/* Hearthroot weekly real-time calendar:
   - Synchronized global seasons rotating every Sunday at 00:00:00 UTC (Spring -> Summer -> Autumn -> Winter).
   - 24-hour Monday Frost grace window (Sunday 00:00 -> Monday 00:00 UTC) so late-week crops can finish.
   - 90-minute global cosmetic day/night lighting loop decoupled from crop timestamps.
   - Real-time crop progress integration with 6h watering buff (+25% speed) and compost (-33% duration). */

const SEASON_NAMES = ["Spring", "Summer", "Autumn", "Winter"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const HOUR_MS = 3600000;
const DAY_MS = 86400000;
const WEEK_MS = 7 * DAY_MS;
const GRACE_MS = 24 * HOUR_MS; // Sunday 00:00 UTC -> Monday 00:00 UTC
const WATER_BUFF_MS = 6 * HOUR_MS;
const WATER_SPEED_MULT = 1.25;
const COMPOST_DURATION_MULT = 0.67;
const COSMETIC_DAY_MS = 90 * 60 * 1000; // 90 real minutes per visual 24h cycle

// Jan 4, 2026 00:00:00 UTC is a verified Sunday.
const WORLD_EPOCH_UTC = Date.UTC(2026, 0, 4, 0, 0, 0);

function seedRand(seed, a, b) {
  let n = (seed ^ Math.imul(a, 374761393) ^ Math.imul(b, 668265263)) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function utcDayIndex(nowMs = Date.now(), epochMs = WORLD_EPOCH_UTC) {
  return Math.floor((nowMs - epochMs) / DAY_MS);
}

function weeklyState(nowMs = Date.now(), epochMs = WORLD_EPOCH_UTC) {
  const diff = nowMs - epochMs;
  const weekIndex = Math.floor(diff / WEEK_MS);
  const weekStartMs = epochMs + weekIndex * WEEK_MS;
  const nextSeasonMs = weekStartMs + WEEK_MS;
  const msIntoSeason = nowMs - weekStartMs;
  const msLeftInSeason = nextSeasonMs - nowMs;
  const season = ((weekIndex % 4) + 4) % 4;
  const year = Math.floor(weekIndex / 4) + 1;
  const seasonDay = Math.floor(msIntoSeason / DAY_MS) + 1; // 1..7 (Sun..Sat)
  const d = new Date(nowMs);
  return {
    weekIndex,
    season,
    seasonName: SEASON_NAMES[season],
    year,
    seasonDay,
    weekStartMs,
    nextSeasonMs,
    msIntoSeason,
    msLeftInSeason,
    inGraceWindow: msIntoSeason < GRACE_MS,
    graceEndsMs: weekStartMs + GRACE_MS,
    utcDay: Math.floor(diff / DAY_MS),
    weekday: d.getUTCDay(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
  };
}

function cosmeticMinuteOfDay(nowMs = Date.now(), epochMs = WORLD_EPOCH_UTC) {
  const mod = (((nowMs - epochMs) % COSMETIC_DAY_MS) + COSMETIC_DAY_MS) % COSMETIC_DAY_MS;
  return (360 + (mod / COSMETIC_DAY_MS) * 1440) % 1440;
}

function formatCountdown(ms) {
  if (ms <= 0) return "0m";
  const totalMin = Math.floor(ms / 60000);
  if (totalMin < 1) return "<1m";
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

function formatUtcDate(nowMs = Date.now(), withWeekday = false) {
  const d = new Date(nowMs);
  const prefix = withWeekday ? `${WEEKDAYS[d.getUTCDay()]}, ` : "";
  return `${prefix}${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

function weeklyWeather(weekIndex) {
  const r1 = Math.floor(seedRand(20260104, weekIndex, 1) * 5) + 1; // 1..5 (Sun..Thu)
  const r2 = Math.floor(seedRand(20260104, weekIndex, 2) * 5) + 1;
  const rainDays = r1 === r2 ? [r1] : [r1, r2].sort((a, b) => a - b);
  return {
    rainDays,
    harvestMoonDay: 6, // Friday
    festivalDay: 7, // Saturday
  };
}

function isRainActive(nowMs = Date.now(), epochMs = WORLD_EPOCH_UTC) {
  const ws = weeklyState(nowMs, epochMs);
  return weeklyWeather(ws.weekIndex).rainDays.includes(ws.seasonDay);
}

function sableForecast(nowMs = Date.now(), epochMs = WORLD_EPOCH_UTC) {
  const ws = weeklyState(nowMs, epochMs);
  const nextSeason = SEASON_NAMES[(ws.season + 1) % 4];
  const wx = weeklyWeather(ws.weekIndex);
  const rainNames = wx.rainDays.map((d) => WEEKDAYS[d - 1]).join(" & ");
  const lines = [
    `${ws.seasonName} (Year ${ws.year}, Day ${ws.seasonDay}/7) runs until Sunday 00:00 UTC — ${nextSeason} arrives in ${formatCountdown(ws.msLeftInSeason)}.`,
    `Global almanac for this week: Rain on ${rainNames} (free auto-watering), Golden Dew Harvest Moon on Friday, and Harvest Festival on Saturday.`,
  ];
  if (ws.inGraceWindow) {
    lines.push(`Monday Frost Grace Window is active for ${formatCountdown(ws.graceEndsMs - nowMs)} — finish harvesting last week's crops before they clear!`);
  } else {
    lines.push("Out-of-season crops get a 24-hour Sunday grace window after rollover; mature crops left out auto-ship to your bin.");
  }
  return lines;
}

function cropStageFromProgress(progressMs, targetMs) {
  if (progressMs >= targetMs) return 3;
  return Math.min(2, Math.floor((Math.max(0, progressMs) * 3) / Math.max(1, targetMs)));
}

function createCropState(type, def, nowMs = Date.now(), opts = {}) {
  const fertile = Boolean(opts.fertile);
  const wateredUntilMs = opts.wateredUntilMs || 0;
  const seasonIndex = opts.seasonIndex ?? 0;
  const hours = opts.growthHours ?? def.growthHours ?? 4;
  const targetMs = Math.max(1000, Math.round(hours * HOUR_MS * (fertile ? COMPOST_DURATION_MULT : 1)));
  return {
    type,
    plantedAtMs: nowMs,
    lastTickMs: nowMs,
    progressMs: 0,
    targetMs,
    wateredUntilMs,
    picksLeft: def.maxPicks || 1,
    plantedSeason: seasonIndex,
    inGrace: false,
    stage: 0,
  };
}

function advanceCrop(crop, def, nowMs = Date.now(), opts = {}) {
  if (!crop || !def) return crop;
  const prev = crop.lastTickMs ?? crop.plantedAtMs ?? nowMs;
  if (nowMs <= prev) {
    crop.lastTickMs = nowMs;
    crop.stage = cropStageFromProgress(crop.progressMs || 0, crop.targetMs || 1);
    return crop;
  }
  const dt = nowMs - prev;
  let effective;
  if (opts.rainActive) {
    effective = dt * WATER_SPEED_MULT;
  } else {
    const buffEnd = Math.min(nowMs, Math.max(prev, crop.wateredUntilMs || 0));
    const buffedDt = Math.max(0, buffEnd - prev);
    const dryDt = dt - buffedDt;
    effective = buffedDt * WATER_SPEED_MULT + dryDt;
  }
  crop.progressMs = Math.min(crop.targetMs, (crop.progressMs || 0) + effective);
  crop.lastTickMs = nowMs;
  crop.stage = cropStageFromProgress(crop.progressMs, crop.targetMs);
  return crop;
}

function remainingCropMs(crop, nowMs = Date.now(), opts = {}) {
  const remWork = Math.max(0, (crop.targetMs || 0) - (crop.progressMs || 0));
  if (remWork === 0) return 0;
  if (opts.rainActive) return Math.ceil(remWork / WATER_SPEED_MULT);
  const buffLeft = Math.max(0, (crop.wateredUntilMs || 0) - nowMs);
  const workDuringBuff = buffLeft * WATER_SPEED_MULT;
  if (workDuringBuff >= remWork) return Math.ceil(remWork / WATER_SPEED_MULT);
  return Math.ceil(buffLeft + (remWork - workDuringBuff));
}

function willFinishBeforeSeasonEnd(def, nowMs = Date.now(), opts = {}) {
  const epochMs = opts.epochMs ?? WORLD_EPOCH_UTC;
  const ws = weeklyState(nowMs, epochMs);
  const baseMs = (def.growthHours || 4) * HOUR_MS * (opts.fertile ? COMPOST_DURATION_MULT : 1);
  const estMs = opts.watered ? Math.ceil(baseMs / WATER_SPEED_MULT) : Math.ceil(baseMs);
  return {
    finishesInSeason: estMs <= ws.msLeftInSeason,
    finishesWithGrace: estMs <= ws.msLeftInSeason + GRACE_MS,
    estMs,
    msLeftInSeason: ws.msLeftInSeason,
  };
}

function resolveSeasonRollover(crops, cropDefs, nowMs = Date.now(), epochMs = WORLD_EPOCH_UTC) {
  const ws = weeklyState(nowMs, epochMs);
  const autoShipped = [];
  const withered = [];
  for (const [key, crop] of Object.entries(crops)) {
    const def = cropDefs[crop.type];
    if (!def) {
      delete crops[key];
      continue;
    }
    if (def.seasons.includes(ws.season)) {
      crop.inGrace = false;
      continue;
    }
    if (ws.inGraceWindow) {
      crop.inGrace = true;
      continue;
    }
    delete crops[key];
    if ((crop.stage ?? 0) >= 3) {
      autoShipped.push({ key, type: crop.type, name: def.name, price: def.sellPrice });
    } else {
      withered.push({ key, type: crop.type, name: def.name });
    }
  }
  return { autoShipped, withered };
}

if (typeof module !== "undefined") {
  module.exports = {
    SEASON_NAMES,
    MONTHS,
    WEEKDAYS,
    HOUR_MS,
    DAY_MS,
    WEEK_MS,
    GRACE_MS,
    WATER_BUFF_MS,
    WATER_SPEED_MULT,
    COMPOST_DURATION_MULT,
    COSMETIC_DAY_MS,
    WORLD_EPOCH_UTC,
    seedRand,
    utcDayIndex,
    weeklyState,
    cosmeticMinuteOfDay,
    formatCountdown,
    formatUtcDate,
    weeklyWeather,
    isRainActive,
    sableForecast,
    cropStageFromProgress,
    createCropState,
    advanceCrop,
    remainingCropMs,
    willFinishBeforeSeasonEnd,
    resolveSeasonRollover,
  };
}
