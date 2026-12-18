/* Hearthroot 2D — a 6-zone farming life sim set in Wickstead Hollow and the 3 districts of Brindlewick.
   Dates, weekdays and the random yearly seasons come from calendar.js (loaded first). */

const CANVAS_W = 960;
const CANVAS_H = 540;
const SRC_TILE = 16;
const SCALE = 2;
const TILE = SRC_TILE * SCALE; // 32 px

const OUTFITS = ["mineral_town", "hearthroot", "autumn"];
const OUTFIT_LABELS = {
  mineral_town: "Classic",
  hearthroot: "Hearthroot",
  autumn: "Autumn",
};

// growthHours = real-time hours to ripen; regrowHours/maxPicks = regrow cadence; seasons = SEASON_NAMES indices
const CROPS = {
  turnip: { name: "Turnip", seedPrice: 20, sellPrice: 60, growthHours: 3, seasons: [0] },
  potato: { name: "Potato", seedPrice: 30, sellPrice: 110, growthHours: 8, seasons: [0] },
  strawberry: { name: "Strawberry", seedPrice: 80, sellPrice: 70, growthHours: 12, regrowHours: 6, maxPicks: 5, seasons: [0, 1] },
  corn: { name: "Corn", seedPrice: 65, sellPrice: 95, growthHours: 18, regrowHours: 8, maxPicks: 4, seasons: [1, 2] },
  // sprites for these come from tools/gen_crops.py (rows 4+ of crops.png); keep new crops appended so saved seedIdx stays valid
  cabbage: { name: "Cabbage", seedPrice: 50, sellPrice: 220, growthHours: 16, seasons: [0, 2] },
  cucumber: { name: "Cucumber", seedPrice: 40, sellPrice: 60, growthHours: 10, regrowHours: 6, maxPicks: 4, seasons: [0] },
  tomato: { name: "Tomato", seedPrice: 45, sellPrice: 55, growthHours: 10, regrowHours: 5, maxPicks: 5, seasons: [1] },
  melon: { name: "Melon", seedPrice: 100, sellPrice: 310, growthHours: 28, seasons: [1] },
  carrot: { name: "Carrot", seedPrice: 15, sellPrice: 40, growthHours: 4, seasons: [0, 2] },
  pumpkin: { name: "Pumpkin", seedPrice: 95, sellPrice: 360, growthHours: 36, seasons: [2] },
  radish: { name: "Frost Radish", seedPrice: 30, sellPrice: 80, growthHours: 6, seasons: [3] },
  kale: { name: "Winter Kale", seedPrice: 50, sellPrice: 65, growthHours: 12, regrowHours: 6, maxPicks: 4, seasons: [3] },
};
const SEED_ORDER = Object.keys(CROPS);
for (const [k, c] of Object.entries(CROPS)) ITEMS[k] = { label: c.name, price: c.sellPrice, sheet: "crops", frame: `${k}-3` };

const SHOP_MODE = {
  mei: "seeds",
  bram: "smithy",
  hana: "inn",
  kenji: "inn",
  iris: "clinic",
  julian: "clinic",
  lilah: "poultry",
  theo: "poultry",
  duke: "winery",
  manna: "winery",
  marta: "bakery",
  toby: "bakery",
  oden: "carpenter",
};
const TOOL_NAMES = { hoe: "Hoe", water: "Watering Can", axe: "Axe", hammer: "Hammer", rod: "Fishing Rod" };
function toolEffect(id, tier) {
  if (id === "hoe") return `${Math.ceil(TILL_WORK / TOOL_POWER[tier])} swings per tile`;
  if (id === "water") return `holds ${WATER_CAP[tier]} water`;
  if (id === "rod") return `+${Math.round(ROD_BONUS[tier] * 100)}% rare fish`;
  return `power ${TOOL_POWER[tier]}`;
}

const TOOLS = [
  { id: "hoe", name: "Hoe", frame: "tool-hoe" },
  { id: "sickle", name: "Sickle", frame: "tool-sickle" },
  { id: "axe", name: "Axe", frame: "tool-axe" },
  { id: "hammer", name: "Hammer", frame: "tool-hammer" },
  { id: "water", name: "Water", frame: "tool-watering-can" },
  { id: "seeds", name: "Seeds", frame: "tool-seeds" },
  { id: "brush", name: "Brush", frame: "tool-brush" },
  { id: "milker", name: "Milker", frame: "tool-milker" },
  { id: "rod", name: "Rod", frame: "tool-rod" },
  { id: "hand", name: "Hand", frame: "tool-hand" },
];

// --- Retro Chiptune Web Audio SFX ---
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }
  tone(freq, dur = 0.08, type = "square", vol = 0.05, slide = null) {
    const c = this.ensure();
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    const now = c.currentTime;
    o.frequency.setValueAtTime(freq, now);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(now);
    o.stop(now + dur);
  }
  hoe() { this.tone(150, 0.09, "triangle", 0.08, 70); }
  sickle() { this.tone(620, 0.07, "sawtooth", 0.04, 240); }
  axe() { this.tone(175, 0.09, "sawtooth", 0.06, 85); }
  hammer() { this.tone(240, 0.11, "square", 0.05, 95); }
  water() { this.tone(420, 0.12, "sine", 0.06, 720); }
  seed() { this.tone(520, 0.06, "triangle", 0.05, 660); }
  brush() {
    this.tone(740, 0.05, "sine", 0.04, 920);
    setTimeout(() => this.tone(880, 0.06, "sine", 0.04, 1100), 50);
  }
  milk() {
    this.tone(440, 0.06, "triangle", 0.05, 580);
    setTimeout(() => this.tone(580, 0.08, "triangle", 0.05, 740), 55);
  }
  door() {
    this.tone(330, 0.06, "triangle", 0.05, 440);
    setTimeout(() => this.tone(440, 0.08, "triangle", 0.04, 520), 60);
  }
  splash() { this.tone(360, 0.12, "sine", 0.06, 180); }
  bite() {
    this.tone(988, 0.06, "square", 0.05);
    setTimeout(() => this.tone(1318, 0.09, "square", 0.05), 65);
  }
  catchFish() {
    [659, 784, 988, 1318].forEach((f, i) =>
      setTimeout(() => this.tone(f, 0.1, "square", 0.04), i * 70)
    );
  }
  pickup() {
    this.tone(523, 0.07, "square", 0.04);
    setTimeout(() => this.tone(659, 0.09, "square", 0.04), 55);
  }
  coin() {
    this.tone(880, 0.06, "square", 0.04);
    setTimeout(() => this.tone(1318, 0.12, "square", 0.04), 60);
  }
  heart() {
    this.tone(587, 0.08, "triangle", 0.05);
    setTimeout(() => this.tone(784, 0.12, "triangle", 0.05), 75);
  }
  talkBlip(pitch = 1.0) {
    const jitter = 0.94 + Math.random() * 0.12;
    this.tone(390 * pitch * jitter, 0.032, "triangle", 0.026, 430 * pitch * jitter);
  }
  morning() {
    [523, 659, 784, 1046].forEach((f, i) =>
      setTimeout(() => this.tone(f, 0.14, "triangle", 0.05), i * 95)
    );
  }
}
const sfx = new SoundFX();

class MusicPlayer {
  constructor(src) {
    this.src = src;
    this.audio = null;
    this.volume = 0.45;
    this.fadeTimer = null;
    this.pendingUnlock = false;
    try {
      const saved = localStorage.getItem("hearthroot_mt2d_bgm");
      this.enabled = saved === null ? true : saved === "1";
    } catch {
      this.enabled = true;
    }
  }
  ensure() {
    if (!this.audio && typeof Audio !== "undefined") {
      this.audio = new Audio(this.src);
      this.audio.loop = true;
      this.audio.preload = "auto";
      this.audio.volume = 0;
    }
    return this.audio;
  }
  fadeTo(target, ms = 420, onDone = null) {
    if (this.fadeTimer) { clearInterval(this.fadeTimer); this.fadeTimer = null; }
    const a = this.audio;
    if (!a) return;
    const start = a.volume;
    const steps = Math.max(1, Math.round(ms / 30));
    let n = 0;
    this.fadeTimer = setInterval(() => {
      n++;
      const t = Math.min(1, n / steps);
      try { a.volume = Math.max(0, Math.min(1, start + (target - start) * t)); } catch {}
      if (t >= 1) {
        clearInterval(this.fadeTimer);
        this.fadeTimer = null;
        if (onDone) onDone();
      }
    }, 30);
  }
  tryPlay() {
    if (!this.enabled) return;
    const a = this.ensure();
    if (!a) return;
    if (!a.paused) {
      this.pendingUnlock = false;
      this.fadeTo(this.volume, 300);
      return;
    }
    try {
      a.volume = 0;
      const p = a.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          this.pendingUnlock = false;
          if (this.enabled) this.fadeTo(this.volume, 500);
          else a.pause();
        }).catch(() => { this.pendingUnlock = true; });
      } else {
        this.pendingUnlock = false;
        this.fadeTo(this.volume, 500);
      }
    } catch {
      this.pendingUnlock = true;
    }
  }
  unlock() {
    if (this.enabled && (this.pendingUnlock || !this.audio || this.audio.paused)) {
      this.tryPlay();
    }
  }
  toggle() {
    this.enabled = !this.enabled;
    try { localStorage.setItem("hearthroot_mt2d_bgm", this.enabled ? "1" : "0"); } catch {}
    if (this.enabled) {
      this.tryPlay();
    } else if (this.audio && !this.audio.paused) {
      this.fadeTo(0, 260, () => { if (!this.enabled && this.audio) this.audio.pause(); });
    }
    return this.enabled;
  }
}
const bgm = new MusicPlayer("assets/audio/hearth-track.mp3");

// Assets are revalidated ("no-cache") so regenerated art/data shows up instead of a stale browser copy.
async function loadImage(src) {
  const r = await fetch(src, { cache: "no-cache" });
  if (!r.ok) throw new Error(`HTTP ${r.status} loading ${src}`);
  const img = new Image();
  img.src = URL.createObjectURL(await r.blob());
  await img.decode();
  return img;
}

async function loadJson(url) {
  const r = await fetch(url, { cache: "no-cache" });
  if (!r.ok) throw new Error(`HTTP ${r.status} loading ${url}`);
  return r.json();
}

async function loadAllAssets() {
  const [catalog, retroCatalog, expCatalog, world] = await Promise.all([
    loadJson("assets/catalog.json"),
    loadJson("assets_retro/retro_catalog.json"),
    loadJson("assets/expansion/expansion_catalog.json"),
    loadJson("assets/world_maps.json"),
  ]);
  const files = {
    farmer_hearthroot: "assets/farmer-spritesheet-hearthroot.png",
    farmer_mineral_town: "assets/farmer-spritesheet-mineral_town.png",
    farmer_autumn: "assets/farmer-spritesheet-autumn.png",
    farmer_f_hearthroot: "assets/farmer-f-spritesheet-hearthroot.png",
    farmer_f_mineral_town: "assets/farmer-f-spritesheet-mineral_town.png",
    farmer_f_autumn: "assets/farmer-f-spritesheet-autumn.png",
    wang81: "assets/water-grass-dirt-wang81.png",
    stone_bevel: "assets/stone-bevel16.png",
    terrain_wang81_retro: "assets_retro/" + retroCatalog.terrain.wang81,
    stone_bevel_retro: "assets_retro/" + retroCatalog.terrain.stone,
    terrain_extras_retro: "assets_retro/" + retroCatalog.terrain.extras,
  };
  for (const [k, s] of Object.entries(catalog.sheets)) files[k] = "assets/" + s.file;
  for (const [k, s] of Object.entries(retroCatalog.sheets)) files[k] = "assets_retro/" + s.file;
  for (const [k, s] of Object.entries(expCatalog.sheets)) {
    files[k] = "assets/expansion/" + s.file;
    catalog.sheets[k] = s;
  }

  const entries = await Promise.all(
    Object.entries(files).map(async ([k, url]) => [k, await loadImage(url)])
  );
  return { catalog, retroCatalog, expCatalog, world, imgs: Object.fromEntries(entries) };
}

// shortcut: ores/bars/diamond are code-drawn 16×16 icons; replace with real pixel art when it exists
function shade(hex, t) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t));
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}
function buildMatsSheet() {
  const ids = Object.keys(ITEMS).filter((id) => ITEMS[id].sheet === "mats");
  const c = document.createElement("canvas");
  c.width = 16 * ids.length;
  c.height = 16;
  const g = c.getContext("2d");
  const frames = {};
  ids.forEach((id, i) => {
    const ox = i * 16;
    const px = (x, y, w, h, col) => {
      g.fillStyle = col;
      g.fillRect(ox + x, y, w, h);
    };
    const col = METALS[id.split("-")[1]] || "#8ff0ff";
    if (id.startsWith("ore-")) {
      px(3, 4, 10, 10, "#1c1420");
      px(2, 6, 12, 6, "#1c1420");
      px(4, 5, 8, 8, "#7d7a86");
      px(3, 7, 10, 4, "#7d7a86");
      px(4, 5, 7, 1, "#a19eab");
      px(4, 12, 8, 1, "#57545f");
      px(5, 7, 2, 2, col);
      px(9, 6, 2, 2, shade(col, 0.3));
      px(7, 10, 2, 1, col);
      px(10, 9, 1, 2, shade(col, -0.2));
    } else if (id.startsWith("bar-")) {
      px(1, 8, 14, 6, "#1c1420");
      px(3, 5, 10, 4, "#1c1420");
      px(2, 9, 12, 4, shade(col, -0.25));
      px(4, 6, 8, 3, col);
      px(3, 9, 10, 1, shade(col, 0.35));
      px(5, 6, 4, 1, shade(col, 0.6));
    } else if (id.startsWith("sprinkler-")) {
      px(3, 11, 10, 3, "#1c1420");
      px(4, 11, 8, 2, shade(col, -0.35));
      px(7, 4, 2, 8, "#1c1420");
      px(2, 5, 12, 2, "#1c1420");
      px(7, 5, 2, 6, col);
      px(3, 5, 10, 1, col);
      px(7, 4, 2, 1, shade(col, 0.5));
      px(1, 3, 1, 1, "#5baae8");
      px(14, 3, 1, 1, "#5baae8");
      px(4, 2, 1, 1, "#c4eeff");
      px(11, 2, 1, 1, "#c4eeff");
    } else if (id === "compost") {
      px(2, 7, 12, 7, "#1c1420");
      px(4, 5, 8, 2, "#1c1420");
      px(3, 8, 10, 5, "#5e3b1a");
      px(5, 6, 6, 2, "#7a4f28");
      px(5, 9, 1, 1, "#85cf48");
      px(9, 7, 2, 1, "#85cf48");
      px(7, 11, 1, 1, "#3a2410");
      px(11, 10, 1, 1, "#3a2410");
    } else if (id === "tonic" || id === "bodigizer-xl") {
      const liq = id === "bodigizer-xl" ? "#e84a3c" : "#5eb868";
      const hi = id === "bodigizer-xl" ? "#ffad99" : "#b9f5c3";
      px(6, 1, 4, 3, "#1c1420");
      px(4, 4, 8, 10, "#1c1420");
      px(7, 2, 2, 2, "#c48449");
      px(5, 7, 6, 6, liq);
      px(5, 5, 6, 2, "#d9f0e0");
      px(6, 8, 1, 3, hi);
    } else if (id === "grape-juice" || id === "vintage-wine" || id === "apple-cider") {
      const c = id === "grape-juice" ? "#7b43a8" : id === "vintage-wine" ? "#8a1e38" : "#d9822b";
      px(6, 1, 4, 3, "#1c1420");
      px(5, 4, 6, 3, "#1c1420");
      px(4, 7, 8, 7, "#1c1420");
      px(7, 2, 2, 2, "#c48449");
      px(6, 5, 4, 2, shade(c, 0.3));
      px(5, 7, 6, 6, c);
      px(6, 9, 4, 2, "#f5ecd8");
    } else if (id === "country-bread" || id === "honey-muffin" || id === "berry-tart") {
      px(2, 6, 12, 8, "#1c1420");
      px(4, 4, 8, 3, "#1c1420");
      if (id === "country-bread") {
        px(3, 7, 10, 6, "#c47d3b");
        px(5, 5, 6, 3, "#ebb265");
        px(6, 7, 1, 2, "#8c511d");
        px(9, 7, 1, 2, "#8c511d");
      } else if (id === "honey-muffin") {
        px(4, 9, 8, 4, "#8a5a30");
        px(3, 6, 10, 4, "#f0b446");
        px(5, 5, 6, 2, "#ffe680");
      } else {
        px(3, 8, 10, 5, "#dba05a");
        px(4, 6, 8, 3, "#e3425b");
        px(7, 5, 2, 2, "#fffcf2");
      }
    } else if (id === "truffle") {
      px(4, 3, 8, 10, "#1c1420");
      px(2, 5, 12, 6, "#1c1420");
      px(3, 6, 10, 5, "#593b2c");
      px(5, 4, 6, 8, "#6e4c3a");
      px(6, 5, 4, 3, "#8f6952");
      px(4, 9, 7, 3, "#3b261c");
      px(5, 6, 1, 1, "#b89072");
      px(9, 7, 1, 1, "#b89072");
      px(7, 10, 1, 1, "#593b2c");
    } else if (id.startsWith("jewel-")) {
      const band = id === "jewel-diamond" ? METALS.gold : METALS.silver;
      px(3, 6, 10, 8, "#1c1420");
      px(4, 7, 8, 6, band);
      px(6, 9, 4, 3, "#1c1420");
      px(5, 7, 6, 1, shade(band, 0.5));
      px(6, 2, 4, 5, "#1c1420");
      px(7, 3, 2, 3, id === "jewel-diamond" ? "#8ff0ff" : "#5baae8");
      px(7, 3, 1, 1, "#ffffff");
    } else {
      px(4, 3, 8, 2, "#1c1420");
      px(2, 5, 12, 3, "#1c1420");
      px(4, 8, 8, 2, "#1c1420");
      px(6, 10, 4, 2, "#1c1420");
      px(7, 12, 2, 1, "#1c1420");
      px(5, 4, 6, 1, shade(col, 0.5));
      px(3, 6, 10, 1, shade(col, 0.2));
      px(5, 7, 6, 2, col);
      px(7, 9, 2, 2, shade(col, -0.3));
      px(4, 6, 2, 1, "#ffffff");
    }
    frames[id] = { x: ox, y: 0, w: 16, h: 16 };
  });
  return { img: c, meta: { frames } };
}

// Copy of a sprite sheet with exact colors swapped ({"#rrggbb": "#rrggbb"}).
function recolorSheet(img, map) {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  const lut = new Map(Object.entries(map).map(([from, to]) => [parseInt(from.slice(1), 16), parseInt(to.slice(1), 16)]));
  for (let i = 0; i < px.length; i += 4) {
    const to = px[i + 3] ? lut.get((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]) : undefined;
    if (to !== undefined) {
      px[i] = to >> 16;
      px[i + 1] = (to >> 8) & 255;
      px[i + 2] = to & 255;
    }
  }
  g.putImageData(data, 0, 0);
  return c;
}

function hash2(x, y) {
  let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

function spawnMorningEggs(boughtAnimals = []) {
  const eggs = [
    { id: "egg_pip", x: 25.5 * TILE, y: 12.2 * TILE },
    { id: "egg_clover", x: 28.5 * TILE, y: 13.5 * TILE },
    { id: "egg_ginger", x: 31.5 * TILE, y: 11.8 * TILE },
  ];
  boughtAnimals.filter((a) => a.kind === "chicken").forEach((a, i) => {
    eggs.push({ id: `egg_${a.id}`, x: (25.0 + ((i * 2.1) % 8.5)) * TILE, y: (14.2 + (i % 2) * 1.1) * TILE });
  });
  return eggs;
}

function spawnMorningTruffles(boughtAnimals = []) {
  const pigCount = 1 + boughtAnimals.filter((a) => a.kind === "pig").length;
  const spots = [
    [6.2, 22.0],
    [10.2, 23.2],
    [8.2, 21.8],
    [11.0, 22.4],
  ];
  return spots.slice(0, Math.min(spots.length, pigCount)).map(([tx, ty], i) => ({
    id: `truffle_${i}`,
    x: tx * TILE,
    y: ty * TILE,
  }));
}

function spawnZoneProps() {
  return {
    farm: {
      "10,13": { kind: "weed" },
      "14,14": { kind: "rock-small" },
      "12,16": { kind: "branch" },
      "16,16": { kind: "stump" },
      "8,15": { kind: "weed" },
      "15,17": { kind: "rock-big" },
      "15,21": { kind: "flower-pink" },
      "22,22": { kind: "flower-blue" },
      "2,22": { kind: "flower-pink" },
      "3,13": { kind: "bush" },
      "22,19": { kind: "bush" },
    },
    town: {},
    town_north: {},
    town_east: {},
    forest: {
      "5,10": { kind: "flower-pink" },
      "9,17": { kind: "flower-blue" },
      "27,16": { kind: "flower-pink" },
      "26,11": { kind: "flower-blue" },
      "8,11": { kind: "stump" },
      "12,18": { kind: "branch" },
      "14,9": { kind: "rock-big" },
      "26,9": { kind: "branch" },
      "16,10": { kind: "rock-small" },
      "7,20": { kind: "weed" },
      "16,22": { kind: "weed" },
      "26,20": { kind: "bush" },
    },
    harbor: {
      "7,9": { kind: "flower-blue" },
      "25,9": { kind: "flower-pink" },
      "22,9": { kind: "bush" },
    },
  };
}

function createInitialState() {
  const now = Date.now();
  const ws = weeklyState(now);
  const starterKey = SEED_ORDER.find((k) => CROPS[k].seasons.includes(ws.season)) || "turnip";
  const starterDef = CROPS[starterKey];
  const ripeCrop = createCropState(starterKey, starterDef, now, { seasonIndex: ws.season });
  ripeCrop.progressMs = ripeCrop.targetMs;
  ripeCrop.stage = 3;
  const growingCrop = createCropState(starterKey, starterDef, now, { seasonIndex: ws.season });
  growingCrop.progressMs = Math.round(growingCrop.targetMs * 0.67);
  growingCrop.stage = 2;

  const crops = {};
  const tilled = {};
  tilled["5,13"] = true;
  crops["5,13"] = ripeCrop;
  tilled["6,13"] = true;
  crops["6,13"] = growingCrop;
  tilled["5,14"] = true;
  tilled["6,14"] = true;

  const worldSeed = Math.floor(Math.random() * 2 ** 31);
  return {
    worldSeed,
    lastUtcDay: ws.utcDay,
    lastSeason: ws.season,
    lastYear: ws.year,
    restedUtcDay: -1,
    debugTimeOffsetMs: 0,
    soaked: false,
    minute: cosmeticMinuteOfDay(now),
    zone: "farm",
    gold: 500,
    stamina: 100,
    water: WATER_CAP[0],
    wood: 0,
    stone: 0,
    fodder: 0,
    toolIdx: 0,
    seedIdx: Math.max(0, SEED_ORDER.indexOf(starterKey)),
    gender: "female",
    characterPicked: false,
    outfitIdx: 0,
    seeds: { turnip: 4, potato: 2, strawberry: 1, corn: 0, [starterKey]: 4 },
    toolTier: { hoe: 0, water: 0, axe: 0, hammer: 0, rod: 0 }, // index into TIER_NAMES
    bag: { tier: 0, slots: [] },
    tillWork: {}, // tile key -> hoe work done today toward TILL_WORK
    mine: null, // { floor, ladder: { tx, ty }, ladderOpen } while underground
    sprinklers: {}, // tile key -> sprinkler item id
    fertile: {}, // tile key -> true once composted (until the tile is un-tilled)
    lantern: false, // Miner's Lantern crafted
    tilled,
    watered: {},
    crops,
    zoneProps: spawnZoneProps(),
    propHp: {},
    eggs: spawnMorningEggs(),
    truffles: spawnMorningTruffles(),
    shipped: [],
    totalShippedGold: 0,
    friends: {}, // id -> { pts, met, talked, gifted, rewarded }; talked/gifted hold the utcDay it last happened
    held: null,
    animalPetted: {},
    cowBrushed: {},
    cowMilked: {},
    animalAffection: { daisy: 0, maple: 0, pip: 0, clover: 0, ginger: 0, truffles: 0, chestnut: 0 },
    boughtAnimals: [],
    openRanchGates: {},
  };
}

function hydrateState(raw) {
  const base = createInitialState();
  const s = { ...base, ...raw };
  const now = Date.now() + (Number(s.debugTimeOffsetMs) || 0);
  const ws = weeklyState(now);
  delete s.dayNum;
  delete s.day;
  s.debugTimeOffsetMs = Number(s.debugTimeOffsetMs) || 0;
  if (s.lastUtcDay == null) s.lastUtcDay = ws.utcDay;
  if (s.lastSeason == null) s.lastSeason = ws.season;
  if (s.lastYear == null) s.lastYear = ws.year;
  if (s.restedUtcDay == null) s.restedUtcDay = -1;

  // Migrate legacy boolean watered tiles to 6h real-time timestamps.
  const nextWatered = {};
  for (const [key, val] of Object.entries(s.watered || {})) {
    if (val === true) nextWatered[key] = now + WATER_BUFF_MS;
    else if (typeof val === "number" && val > now) nextWatered[key] = val;
  }
  s.watered = nextWatered;

  // Migrate legacy { type, stage, grown } crops to timestamped crops.
  for (const [key, c] of Object.entries(s.crops)) {
    const def = CROPS[c.type];
    if (!def) {
      delete s.crops[key];
      continue;
    }
    if (c.targetMs == null || c.lastTickMs == null) {
      const migrated = createCropState(c.type, def, now, {
        fertile: Boolean(s.fertile?.[key]),
        wateredUntilMs: s.watered[key] || 0,
        seasonIndex: ws.season,
      });
      const legacyDays = c.days || (def.growthHours <= 4 ? 4 : 8);
      const frac = c.stage >= 3 ? 1 : Math.min(0.95, Math.max(0, (c.grown ?? (c.stage || 0)) / legacyDays));
      migrated.progressMs = Math.round(migrated.targetMs * frac);
      migrated.stage = cropStageFromProgress(migrated.progressMs, migrated.targetMs);
      s.crops[key] = migrated;
    } else {
      c.stage = cropStageFromProgress(c.progressMs || 0, c.targetMs || 1);
    }
  }
  s.seeds = { ...base.seeds, ...(raw.seeds || {}) };
  s.toolTier = { ...base.toolTier, ...(raw.toolTier || {}) };
  if (raw.upgrades) {
    // pre-crafting save: old blacksmith upgrades map onto tool tiers
    const t = s.toolTier;
    if (raw.upgrades.copperCan) t.water = Math.max(t.water, 1);
    if (raw.upgrades.copperTools) t.axe = t.hammer = Math.max(t.axe, 1);
    if (raw.upgrades.goldenRod) t.rod = Math.max(t.rod, 3);
    delete s.upgrades;
  }
  s.bag = raw.bag || base.bag;
  s.water = Math.min(Number(s.water) || 0, WATER_CAP[s.toolTier.water]);
  if (s.held && ITEMS[s.held.id]) s.held = { id: s.held.id, ...ITEMS[s.held.id] };
  s.zoneProps = raw.zoneProps || base.zoneProps;
  s.propHp = raw.propHp || {};
  s.eggs = Array.isArray(raw.eggs) ? raw.eggs : base.eggs;
  s.truffles = Array.isArray(raw.truffles) ? raw.truffles : base.truffles;
  s.cowBrushed = raw.cowBrushed || {};
  s.cowMilked = raw.cowMilked || {};
  s.animalPetted = raw.animalPetted || {};
  s.animalAffection = { ...base.animalAffection, ...(raw.animalAffection || {}) };
  s.boughtAnimals = Array.isArray(raw.boughtAnimals) ? raw.boughtAnimals : [];
  s.toolIdx = Math.max(0, Math.min(TOOLS.length - 1, Number(s.toolIdx) || 0));
  s.gender = raw.gender === "male" ? "male" : "female";
  s.characterPicked = raw.characterPicked !== undefined ? Boolean(raw.characterPicked) : true;
  s.outfitIdx = Math.max(0, Math.min(OUTFITS.length - 1, Number(s.outfitIdx) || 0));
  if (s.zone === "mine") s.zone = "forest"; // mine floors are not saved; wake up outside
  s.mine = null;
  if (!["farm", "town", "town_north", "town_east", "forest", "harbor", ...Object.keys(INTERIOR_ZONES)].includes(s.zone)) s.zone = "farm";
  return s;
}

// --- Main Game Runtime ---
async function main() {
  const { catalog, retroCatalog, world, imgs } = await loadAllAssets();
  Object.assign(world.zones, INTERIOR_ZONES);
  const zoneW = (z = activeZone()) => z.width || world.width;
  const zoneH = (z = activeZone()) => z.height || world.height;

  const RETRO_BLDG_INDEX = Object.fromEntries((retroCatalog.sheets.buildings_retro?.names || []).map((n, i) => [n, i]));
  const RETRO_PROP_INDEX = Object.fromEntries((retroCatalog.sheets.props_retro?.names || []).map((n, i) => [n, i]));
  const RETRO_FENCE_INDEX = Object.fromEntries((retroCatalog.sheets.fences_retro?.names || []).map((n, i) => [n, i]));
  const RETRO_TREE_INDEX = Object.fromEntries((retroCatalog.sheets.trees_retro?.names || []).map((n, i) => [n, i]));
  const mats = buildMatsSheet();
  imgs.mats = mats.img;
  catalog.sheets.mats = mats.meta;

  let state = (() => {
    try {
      const saved = localStorage.getItem("mineral_town_v2");
      if (saved) return hydrateState(JSON.parse(saved));
    } catch {}
    return createInitialState();
  })();

  const nowMs = () => Date.now() + (state.debugTimeOffsetMs || 0);
  window.__hearthClock = {
    skipHours(hours) {
      state.debugTimeOffsetMs = (state.debugTimeOffsetMs || 0) + Number(hours || 0) * HOUR_MS;
      syncRealtimeWorld(nowMs(), true);
      syncHud();
      saveGame();
      return weeklyState(nowMs());
    },
    skipDays(days) {
      return this.skipHours(Number(days || 0) * 24);
    },
    reset() {
      state.debugTimeOffsetMs = 0;
      syncRealtimeWorld(nowMs(), false);
      syncHud();
      saveGame();
      return weeklyState(nowMs());
    },
    status() {
      return { nowMs: nowMs(), ...weeklyState(nowMs()), rainActive: isRainActive(nowMs()) };
    },
  };

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  // One runtime actor per villager; which zone they're in comes from their schedule (updateSchedules).
  const villagers = CHARACTERS.map((c) => {
    let sheet = c.sheet;
    if (c.recolor) {
      sheet = `npc_${c.id}`;
      imgs[sheet] = recolorSheet(imgs[c.sheet], c.recolor);
      catalog.sheets[sheet] = catalog.sheets[c.sheet];
    }
    return { ...c, sheet, zone: null, slot: null, x: 0, y: 0, dir: "down", timer: 2, vx: 0 };
  });
  const npcsHere = () => villagers.filter((v) => v.zone === state.zone);

  function updateSchedules() {
    const now = nowMs();
    const weekday = weeklyState(now).weekday;
    const hour = cosmeticMinuteOfDay(now) / 60;
    for (const v of villagers) {
      const slot = scheduleSlot(v, weekday, hour);
      if (slot === v.slot) continue;
      v.slot = slot;
      v.zone = slot ? slot.zone : null;
      if (!slot) continue;
      v.x = slot.x * SCALE;
      v.y = slot.y * SCALE;
      v.patrol = Boolean(slot.patrol);
      v.minX = slot.patrol ? slot.patrol[0] * SCALE : v.x;
      v.maxX = slot.patrol ? slot.patrol[1] * SCALE : v.x;
      v.vx = 0;
      v.dir = "down";
      v.timer = 2;
    }
  }

  const zoneActors = {};
  const initAnimalActor = (a) => ({
    ...a,
    x: a.x * SCALE,
    y: a.y * SCALE,
    minX: a.minX * SCALE,
    maxX: a.maxX * SCALE,
    minY: a.minY * SCALE,
    maxY: a.maxY * SCALE,
    dir: "right",
    timer: 2,
    vx: a.kind === "horse" ? 32 : a.kind === "cow" ? 18 : a.kind === "pig" ? 22 : 26,
    vy: 0,
  });
  for (const [zid, z] of Object.entries(world.zones)) {
    zoneActors[zid] = {
      animals: (z.animals || []).map(initAnimalActor),
    };
  }
  for (const a of state.boughtAnimals) {
    zoneActors.farm.animals.push(initAnimalActor(a));
  }

  const TILE_CENTER_X = TILE / 2; // 16 px (centered horizontally in 32x32 square)
  const TILE_FOOT_Y = 24;         // 24 px (boots & shadow stay completely inside 32x32 square)
  const KEY_TO_DIR = {
    w: "up", arrowup: "up",
    s: "down", arrowdown: "down",
    a: "left", arrowleft: "left",
    d: "right", arrowright: "right",
  };
  const DIR_KEYS = {
    up: ["w", "arrowup"],
    down: ["s", "arrowdown"],
    left: ["a", "arrowleft"],
    right: ["d", "arrowright"],
  };
  const DIR_VEC = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  const startTx = Math.floor((world.zones[state.zone].defaultSpawn.x * SCALE) / TILE);
  const startTy = Math.floor((world.zones[state.zone].defaultSpawn.y * SCALE) / TILE);
  const player = {
    tx: startTx,
    ty: startTy,
    x: startTx * TILE + TILE_CENTER_X,
    y: startTy * TILE + TILE_FOOT_Y,
    dir: "down",
    moving: false,
    running: false,
    animT: 0,
    step: null, // { fromX, fromY, toX, toY, toTx, toTy, dir, dist }
    action: null,
    fishing: null,
  };

  const particles = [];
  let activeModal = null;
  let shopMode = "seeds";
  let shopMsg = "";
  let bagMode = "use"; // "use", or "ship" when opened at the Shipping Bin // one-off notice shown at the top of the next shop render
  let friendsFilter = "all";
  let dialogueQueue = [];
  let dialogueMeta = { character: null, expression: "neutral", choices: null, choicesTitle: "Choose a reply", onDone: null };
  let dialogueTyping = { fullText: "", shown: 0, accum: 0, cps: 46, blipTick: 0, pitch: 1.0 };
  let selectedChoiceIdx = 0;
  let toastTimer = 0;
  let exitCooldown = 0;
  const keys = {};
  const dirStack = [];
  let pendingUse = null; // { smart: boolean } buffered when Space/E pressed mid-step
  function heldMoveDir() {
    return dirStack.length ? dirStack[dirStack.length - 1] : null;
  }

  function zoneDisplayName(zid = state.zone) {
    return (world.zones[zid] || world.zones.farm).name;
  }
  function activeZone() { return world.zones[state.zone] || world.zones.farm; }
  function waterCap() { return WATER_CAP[state.toolTier.water]; }
  function zonePropsMap() {
    if (!state.zoneProps[state.zone]) state.zoneProps[state.zone] = {};
    return state.zoneProps[state.zone];
  }

  function showZoneToast(label) {
    const el = document.getElementById("zone-toast");
    el.textContent = label;
    el.classList.remove("hidden");
    toastTimer = 2.2;
  }

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    const moveDir = KEY_TO_DIR[k];
    if (moveDir && !keys[k]) {
      const idx = dirStack.indexOf(moveDir);
      if (idx !== -1) dirStack.splice(idx, 1);
      dirStack.push(moveDir);
    }
    keys[k] = true;
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();

    if (activeModal === "dialogue") {
      if (dialogueTyping.shown < dialogueTyping.fullText.length) {
        if (k === " " || k === "e" || k === "enter") {
          completeDialogueTyping();
          return;
        }
        if (k === "escape") {
          closeModals();
          return;
        }
        return;
      }
      const choices = dialogueQueue.length === 0 ? dialogueMeta.choices : null;
      if (choices && choices.length) {
        if (k === "arrowup" || k === "w") {
          selectedChoiceIdx = (selectedChoiceIdx - 1 + choices.length) % choices.length;
          renderDialogueChoices();
          return;
        }
        if (k === "arrowdown" || k === "s") {
          selectedChoiceIdx = (selectedChoiceIdx + 1) % choices.length;
          renderDialogueChoices();
          return;
        }
        if (k >= "1" && k <= String(Math.min(9, choices.length))) {
          pickDialogueChoice(Number(k) - 1);
          return;
        }
        if (k === " " || k === "e" || k === "enter") {
          pickDialogueChoice(selectedChoiceIdx);
          return;
        }
        if (k === "escape") {
          closeModals();
          return;
        }
      } else if (k === " " || k === "e" || k === "enter") {
        advanceDialogue();
        return;
      } else if (k === "escape") {
        closeModals();
        return;
      }
      return;
    }
    if (activeModal) {
      if (k === "escape" || (k === "f" && activeModal === "friends") || (k === "b" && activeModal === "bag") || (k === "g" && activeModal === "char")) {
        if (activeModal === "char") state.characterPicked = true;
        closeModals();
      }
      return;
    }

    if (k >= "1" && k <= "9") selectTool(Number(k) - 1);
    if (k === "0") selectTool(9);
    if (k === "q") cycleSeed();
    if (k === "g") toggleGender();
    if (k === "o") cycleOutfit();
    if (k === "m") toggleMute();
    if (k === "f") openModal("friends");
    if (k === "b") openModal("bag");
    if (k === " ") {
      if (player.step) pendingUse = { smart: false };
      else useToolOrInteract(false);
    }
    if (k === "e") {
      if (player.step) pendingUse = { smart: true };
      else useToolOrInteract(true);
    }
  });
  window.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    keys[k] = false;
    const moveDir = KEY_TO_DIR[k];
    if (moveDir && !DIR_KEYS[moveDir].some((dk) => keys[dk])) {
      const idx = dirStack.indexOf(moveDir);
      if (idx !== -1) dirStack.splice(idx, 1);
    }
  });
  window.addEventListener("blur", () => {
    for (const k of Object.keys(keys)) keys[k] = false;
    dirStack.length = 0;
  });
  window.addEventListener("wheel", (e) => {
    if (activeModal) return;
    const step = e.deltaY > 0 ? 1 : -1;
    selectTool((state.toolIdx + step + TOOLS.length) % TOOLS.length);
  });

  const $ = (id) => document.getElementById(id);
  document.querySelectorAll(".tool-btn").forEach((b) => {
    b.addEventListener("click", () => selectTool(Number(b.dataset.tool)));
  });
  $("seed-pill").addEventListener("click", cycleSeed);
  $("btn-farmer").addEventListener("click", () => openModal("char"));
  $("btn-outfit").addEventListener("click", cycleOutfit);
  $("btn-mute").addEventListener("click", toggleMute);
  const bgmBtn = $("btn-bgm");
  if (bgmBtn) {
    bgmBtn.textContent = bgm.enabled ? "BGM: On" : "BGM: Off";
    bgmBtn.addEventListener("click", () => {
      const on = bgm.toggle();
      bgmBtn.textContent = on ? "BGM: On" : "BGM: Off";
    });
  }
  window.addEventListener("pointerdown", () => bgm.unlock(), { passive: true });
  window.addEventListener("keydown", () => bgm.unlock(), { passive: true });
  bgm.tryPlay();
  $("btn-help").addEventListener("click", () => openModal("help"));
  $("btn-friends").addEventListener("click", () => openModal("friends"));
  $("help-close").addEventListener("click", closeModals);
  $("friends-close").addEventListener("click", closeModals);
  $("bag-close").addEventListener("click", closeModals);
  $("inv-pill").addEventListener("click", () => openModal("bag"));
  $("shop-close").addEventListener("click", closeModals);
  $("dialogue-box").addEventListener("click", () => {
    if (dialogueTyping.shown < dialogueTyping.fullText.length) {
      completeDialogueTyping();
      return;
    }
    if (dialogueQueue.length === 0 && dialogueMeta.choices?.length) return;
    advanceDialogue();
  });
  $("char-close").addEventListener("click", () => {
    state.characterPicked = true;
    closeModals();
    saveGame();
  });
  $("char-start").addEventListener("click", () => {
    state.characterPicked = true;
    sfx.heart();
    closeModals();
    syncHud();
    saveGame();
  });
  document.querySelectorAll(".char-pick-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.gender = btn.dataset.gender === "male" ? "male" : "female";
      renderCharCreator();
      syncHud();
      saveGame();
    });
  });
  document.querySelectorAll(".char-outfit-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.outfitIdx = Number(btn.dataset.outfit) || 0;
      renderCharCreator();
      syncHud();
      saveGame();
    });
  });
  document.querySelectorAll(".friends-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      friendsFilter = btn.dataset.filter || "all";
      document.querySelectorAll(".friends-tab").forEach((b) => b.classList.toggle("active", b === btn));
      renderFriends();
    });
  });
  $("sleep-continue").addEventListener("click", finishSleep);
  $("btn-reset").addEventListener("click", () => {
    if (confirm("Start a fresh Wickstead Hollow save? Your current farm will be lost.")) {
      localStorage.removeItem("mineral_town_v2");
      localStorage.removeItem("mineral_town_hd_v1");
      state = createInitialState();
      zoneActors.farm.animals = world.zones.farm.animals.map(initAnimalActor);
      const rtx = Math.floor((world.zones.farm.defaultSpawn.x * SCALE) / TILE);
      const rty = Math.floor((world.zones.farm.defaultSpawn.y * SCALE) / TILE);
      snapPlayerToTile(rtx, rty);
      player.dir = "down";
      player.action = null;
      player.fishing = null;
      pendingUse = null;
      closeModals();
      showZoneToast(zoneDisplayName("farm"));
      syncHud();
      openModal("char");
    }
  });

  function selectTool(idx) {
    state.toolIdx = idx;
    player.fishing = null;
    syncHud();
  }
  // Q skips seed types you have none of, so a dozen crops don't mean a dozen key presses.
  function cycleSeed() {
    for (let i = 1; i <= SEED_ORDER.length; i++) {
      const idx = (state.seedIdx + i) % SEED_ORDER.length;
      if ((state.seeds[SEED_ORDER[idx]] || 0) > 0) {
        state.seedIdx = idx;
        break;
      }
    }
    syncHud();
  }
  function toggleGender() {
    state.gender = state.gender === "female" ? "male" : "female";
    state.characterPicked = true;
    if (activeModal === "char") renderCharCreator();
    syncHud();
    saveGame();
  }
  function cycleOutfit() {
    state.outfitIdx = (state.outfitIdx + 1) % OUTFITS.length;
    if (activeModal === "char") renderCharCreator();
    syncHud();
    saveGame();
  }
  function toggleMute() {
    sfx.muted = !sfx.muted;
    $("btn-mute").textContent = sfx.muted ? "SFX: Off" : "SFX: On";
  }
  function saveGame() {
    try { localStorage.setItem("mineral_town_v2", JSON.stringify(state)); } catch {}
  }

  function currentFarmerPortraitObj() {
    const g = state.gender === "female" ? "female" : "male";
    const oIdx = Math.max(0, Math.min(2, Number(state.outfitIdx) || 0));
    const key = `farmer_${g}_${oIdx}`;
    return {
      id: key,
      portraitKey: key,
      gender: g,
      portrait: window.farmerPortraitSpec ? farmerPortraitSpec(g, oIdx) : null,
    };
  }

  function renderCharCreator() {
    document.querySelectorAll(".char-pick-btn").forEach((b) =>
      b.classList.toggle("active", b.dataset.gender === state.gender)
    );
    document.querySelectorAll(".char-outfit-btn").forEach((b) =>
      b.classList.toggle("active", Number(b.dataset.outfit) === state.outfitIdx)
    );
    const spCanvas = $("char-preview-sprite");
    if (spCanvas) {
      const g = spCanvas.getContext("2d");
      g.clearRect(0, 0, spCanvas.width, spCanvas.height);
      g.imageSmoothingEnabled = false;
      const prefix = state.gender === "female" ? "farmer_f_" : "farmer_";
      const sheet = imgs[`${prefix}${OUTFITS[state.outfitIdx]}`];
      if (sheet) g.drawImage(sheet, 0, 0, 24, 32, 8, 8, 48, 64);
    }
    const pCanvas = $("char-preview-portrait");
    if (pCanvas && window.renderCharacterPortrait) {
      renderCharacterPortrait(pCanvas, currentFarmerPortraitObj(), "happy");
    }
  }

  function openModal(name, mode = "seeds") {
    closeModals();
    activeModal = name;
    if (name === "shop") {
      shopMode = mode;
      renderShop();
      $("shop-modal").classList.remove("hidden");
    } else if (name === "sleep") {
      $("sleep-modal").classList.remove("hidden");
    } else if (name === "help") {
      $("help-modal").classList.remove("hidden");
    } else if (name === "char") {
      renderCharCreator();
      $("char-modal").classList.remove("hidden");
    } else if (name === "bag") {
      bagMode = mode === "ship" ? "ship" : "use";
      renderBag();
      $("bag-modal").classList.remove("hidden");
    } else if (name === "friends") {
      renderFriends();
      $("friends-modal").classList.remove("hidden");
    } else if (name === "dialogue") {
      $("dialogue-overlay").classList.remove("hidden");
    }
  }
  function closeModals() {
    activeModal = null;
    ["dialogue-overlay", "dlg-choices", "char-modal", "shop-modal", "sleep-modal", "help-modal", "friends-modal", "bag-modal"].forEach((id) => {
      const el = $(id);
      if (el) el.classList.add("hidden");
    });
  }

  function isTypingDialogue() {
    return dialogueTyping.shown < dialogueTyping.fullText.length;
  }

  function startDialogueTyping(text) {
    const clean = String(text || "...");
    const npcPitch = dialogueMeta.character?.voicePitch || 1.0;
    const pitch = dialogueMeta.isPlayerTurn ? (state.gender === "female" ? 1.18 : 0.94) : npcPitch;
    dialogueTyping = { fullText: clean, shown: 0, accum: 0, cps: 46, blipTick: 0, pitch };
    $("dlg-text").textContent = "";
    renderDialogueChoices();
    renderDialoguePortrait();
  }

  function completeDialogueTyping() {
    dialogueTyping.shown = dialogueTyping.fullText.length;
    $("dlg-text").textContent = dialogueTyping.fullText;
    renderDialogueChoices();
    renderDialoguePortrait();
  }

  function renderDialoguePortrait(now = performance.now()) {
    const dlgBox = $("dialogue-box");
    const spEl = $("dlg-speaker");
    const playerWrap = $("dlg-player-portrait-wrap");
    const wrap = $("dlg-portrait-wrap");
    const bondWrap = $("dlg-bond-wrap");
    const playerSpeaking = $("dlg-player-speaking");
    const npcSpeaking = $("dlg-npc-speaking");
    const c = dialogueMeta.character;
    if (!c || !window.renderCharacterPortrait) {
      playerWrap.classList.add("hidden");
      wrap.classList.add("hidden");
      bondWrap.classList.add("hidden");
      dlgBox.classList.remove("has-dual-portraits");
      spEl.classList.remove("is-player");
      return;
    }

    const typing = isTypingDialogue();
    const choicesVisible = !typing && dialogueQueue.length === 0 && Boolean(dialogueMeta.choices?.length);
    const playerReplying = Boolean(dialogueMeta.isPlayerTurn);
    const playerHighlighted = playerReplying || choicesVisible;

    dlgBox.classList.add("has-dual-portraits");
    spEl.classList.toggle("is-player", playerReplying);
    $("dlg-player-name").textContent = "You";
    $("dlg-npc-name").textContent = c.name;

    playerSpeaking.classList.toggle("hidden", !(playerReplying && typing) && !choicesVisible);
    playerSpeaking.textContent = choicesVisible && !playerReplying ? "Your Turn" : "Talking";
    npcSpeaking.classList.toggle("hidden", playerHighlighted || !typing);

    playerWrap.classList.remove("hidden");
    playerWrap.classList.toggle("portrait-active", playerHighlighted);
    playerWrap.classList.toggle("portrait-listening", !playerHighlighted);
    renderCharacterPortrait(
      $("dlg-player-portrait"),
      currentFarmerPortraitObj(),
      playerReplying ? (dialogueMeta.playerExpression || "happy") : "neutral",
      { now, talking: playerReplying && typing }
    );

    wrap.classList.remove("hidden");
    wrap.classList.toggle("portrait-active", !playerHighlighted);
    wrap.classList.toggle("portrait-listening", playerHighlighted);
    renderCharacterPortrait(
      $("dlg-portrait"),
      c,
      dialogueMeta.expression || "neutral",
      { now, talking: !playerHighlighted && typing }
    );

    if (c.romanceable) {
      const f = friend(c.id);
      const tier = heartTierOf(f.pts);
      const isPartner = f.status === "dating" || f.status === "engaged";
      bondWrap.classList.remove("hidden");
      if (window.renderBondBloom) renderBondBloom($("dlg-bond"), tier.hex, tier.border, isPartner);
      const statusTxt = f.status === "engaged" ? " 💍" : f.status === "dating" ? " Dating" : "";
      $("dlg-bond-label").textContent = `${tier.hearts}★${statusTxt}`;
    } else {
      bondWrap.classList.add("hidden");
    }
  }

  function renderDialogueChoices() {
    const box = $("dlg-choices");
    const list = $("dlg-choices-list");
    if (isTypingDialogue()) {
      box.classList.add("hidden");
      $("dlg-star").classList.add("hidden");
      $("dlg-hint").textContent = "[Space / E to finish line]";
      return;
    }
    const choices = dialogueQueue.length === 0 ? dialogueMeta.choices : null;
    if (!choices || !choices.length) {
      box.classList.add("hidden");
      $("dlg-star").classList.remove("hidden");
      $("dlg-hint").textContent = "[Space / E / Click to continue]";
      return;
    }
    selectedChoiceIdx = Math.max(0, Math.min(choices.length - 1, selectedChoiceIdx));
    $("dlg-choices-title").textContent = dialogueMeta.choicesTitle || "Choose a reply";
    list.innerHTML = "";
    choices.forEach((ch, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dlg-choice-btn" + (idx === selectedChoiceIdx ? " selected" : "");
      btn.innerHTML = `<span class="dlg-choice-arrow">▶</span><span class="dlg-choice-label"></span><span class="dlg-choice-num">${idx + 1}</span>`;
      btn.querySelector(".dlg-choice-label").textContent = ch.label;
      btn.addEventListener("mouseenter", () => {
        selectedChoiceIdx = idx;
        list.querySelectorAll(".dlg-choice-btn").forEach((b, i) => b.classList.toggle("selected", i === idx));
      });
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        pickDialogueChoice(idx);
      });
      list.appendChild(btn);
    });
    box.classList.remove("hidden");
    $("dlg-star").classList.add("hidden");
    $("dlg-hint").textContent = "[↑/↓ + E or Click an option]";
  }

  function pickDialogueChoice(idx) {
    const choices = dialogueMeta.choices;
    if (!choices || !choices[idx]) return;
    const picked = choices[idx];
    dialogueMeta.choices = null;
    $("dlg-choices").classList.add("hidden");
    if (picked.action) picked.action();
    else closeModals();
  }

  function say(speaker, lines, onDone = null, opts = {}) {
    const cleanLines = Array.isArray(lines) && lines.length ? lines : ["..."];
    dialogueQueue = cleanLines.map((entry) =>
      typeof entry === "string"
        ? { speaker, text: entry, isPlayer: false }
        : {
            speaker: entry.isPlayer ? (entry.speaker || "You") : (entry.speaker || speaker),
            text: entry.text,
            expression: entry.expression,
            isPlayer: Boolean(entry.isPlayer),
          }
    );
    dialogueMeta = {
      character: opts.character || null,
      expression: opts.expression || "neutral",
      playerExpression: opts.playerExpression || "happy",
      isPlayerTurn: false,
      choices: opts.choices || null,
      choicesTitle: opts.choicesTitle || "Choose a reply",
      onDone,
    };
    selectedChoiceIdx = 0;
    const first = dialogueQueue.shift();
    dialogueMeta.isPlayerTurn = Boolean(first.isPlayer);
    if (first.isPlayer) {
      if (first.expression) dialogueMeta.playerExpression = first.expression;
    } else if (first.expression) {
      dialogueMeta.expression = first.expression;
    }
    $("dlg-speaker").textContent = first.speaker;
    openModal("dialogue");
    startDialogueTyping(first.text);
  }

  function advanceDialogue() {
    if (isTypingDialogue()) {
      completeDialogueTyping();
      return;
    }
    if (dialogueQueue.length > 0) {
      const next = dialogueQueue.shift();
      dialogueMeta.isPlayerTurn = Boolean(next.isPlayer);
      if (next.isPlayer) {
        if (next.expression) dialogueMeta.playerExpression = next.expression;
      } else if (next.expression) {
        dialogueMeta.expression = next.expression;
      }
      $("dlg-speaker").textContent = next.speaker;
      startDialogueTyping(next.text);
    } else {
      const done = dialogueMeta.onDone;
      closeModals();
      if (done) done();
    }
  }

  // One shop row: title, detail line, and a button that runs onBuy (then refreshes and saves).
  function addShopRow(title, desc, label, enabled, onBuy) {
    const row = document.createElement("div");
    row.className = "shop-row";
    row.innerHTML = `<div><strong></strong><small></small></div><button ${enabled ? "" : "disabled"}></button>`;
    row.querySelector("strong").textContent = title;
    row.querySelector("small").textContent = desc;
    row.querySelector("button").textContent = label;
    row.querySelector("button").addEventListener("click", () => {
      if (!enabled || !onBuy) return;
      onBuy();
      renderShop();
      syncHud();
      saveGame();
    });
    $("shop-list").appendChild(row);
  }
  function addShopNote(text) {
    const row = document.createElement("div");
    row.className = "shop-row";
    row.textContent = text;
    $("shop-list").appendChild(row);
  }

  function renderShop() {
    $("shop-gold-val").textContent = `${state.gold} G`;
    $("shop-wood-val").textContent = state.wood;
    $("shop-stone-val").textContent = state.stone;
    const list = $("shop-list");
    list.innerHTML = "";
    if (shopMsg) addShopNote(shopMsg);
    shopMsg = "";

    if (shopMode === "seeds") {
      const season = currentSeason();
      $("shop-title").textContent = `Mei's General Store — ${SEASON_NAMES[season]} Seeds`;
      const inSeason = SEED_ORDER.filter((key) => CROPS[key].seasons.includes(season));
      const nextBag = BAG_TIERS[state.bag.tier + 1];
      if (nextBag) {
        const cur = BAG_TIERS[state.bag.tier];
        addShopRow(`${nextBag.name} (${nextBag.slots} slots)`, `Your ${cur.name} holds ${cur.slots} stacks of ${STACK_MAX}. Each bigger bag costs more than the last.`, `${nextBag.price} G`, state.gold >= nextBag.price, () => {
          state.gold -= nextBag.price;
          state.bag.tier += 1;
          sfx.coin();
        });
      }
      if (!inSeason.length) {
        addShopNote(`Nothing grows outdoors in ${SEASON_NAMES[season]}. Come back when the soil thaws!`);
      }
      for (const key of inSeason) {
        const c = CROPS[key];
        const owned = state.seeds[key] || 0;
        const seasons = c.seasons.map((i) => SEASON_NAMES[i]).join(" & ");
        const row = document.createElement("div");
        row.className = "shop-row";
        row.innerHTML = `
          <div>
            <strong>${c.name} Seeds</strong> (Owned: ${owned})
            <small>Sells for ${c.sellPrice} G · ${c.growthHours}h${c.regrowHours ? ` · Regrows every ${c.regrowHours}h (×${c.maxPicks})` : ""} · ${seasons}</small>
          </div>
          <button ${state.gold < c.seedPrice ? "disabled" : ""}>Buy (${c.seedPrice} G)</button>
        `;
        row.querySelector("button").addEventListener("click", () => {
          if (state.gold < c.seedPrice) return;
          state.gold -= c.seedPrice;
          state.seeds[key] = (state.seeds[key] || 0) + 1;
          sfx.coin();
          renderShop();
          syncHud();
          saveGame();
        });
        list.appendChild(row);
      }
    } else if (shopMode === "smithy") {
      $("shop-title").textContent = "Bram's Forge — Smelting & Tool Upgrades";
      const mats = Object.keys(ITEMS).filter((id) => ITEMS[id].sheet === "mats" && bagCount(state.bag, id));
      addShopNote(mats.length ? `In your bag: ${mats.map((id) => `${ITEMS[id].label} ×${bagCount(state.bag, id)}`).join(" · ")}` : "Bring ore from the Old Mine (north wall of Pinewood Forest) to smelt bars.");
      for (const r of SMELT) {
        const oreId = Object.keys(r.needs)[0];
        const ok = bagHas(state.bag, r.needs) && state.wood >= r.wood;
        addShopRow(`Smelt ${ITEMS[r.out].label}`, `${r.needs[oreId]} ${ITEMS[oreId].label} + ${r.wood} Wood`, "Smelt", ok, () => {
          bagRemove(state.bag, oreId, r.needs[oreId]);
          if (bagAdd(state.bag, r.out, 1)) {
            bagAdd(state.bag, oreId, r.needs[oreId]); // no room for the bar: give the ore back
            shopMsg = "Your bag is full. Make room for the bar first!";
            return;
          }
          state.wood -= r.wood;
          sfx.hammer();
        });
      }
      for (const toolId of UPGRADABLE_TOOLS) {
        const tier = state.toolTier[toolId];
        const name = `${TIER_NAMES[tier]} ${TOOL_NAMES[toolId]}`;
        const cost = UPGRADE_COST[tier + 1];
        if (!cost) {
          addShopRow(name, `${toolEffect(toolId, tier)} · fully upgraded!`, "Max", false, null);
          continue;
        }
        const parts = [`${cost.gold} G`, `${cost.wood} Wood`, ...Object.entries(cost.needs).map(([id, n]) => `${n} ${ITEMS[id].label}`)];
        const ok = state.gold >= cost.gold && state.wood >= cost.wood && bagHas(state.bag, cost.needs);
        addShopRow(`${name} → ${TIER_NAMES[tier + 1]}`, `${toolEffect(toolId, tier)} → ${toolEffect(toolId, tier + 1)} · Needs ${parts.join(", ")}`, "Forge", ok, () => {
          state.gold -= cost.gold;
          state.wood -= cost.wood;
          for (const [id, n] of Object.entries(cost.needs)) bagRemove(state.bag, id, n);
          state.toolTier[toolId] = tier + 1;
          if (toolId === "water") state.water = waterCap();
          sfx.hammer();
        });
      }
    } else if (shopMode === "craft") {
      $("shop-title").textContent = "Workbench — Crafting";
      addShopNote(`Wood ${state.wood} · Stone ${state.stone} · Fodder ${state.fodder}. Bars, gems and flowers are taken from your bag.`);
      for (const r of CRAFTS) {
        const label = r.label || ITEMS[r.out].label;
        const parts = [
          ...Object.entries(r.needs).map(([id, n]) => `${n} ${ITEMS[id].label}`),
          ...Object.entries(r.res).map(([k, n]) => `${n} ${k[0].toUpperCase()}${k.slice(1)}`),
        ];
        if (r.key && state[r.out]) {
          addShopRow(`${label} (owned)`, r.desc, "Owned", false, null);
          continue;
        }
        const room = r.key || !state.held || bagRoom(state.bag, r.out) > 0;
        const ready = craftReady(state.bag, state, r);
        addShopRow(label, `${r.desc} · Needs ${parts.join(", ")}`, ready && !room ? "Bag full" : "Craft", ready && room, () => {
          for (const [id, n] of Object.entries(r.needs)) bagRemove(state.bag, id, n);
          for (const [k, n] of Object.entries(r.res)) state[k] -= n;
          if (r.key) state[r.out] = true;
          else if (bagAdd(state.bag, r.out, 1)) state.held = { id: r.out, ...ITEMS[r.out] };
          sfx.hammer();
        });
      }
    } else if (shopMode === "inn") {
      $("shop-title").textContent = "Hana's Rosewood Inn — Cafe";
      const menu = [
        { name: "Spring Rice Ball", desc: "Restores +45 Stamina immediately.", sta: 45, price: 60 },
        { name: "Berry Shortcake", desc: "Restores full 100 Stamina immediately.", sta: 100, price: 120 },
      ];
      for (const m of menu) {
        addShopRow(m.name, m.desc, `Order (${m.price} G)`, state.gold >= m.price, () => {
          state.gold -= m.price;
          state.stamina = Math.min(100, state.stamina + m.sta);
          sfx.heart();
        });
      }
    } else if (shopMode === "poultry") {
      $("shop-title").textContent = "Meadowbrook Livestock & Poultry — One-Stop Farm Shop";
      addShopNote("New animals settle straight into your farm Pasture, Pigpen, or Horse Ranch!");
      const PET_NAMES = ["Sunny", "Biscuit", "Nutmeg", "Pebble", "Mochi", "Buttercup", "Rosy", "Dandelion", "Pepper", "Bramble", "Clover", "Chestnut"];
      const buyAnimal = (kind, sheet, label, price, homeDesc) => {
        addShopRow(label, homeDesc, `${price} G`, state.gold >= price, () => {
          state.gold -= price;
          const idx = state.boughtAnimals.length + 1;
          const name = `${PET_NAMES[idx % PET_NAMES.length]}${idx >= PET_NAMES.length ? " " + idx : ""}`;
          let bounds;
          if (kind === "pig") {
            bounds = {
              x: (7.5 + (idx % 5)) * SRC_TILE,
              y: 23.2 * SRC_TILE,
              minX: 7.0 * SRC_TILE,
              maxX: 12.75 * SRC_TILE,
              minY: 22.6 * SRC_TILE,
              maxY: 24.0 * SRC_TILE,
            };
          } else if (kind === "horse") {
            bounds = {
              x: (25.8 + (idx % 6)) * SRC_TILE,
              y: 22.75 * SRC_TILE,
              minX: 25.5 * SRC_TILE,
              maxX: 32.1 * SRC_TILE,
              minY: 21.6 * SRC_TILE,
              maxY: 24.0 * SRC_TILE,
            };
          } else {
            bounds = {
              x: (25 + (idx % 10)) * SRC_TILE,
              y: (10.5 + (idx % 4)) * SRC_TILE,
              minX: 24.75 * SRC_TILE,
              maxX: 37.25 * SRC_TILE,
              minY: 9.75 * SRC_TILE,
              maxY: 14.8 * SRC_TILE,
            };
          }
          const rec = {
            id: `pet_${Date.now()}_${idx}`,
            name,
            kind,
            sheet,
            ...bounds,
          };
          state.boughtAnimals.push(rec);
          state.animalAffection[rec.id] = 0;
          zoneActors.farm.animals.push(initAnimalActor(rec));
          sfx.heart();
          const penName = kind === "pig" ? "Pigpen" : kind === "horse" ? "Horse Ranch" : "pasture";
          shopMsg = `${name} arrived at your farm ${penName}!`;
        });
      };
      buyAnimal("chicken", "chicken_white", "White Laying Hen", 400, "Lays fresh morning Eggs in your Coop pasture.");
      buyAnimal("chicken", "chicken_brown", "Brown Laying Hen", 450, "Lays fresh morning Eggs in your Coop pasture.");
      buyAnimal("cow", "cow_white", "Dairy Cow", 1200, "Produces rich Fresh or Gold Milk in your Barn pasture.");
      buyAnimal("pig", "animals_exp", "Pink Truffle Pig", 900, "Joins your Farm Pigpen & roots up Forest Truffles (260 G) each morning.");
      buyAnimal("horse", "animals_exp", "Chestnut Ranch Horse", 1800, "Joins your Horse Ranch paddock outside the Farm Stable.");
      addShopRow("Bag of Fodder (×5)", "Add +5 Fodder for Workbench Compost.", "20 G", state.gold >= 20, () => {
        state.gold -= 20;
        state.fodder += 5;
        sfx.coin();
      });
    } else if (shopMode === "clinic") {
      $("shop-title").textContent = "Brindlewick Clinic — Care & Tonics";
      addShopRow("Full Medical Checkup", "Restores full 100 Stamina on the spot.", "100 G", state.gold >= 100, () => {
        state.gold -= 100;
        state.stamina = 100;
        sfx.morning();
      });
      for (const [id, price, desc] of [
        ["tonic", 90, "Herbal Tonic (+40 Stamina from your bag)."],
        ["bodigizer-xl", 220, "Dr. Iris's strongest tonic (+100 Stamina from your bag)."],
      ]) {
        const room = bagRoom(state.bag, id) > 0;
        addShopRow(ITEMS[id].label, desc, room ? `${price} G` : "Bag full", state.gold >= price && room, () => {
          state.gold -= price;
          bagAdd(state.bag, id, 1);
          sfx.coin();
        });
      }
    } else if (shopMode === "winery" || shopMode === "bakery") {
      $("shop-title").textContent = shopMode === "winery" ? "Suncrest Winery — Vintage Cellar" : "Sweet Hearth Bakery — Fresh Ovens";
      const stock = shopMode === "winery"
        ? [["grape-juice", 80, "Refreshing juice (+35 Stamina from bag)."], ["apple-cider", 110, "Warm spiced orchard cider (+45 Stamina)."], ["vintage-wine", 180, "Fine aged Suncrest bottle (+60 Stamina or loved gift)."]]
        : [["country-bread", 50, "Crisp crusted loaf (+30 Stamina from bag)."], ["honey-muffin", 85, "Sweet golden muffin (+50 Stamina)."], ["berry-tart", 160, "Rich strawberry tart (+90 Stamina)."]];
      for (const [id, price, desc] of stock) {
        const room = bagRoom(state.bag, id) > 0;
        addShopRow(ITEMS[id].label, desc, room ? `${price} G` : "Bag full", state.gold >= price && room, () => {
          state.gold -= price;
          bagAdd(state.bag, id, 1);
          sfx.coin();
        });
      }
    } else if (shopMode === "carpenter") {
      $("shop-title").textContent = "Oden's Woodshop — Lumber & Supplies";
      addShopRow("Seasoned Timber (×10)", "Adds +10 Wood for forging & Workbench crafting.", "80 G", state.gold >= 80, () => {
        state.gold -= 80;
        state.wood += 10;
        sfx.hammer();
      });
      addShopRow("Quarried Stone (×10)", "Adds +10 Stone for Sprinklers & crafting.", "90 G", state.gold >= 90, () => {
        state.gold -= 90;
        state.stone += 10;
        sfx.hammer();
      });
      addShopRow("Aged Soil Compost", "Add 1 Compost to your bag for crops.", "35 G", state.gold >= 35 && bagRoom(state.bag, "compost") > 0, () => {
        state.gold -= 35;
        bagAdd(state.bag, "compost", 1);
        sfx.coin();
      });
    }
  }

  function currentSeason() { return weeklyState(nowMs()).season; }

  function shopClosedLine(v) {
    const h = v.hours;
    const now = nowMs();
    const hour = (cosmeticMinuteOfDay(now) / 60) % 24;
    const fmt = (hr) => `${hr % 12 || 12} ${hr < 12 ? "AM" : "PM"}`;
    const dayName = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][h.closedDay];
    const hours = `We're open ${fmt(h.open)} – ${fmt(h.close)}${dayName ? `, closed ${dayName}s` : ""}.`;
    if (weeklyState(now).weekday === h.closedDay || hour < h.open || hour >= h.close) return `Sorry, we're closed right now. ${hours}`;
    return null;
  }

  // --- Friendship & Romance ---
  function friend(id) {
    const f = (state.friends[id] ||= { pts: 0, met: false, talked: -1, gifted: -1, chatted: -1, flirted: -1, dated: -1, status: "friend", rewarded: false });
    if (f.chatted == null) f.chatted = -1;
    if (f.flirted == null) f.flirted = -1;
    if (f.dated == null) f.dated = -1;
    if (!f.status) f.status = "friend";
    return f;
  }
  function heartsLabel(id) {
    const h = heartsOf(friend(id).pts);
    return "★".repeat(h) + "☆".repeat(MAX_HEARTS - h);
  }
  function isBirthday(c) {
    const d = weeklyState(nowMs());
    return d.month === c.birthday[0] && d.day === c.birthday[1];
  }
  function addPoints(c, pts) {
    const f = friend(c.id);
    f.pts = Math.max(0, Math.min(MAX_HEARTS * PTS_PER_HEART, f.pts + pts));
  }
  // One-time present when a villager first reaches reward.at hearts.
  function rewardLines(c) {
    const f = friend(c.id);
    if (!c.reward || f.rewarded || heartsOf(f.pts) < c.reward.at) return [];
    f.rewarded = true;
    const g = c.reward.give;
    state.gold += g.gold || 0;
    state.wood += g.wood || 0;
    state.stone += g.stone || 0;
    if (g.stamina) state.stamina = Math.min(100, state.stamina + g.stamina);
    for (const [k, n] of Object.entries(g.seeds || {})) state.seeds[k] = (state.seeds[k] || 0) + n;
    sfx.coin();
    return [c.reward.text];
  }

  function hasRingItem() {
    if (state.held && (state.held.id === "jewel-diamond" || state.held.id === "jewel-silver")) return state.held.id;
    if (bagCount(state.bag, "jewel-diamond") > 0) return "jewel-diamond";
    if (bagCount(state.bag, "jewel-silver") > 0) return "jewel-silver";
    return null;
  }
  function consumeRingItem(id) {
    if (state.held && state.held.id === id) { state.held = null; return; }
    bagRemove(state.bag, id, 1);
  }

  function startTopicChat(v) {
    const today = weeklyState(nowMs()).utcDay;
    const topics = getChatTopics(v);
    const topic = topics[Math.abs(today + friend(v.id).pts) % topics.length];
    const choices = topic.options.map((opt) => ({
      label: opt.label,
      action: () => {
        const f = friend(v.id);
        let ptsMsg = "";
        if (f.chatted !== today) {
          f.chatted = today;
          addPoints(v, opt.pts || 20);
          sfx.heart();
          spawnParticles(v.x, v.y - 70, "#ffaa33", 1, "✦");
        } else {
          ptsMsg = "";
        }
        const replyLines = [
          { isPlayer: true, speaker: "You", expression: opt.playerExpr || "happy", text: `"${opt.label}"` },
          { speaker: v.name, expression: opt.expr || "happy", text: opt.reply + ptsMsg },
          ...rewardLines(v).map((t) => ({ speaker: v.name, expression: "happy", text: t })),
        ];
        say(v.name, replyLines, null, {
          character: v,
          expression: opt.expr || "happy",
          choicesTitle: `${v.name}`,
          choices: [
            { label: "Talk some more", action: () => openNpcMenu(v, "What else is on your mind?", "happy") },
            { label: "Goodbye", action: () => closeModals() },
          ],
        });
        syncHud();
        saveGame();
      },
    }));
    say(v.name, [topic.prompt], null, {
      character: v,
      expression: topic.expr || "happy",
      choicesTitle: "Your Reply to " + v.name,
      choices,
    });
  }

  function startNpcDate(v) {
    const today = weeklyState(nowMs()).utcDay;
    const rom = v.romance;
    if (!rom) return;
    const choices = rom.dateOptions.map((opt) => ({
      label: opt.label,
      action: () => {
        const f = friend(v.id);
        if (f.dated !== today) {
          f.dated = today;
          addPoints(v, opt.pts || 35);
          sfx.heart();
          spawnParticles(v.x, v.y - 70, "#ff8fb8", 1, "✿✦");
        }
        say(v.name, [
          { isPlayer: true, speaker: "You", expression: opt.playerExpr || "blush", text: `"${opt.label}"` },
          { speaker: v.name, expression: opt.expr || "blush", text: opt.reply },
          ...rewardLines(v).map((t) => ({ speaker: v.name, expression: "happy", text: t })),
        ], null, {
          character: v,
          expression: opt.expr || "blush",
        });
        syncHud();
        saveGame();
      },
    }));
    choices.push({ label: "Maybe another time", action: () => openNpcMenu(v, "Anytime! Just let me know.", "happy") });
    say(v.name, [rom.datePrompt], null, {
      character: v,
      expression: "blush",
      choicesTitle: "Outing Invitation",
      choices,
    });
  }

  function openNpcMenu(v, promptText, extraExpr = "neutral") {
    const today = weeklyState(nowMs()).utcDay;
    const f = friend(v.id);
    const hearts = heartsOf(f.pts);
    const choices = [];

    choices.push({ label: "Chat", action: () => startTopicChat(v) });

    if (v.slot?.shop) {
      choices.push({
        label: "Browse Shop",
        action: () => {
          const closed = shopClosedLine(v);
          if (closed) say(v.name, [closed], null, { character: v, expression: "neutral" });
          else openModal("shop", SHOP_MODE[v.id]);
        },
      });
    }

    if (state.held) {
      choices.push({ label: `Give ${state.held.label}`, action: () => giveGift(v) });
    }

    if (v.romanceable && v.romance) {
      choices.push({
        label: "Compliment / Flirt ✦",
        action: () => {
          const tierIdx = Math.min(2, Math.floor(hearts / 3));
          if (f.flirted !== today) {
            f.flirted = today;
            addPoints(v, 20);
            sfx.heart();
            spawnParticles(v.x, v.y - 70, "#ff8fb8", 1, "✿");
          }
          say(v.name, [
            { isPlayer: true, speaker: "You", expression: "blush", text: `"You always make Brindlewick brighter, ${v.name}!"` },
            { speaker: v.name, expression: "blush", text: v.romance.flirt[tierIdx] },
            ...rewardLines(v).map((t) => ({ speaker: v.name, expression: "happy", text: t })),
          ], null, {
            character: v,
            expression: "blush",
            choicesTitle: `${v.name}`,
            choices: [
              { label: "Keep talking", action: () => openNpcMenu(v, "Hehe, what else did you want to say?", "laughing") },
              { label: "Goodbye", action: () => closeModals() },
            ],
          });
          syncHud();
          saveGame();
        },
      });

      if (hearts >= 4) {
        choices.push({ label: "Invite Outing ✦", action: () => startNpcDate(v) });
      }
      if (hearts >= 6 && f.status === "friend") {
        choices.push({
          label: "Confess Feelings ✦",
          action: () => {
            f.status = "dating";
            addPoints(v, 50);
            sfx.heart();
            spawnParticles(v.x, v.y - 70, "#ff8fb8", 8, "✿ Partners!");
            say(v.name, [
              { isPlayer: true, speaker: "You", expression: "blush", text: `"${v.name}... I've fallen for you. Will you go out with me?"` },
              { speaker: v.name, expression: "blush", text: v.romance.confess },
              ...rewardLines(v).map((t) => ({ speaker: v.name, expression: "happy", text: t })),
            ], null, {
              character: v,
              expression: "blush",
            });
            syncHud();
            saveGame();
          },
        });
      }
      if (hearts >= 8 && f.status === "dating") {
        choices.push({
          label: "Propose Marriage 💍",
          action: () => {
            const ringId = hasRingItem();
            if (!ringId && hearts < 10) {
              say(v.name, ["Wait... are you asking what I think you're asking? Craft a Silver or Diamond Ring at your Workbench first!"], null, {
                character: v,
                expression: "surprised",
              });
              return;
            }
            if (ringId) consumeRingItem(ringId);
            f.status = "engaged";
            addPoints(v, 100);
            sfx.morning();
            spawnParticles(v.x, v.y - 70, "#ffe066", 12, "💍 Engaged!");
            say(v.name, [
              { isPlayer: true, speaker: "You", expression: "blush", text: `"${v.name}, I want to spend my life on the farm with you. Will you marry me?"` },
              { speaker: v.name, expression: "happy", text: v.romance.propose },
              ...rewardLines(v).map((t) => ({ speaker: v.name, expression: "happy", text: t })),
            ], null, {
              character: v,
              expression: "happy",
            });
            syncHud();
            saveGame();
          },
        });
      }
    }

    if (v.id === "sable") {
      choices.push({
        label: "Ask Weather Almanac",
        action: () => say(v.name, [
          { isPlayer: true, speaker: "You", expression: "happy", text: '"What does the sky say about this week\'s weather, Sable?"' },
          ...forecastLines().map((t) => ({ speaker: v.name, expression: "happy", text: t })),
        ], null, { character: v, expression: "happy" }),
      });
    } else if (v.id === "johnny") {
      choices.push({
        label: "Ask Town Report",
        action: () => say(v.name, [
          { isPlayer: true, speaker: "You", expression: "happy", text: '"How is Brindlewick doing lately, Mayor?"' },
          { speaker: v.name, expression: "happy", text: `Wickstead Hollow has shipped ${state.totalShippedGold || 0} G since you arrived. Splendid!` },
          { speaker: v.name, expression: "happy", text: "Curious when the weekly seasons turn? Ask Sable in Pinewood Forest for the global weather almanac." },
        ], null, { character: v, expression: "happy" }),
      });
    } else {
      const favLabel = v.loves?.[0] ? (ITEMS[v.loves[0]]?.label || v.loves[0]) : "homegrown crops";
      choices.push({
        label: "Ask Schedule & Favorites",
        action: () => say(v.name, [
          { isPlayer: true, speaker: "You", expression: "happy", text: `"Where do you usually hang out, ${v.name}, and what do you like?"` },
          { speaker: v.name, expression: "happy", text: `My usual spots: ${v.hint}.` },
          { speaker: v.name, expression: "happy", text: `If you're curious, my birthday is ${MONTHS[v.birthday[0]]} ${v.birthday[1]}, and I especially love ${favLabel}!` },
        ], null, { character: v, expression: "happy" }),
      });
    }

    choices.push({ label: "Goodbye", action: () => closeModals() });

    say(v.name, [promptText], null, {
      character: v,
      expression: extraExpr,
      choicesTitle: `${v.name} · ${v.role}`,
      choices,
    });
  }

  function talkTo(v) {
    const today = weeklyState(nowMs()).utcDay;
    const f = friend(v.id);
    const firstMeeting = !f.met;
    const dx = player.x - v.x;
    const dy = player.y - v.y;
    if (Math.abs(dx) > Math.abs(dy)) v.dir = dx >= 0 ? "right" : "left";
    else v.dir = "down";

    const lines = [];
    if (firstMeeting) lines.push(v.intro);
    else if (isBirthday(v)) lines.push("It's my birthday today! Thanks for stopping by.");
    else {
      const tier = v.lines[Math.min(2, Math.floor(heartsOf(f.pts) / 3))];
      lines.push(tier[Math.abs(today) % tier.length]);
    }
    f.met = true;
    if (f.talked !== today) {
      f.talked = today;
      addPoints(v, TALK_PTS);
    }

    if (v.id === "finn" && firstMeeting) lines.push("Cast your Rod (9) off either pier for Sea Bream and Golden Carp. Bring me any fish you're holding and I'll pay a harbor bonus!");
    lines.push(...rewardLines(v));

    const openingExpr = firstMeeting || isBirthday(v) ? "happy" : "neutral";
    if (lines.length === 1) {
      openNpcMenu(v, lines[0], openingExpr);
    } else {
      const lead = lines.slice(0, -1);
      const last = lines[lines.length - 1];
      say(v.name, lead, () => openNpcMenu(v, last, openingExpr), {
        character: v,
        expression: openingExpr,
      });
    }
    syncHud();
    saveGame();
  }

  function giveGift(v) {
    const today = weeklyState(nowMs()).utcDay;
    const f = friend(v.id);
    if (f.gifted === today) {
      say(v.name, ["You already gave me something today. Save it for tomorrow!"], null, { character: v, expression: "neutral" });
      return;
    }
    const item = state.held;
    const reaction = giftReaction(v, item.id);
    const bday = isBirthday(v);
    f.met = true;
    f.gifted = today;
    addPoints(v, giftPoints(reaction, bday) * (ITEMS[item.id]?.gift || 1));
    state.held = null;
    const text = {
      love: `${item.label}! I love these! Thank you so much!`,
      like: `Oh, ${item.label}. Thank you, that's thoughtful!`,
      neutral: `${item.label}? Thanks, I'm sure I can use it.`,
      dislike: `Um... ${item.label}. Not really my thing, but thanks.`,
    }[reaction];
    const expr = { love: "blush", like: "happy", neutral: "neutral", dislike: "angry" }[reaction];
    if (reaction === "dislike") spawnParticles(v.x, v.y - 70, "#9aa0a6", 1, "...");
    else {
      sfx.heart();
      spawnParticles(v.x, v.y - 70, "#ffaa33", 1, reaction === "love" ? "✿✦" : "✦");
    }
    say(v.name, [
      { isPlayer: true, speaker: "You", expression: "happy", text: `"Here, I brought this ${item.label} for you!"` },
      { speaker: v.name, expression: expr, text: bday && reaction !== "dislike" ? `On my birthday, too? ${text}` : text },
      ...rewardLines(v).map((t) => ({ speaker: v.name, expression: "happy", text: t })),
    ], null, {
      character: v,
      expression: expr,
    });
    syncHud();
    saveGame();
  }

  const iconCache = {};
  function iconURL(sheet, frame) {
    const key = `${sheet}/${frame}`;
    if (!iconCache[key]) {
      const f = catalog.sheets[sheet].frames[frame];
      const c = document.createElement("canvas");
      c.width = f.w;
      c.height = f.h;
      c.getContext("2d").drawImage(imgs[sheet], f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
      iconCache[key] = c.toDataURL();
    }
    return iconCache[key];
  }

  function refreshBag() {
    renderBag();
    syncHud();
    saveGame();
  }
  function shipSlot(i) {
    const slot = state.bag.slots[i];
    const it = ITEMS[slot.id];
    state.shipped.push({ name: `${it.label} ×${slot.qty}`, price: it.price * slot.qty });
    state.bag.slots.splice(i, 1);
  }

  function renderBag() {
    const bag = state.bag;
    const tier = BAG_TIERS[bag.tier];
    $("bag-title").textContent = `${tier.name}: ${bag.slots.length}/${tier.slots} slots${bagMode === "ship" ? " · Shipping Bin" : ""}`;
    const top = $("bag-top");
    top.innerHTML = "";
    if (bagMode === "ship" && bag.slots.length) {
      const total = bag.slots.reduce((g, sl) => g + ITEMS[sl.id].price * sl.qty, 0);
      top.innerHTML = `<div class="shop-row"><div>Ship everything in your bag? Gold arrives when you sleep.</div><button>Ship all (${total} G)</button></div>`;
      top.querySelector("button").onclick = () => {
        while (bag.slots.length) shipSlot(0);
        sfx.coin();
        refreshBag();
      };
    } else if (state.held && bagMode === "use") {
      top.innerHTML = `<div class="shop-row"><div>In your hands: <strong></strong></div><button>Put in bag</button></div>`;
      top.querySelector("strong").textContent = state.held.label;
      const btn = top.querySelector("button");
      btn.disabled = bagRoom(bag, state.held.id) <= 0;
      if (btn.disabled) btn.textContent = "Bag full";
      btn.onclick = () => {
        bagAdd(bag, state.held.id, 1);
        state.held = null;
        sfx.pickup();
        refreshBag();
      };
    }
    const grid = $("bag-grid");
    grid.innerHTML = "";
    for (let i = 0; i < tier.slots; i++) {
      const slot = bag.slots[i];
      const cell = document.createElement("div");
      cell.className = "bag-slot";
      grid.appendChild(cell);
      if (!slot) continue;
      const it = ITEMS[slot.id];
      cell.innerHTML = `<img alt=""><span class="qty"></span><small></small><button></button>`;
      cell.querySelector("img").src = iconURL(it.sheet, it.frame);
      cell.querySelector(".qty").textContent = `×${slot.qty}`;
      cell.querySelector("small").textContent = it.label;
      const btn = cell.querySelector("button");
      if (bagMode === "ship") {
        btn.textContent = `Ship ${it.price * slot.qty} G`;
        btn.onclick = () => {
          shipSlot(i);
          sfx.coin();
          refreshBag();
        };
      } else {
        if (it.use) {
          const use = document.createElement("button");
          use.textContent = "Use";
          use.onclick = () => {
            bagRemove(bag, slot.id, 1);
            useItem(slot.id);
            refreshBag();
          };
          cell.appendChild(use);
        }
        btn.textContent = "Hold";
        btn.disabled = Boolean(state.held);
        btn.onclick = () => {
          bagRemove(bag, slot.id, 1);
          state.held = { id: slot.id, ...it };
          closeModals();
          syncHud();
          saveGame();
        };
      }
    }
  }

  function renderFriends() {
    const today = weeklyState(nowMs()).utcDay;
    const list = CHARACTERS.filter((c) => {
      if (friendsFilter === "love") return Boolean(c.romanceable);
      if (friendsFilter === "town") return !c.romanceable;
      return true;
    });
    $("friends-list").innerHTML = list.map((c) => {
      const f = friend(c.id);
      const homeName = INTERIOR_ZONES[c.home]?.name || c.home || "Brindlewick";
      const loveBadge = c.romanceable
        ? (f.status === "engaged"
          ? `<span class="romance-badge" style="background:#ffe082;color:#6e3a00;">Engaged 💍</span>`
          : f.status === "dating"
            ? `<span class="romance-badge" style="background:#ffd4e2;color:#8f183d;">Partner ✦</span>`
            : `<span class="romance-badge" style="background:#f3e5f5;color:#6a1b9a;">${c.gender === "female" ? "♀" : "♂"} Special Bond</span>`)
        : "";
      if (!f.met) return `<div class="shop-row"><div><strong>???</strong>${loveBadge}<small>Home: ${homeName} (${c.household || "Resident"}) · Try: ${c.hint}</small></div></div>`;
      const tier = heartTierOf(f.pts);
      const avatar = window.portraitDataURL ? `<img class="friend-avatar" src="${portraitDataURL(c, f.status !== "friend" ? "blush" : "neutral")}" alt="" />` : "";
      const todayFlags = [f.talked === today && "Talked", f.chatted === today && "Chatted", f.gifted === today && "Gifted"].filter(Boolean).join(" · ");
      const ageLabel = c.ageGroup === "elder" ? " · Elder" : c.ageGroup === "child" ? " · Child" : "";
      return `<div class="shop-row"><div class="friend-row-main">${avatar}<div><strong>${c.name}</strong>${loveBadge} <span class="hearts" style="color:${tier.hex}">${heartsLabel(c.id)}</span>
        <small>${c.role}${ageLabel} · ${c.household || homeName} (${homeName}) · Birthday ${MONTHS[c.birthday[0]]} ${c.birthday[1]}</small></div></div><small>${todayFlags}</small></div>`;
    }).join("");
  }

  function syncHud() {
    const now = nowMs();
    const ws = weeklyState(now);
    $("zone-badge").textContent = zoneDisplayName();
    const season = ws.season;
    $("hud-season").textContent = SEASON_NAMES[season].toUpperCase();
    $("hud-season").dataset.season = season;
    const rainTag = isRainActive(now) ? " · Rain" : "";
    const graceTag = ws.inGraceWindow ? " · Grace" : "";
    $("hud-day").textContent = `Day ${ws.seasonDay}/7 · ${formatCountdown(ws.msLeftInSeason)} left · Yr ${ws.year}${graceTag}${rainTag}`;
    state.minute = cosmeticMinuteOfDay(now);
    const hh24 = Math.floor(state.minute / 60) % 24;
    const mm = Math.floor(state.minute % 60);
    const ampm = hh24 >= 12 ? "PM" : "AM";
    const hh12 = hh24 % 12 === 0 ? 12 : hh24 % 12;
    $("hud-time").textContent = `${String(hh12).padStart(2, "0")}:${String(mm - (mm % 10)).padStart(2, "0")} ${ampm}`;
    $("hud-gold").textContent = `${state.gold} G`;
    $("hud-stamina").value = state.stamina;
    $("hud-water").max = waterCap();
    $("hud-water").value = state.water;
    const sk = SEED_ORDER[state.seedIdx];
    $("seed-label").textContent = `${CROPS[sk].name} (×${state.seeds[sk] || 0})${CROPS[sk].seasons.includes(season) ? "" : " · off-season"}`;
    $("res-wood").textContent = state.wood;
    $("res-stone").textContent = state.stone;
    $("res-fodder").textContent = state.fodder;
    $("inv-label").textContent = `${state.bag.slots.length}/${bagSize(state.bag)}`;
    const binTotal = state.shipped.reduce((s, it) => s + it.price, 0);
    $("res-bin").textContent = `${binTotal} G`;
    $("btn-farmer").textContent = `Farmer: ${state.gender === "female" ? "Female" : "Male"}`;
    $("btn-outfit").textContent = `Outfit: ${OUTFIT_LABELS[OUTFITS[state.outfitIdx]]}`;
    document.querySelectorAll(".tool-btn").forEach((b, i) => {
      b.classList.toggle("active", i === state.toolIdx);
      const tier = state.toolTier[TOOLS[i].id];
      if (tier == null) return;
      b.style.boxShadow = tier ? `inset 0 -4px 0 ${TIER_COLORS[tier]}` : "";
      b.title = `${TIER_NAMES[tier]} ${TOOL_NAMES[TOOLS[i].id]} (${(i + 1) % 10}): ${toolEffect(TOOLS[i].id, tier)}`;
    });
    if (state.held) {
      $("held-label").textContent = `${state.held.label} (${state.held.price} G)`;
      $("held-banner").classList.remove("hidden");
    } else {
      $("held-banner").classList.add("hidden");
    }
  }

  // --- Collision & Tile Queries ---
  function isBridgeTile(z, tx, ty) {
    return z.bridges.some((b) => b.tx === tx && b.ty === ty);
  }

  function isWaterTile(tx, ty) {
    const z = activeZone();
    if (z.isInterior) return false;
    const w = zoneW(z), h = zoneH(z);
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return true;
    if (isBridgeTile(z, tx, ty)) return false;
    const v = z.vx;
    return v[ty][tx] === 0 && v[ty][tx + 1] === 0 && v[ty + 1][tx] === 0 && v[ty + 1][tx + 1] === 0;
  }

  function isBlockedPoint(wx, wy) {
    const z = activeZone();
    const w = zoneW(z), h = zoneH(z);
    const tx = Math.floor(wx / TILE);
    const ty = Math.floor(wy / TILE);
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return true;
    if ((z.exits || []).some((ex) => tx >= ex.x0 && tx <= ex.x1 && ty >= ex.y0 && ty <= ex.y1)) return false;
    if (z.stone[ty][tx]) return true;
    if (z.isInterior) {
      for (const f of z.furniture || []) {
        if (f.solid && tx >= f.tx && tx < f.tx + f.w && ty >= f.ty && ty < f.ty + f.h) return true;
      }
      return false;
    }
    if (isWaterTile(tx, ty)) return true;
    const p = zonePropsMap()[`${tx},${ty}`];
    if (p && ["rock-big", "stump", "bush", "mine-rock"].includes(p.kind)) return true;
    for (const o of z.objects) {
      if (o.kind === "ranch-gate") {
        const gKey = `${state.zone}:${o.x},${o.y}`;
        const isOpen = Boolean(state.openRanchGates && state.openRanchGates[gKey]);
        if (!isOpen && wx >= o.x * SCALE && wx <= (o.x + (o.w || 32)) * SCALE && wy >= o.y * SCALE && wy <= (o.y + SRC_TILE) * SCALE) {
          return true;
        }
        continue;
      }
      const s = o.col;
      if (s && wx >= s.x * SCALE && wx <= (s.x + s.w) * SCALE && wy >= s.y * SCALE && wy <= (s.y + s.h) * SCALE) {
        return true;
      }
    }
    return false;
  }

  function canEnterTile(tx, ty) {
    const z = activeZone();
    if (tx < 0 || ty < 0 || tx >= zoneW(z) || ty >= zoneH(z)) return false;
    return !isBlockedPoint(tx * TILE + TILE / 2, ty * TILE + TILE / 2);
  }

  function snapPlayerToTile(tx, ty) {
    const z = activeZone();
    const w = zoneW(z), h = zoneH(z);
    let bestTx = Math.max(0, Math.min(w - 1, tx));
    let bestTy = Math.max(0, Math.min(h - 1, ty));
    if (!canEnterTile(bestTx, bestTy)) {
      const seen = new Set([`${bestTx},${bestTy}`]);
      const q = [[bestTx, bestTy]];
      let head = 0;
      while (head < q.length && seen.size < 64) {
        const [cx, cy] = q[head++];
        if (canEnterTile(cx, cy)) { bestTx = cx; bestTy = cy; break; }
        for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          const nx = cx + dx, ny = cy + dy;
          const key = `${nx},${ny}`;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && !seen.has(key)) {
            seen.add(key);
            q.push([nx, ny]);
          }
        }
      }
    }
    player.tx = bestTx;
    player.ty = bestTy;
    player.x = bestTx * TILE + TILE_CENTER_X;
    player.y = bestTy * TILE + TILE_FOOT_Y;
    player.step = null;
    player.moving = false;
  }

  function tryStartStep(dir) {
    player.dir = dir;
    if (player.fishing) player.fishing = null;
    const [dx, dy] = DIR_VEC[dir];
    const ntx = player.tx + dx;
    const nty = player.ty + dy;
    if (!canEnterTile(ntx, nty)) return false;
    player.step = {
      fromX: player.x,
      fromY: player.y,
      toX: ntx * TILE + TILE_CENTER_X,
      toY: nty * TILE + TILE_FOOT_Y,
      toTx: ntx,
      toTy: nty,
      dir,
      dist: 0,
    };
    return true;
  }

  function getTargetTile() {
    const [dx, dy] = DIR_VEC[player.dir];
    const baseTx = player.step ? player.step.toTx : player.tx;
    const baseTy = player.step ? player.step.toTy : player.ty;
    const tx = baseTx + dx;
    const ty = baseTy + dy;
    return { tx, ty, key: `${tx},${ty}` };
  }

  function inField(tx, ty) {
    if (state.zone !== "farm") return false;
    const f = activeZone().fieldBounds;
    return Boolean(f && tx >= f.x0 && tx <= f.x1 && ty >= f.y0 && ty <= f.y1);
  }

  function spawnParticles(x, y, color, count = 6, text = null) {
    if (text) {
      particles.push({ x, y, vx: 0, vy: -34, life: 1.0, maxLife: 1.0, color, text });
      return;
    }
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const sp = 28 + Math.random() * 34;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 18,
        life: 0.38,
        maxLife: 0.38,
        color,
      });
    }
  }

  function startToolAction(kind, tool, tx, ty, dur = 0.30, onComplete = null) {
    player.action = {
      kind,
      toolId: tool.id,
      frame: tool.frame,
      dir: player.dir,
      timer: dur,
      maxTimer: dur,
      tx,
      ty,
      onComplete,
    };
  }

  function nearestAnimal(maxDist = 54) {
    const list = zoneActors[state.zone].animals;
    let best = null, bestD = maxDist;
    for (const a of list) {
      const d = Math.hypot(a.x - player.x, a.y - player.y);
      if (d < bestD) { best = a; bestD = d; }
    }
    return best;
  }

  // --- Zone & Interior Transitions ---
  const chimneySmoke = [];
  let chimneyClock = 0;
  let smokeSpawnAccum = 0;
  let zoneTransition = null;

  const ZONE_SUBTITLES = {
    farm: "Homestead, Crops, Pigpen & Horse Ranch",
    town: "Grand Fountain, Grocery, Town Hall, Inn & Bakery",
    town_north: "Blacksmith Forge, Clinic, Library & Woodshop",
    town_east: "Meadowbrook Livestock, Suncrest Winery & Cottages",
    forest: "Foraging Trails, Old Mine & Hot Spring",
    harbor: "Fishing Piers, Lighthouse & Seaside Villas",
    int_farmhouse: "Wickstead Hollow — Home & Bed",
    int_barn: "Dairy Barn & Hay Lofts",
    int_coop: "Warm Henhouse & Nesting Boxes",
    int_stable: "Horse Stalls, Saddlery & Grooming Bench",
    int_grocery: "Fresh Produce, Seasonal Seeds & Knapsacks",
    int_grocery_2f: "Mei & Family's Upstairs Residence",
    int_townhall: "Civic Charter, Ledgers & Mayor's Desk",
    int_townhall_2f: "Mayor Johnny & Family Apartments",
    int_inn: "Hot Meals, Hearth & Guest Parlour",
    int_inn_2f: "Hana, Kenji & Guest Quarters",
    int_bakery: "Brick Ovens, Pastries & Fresh Breads",
    int_bakery_2f: "Marta, Toby & Pippa's Residence",
    int_clinic: "Tonics, Checkups & Herbal Apothecary",
    int_clinic_2f: "Dr. Iris & Julian's Residence",
    int_library: "Brindlewick Archives & Rare Tomes",
    int_library_2f: "Evelyn & Felix's Upstairs Study",
    int_smithy: "Tool Upgrades & Ore Smelting Forge",
    int_smithy_b1: "Bram's Underground Blast Furnace · B1",
    int_carpenter: "Seasoned Timber, Stone & Compost",
    int_craftsmen: "Bram & Oden's Timber & Iron Residence",
    int_poultry: "Hens, Cows, Truffle Pigs, Horses & Fodder",
    int_poultry_2f: "Henrietta, Theo & Pippin's Residence",
    int_winery: "Oak Casks, Grape Juice & Aged Vintages",
    int_winery_2f: "Corwin & Delphine's Vineyard Apartment",
    int_elders: "Arthur, Martha, Leo & Daisy's Cottage",
    int_willow: "Rowan, Willow, Sam & Rosie's Cottage",
    int_stargazer: "Clara's Pinewood Cottage",
    int_boathouse: "Captain Finn & Willa's Boathouse",
    int_garrick: "Garrick's Seaside Cabin",
  };

  function zoneTransitionMeta(zid) {
    const z = world.zones[zid];
    const title = z ? z.name : zoneDisplayName(zid);
    let kicker = "ENTERING AREA";
    if (zid === "mine") kicker = "DESCENDING INTO MINE";
    else if (zid.endsWith("_2f")) kicker = "SECOND FLOOR · 2F";
    else if (zid.endsWith("_b1")) kicker = "UNDERGROUND CELLAR · B1";
    else if (zid === "int_farmhouse" || zid === "int_barn" || zid === "int_coop" || zid === "int_stable") kicker = "FARM BUILDING";
    else if (z?.isInterior) kicker = z.isHomeOnly || zid.startsWith("int_elders") || zid.startsWith("int_willow") || zid.startsWith("int_craftsmen") || zid.startsWith("int_stargazer") || zid.startsWith("int_boathouse") || zid.startsWith("int_garrick") ? "ENTERING RESIDENCE" : "ENTERING ESTABLISHMENT";
    else if (zid.startsWith("town")) kicker = "BRINDLEWICK DISTRICT";
    else if (zid === "farm") kicker = "WICKSTEAD HOLLOW";
    const subtitle = (z && z.subtitle) || ZONE_SUBTITLES[zid] || "";
    return { kicker, title, subtitle };
  }

  function applyZoneSwap(zid, sx, sy, dir) {
    const wasInterior = Boolean(activeZone().isInterior);
    state.zone = zid;
    const isInterior = Boolean(activeZone().isInterior);
    snapPlayerToTile(Math.floor(sx / TILE), Math.floor(sy / TILE));
    pendingUse = null;
    player.dir = dir || player.dir;
    player.fishing = null;
    player.action = null;
    particles.length = 0;
    chimneySmoke.length = 0;
    smokeSpawnAccum = 0;
    exitCooldown = isInterior || wasInterior ? 0.35 : 0.65;
    showZoneToast(zoneDisplayName(zid));
    syncHud();
    saveGame();
  }

  function enterZone(zid, sx, sy, dir, opts = {}) {
    if (opts.instant) {
      if (Boolean(activeZone().isInterior) || Boolean(world.zones[zid]?.isInterior)) sfx.door();
      applyZoneSwap(zid, sx, sy, dir);
      zoneTransition = null;
      return;
    }
    if (zoneTransition) return;
    if (Boolean(activeZone().isInterior) || Boolean(world.zones[zid]?.isInterior)) sfx.door();
    const meta = zoneTransitionMeta(zid);
    zoneTransition = {
      phase: "out",
      t: 0,
      outDur: 0.22,
      holdDur: 0.50,
      inDur: 0.24,
      targetZone: zid,
      spawnX: sx,
      spawnY: sy,
      dir,
      swapped: false,
      ...meta,
    };
  }

  // --- Old Mine: a fresh, seeded floor each time you arrive. Deeper floors hold rarer ore. ---
  const MINE_SPAWN = { tx: 16, ty: 4 }; // the ladder back up is the tile above
  function buildMineFloor(floor) {
    const MW = 34, MH = 24;
    let n = 0;
    const utcDay = weeklyState(nowMs()).utcDay;
    const rnd = () => seedRand(state.worldSeed, utcDay * 97 + floor, n++);
    const vx = Array.from({ length: MH + 1 }, () => Array(MW + 1).fill(2));
    const stone = Array.from({ length: MH }, (_, y) =>
      Array.from({ length: MW }, (_, x) => (x === 0 || x === MW - 1 || y <= 2 || y === MH - 1 ? 1 : 0))
    );
    const nearSpawn = (x, y) => Math.abs(x - MINE_SPAWN.tx) <= 2 && y <= MINE_SPAWN.ty + 2;
    for (let i = 0; i < 9; i++) {
      const x = 2 + Math.floor(rnd() * (MW - 4));
      const y = 4 + Math.floor(rnd() * (MH - 6));
      if (!nearSpawn(x, y)) stone[y][x] = stone[y][x + (rnd() < 0.5 ? 1 : 0)] = 1;
    }
    const props = {};
    const count = 22 + Math.floor(rnd() * 10);
    for (let tries = 0; Object.keys(props).length < count && tries < 500; tries++) {
      const x = 1 + Math.floor(rnd() * (MW - 2));
      const y = 3 + Math.floor(rnd() * (MH - 4));
      if (stone[y][x] || nearSpawn(x, y)) continue;
      props[`${x},${y}`] = { kind: "mine-rock", drop: mineDrop(floor, rnd()) };
    }
    const keys = Object.keys(props);
    const [ltx, lty] = keys[Math.floor(rnd() * keys.length)].split(",").map(Number);
    state.zoneProps.mine = props;
    for (const k of Object.keys(state.propHp)) if (k.startsWith("mine:")) delete state.propHp[k];
    state.mine = { floor, ladder: { tx: ltx, ty: lty }, ladderOpen: false };
    return {
      id: "mine",
      name: `Old Mine — Floor ${floor}`,
      width: MW,
      height: MH,
      vx,
      stone,
      bridges: [],
      fieldBounds: null,
      objects: [],
      npcs: [],
      animals: [],
      defaultSpawn: { x: MINE_SPAWN.tx * SRC_TILE + 8, y: MINE_SPAWN.ty * SRC_TILE + 10 },
      exits: [{ x0: MINE_SPAWN.tx, y0: MINE_SPAWN.ty - 1, x1: MINE_SPAWN.tx, y1: MINE_SPAWN.ty - 1, to: "forest", spawnX: 6 * SRC_TILE + 8, spawnY: 3 * SRC_TILE + 8, dir: "down" }],
    };
  }
  function enterMine(floor) {
    world.zones.mine = buildMineFloor(floor);
    zoneActors.mine = { animals: [] };
    const sp = world.zones.mine.defaultSpawn;
    enterZone("mine", sp.x * SCALE, sp.y * SCALE, "down");
  }

  function drawLadder(tx, ty) {
    const x = tx * TILE, y = ty * TILE;
    ctx.fillStyle = "#120c0a";
    ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
    ctx.fillStyle = "#8a5a2b";
    ctx.fillRect(x + 7, y, 4, TILE);
    ctx.fillRect(x + TILE - 11, y, 4, TILE);
    for (let r = 4; r < TILE; r += 8) ctx.fillRect(x + 7, y + r, TILE - 14, 3);
  }

  function drawProp(prop, tx, ty) {
    if (prop.kind !== "mine-rock") {
      drawPixelFrame("nature", prop.kind, tx * TILE, ty * TILE, SCALE);
      return;
    }
    drawPixelFrame("nature", "rock-big", tx * TILE, ty * TILE, SCALE);
    if (prop.drop === "stone") return;
    const col = METALS[prop.drop.split("-")[1]] || "#8ff0ff";
    ctx.fillStyle = col;
    for (const [dx, dy] of [[9, 12], [18, 9], [14, 19], [21, 17]]) ctx.fillRect(tx * TILE + dx, ty * TILE + dy, 3, 3);
  }

  function checkExits() {
    if (exitCooldown > 0 || zoneTransition) return;
    const tx = player.tx;
    const ty = player.ty;
    for (const ex of activeZone().exits) {
      if (tx >= ex.x0 && tx <= ex.x1 && ty >= ex.y0 && ty <= ex.y1) {
        if (ex.to === "mine") enterMine(1);
        else enterZone(ex.to, ex.spawnX * SCALE, ex.spawnY * SCALE, ex.dir);
        return;
      }
    }
  }

  // --- Rest & Ship + Real-Time Global Sync ---
  // reason: "sleep" (bed rest) or "faint" (worked at 0 stamina) — never skips the global UTC season
  function triggerSleep(reason = "sleep") {
    const now = nowMs();
    const ws = weeklyState(now);
    const items = [...state.shipped];
    const earned = items.reduce((s, it) => s + it.price, 0);
    const alreadyRestedToday = state.restedUtcDay === ws.utcDay;
    const wakeStamina = reason === "faint"
      ? 50
      : (alreadyRestedToday ? Math.min(100, Math.round(state.stamina) + 50) : 100);
    state._pendingSleep = { items, earned, wakeStamina, reason, utcDay: ws.utcDay };
    const lines = items.length
      ? items.map((it) => `• ${it.name}: +${it.price} G`).join("<br/>")
      : "No items in the Shipping Bin.";
    const why = reason === "faint"
      ? "<p>You pushed yourself too hard and fainted! You'll recover to 50 Stamina.</p>"
      : (alreadyRestedToday
        ? "<p>Short rest at the cottage (+50 Stamina) and Shipping Bin collection.</p>"
        : "<p>Daily full rest at the cottage (100 Stamina) and Shipping Bin collection.</p>");
    $("sleep-summary").innerHTML = `
      ${why}
      <p><strong>${formatUtcDate(now, true)}</strong> · ${ws.seasonName} Day ${ws.seasonDay}/7 (${formatCountdown(ws.msLeftInSeason)} left)</p>
      <div style="max-height:140px;overflow:auto;font-size:12px;margin-bottom:8px;">${lines}</div>
      <div><strong>Bin Payout: +${earned} G</strong></div>
    `;
    const btn = $("sleep-continue");
    if (btn) btn.textContent = "Collect & Continue";
    openModal("sleep");
  }

  function finishSleep() {
    const pending = state._pendingSleep || { earned: 0, wakeStamina: 100, reason: "sleep", utcDay: weeklyState(nowMs()).utcDay };
    delete state._pendingSleep;
    state.gold += pending.earned;
    state.totalShippedGold = (state.totalShippedGold || 0) + pending.earned;
    state.shipped = [];
    state.stamina = pending.wakeStamina ?? 100;
    if (pending.reason === "sleep") state.restedUtcDay = pending.utcDay;

    closeModals();
    enterZone(
      "farm",
      world.zones.farm.defaultSpawn.x * SCALE,
      world.zones.farm.defaultSpawn.y * SCALE,
      "down",
      { instant: true }
    );
    sfx.morning();
  }

  function syncRealtimeWorld(now = nowMs(), showNews = true) {
    const ws = weeklyState(now);
    const rainActive = isRainActive(now);
    state.minute = cosmeticMinuteOfDay(now);

    // Sprinklers keep adjacent tilled tiles watered in 6h real-time windows.
    for (const [key, id] of Object.entries(state.sprinklers)) {
      const [sx, sy] = key.split(",").map(Number);
      for (const [x, y] of sprinklerTiles(id, sx, sy)) {
        const tk = `${x},${y}`;
        if (!state.tilled[tk]) continue;
        const until = Math.max(state.watered[tk] || 0, now + WATER_BUFF_MS);
        state.watered[tk] = until;
        if (state.crops[tk]) state.crops[tk].wateredUntilMs = Math.max(state.crops[tk].wateredUntilMs || 0, until);
      }
    }

    // Integrate real-time crop growth across elapsed ms (including offline time).
    for (const [key, crop] of Object.entries(state.crops)) {
      const def = CROPS[crop.type];
      if (!def) {
        delete state.crops[key];
        continue;
      }
      advanceCrop(crop, def, now, { rainActive });
    }

    // Expire dried tiles.
    for (const [key, until] of Object.entries(state.watered)) {
      if (typeof until !== "number" || until <= now) delete state.watered[key];
    }

    const news = [];

    // 00:00 UTC daily reset (animals, foraging, mine seeds).
    if (state.lastUtcDay !== ws.utcDay) {
      state.lastUtcDay = ws.utcDay;
      state.soaked = false;
      state.animalPetted = {};
      state.cowBrushed = {};
      state.cowMilked = {};
      state.eggs = spawnMorningEggs(state.boughtAnimals);
      state.truffles = spawnMorningTruffles(state.boughtAnimals);
      const fresh = spawnZoneProps();
      state.zoneProps.forest = fresh.forest;
      state.zoneProps.harbor = fresh.harbor;
      state.tillWork = {};
      for (const k of Object.keys(state.propHp)) if (!k.startsWith("farm:")) delete state.propHp[k];
      for (const c of CHARACTERS) {
        if (isBirthday(c)) news.push(`Today is ${c.name}'s birthday! A gift would make their day.`);
      }
    }

    // Weekly Sunday 00:00 UTC season flip + 24h Monday Frost grace resolution.
    if (state.lastYear !== ws.year) {
      state.lastYear = ws.year;
      news.push(`Happy New Year! Year ${ws.year} begins in the valley.`);
    }
    if (state.lastSeason !== ws.season) {
      state.lastSeason = ws.season;
      news.push(`${ws.seasonName} week has arrived globally! (Next season in ${formatCountdown(ws.msLeftInSeason)})`);
    }

    const { autoShipped, withered } = resolveSeasonRollover(state.crops, CROPS, now);
    if (autoShipped.length) {
      for (const item of autoShipped) {
        state.shipped.push({ name: `${item.name} (Auto-Shipped)`, price: item.price });
      }
      news.push(`${autoShipped.length} ripe out-of-season crop${autoShipped.length > 1 ? "s were" : " was"} auto-shipped to your Shipping Bin after the Monday Frost grace window.`);
    }
    if (withered.length) {
      news.push(`${withered.length} unripe out-of-season crop${withered.length > 1 ? "s" : ""} cleared after the 24h grace window.`);
    }

    if (showNews && news.length && !activeModal) {
      say(`${formatUtcDate(now, true)} — ${ws.seasonName}`, news);
    }
  }

  function forecastLines() {
    return sableForecast(nowMs());
  }

  // Put the held sprinkler or compost down on the field tile you're facing.
  function placeHeld(kind, tx, ty) {
    const key = `${tx},${ty}`;
    const cx = tx * TILE + TILE / 2;
    const cy = ty * TILE + TILE / 2;
    if (kind === "sprinkler") {
      if (state.crops[key] || zonePropsMap()[key] || state.sprinklers[key]) {
        spawnParticles(cx, cy - 10, "#ffffff", 1, "No room here");
        return;
      }
      state.sprinklers[key] = state.held.id;
      delete state.tilled[key];
      delete state.watered[key];
      delete state.fertile[key];
      spawnParticles(cx, cy - 10, "#5baae8", 6, "Sprinkler set!");
    } else {
      if (!state.tilled[key]) {
        spawnParticles(cx, cy - 10, "#ffffff", 1, "Till it first!");
        return;
      }
      if (state.fertile[key]) {
        spawnParticles(cx, cy - 10, "#ffffff", 1, "Already composted");
        return;
      }
      state.fertile[key] = true;
      spawnParticles(cx, cy, "#7a4f28", 6, "Composted!");
    }
    state.held = null;
    sfx.seed();
    syncHud();
    saveGame();
  }

  function useItem(id) {
    const use = ITEMS[id].use;
    if (use.stamina) state.stamina = Math.min(100, state.stamina + use.stamina);
    sfx.heart();
    spawnParticles(player.x, player.y - 64, "#85cf48", 6, `STA +${use.stamina}`);
  }

  // Found items go into your hands, or into the bag when your hands are full.
  function take(id, x = player.x, y = player.y - 44) {
    if (!state.held) {
      state.held = { id, ...ITEMS[id] };
      return true;
    }
    if (bagAdd(state.bag, id, 1)) {
      spawnParticles(x, y, "#ffffff", 1, "Bag full!");
      return false;
    }
    spawnParticles(x, y, "#ffe066", 1, `${ITEMS[id].label} → bag`);
    return true;
  }

  function reelFishing() {
    const f = player.fishing;
    if (!f) return;
    if (f.phase === "bite") {
      const inHarbor = state.zone === "harbor";
      const bonus = (inHarbor ? 0.16 : 0) + ROD_BONUS[state.toolTier.rod];
      const roll = Math.random();
      let caught = "fish-small";
      if (roll < 0.14 + bonus * 0.65) caught = "fish-gold";
      else if (inHarbor && roll < 0.45 + bonus) caught = "fish-bream";
      else if (roll < 0.58 + bonus) caught = "fish-trout";
      player.fishing = null;
      if (!take(caught, f.wx, f.wy - 10)) return;
      state.stamina = Math.max(0, state.stamina - 3);
      sfx.catchFish();
      spawnParticles(f.wx, f.wy, "#c4eeff", 10, ITEMS[caught].label + "!");
      syncHud();
      saveGame();
    } else {
      spawnParticles(f.wx, f.wy, "#fff", 2, "Too early!");
      player.fishing = null;
    }
  }

  // One axe/hammer hit on a branch, stump or rock. Basic tools take several hits; upgrades hit harder.
  function hitProp(toolId, prop, tx, ty) {
    const key = `${tx},${ty}`;
    const cx = tx * TILE + TILE / 2;
    const cy = ty * TILE + TILE / 2;
    const ore = prop.kind === "mine-rock" && prop.drop !== "stone" ? prop.drop : null;
    if (ore && bagRoom(state.bag, ore) <= 0) {
      spawnParticles(cx, cy - 10, "#ffffff", 1, "Bag full!");
      return;
    }
    state.stamina = Math.max(0, state.stamina - 2);
    if (toolId === "axe") sfx.axe();
    else sfx.hammer();
    const color = toolId === "axe" ? "#cf8d51" : "#a4b0c7";
    const hpKey = `${state.zone}:${key}`;
    const maxHp = prop.kind === "mine-rock" ? MINE_ROCK_HP[prop.drop] : PROP_HP[prop.kind];
    const hp = (state.propHp[hpKey] ?? maxHp) - TOOL_POWER[state.toolTier[toolId]];
    if (hp > 0) {
      state.propHp[hpKey] = hp;
      spawnParticles(cx, cy, color, 4, `${maxHp - hp}/${maxHp}`);
      return;
    }
    delete zonePropsMap()[key];
    delete state.propHp[hpKey];
    const big = prop.kind === "stump" || prop.kind === "rock-big";
    let text;
    if (toolId === "axe") {
      state.wood += big ? 3 : 1;
      text = `+${big ? 3 : 1} Wood`;
    } else if (ore) {
      bagAdd(state.bag, ore, 1);
      text = `+1 ${ITEMS[ore].label}`;
      sfx.pickup();
    } else {
      state.stone += big ? 3 : 1;
      text = `+${big ? 3 : 1} Stone`;
    }
    spawnParticles(cx, cy, color, 10, text);
    if (state.zone === "mine" && state.mine.ladder.tx === tx && state.mine.ladder.ty === ty) {
      state.mine.ladderOpen = true;
      spawnParticles(cx, cy - 24, "#ffe999", 1, "A ladder down!");
    }
  }

  function useToolOrInteract(smartInteract) {
    if (player.step || zoneTransition) return;
    if (player.fishing) {
      reelFishing();
      return;
    }

    const z = activeZone();
    const { tx, ty, key } = getTargetTile();
    const cx = tx * TILE + TILE / 2;
    const cy = ty * TILE + TILE / 2;
    const propsHere = zonePropsMap();

    // 1. Held item shipping at Shipping Bin (farm tx: 10..12, ty: 6..8) OR Captain Finn fish sale
    if (state.held) {
      if (state.zone === "farm" && tx >= 10 && tx <= 12 && ty >= 6 && ty <= 8) {
        state.shipped.push({ name: state.held.label, price: state.held.price });
        spawnParticles(11 * TILE + 12, 7 * TILE, "#fae05a", 6, `+${state.held.price}G`);
        state.held = null;
        sfx.coin();
        syncHud();
        saveGame();
        return;
      }
      const findNearbyNpc = () => {
        const faceX = tx * TILE + TILE / 2;
        const faceY = ty * TILE + 24;
        let best = null;
        let bestScore = Infinity;
        for (const n of npcsHere()) {
          const dFace = Math.hypot(n.x - faceX, n.y - faceY);
          const dPlayer = Math.hypot(n.x - player.x, n.y - player.y);
          if (dFace <= 24) {
            if (dFace < bestScore) { bestScore = dFace; best = n; }
          } else if (dPlayer <= 24) {
            if (dPlayer + 24 < bestScore) { bestScore = dPlayer + 24; best = n; }
          }
        }
        if (best || !z.isInterior) return best;
        const facingCounter = (z.furniture || []).some(
          (f) => (f.shop || f.kind === "counter" || f.kind === "desk" || f.kind === "table") &&
            tx >= f.tx && tx < f.tx + (f.w || 1) && ty >= f.ty && ty < f.ty + (f.h || 1)
        );
        if (!facingCounter) return null;
        const ddx = player.dir === "right" ? 1 : player.dir === "left" ? -1 : 0;
        const ddy = player.dir === "down" ? 1 : player.dir === "up" ? -1 : 0;
        const ax = faceX + ddx * TILE;
        const ay = faceY + ddy * TILE;
        let cBest = null;
        let cDist = 28;
        for (const n of npcsHere()) {
          const d = Math.hypot(n.x - ax, n.y - ay);
          if (d <= cDist) { cDist = d; cBest = n; }
        }
        return cBest;
      };

      if (state.zone === "harbor" && state.held.id.startsWith("fish-")) {
        const finn = findNearbyNpc();
        if (finn && finn.id === "finn") {
          const val = state.held.price + 20;
          const label = state.held.label;
          state.gold += val;
          state.held = null;
          sfx.coin();
          syncHud();
          saveGame();
          say("Captain Finn", [`Har! Now THAT'S a fine ${label}! Here's ${val} G cash on the dock!`]);
          return;
        }
      }
      if (ITEMS[state.held.id]?.place && inField(tx, ty)) {
        placeHeld(ITEMS[state.held.id].place, tx, ty);
        return;
      }
      const near = findNearbyNpc();
      if (near) {
        giveGift(near);
        return;
      }
    } else if (state.zone === "farm" && tx >= 10 && tx <= 12 && ty >= 6 && ty <= 8 && (smartInteract || TOOLS[state.toolIdx].id === "hand")) {
      if (state.bag.slots.length) openModal("bag", "ship");
      else spawnParticles(player.x, player.y - 44, "#fff", 1, "Nothing to ship");
      return;
    }

    // 1b. Interactive Ranch Gates (open/close only on interact facing the gate)
    const targetedGate = (z.objects || []).find((o) => {
      if (o.kind !== "ranch-gate") return false;
      const gtx = Math.floor(o.x / SRC_TILE);
      const gty = Math.floor(o.y / SRC_TILE);
      const gw = Math.max(1, Math.round((o.w || 32) / SRC_TILE));
      return ty === gty && tx >= gtx && tx < gtx + gw;
    });
    if (targetedGate) {
      state.openRanchGates ||= {};
      const gKey = `${state.zone}:${targetedGate.x},${targetedGate.y}`;
      if (state.openRanchGates[gKey]) {
        const gtx = Math.floor(targetedGate.x / SRC_TILE);
        const gty = Math.floor(targetedGate.y / SRC_TILE);
        const gw = Math.max(1, Math.round((targetedGate.w || 32) / SRC_TILE));
        if (player.ty === gty && player.tx >= gtx && player.tx < gtx + gw) return;
        delete state.openRanchGates[gKey];
      } else {
        state.openRanchGates[gKey] = true;
      }
      sfx.door();
      saveGame();
      return;
    }

    // 2. NPCs across all zones (facing adjacent square, touching, or across interior shop counter)
    {
      const faceX = tx * TILE + TILE / 2;
      const faceY = ty * TILE + 24;
      let nearNpc = null;
      let bestScore = Infinity;
      for (const n of npcsHere()) {
        const dFace = Math.hypot(n.x - faceX, n.y - faceY);
        const dPlayer = Math.hypot(n.x - player.x, n.y - player.y);
        if (dFace <= 24) {
          if (dFace < bestScore) { bestScore = dFace; nearNpc = n; }
        } else if (dPlayer <= 24) {
          if (dPlayer + 24 < bestScore) { bestScore = dPlayer + 24; nearNpc = n; }
        }
      }
      if (!nearNpc && z.isInterior) {
        const facingCounter = (z.furniture || []).some(
          (f) => (f.shop || f.kind === "counter" || f.kind === "desk" || f.kind === "table") &&
            tx >= f.tx && tx < f.tx + (f.w || 1) && ty >= f.ty && ty < f.ty + (f.h || 1)
        );
        if (facingCounter) {
          const ddx = player.dir === "right" ? 1 : player.dir === "left" ? -1 : 0;
          const ddy = player.dir === "down" ? 1 : player.dir === "up" ? -1 : 0;
          const ax = faceX + ddx * TILE;
          const ay = faceY + ddy * TILE;
          let cDist = 28;
          for (const n of npcsHere()) {
            const d = Math.hypot(n.x - ax, n.y - ay);
            if (d <= cDist) { cDist = d; nearNpc = n; }
          }
        }
      }
      if (nearNpc) {
        talkTo(nearNpc);
        return;
      }
    }

    // 2b. Enter indoor door OR indoor staircase directly with E / Hand
    if (smartInteract || TOOLS[state.toolIdx].id === "hand") {
      const doorExit = (z.exits || []).find(
        (ex) =>
          (ex.to.startsWith("int_") || (z.isInterior && (ex.y0 === 1 || ex.x0 === zoneW(z) - 1))) &&
          tx >= ex.x0 &&
          tx <= ex.x1 &&
          ty >= ex.y0 &&
          ty <= ex.y1
      );
      if (doorExit) {
        enterZone(doorExit.to, doorExit.spawnX * SCALE, doorExit.spawnY * SCALE, doorExit.dir);
        return;
      }
      if (z.isInterior) {
        const stairHit = (z.furniture || []).find(
          (f) => (f.kind === "stairs-up" || f.kind === "stairs-down") && tx >= f.tx && tx < f.tx + f.w && ty >= f.ty && ty < f.ty + f.h
        );
        const stairExit = stairHit && (z.exits || []).find((ex) => ex.to.startsWith("int_") && ex.y0 === stairHit.ty);
        if (stairExit) {
          enterZone(stairExit.to, stairExit.spawnX * SCALE, stairExit.spawnY * SCALE, stairExit.dir);
          return;
        }
      }
    }

    // 2c. Interior Furniture Interactions (Farmhouse bed, Bookshelves, Town Ledger, Shop Counters, Flavor)
    if (z.isInterior && (smartInteract || TOOLS[state.toolIdx].id === "hand")) {
      const hitFurn = (z.furniture || []).find((f) => tx >= f.tx && tx < f.tx + f.w && ty >= f.ty && ty < f.ty + f.h);
      if (hitFurn) {
        if (hitFurn.sleep) {
          triggerSleep();
          return;
        }
        if (hitFurn.bookIdx !== undefined && LIBRARY_BOOKS[hitFurn.bookIdx]) {
          const bk = LIBRARY_BOOKS[hitFurn.bookIdx];
          say(bk.title, bk.pages);
          return;
        }
        if (hitFurn.ledger) {
          const metCount = CHARACTERS.filter((c) => friend(c.id).met).length;
          say("Brindlewick Town Charter & Ledger", [
            `Population: ${CHARACTERS.length} residents across 15 homes & shops (${metCount}/${CHARACTERS.length} met).`,
            `Wickstead Hollow Lifetime Shipments: ${state.totalShippedGold || 0} G · Active Crops: ${Object.keys(state.crops).length}.`,
            "Press F anytime to check your Friends Journal and locate where any villager lives!",
          ]);
          return;
        }
        if (hitFurn.shop) {
          const keeper = npcsHere().find((n) => SHOP_MODE[n.id] === hitFurn.shop && n.hours);
          if (keeper) {
            const closed = shopClosedLine(keeper);
            if (closed) say(keeper.name, [closed]);
            else openModal("shop", hitFurn.shop);
          } else {
            say(z.name, ["Nobody's behind the counter at this hour. Check back during shop hours!"]);
          }
          return;
        }
        if (hitFurn.inspect) {
          say(hitFurn.label || z.name, [hitFurn.inspect]);
          return;
        }
      }
    }

    // 3. Hot Spring in Pinewood Forest
    if (state.zone === "forest" && (smartInteract || TOOLS[state.toolIdx].id === "hand")) {
      if (tx >= 27 && tx <= 34 && ty >= 17 && ty <= 22) {
        if (state.soaked) {
          say("Pinewood Hot Spring", ["You've already had a long soak today. Come back tomorrow!"]);
          return;
        }
        state.soaked = true;
        state.stamina = Math.min(100, state.stamina + 50);
        sfx.morning();
        spawnParticles(player.x, player.y - 36, "#c4eeff", 10, "STA +50");
        say("Pinewood Hot Spring", ["Ah, steaming mountain spring water! You recover 50 Stamina."]);
        syncHud();
        saveGame();
        return;
      }
    }

    // 4. Farmhouse Door hint, Workbench Crafting & Mailbox
    if (state.zone === "farm" && (smartInteract || TOOLS[state.toolIdx].id === "hand")) {
      const bench = z.objects.find((o) => o.kind === "workbench");
      if (bench && Math.hypot((bench.x + 12) * SCALE - player.x, (bench.y + 16) * SCALE - player.y) < 56) {
        openModal("shop", "craft");
        return;
      }
      if (tx === 3 && (ty === 6 || ty === 7)) {
        say("Farm Mailbox", [
          "Welcome Postcard: 'Step inside your Farmhouse, Barn, Coop, Horse Stable, or any building in town anytime! Rest in your Farmhouse bed to collect Shipping Bin Gold and recover Stamina.'",
          "P.S. 'Your farm now has a Pigpen (Truffles roots Forest Truffles daily!) and Horse Ranch. Brindlewick is now 3 connected districts: Rose Plaza & Market, Craftsman & Scholar Quarter, and Vineyard & Livestock Lane!'",
        ]);
        return;
      }
    }

    if (smartInteract || TOOLS[state.toolIdx].id === "hand") {
      for (const o of z.objects) {
        if (o.sign && Math.hypot((o.x + 12) * SCALE - player.x, (o.y + 12) * SCALE - player.y) < 52) {
          say("Signpost", [o.sign]);
          return;
        }
      }
    }

    const tool = TOOLS[state.toolIdx];

    // Every tool use needs stamina: swinging at 0 makes you faint and ends the day.
    if (!smartInteract && tool.id !== "hand") {
      if (state.stamina <= 0) {
        triggerSleep("faint");
        return;
      }
      if (state.stamina <= 15) spawnParticles(player.x, player.y - 64, "#ff9b9b", 1, "So tired...");
    }

    // 5. Brush & Milker
    if (!smartInteract && tool.id === "brush") {
      startToolAction("work", tool, tx, ty, 0.34);
      const a = nearestAnimal(58);
      if (a) {
        if (!state.cowBrushed[a.id]) {
          state.cowBrushed[a.id] = true;
          state.animalAffection[a.id] = (state.animalAffection[a.id] || 0) + 2;
          state.stamina = Math.max(0, state.stamina - 2);
          sfx.brush();
          spawnParticles(a.x, a.y - 34, "#ffe066", 7, "Sparkle! ✦");
          syncHud();
          saveGame();
        } else {
          spawnParticles(a.x, a.y - 34, "#fff2a6", 1, "Shiny!");
        }
      }
      return;
    }

    if (!smartInteract && tool.id === "milker") {
      startToolAction("work", tool, tx, ty, 0.34);
      const a = nearestAnimal(58);
      if (a && a.kind === "cow") {
        if (state.cowMilked[a.id]) {
          spawnParticles(a.x, a.y - 34, "#fff", 1, "Milked today!");
          return;
        }
        const goldMilk = state.cowBrushed[a.id] || (state.animalAffection[a.id] || 0) >= 3;
        if (!take(goldMilk ? "gold-milk" : "fresh-milk")) return;
        state.cowMilked[a.id] = true;
        state.stamina = Math.max(0, state.stamina - 2);
        sfx.milk();
        spawnParticles(a.x, a.y - 34, "#fffcf2", 6, goldMilk ? "Gold Milk!" : "Milk!");
        syncHud();
        saveGame();
      }
      return;
    }

    // 6. Egg & Truffle pickup + Petting
    if (state.zone === "farm" && (smartInteract || tool.id === "hand")) {
      for (let i = 0; i < state.eggs.length; i++) {
        const egg = state.eggs[i];
        if (Math.hypot(egg.x - player.x, egg.y - player.y) < 44) {
          if (!take("egg")) return;
          state.eggs.splice(i, 1);
          sfx.pickup();
          spawnParticles(egg.x, egg.y - 12, "#fffcf2", 5, "Egg!");
          syncHud();
          saveGame();
          return;
        }
      }
      for (let i = 0; i < (state.truffles || []).length; i++) {
        const truf = state.truffles[i];
        if (Math.hypot(truf.x - player.x, truf.y - player.y) < 44) {
          if (!take("truffle")) return;
          state.truffles.splice(i, 1);
          sfx.pickup();
          spawnParticles(truf.x, truf.y - 12, "#f2cf66", 6, "Truffle!");
          syncHud();
          saveGame();
          return;
        }
      }
    }

    if (smartInteract || tool.id === "hand") {
      const a = nearestAnimal(52);
      if (a) {
        if (!state.animalPetted[a.id]) {
          state.animalPetted[a.id] = true;
          state.animalAffection[a.id] = (state.animalAffection[a.id] || 0) + 1;
          sfx.heart();
          spawnParticles(a.x, a.y - 34, "#ff8fb8", 4, "✿");
          syncHud();
          saveGame();
        } else {
          spawnParticles(a.x, a.y - 34, "#fff2a6", 1, `${a.name} ✦`);
        }
        return;
      }
    }

    // 7. Harvest ripe crops, inspect growing crops, or forage wildflowers
    const crop = state.zone === "farm" ? state.crops[key] : null;
    if ((smartInteract || tool.id === "hand") && crop && crop.stage === 3) {
      const def = CROPS[crop.type];
      if (!take(crop.type, cx, cy - 20)) return;
      const now = nowMs();
      if (def.regrowHours && (crop.picksLeft == null || crop.picksLeft > 1)) {
        crop.picksLeft = (crop.picksLeft || def.maxPicks || 2) - 1;
        crop.progressMs = 0;
        crop.targetMs = Math.max(1000, Math.round(def.regrowHours * HOUR_MS * (state.fertile[key] ? COMPOST_DURATION_MULT : 1)));
        crop.lastTickMs = now;
        crop.stage = 0;
      } else delete state.crops[key];
      sfx.pickup();
      spawnParticles(cx, cy - 8, "#a8e36b", 6, def.name);
      syncHud();
      saveGame();
      return;
    }
    if ((smartInteract || tool.id === "hand") && crop && crop.stage < 3) {
      const now = nowMs();
      const rem = remainingCropMs(crop, now, { rainActive: isRainActive(now) });
      spawnParticles(cx, cy - 12, "#fff2a6", 1, `${CROPS[crop.type].name}: ${formatCountdown(rem)}`);
      return;
    }

    const prop = propsHere[key];
    if ((smartInteract || tool.id === "hand") && prop && (prop.kind === "flower-pink" || prop.kind === "flower-blue")) {
      if (!take(prop.kind, cx, cy - 20)) return;
      delete propsHere[key];
      sfx.pickup();
      spawnParticles(cx, cy, "#ff8fb1", 6);
      syncHud();
      saveGame();
      return;
    }

    if (smartInteract && state.held && ITEMS[state.held.id]?.use) {
      useItem(state.held.id);
      state.held = null;
      syncHud();
      saveGame();
      return;
    }
    if (smartInteract) {
      if (state.held) spawnParticles(player.x, player.y - 44, "#fff", 1, state.zone === "harbor" ? "Sell to Finn or Bin!" : "Ship at Bin!");
      return;
    }

    // 8. Active Tool Usage
    if (player.action) return;
    if (tool.id === "hoe") {
      startToolAction("swing", tool, tx, ty, 0.30);
      if (!inField(tx, ty) || propsHere[key] || state.tilled[key] || state.sprinklers[key]) {
        spawnParticles(cx, cy, "#ccc", 2);
        return;
      }
      // A Basic hoe needs TILL_WORK swings per tile; better hoes do more work per swing.
      state.stamina = Math.max(0, state.stamina - 1);
      sfx.hoe();
      const work = (state.tillWork[key] || 0) + TOOL_POWER[state.toolTier.hoe];
      if (work >= TILL_WORK) {
        state.tilled[key] = true;
        delete state.tillWork[key];
        spawnParticles(cx, cy, "#bf8a52", 6);
      } else {
        state.tillWork[key] = work;
        spawnParticles(cx, cy, "#bf8a52", 3, `${work}/${TILL_WORK}`);
      }
    } else if (tool.id === "sickle") {
      startToolAction("swing", tool, tx, ty, 0.28);
      if (prop && (prop.kind === "weed" || prop.kind === "bush")) {
        delete propsHere[key];
        state.fodder += 1;
        state.stamina = Math.max(0, state.stamina - 1);
        sfx.sickle();
        spawnParticles(cx, cy, "#85cf48", 7, "+1 Fodder");
      } else if (crop) {
        delete state.crops[key];
        state.stamina = Math.max(0, state.stamina - 1);
        sfx.sickle();
        spawnParticles(cx, cy, "#85cf48", 5, "Cleared");
      } else {
        sfx.sickle();
      }
    } else if (tool.id === "axe" || tool.id === "hammer") {
      startToolAction("swing", tool, tx, ty, 0.30);
      const targets = tool.id === "axe" ? ["branch", "stump"] : ["rock-small", "rock-big", "mine-rock"];
      if (prop && targets.includes(prop.kind)) {
        hitProp(tool.id, prop, tx, ty);
      } else if (tool.id === "hammer" && state.zone === "farm" && state.sprinklers[key]) {
        if (take(state.sprinklers[key], cx, cy - 10)) delete state.sprinklers[key];
        sfx.hammer();
      } else if (tool.id === "hammer" && state.zone === "farm" && state.tilled[key] && !crop) {
        delete state.tilled[key];
        delete state.watered[key];
        delete state.fertile[key];
        state.stamina = Math.max(0, state.stamina - 1);
        sfx.hammer();
        spawnParticles(cx, cy, "#bf8a52", 5);
      } else if (tool.id === "axe") {
        sfx.axe();
      } else {
        sfx.hammer();
      }
    } else if (tool.id === "water") {
      if ((state.zone === "farm" && tx >= 18 && tx <= 20 && ty >= 12 && ty <= 14) || isWaterTile(tx, ty)) {
        startToolAction("water", tool, tx, ty, 0.36);
        state.water = waterCap();
        sfx.water();
        spawnParticles(cx, cy - 10, "#5baae8", 8, "Refilled!");
        syncHud();
        return;
      }
      if (state.water <= 0) {
        startToolAction("work", tool, tx, ty, 0.24);
        spawnParticles(player.x, player.y - 44, "#5baae8", 1, "Empty!");
        return;
      }
      startToolAction("water", tool, tx, ty, 0.38);
      if (state.zone === "farm" && state.tilled[key]) {
        const now = nowMs();
        const until = now + WATER_BUFF_MS;
        state.water -= 1;
        state.watered[key] = until;
        if (state.crops[key]) state.crops[key].wateredUntilMs = Math.max(state.crops[key].wateredUntilMs || 0, until);
        state.stamina = Math.max(0, state.stamina - 1);
        sfx.water();
        spawnParticles(cx, cy, "#5baae8", 6);
      } else {
        sfx.water();
      }
    } else if (tool.id === "seeds") {
      if (state.zone !== "farm") return;
      const sk = SEED_ORDER[state.seedIdx];
      if (!state.tilled[key]) {
        spawnParticles(cx, cy, "#fff", 1, "Till first!");
        return;
      }
      if (state.crops[key]) return;
      if ((state.seeds[sk] || 0) <= 0) {
        spawnParticles(player.x, player.y - 44, "#ffe066", 1, "Buy at Mei's!");
        return;
      }
      const now = nowMs();
      const season = currentSeason();
      if (!CROPS[sk].seasons.includes(season)) {
        spawnParticles(player.x, player.y - 44, "#ffe066", 1, "Out of season!");
        return;
      }
      startToolAction("work", tool, tx, ty, 0.3);
      state.seeds[sk] -= 1;
      const fertile = Boolean(state.fertile[key]);
      const wateredUntilMs = state.watered[key] > now ? state.watered[key] : 0;
      state.crops[key] = createCropState(sk, CROPS[sk], now, { fertile, wateredUntilMs, seasonIndex: season });
      const seasonCheck = willFinishBeforeSeasonEnd(CROPS[sk], now, { fertile, watered: wateredUntilMs > now });
      sfx.seed();
      spawnParticles(cx, cy, "#edd09a", 5, seasonCheck.finishesInSeason ? null : "Near season end!");
    } else if (tool.id === "rod") {
      if (isWaterTile(tx, ty)) {
        const off = { down: [0, 44], up: [0, -44], left: [-44, 0], right: [44, 0] }[player.dir];
        const wx = Math.max(TILE, Math.min((zoneW() - 1) * TILE, player.x + off[0]));
        const wy = Math.max(TILE, Math.min((zoneH() - 1) * TILE, player.y + off[1]));
        startToolAction("swing", tool, tx, ty, 0.22, () => {
          player.fishing = { wx, wy, phase: "wait", timer: 1.1 + Math.random() * 1.5 };
          sfx.splash();
          spawnParticles(wx, wy, "#c4eeff", 6);
        });
      } else {
        startToolAction("swing", tool, tx, ty, 0.26);
        spawnParticles(player.x, player.y - 44, "#c4eeff", 1, "Face water!");
      }
    }

    syncHud();
    saveGame();
  }

  // --- Drawing Helpers ---
  function drawPixelFrame(sheetKey, frameName, dx, dy, scale = SCALE) {
    const meta = catalog.sheets[sheetKey];
    const f = meta.frames[frameName];
    if (!f) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(imgs[sheetKey], f.x, f.y, f.w, f.h, Math.round(dx), Math.round(dy), f.w * scale, f.h * scale);
  }

  function drawShadow(x, y, rx = 14, ry = 5) {
    ctx.fillStyle = "rgba(25, 20, 15, 0.28)";
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const isStreetlampLit = () => state.minute >= 18 * 60 || state.minute < 6 * 60;

  function drawObject(o, now = performance.now()) {
    const sx = o.x * SCALE;
    const sy = o.y * SCALE;
    if (o.sheet === "buildings_exp") {
      const fName = o.frame === "farmhouse" && state.minute >= 18 * 60 ? "farmhouse-night" : o.frame;
      drawPixelFrame("buildings_exp", fName, sx, sy, SCALE);
      return;
    }
    if (o.sheet === "props_exp") {
      if (o.frame === "fountain-grand") {
        const fName = Math.floor(now / 280) % 2 === 0 ? "fountain-grand-a" : "fountain-grand-b";
        drawPixelFrame("props_exp", fName, sx, sy, SCALE);
        // Sparkling animated fountain jets & falling droplets
        ctx.fillStyle = "rgba(232, 251, 255, 0.85)";
        const phase = (now * 0.006) % (Math.PI * 2);
        for (let i = 0; i < 6; i++) {
          const a = phase + (i * Math.PI) / 3;
          const dx = Math.round(sx + 64 + Math.cos(a) * 18);
          const dy = Math.round(sy + 48 + Math.sin(a) * 8);
          ctx.fillRect(dx, dy, 3, 2);
        }
        return;
      }
      if (o.frame.startsWith("tree-")) {
        drawShadow(sx + 56, sy + 126, 32, 9);
      } else if (o.frame === "picnic-table" || o.frame === "boat-docked") {
        drawShadow(sx + 40, sy + 44, 34, 7);
      } else if (o.frame === "market-cart") {
        drawShadow(sx + 36, sy + 48, 30, 7);
      } else if (o.frame === "hay-bale" || o.frame === "hedge-bush") {
        drawShadow(sx + 24, sy + 36, 20, 5);
      } else if (o.frame === "birdbath") {
        drawShadow(sx + 20, sy + 44, 14, 5);
      } else if (o.frame === "lamp-post-tall") {
        drawShadow(sx + 20, sy + 92, 12, 4);
        drawPixelFrame("props_exp", isStreetlampLit() ? "lamp-post-tall-night" : "lamp-post-tall-day", sx, sy, SCALE);
        return;
      }
      drawPixelFrame("props_exp", o.frame, sx, sy, SCALE);
      return;
    }
    if (o.sheet === "trees") {
      drawShadow((o.x + 20) * SCALE, (o.y + 44) * SCALE, 18, 6);
      if (RETRO_TREE_INDEX[o.frame] !== undefined && imgs.trees_retro) {
        const idx = RETRO_TREE_INDEX[o.frame];
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(imgs.trees_retro, idx * 80, 0, 80, 96, Math.round(sx), Math.round(sy), 80, 96);
        return;
      }
    }
    if (o.sheet === "fences" && RETRO_FENCE_INDEX[o.frame] !== undefined) {
      const idx = RETRO_FENCE_INDEX[o.frame];
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(imgs.fences_retro, idx * 32, 0, 32, 32, Math.round(sx), Math.round(sy), 32, 32);
      return;
    }
    if (o.kind === "ranch-gate") {
      const gw = Math.round((o.w || 32) * SCALE);
      const isOpen = Boolean(state.openRanchGates && state.openRanchGates[`${state.zone}:${o.x},${o.y}`]);
      if (isOpen) {
        for (const side of [0, 1]) {
          const lx = side === 0 ? sx + 1 : sx + gw - 11;
          ctx.fillStyle = "rgba(25, 20, 15, 0.22)";
          ctx.fillRect(lx, sy + 24, 10, 6);
          ctx.fillStyle = "#1c1410";
          ctx.fillRect(lx, sy + 2, 10, 26);
          ctx.fillStyle = "#8a5628";
          ctx.fillRect(lx + 2, sy + 4, 6, 22);
          ctx.fillStyle = "#c78b4b";
          ctx.fillRect(lx + 2, sy + 4, 3, 20);
          ctx.fillStyle = "#e0aa68";
          ctx.fillRect(lx + 2, sy + 4, 6, 2);
          ctx.fillStyle = "#9fb0c2";
          ctx.fillRect(side === 0 ? lx : lx + 7, sy + 9, 3, 3);
          ctx.fillRect(side === 0 ? lx : lx + 7, sy + 19, 3, 3);
        }
        return;
      }
      ctx.fillStyle = "rgba(25, 20, 15, 0.24)";
      ctx.fillRect(sx + 1, sy + 27, gw - 2, 4);
      const half = Math.floor(gw / 2);
      for (const side of [0, 1]) {
        const lx = side === 0 ? sx : sx + half + 1;
        const lw = half - 1;
        ctx.fillStyle = "#1c1410";
        ctx.fillRect(lx, sy + 7, lw, 9);
        ctx.fillRect(lx, sy + 18, lw, 9);
        ctx.fillRect(lx + 1, sy + 5, 7, 24);
        ctx.fillRect(lx + lw - 8, sy + 5, 7, 24);
        ctx.fillStyle = "#b3753d";
        ctx.fillRect(lx + 1, sy + 9, lw - 2, 5);
        ctx.fillRect(lx + 1, sy + 20, lw - 2, 5);
        ctx.fillStyle = "#d89b5a";
        ctx.fillRect(lx + 1, sy + 9, lw - 2, 2);
        ctx.fillRect(lx + 1, sy + 20, lw - 2, 2);
        ctx.fillStyle = "#7d4d25";
        ctx.fillRect(lx + 1, sy + 13, lw - 2, 2);
        ctx.fillRect(lx + 1, sy + 24, lw - 2, 2);
        for (const stX of [lx + 2, lx + lw - 7]) {
          ctx.fillStyle = "#b3753d";
          ctx.fillRect(stX, sy + 7, 5, 20);
          ctx.fillStyle = "#d89b5a";
          ctx.fillRect(stX, sy + 7, 2, 19);
          ctx.fillStyle = "#e8b97b";
          ctx.fillRect(stX, sy + 6, 5, 2);
        }
        ctx.fillStyle = "#9b6230";
        for (let step = 0; step < 9; step++) {
          const bx = side === 0 ? lx + 7 + step * 2 : lx + lw - 9 - step * 2;
          ctx.fillRect(bx, sy + 11 + step, 3, 2);
        }
        const hx = side === 0 ? lx : lx + lw - 5;
        ctx.fillStyle = "#47525e";
        ctx.fillRect(hx, sy + 9, 5, 4);
        ctx.fillRect(hx, sy + 20, 5, 4);
        ctx.fillStyle = "#c8d6e3";
        ctx.fillRect(hx + 1, sy + 10, 3, 2);
        ctx.fillRect(hx + 1, sy + 21, 3, 2);
      }
      ctx.fillStyle = "#47525e";
      ctx.fillRect(sx + half - 4, sy + 14, 8, 5);
      ctx.fillStyle = "#e2ebf2";
      ctx.fillRect(sx + half - 3, sy + 15, 6, 2);
      return;
    }
    if (o.kind === "fence-corner-tl" || o.kind === "fence-corner-tr") {
      const rx = o.kind === "fence-corner-tl" ? sx + 16 : sx;
      for (const ry of [sy + 8, sy + 19]) {
        ctx.fillStyle = "#1c1410";
        ctx.fillRect(rx, ry, 16, 8);
        ctx.fillStyle = "#b3753d";
        ctx.fillRect(rx, ry + 2, 16, 4);
        ctx.fillStyle = "#d89b5a";
        ctx.fillRect(rx, ry + 2, 16, 2);
        ctx.fillStyle = "#7d4d25";
        ctx.fillRect(rx, ry + 5, 16, 1);
      }
      ctx.fillStyle = "#1c1410";
      ctx.fillRect(sx + 10, sy + 4, 12, 28);
      ctx.fillStyle = "#b3753d";
      ctx.fillRect(sx + 12, sy + 6, 8, 26);
      ctx.fillStyle = "#d89b5a";
      ctx.fillRect(sx + 12, sy + 6, 3, 26);
      ctx.fillStyle = "#e8b97b";
      ctx.fillRect(sx + 12, sy + 6, 8, 3);
      ctx.fillStyle = "#7d4d25";
      ctx.fillRect(sx + 18, sy + 9, 2, 23);
      return;
    }
    if (o.kind === "fence-end-l" || o.kind === "fence-end-r") {
      const rx = o.kind === "fence-end-l" ? sx + 16 : sx;
      for (const ry of [sy + 8, sy + 19]) {
        ctx.fillStyle = "#1c1410";
        ctx.fillRect(rx, ry, 16, 8);
        ctx.fillStyle = "#b3753d";
        ctx.fillRect(rx, ry + 2, 16, 4);
        ctx.fillStyle = "#d89b5a";
        ctx.fillRect(rx, ry + 2, 16, 2);
        ctx.fillStyle = "#7d4d25";
        ctx.fillRect(rx, ry + 5, 16, 1);
      }
      ctx.fillStyle = "#1c1410";
      ctx.fillRect(sx + 10, sy + 3, 12, 29);
      ctx.fillStyle = "#b3753d";
      ctx.fillRect(sx + 12, sy + 5, 8, 25);
      ctx.fillStyle = "#d89b5a";
      ctx.fillRect(sx + 12, sy + 5, 3, 25);
      ctx.fillStyle = "#e8b97b";
      ctx.fillRect(sx + 12, sy + 5, 8, 3);
      ctx.fillStyle = "#7d4d25";
      ctx.fillRect(sx + 18, sy + 8, 2, 22);
      ctx.fillStyle = "#4d9132";
      ctx.fillRect(sx + 8, sy + 28, 2, 3);
      ctx.fillRect(sx + 22, sy + 28, 2, 3);
      return;
    }
    if (o.frame === "well") {
      const ox = sx - 4;
      const oy = sy - 4;
      drawShadow(ox + 34, oy + 71, 28, 8);
      ctx.fillStyle = "#262d31";
      ctx.fillRect(ox + 10, oy + 46, 48, 25);
      ctx.fillRect(ox + 12, oy + 43, 44, 30);
      ctx.fillRect(ox + 16, oy + 71, 36, 3);
      ctx.fillStyle = "#7e8d8f";
      ctx.fillRect(ox + 12, oy + 47, 44, 22);
      ctx.fillStyle = "#627073";
      ctx.fillRect(ox + 12, oy + 61, 44, 8);
      for (const [bx, by, bw, bh, col] of [
        [14, 52, 10, 5, "#98a7a6"], [26, 52, 12, 5, "#a6b5b2"], [40, 52, 10, 5, "#8b9b9b"], [51, 52, 4, 5, "#748385"],
        [13, 59, 8, 5, "#879697"], [23, 59, 11, 5, "#9ba9a8"], [36, 59, 11, 5, "#92a1a1"], [49, 59, 6, 5, "#6f7d80"],
        [15, 65, 11, 4, "#748385"], [28, 65, 12, 4, "#859496"], [42, 65, 11, 4, "#6c7b7e"],
      ]) {
        ctx.fillStyle = "#3c464a";
        ctx.fillRect(ox + bx - 1, oy + by - 1, bw + 2, bh + 2);
        ctx.fillStyle = col;
        ctx.fillRect(ox + bx, oy + by, bw, bh);
        ctx.fillStyle = "#b8c7c2";
        ctx.fillRect(ox + bx, oy + by, bw, 1);
      }
      ctx.fillStyle = "#487f35";
      ctx.fillRect(ox + 13, oy + 64, 7, 5);
      ctx.fillRect(ox + 45, oy + 62, 8, 6);
      ctx.fillStyle = "#73b54e";
      ctx.fillRect(ox + 14, oy + 64, 4, 2);
      ctx.fillRect(ox + 46, oy + 62, 5, 2);
      ctx.fillStyle = "#262d31";
      ctx.fillRect(ox + 10, oy + 41, 48, 10);
      ctx.fillStyle = "#a8b7b4";
      ctx.fillRect(ox + 12, oy + 43, 44, 6);
      ctx.fillStyle = "#1c4a6b";
      ctx.fillRect(ox + 17, oy + 44, 34, 5);
      ctx.fillStyle = "#3594c7";
      ctx.fillRect(ox + 19, oy + 45, 30, 4);
      for (const px of [ox + 14, ox + 48]) {
        ctx.fillStyle = "#26160c";
        ctx.fillRect(px, oy + 20, 6, 26);
        ctx.fillStyle = "#9c6333";
        ctx.fillRect(px + 1, oy + 21, 4, 24);
        ctx.fillStyle = "#d19252";
        ctx.fillRect(px + 1, oy + 21, 2, 24);
      }
      ctx.fillStyle = "#26160c";
      ctx.fillRect(ox + 18, oy + 29, 32, 6);
      ctx.fillStyle = "#b87a42";
      ctx.fillRect(ox + 19, oy + 30, 30, 4);
      ctx.fillStyle = "#d9c28c";
      ctx.fillRect(ox + 30, oy + 29, 8, 6);
      ctx.fillRect(ox + 33, oy + 35, 2, 9);
      ctx.fillStyle = "#26160c";
      ctx.fillRect(ox + 29, oy + 40, 10, 7);
      ctx.fillStyle = "#a86c39";
      ctx.fillRect(ox + 30, oy + 41, 8, 5);
      ctx.fillStyle = "#262d31";
      ctx.fillRect(ox + 54, oy + 30, 6, 3);
      ctx.fillRect(ox + 58, oy + 30, 3, 9);
      ctx.fillStyle = "#9db0bf";
      ctx.fillRect(ox + 54, oy + 31, 5, 1);
      ctx.fillRect(ox + 59, oy + 31, 1, 7);
      ctx.fillStyle = "#2d160e";
      for (let row = 0; row < 11; row++) ctx.fillRect(ox + 26 - row * 2, oy + 3 + row * 2, 16 + row * 4, 3);
      for (let row = 1; row < 10; row++) {
        const rx = ox + 26 - row * 2 + 2;
        const rw = 16 + row * 4 - 4;
        ctx.fillStyle = row % 2 === 0 ? "#c75d34" : "#b24c28";
        ctx.fillRect(rx, oy + 3 + row * 2, rw, 2);
        ctx.fillStyle = row % 2 === 0 ? "#df7a49" : "#cc6539";
        ctx.fillRect(rx, oy + 3 + row * 2, Math.floor(rw * 0.45), 2);
      }
      ctx.fillStyle = "#e6a862";
      ctx.fillRect(ox + 26, oy + 4, 16, 2);
      ctx.fillStyle = "#5c331a";
      ctx.fillRect(ox + 6, oy + 23, 56, 3);
      return;
    }
    if (o.kind === "workbench") {
      // shortcut: code-drawn workbench; swap for a sprite when one exists
      drawShadow(sx + 24, sy + 44, 22, 5);
      ctx.fillStyle = "#1c1420";
      ctx.fillRect(sx + 2, sy + 18, 44, 10);
      ctx.fillRect(sx + 5, sy + 26, 6, 18);
      ctx.fillRect(sx + 37, sy + 26, 6, 18);
      ctx.fillStyle = "#6b4324";
      ctx.fillRect(sx + 7, sy + 27, 2, 16);
      ctx.fillRect(sx + 39, sy + 27, 2, 16);
      ctx.fillStyle = "#c78e54";
      ctx.fillRect(sx + 4, sy + 20, 40, 5);
      ctx.fillStyle = "#9c6638";
      ctx.fillRect(sx + 4, sy + 24, 40, 2);
      ctx.fillStyle = "#a4b0c7";
      ctx.fillRect(sx + 10, sy + 14, 12, 4);
      ctx.fillStyle = "#6b4324";
      ctx.fillRect(sx + 20, sy + 15, 8, 2);
      ctx.fillStyle = "#8a5a2b";
      ctx.fillRect(sx + 30, sy + 12, 3, 8);
      ctx.fillStyle = "#c8d0dc";
      ctx.fillRect(sx + 28, sy + 10, 8, 3);
      return;
    }
    if (o.kind === "farmhouse") {
      const key = state.minute >= 18 * 60 ? "farmhouse-night" : "farmhouse";
      if (RETRO_BLDG_INDEX[key] !== undefined || RETRO_BLDG_INDEX.farmhouse !== undefined) {
        const idx = RETRO_BLDG_INDEX[key] ?? RETRO_BLDG_INDEX.farmhouse;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(imgs.buildings_retro, idx * 128, 0, 128, 128, Math.round(sx), Math.round(sy), 128, 128);
        return;
      }
      drawPixelFrame("farmhouse", state.minute >= 18 * 60 ? "farmhouse-night" : "farmhouse-day", sx, sy, SCALE);
      return;
    }
    if ((o.sheet === "barn" || o.sheet === "town_buildings") && RETRO_BLDG_INDEX[o.frame] !== undefined) {
      const idx = RETRO_BLDG_INDEX[o.frame];
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(imgs.buildings_retro, idx * 128, 0, 128, 128, Math.round(sx), Math.round(sy), 128, 128);
      return;
    }
    if ((o.sheet === "structures" || o.sheet === "town_props") && RETRO_PROP_INDEX[o.frame] !== undefined) {
      const idx = RETRO_PROP_INDEX[o.frame];
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(imgs.props_retro, idx * 48, 0, 48, 48, Math.round(sx), Math.round(sy), 48, 48);
      return;
    }
    drawPixelFrame(o.sheet, o.frame, sx, sy, SCALE);
  }

  function drawBridgeWithRails(z, b) {
    const bx = b.tx * TILE;
    const by = b.ty * TILE;
    const col = b.frame === "bridge-h" ? 1 : 0;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(imgs.terrain_extras_retro, col * TILE, 0, TILE, TILE, bx, by, TILE, TILE);
    if (b.frame === "bridge-v") {
      if (!isBridgeTile(z, b.tx - 1, b.ty)) {
        ctx.fillStyle = "#2b1912";
        ctx.fillRect(bx, by, 6, TILE);
        ctx.fillStyle = "#c78e54";
        ctx.fillRect(bx + 2, by, 2, TILE);
        ctx.fillStyle = "#6b4324";
        ctx.fillRect(bx + 4, by, 2, TILE);
      }
      if (!isBridgeTile(z, b.tx + 1, b.ty)) {
        ctx.fillStyle = "#2b1912";
        ctx.fillRect(bx + TILE - 6, by, 6, TILE);
        ctx.fillStyle = "#c78e54";
        ctx.fillRect(bx + TILE - 4, by, 2, TILE);
        ctx.fillStyle = "#6b4324";
        ctx.fillRect(bx + TILE - 2, by, 2, TILE);
      }
    } else if (b.frame === "bridge-h") {
      if (!isBridgeTile(z, b.tx, b.ty - 1)) {
        ctx.fillStyle = "#2b1912";
        ctx.fillRect(bx, by, TILE, 6);
        ctx.fillStyle = "#c78e54";
        ctx.fillRect(bx, by + 2, TILE, 2);
      }
      if (!isBridgeTile(z, b.tx, b.ty + 1)) {
        ctx.fillStyle = "#2b1912";
        ctx.fillRect(bx, by + TILE - 6, TILE, 6);
        ctx.fillStyle = "#9c6638";
        ctx.fillRect(bx, by + TILE - 4, TILE, 2);
      }
    }
  }

  function drawNpcSprite(npc, now) {
    const srx = npc.ageGroup === "child" ? 9 : 12;
    drawShadow(npc.x, npc.y + 1, srx, npc.ageGroup === "child" ? 3 : 4);
    const frames = catalog.sheets[npc.sheet].frames;
    const moving = Math.abs(npc.vx) > 0.5;
    const step = Math.floor(now / 220) % 2 ? "b" : "a";
    const idleBit = Math.floor(now / 480) % 2 ? "b" : "a";
    const candidates = moving
      ? [
          `${npc.prefix}-${npc.dir}-walk-${step}`,
          `${npc.prefix}-${npc.dir}-idle`,
          `${npc.prefix}-down-idle-${idleBit}`,
          `${npc.prefix}-down-idle-a`,
        ]
      : [
          `${npc.prefix}-${npc.dir}-idle-${idleBit}`,
          `${npc.prefix}-${npc.dir}-idle`,
          `${npc.prefix}-down-idle-${idleBit}`,
          `${npc.prefix}-down-idle-a`,
        ];
    const frame = candidates.find((name) => Boolean(frames[name])) || `${npc.prefix}-down-idle-a`;
    drawPixelFrame(npc.sheet, frame, Math.round(npc.x - 24), Math.round(npc.y - 62), SCALE);
  }

  function drawAnimalSprite(a, now) {
    const moving = Math.hypot(a.vx, a.vy) > 0.5;
    const animBit = Math.floor(now / (moving ? 220 : 480)) % 2 ? "b" : "a";
    if (a.kind === "pig") {
      drawShadow(a.x, a.y + 1, 14, 5);
      const frame = `pig-${a.dir}-${moving ? "walk" : "idle"}-${animBit}`;
      drawPixelFrame(a.sheet || "animals_exp", frame, Math.round(a.x - 24), Math.round(a.y - 40), SCALE);
    } else if (a.kind === "horse") {
      drawShadow(a.x, a.y + 1, 22, 6);
      const frame = `horse-${a.dir}-${moving ? "walk" : "idle"}-${animBit}`;
      drawPixelFrame(a.sheet || "animals_exp", frame, Math.round(a.x - 32), Math.round(a.y - 54), SCALE);
    } else if (a.kind === "cow") {
      const frame = `cow-${a.dir}-${moving ? "walk" : "idle"}-${animBit}`;
      drawShadow(a.x, a.y + 1, 20, 6);
      drawPixelFrame(a.sheet, frame, Math.round(a.x - 32), Math.round(a.y - 52), SCALE);
    } else {
      const frame = `hen-${a.dir}-${moving ? "walk" : "idle"}-${animBit}`;
      drawShadow(a.x, a.y + 1, 10, 4);
      drawPixelFrame(a.sheet, frame, Math.round(a.x - 16), Math.round(a.y - 28), SCALE);
    }
  }

  // --- Tools in hand ---
  // Tool icons are drawn head-up-left with the handle end at the bottom-right, so each tool is pivoted
  // on its grip and its head aimed with an angle. Angles are canvas radians in right-facing terms;
  // left-facing farmer frames mirror the right-facing ones, so they reuse those poses flipped.
  const TOOL_SCALE = 1.75;
  const TOOL_GRIP = { "tool-rod": [3, 11, -0.84], default: [11, 11, -2.36] }; // [gripX, gripY, grip→head angle]
  const CARRIED_ICONS = new Set(["tool-watering-can", "tool-seeds", "tool-brush", "tool-milker"]);
  const FLIP_ICONS = new Set(["tool-watering-can"]); // icon's spout faces left; flip so it faces forward

  // Hand pixel in the 24×32 chibi farmer frame: animation row → facing → column.
  const HAND = {
    0: { down: [[17.5, 21.5], [17.5, 22.5]], up: [[17.5, 21.5], [17.5, 22.5]], right: [[10.5, 21.5], [10.5, 22.5]] },
    1: {
      down: [[18.0, 23.0], [17.5, 21.5], [18.0, 21.5], [17.5, 21.5]],
      up: [[18.0, 23.0], [17.5, 21.5], [18.0, 21.5], [17.5, 21.5]],
      right: [[15.0, 21.0], [11.0, 21.5], [16.5, 22.5], [11.0, 21.5]],
    },
    2: {
      down: [[18.5, 22.0], [17.5, 21.5], [18.0, 20.5], [17.5, 21.5]],
      up: [[18.5, 22.0], [17.5, 21.5], [18.0, 20.5], [17.5, 21.5]],
      right: [[16.5, 20.5], [16.0, 21.0], [16.5, 22.0], [15.0, 21.5]],
    },
  };
  // Swing: wind-up overhead → strike → impact → recover. [handX, handY, headAngle, drawBehindBody]
  const SWING_POSE = {
    down: [[5.0, 4.5, -1.75, true], [9.5, 19.5, 1.75], [9.5, 20.5, 1.57], [9.5, 22.5, 1.2]],
    up: [[17.5, 4.5, -1.4], [12, 6, -1.57, true], [12, 8, -1.57, true], [17.5, 21.5, -1.3, true]], // hands hidden; head shows above
    right: [[4.0, 4.5, -2.1, true], [18.5, 22.5, -0.35], [18.5, 22.5, 0.6], [18.0, 21.5, 0.15]],
  };
  // Work row: columns 0–1 watering/brushing/milking/sowing, 2 = rod waiting, 3 = rod jerked up on a bite.
  const WORK_HAND = {
    down: [[16.0, 21.5], [16.0, 22.5], [16.0, 21.5], [5.0, 5.5]],
    up: [[17, 14], [17, 15], [17, 14], [17.5, 5.5]],
    right: [[19.0, 21.5], [19.0, 22.5], [19.0, 21.5], [15.5, 21.5]],
  };
  const ROD_ANGLE = { down: [1.2, -1.6], up: [-1.57, -1.3], right: [-0.7, -1.25] }; // [waiting, bite]

  function facing(table) {
    const mirror = player.dir === "left";
    return { pose: table[mirror ? "right" : player.dir], mirror };
  }
  function handWorld(h, mirror) {
    return [player.x - 24 + (mirror ? 23 - h[0] : h[0]) * 2, player.y - 62 + h[1] * 2];
  }

  // Draw a tool with its grip at (x, y) and its head aimed at `ang`; carried icons hang and `ang` tilts them.
  function drawToolGrip(frameName, x, y, ang, mirror) {
    const f = catalog.sheets.tools.frames[frameName];
    if (!f) return;
    const s = TOOL_SCALE;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(x), Math.round(y));
    if (mirror) ctx.scale(-1, 1);
    if (CARRIED_ICONS.has(frameName)) {
      ctx.rotate(ang);
      if (FLIP_ICONS.has(frameName)) ctx.scale(-1, 1);
      ctx.drawImage(imgs.tools, f.x, f.y, 16, 16, -8 * s, -3 * s, 16 * s, 16 * s);
    } else {
      const [gx, gy, base] = TOOL_GRIP[frameName] || TOOL_GRIP.default;
      ctx.rotate(ang - base);
      ctx.drawImage(imgs.tools, f.x, f.y, 16, 16, -gx * s, -gy * s, 16 * s, 16 * s);
    }
    ctx.restore();
  }

  function drawEquippedTool(stateRow, col) {
    const tool = TOOLS[state.toolIdx];
    if (!tool || tool.id === "hand") return;
    const { pose, mirror } = facing(HAND[stateRow]);
    const [x, y] = handWorld(pose[col % pose.length], mirror);
    drawToolGrip(tool.frame, x, y, CARRIED_ICONS.has(tool.frame) ? 0 : -1.4, mirror); // shafts held upright
  }

  function drawActionTool(act, col) {
    if (act.kind === "swing") {
      const { pose, mirror } = facing(SWING_POSE);
      const [hx, hy, ang] = pose[col];
      const [x, y] = handWorld([hx, hy], mirror);
      drawToolGrip(act.frame, x, y, ang, mirror);
      if (col === 1 || col === 2) {
        ctx.save();
        ctx.strokeStyle = act.toolId === "sickle" ? "rgba(255, 252, 220, 0.9)" : "rgba(255, 250, 240, 0.72)";
        ctx.lineWidth = act.toolId === "sickle" ? 4 : 3;
        ctx.beginPath();
        if (act.dir === "down") ctx.arc(player.x, player.y - 12, 22, 0.15, Math.PI - 0.15);
        else if (act.dir === "up") ctx.arc(player.x, player.y - 38, 22, Math.PI + 0.15, Math.PI * 2 - 0.15);
        else if (act.dir === "right") ctx.arc(player.x + 12, player.y - 20, 20, -1.1, 0.9);
        else ctx.arc(player.x - 12, player.y - 20, 20, Math.PI - 0.9, Math.PI + 1.1);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    const prog = Math.max(0, Math.min(1, 1 - act.timer / act.maxTimer));
    const { pose, mirror } = facing(WORK_HAND);
    const [x, y] = handWorld(pose[col % 2], mirror);
    const side = act.dir === "right" || act.dir === "left";
    const tilt = act.kind === "water" ? (side ? 0.65 : 0.25) : Math.sin(prog * Math.PI * 4) * 0.2;
    drawToolGrip(act.frame, x, y, tilt, mirror);

    if (act.kind === "water") {
      const sx = x + (side ? (mirror ? -1 : 1) * 16 : 0);
      const sy = y + (side ? 14 : 18);
      const tx = act.tx * TILE + TILE / 2;
      const ty = act.ty * TILE + TILE / 2;
      for (let i = 0; i < 5; i++) {
        const t = (prog * 1.4 + i * 0.16) % 1;
        ctx.fillStyle = i % 2 === 0 ? "#5baae8" : "#c4eeff";
        ctx.fillRect(Math.round(sx + (tx - sx) * t + (i - 2) * 2) - 1, Math.round(sy + (ty - sy) * t - Math.sin(t * Math.PI) * 10) - 1, 3, 3);
      }
    }
  }

  function drawFishingRod(now) {
    const f = player.fishing;
    const isBite = f.phase === "bite";
    const { pose, mirror } = facing(WORK_HAND);
    const [x, y] = handWorld(pose[isBite ? 3 : 2], mirror);
    const ang = facing(ROD_ANGLE).pose[isBite ? 1 : 0];
    drawToolGrip("tool-rod", x, y, ang, mirror);
    const len = 12 * TOOL_SCALE;
    const tipX = x + (mirror ? -1 : 1) * Math.cos(ang) * len;
    const tipY = y + Math.sin(ang) * len;
    const bobY = Math.round(f.wy + (isBite ? Math.sin(now * 0.04) * 4 : Math.sin(now * 0.005) * 2));
    ctx.strokeStyle = "#fffcf2";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.round(tipX), Math.round(tipY));
    ctx.lineTo(Math.round(f.wx), bobY);
    ctx.stroke();
    ctx.fillStyle = "#f0463c";
    ctx.fillRect(Math.round(f.wx) - 3, bobY - 3, 6, 4);
    ctx.fillStyle = "#fffcf2";
    ctx.fillRect(Math.round(f.wx) - 3, bobY + 1, 6, 3);
    if (isBite) {
      ctx.fillStyle = "#ffe999";
      ctx.fillRect(Math.round(player.x) - 10, Math.round(player.y - 84), 20, 22);
      ctx.strokeStyle = "#2b1a14";
      ctx.lineWidth = 2;
      ctx.strokeRect(Math.round(player.x) - 10, Math.round(player.y - 84), 20, 22);
      ctx.fillStyle = "#d95234";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText("!", Math.round(player.x) - 3, Math.round(player.y - 67));
    }
  }

  function drawPlayerSprite(now) {
    drawShadow(player.x, player.y + 1, 13, 5);
    const dirRow = { down: 0, up: 1, right: 2, left: 3 }[player.dir];
    const style = OUTFITS[state.outfitIdx];

    let stateRow = player.moving ? (player.running ? 2 : 1) : 0;
    let col = 0;

    if (player.action) {
      const prog = Math.max(0, Math.min(0.999, 1 - player.action.timer / player.action.maxTimer));
      if (player.action.kind === "swing") {
        stateRow = 5;
        col = Math.floor(prog * 4);
      } else {
        stateRow = 6;
        col = Math.floor(prog * 4) % 2;
      }
    } else if (player.fishing) {
      stateRow = 6;
      col = player.fishing.phase === "bite" ? 3 : 2;
    } else if (state.held) {
      stateRow = player.moving ? 4 : 3;
      const colCount = stateRow === 3 ? 2 : 4;
      const stepMs = player.running ? 95 : stateRow === 4 ? 140 : 420;
      col = Math.floor((player.animT * 1000) / stepMs) % colCount;
    } else {
      const colCount = stateRow === 0 ? 2 : 4;
      const stepMs = stateRow === 2 ? 90 : stateRow === 1 ? 140 : 420;
      col = Math.floor((player.animT * 1000) / stepMs) % colCount;
    }

    const row = stateRow * 4 + dirRow;
    const prefix = state.gender === "female" ? "farmer_f_" : "farmer_";
    const fSheet = imgs[`${prefix}${style}`];

    // Tool layer goes behind the body when facing away, or when the swing pose says so.
    let drawTool = null;
    let behind = player.dir === "up";
    if (player.action) {
      if (player.action.kind === "swing") behind = Boolean(facing(SWING_POSE).pose[col][3]);
      drawTool = () => drawActionTool(player.action, col);
    } else if (player.fishing) {
      drawTool = () => drawFishingRod(now);
    } else if (!state.held) {
      drawTool = () => drawEquippedTool(stateRow, col);
    }
    if (drawTool && behind) drawTool();

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(fSheet, col * 24, row * 32, 24, 32, Math.round(player.x - 24), Math.round(player.y - 62), 48, 64);

    if (state.held) {
      const carryBobY = (stateRow === 3 && col === 1) || (stateRow === 4 && (col === 0 || col === 2)) ? 2 : 0;
      const itemH = state.held.sheet === "crops" ? 40 : 32;
      drawPixelFrame(
        state.held.sheet,
        state.held.frame,
        Math.round(player.x - 16),
        Math.round(player.y - 52 - itemH + carryBobY),
        SCALE
      );
    }

    if (drawTool && !behind) drawTool();
  }

  const cam = { x: 0, y: 0 };
  let lastT = performance.now();
  let syncAccum = 0;
  showZoneToast(zoneDisplayName());

  function tick(now) {
    const dt = Math.max(0, Math.min(0.05, (now - lastT) / 1000)); // first rAF timestamp can precede lastT
    lastT = now;

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) $("zone-toast").classList.add("hidden");
    }
    if (exitCooldown > 0) exitCooldown -= dt;

    if (!activeModal) {
      const realNow = nowMs();
      state.minute = cosmeticMinuteOfDay(realNow);
      syncAccum += dt;
      if (syncAccum >= 1) {
        syncAccum = 0;
        syncRealtimeWorld(realNow, true);
        syncHud();
        saveGame();
      }

      if (player.action) {
        player.action.timer -= dt;
        if (player.action.timer <= 0) {
          const cb = player.action.onComplete;
          player.action = null;
          if (cb) cb();
        }
      }

      if (player.fishing) {
        player.fishing.timer -= dt;
        if (player.fishing.phase === "wait" && player.fishing.timer <= 0) {
          player.fishing.phase = "bite";
          player.fishing.timer = 1.45;
          sfx.bite();
          spawnParticles(player.fishing.wx, player.fishing.wy, "#fff", 5);
        } else if (player.fishing.phase === "bite" && player.fishing.timer <= 0) {
          spawnParticles(player.fishing.wx, player.fishing.wy, "#ffe066", 1, "Got away!");
          player.fishing = null;
        }
      }

      if (zoneTransition) {
        zoneTransition.t += dt;
        if (zoneTransition.phase === "out" && zoneTransition.t >= zoneTransition.outDur) {
          applyZoneSwap(zoneTransition.targetZone, zoneTransition.spawnX, zoneTransition.spawnY, zoneTransition.dir);
          zoneTransition.swapped = true;
          zoneTransition.phase = "hold";
          zoneTransition.t = 0;
        } else if (zoneTransition.phase === "hold" && zoneTransition.t >= zoneTransition.holdDur) {
          zoneTransition.phase = "in";
          zoneTransition.t = 0;
        } else if (zoneTransition.phase === "in" && zoneTransition.t >= zoneTransition.inDur) {
          zoneTransition = null;
        }
      }

      player.running = Boolean(keys["shift"]);
      const spd = player.running ? 200 : 128;
      let moveBudget = spd * dt;
      const wantDir = !player.action && !zoneTransition ? heldMoveDir() : null;

      if (!player.step && wantDir) {
        tryStartStep(wantDir);
      }

      let stepsThisFrame = 0;
      while (player.step && moveBudget > 0 && stepsThisFrame < 2) {
        const st = player.step;
        const remain = TILE - st.dist;
        if (moveBudget < remain) {
          st.dist += moveBudget;
          moveBudget = 0;
          const frac = st.dist / TILE;
          player.x = st.fromX + (st.toX - st.fromX) * frac;
          player.y = st.fromY + (st.toY - st.fromY) * frac;
        } else {
          moveBudget -= remain;
          player.tx = st.toTx;
          player.ty = st.toTy;
          player.x = st.toX;
          player.y = st.toY;
          player.step = null;
          stepsThisFrame++;

          const zoneBefore = state.zone;
          const floorBefore = state.mine?.floor;
          checkExits();
          if (state.zone === "mine" && state.mine?.ladderOpen && exitCooldown <= 0) {
            const { tx: ltx, ty: lty } = state.mine.ladder;
            if (player.tx === ltx && player.ty === lty) enterMine(state.mine.floor + 1);
          }
          if (state.zone !== zoneBefore || state.mine?.floor !== floorBefore) break;

          if (pendingUse) {
            const act = pendingUse;
            pendingUse = null;
            useToolOrInteract(act.smart);
            break;
          }

          const nextDir = !player.action ? heldMoveDir() : null;
          if (!nextDir || !tryStartStep(nextDir)) break;
        }
      }

      player.moving = Boolean(player.step);
      player.animT += dt;

      updateSchedules();
      const actors = zoneActors[state.zone];
      for (const npc of npcsHere()) {
        if (!npc.patrol) continue;
        npc.timer -= dt;
        if (npc.timer <= 0) {
          npc.timer = 1.8 + Math.random() * 2;
          const roll = Math.random();
          if (roll < 0.4) { npc.vx = 0; }
          else if (roll < 0.7) { npc.vx = 28; npc.dir = "right"; }
          else { npc.vx = -28; npc.dir = "left"; }
        }
        const nx = npc.x + npc.vx * dt;
        if (nx >= npc.minX && nx <= npc.maxX) npc.x = nx;
        else { npc.vx *= -1; npc.dir = npc.vx > 0 ? "right" : "left"; }
      }

      for (const a of actors.animals) {
        a.timer -= dt;
        if (a.timer <= 0) {
          a.timer = 1.6 + Math.random() * 2.4;
          const roll = Math.random();
          if (roll < 0.45) { a.vx = 0; a.vy = 0; }
          else {
            const sp = a.kind === "horse" ? 32 : a.kind === "chicken" ? 28 : a.kind === "pig" ? 22 : 18;
            const ang = Math.random() * Math.PI * 2;
            a.vx = Math.cos(ang) * sp;
            a.vy = Math.sin(ang) * sp * 0.6;
            a.dir = a.vx >= 0 ? "right" : "left";
          }
        }
        const nx = a.x + a.vx * dt;
        const ny = a.y + a.vy * dt;
        if (nx >= a.minX && nx <= a.maxX) a.x = nx;
        else { a.vx *= -1; a.dir = a.vx >= 0 ? "right" : "left"; }
        if (ny >= a.minY && ny <= a.maxY) a.y = ny;
        else a.vy *= -1;
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      // Intermittent Blacksmith chimney smoke puffs
      const smithyObj = activeZone().objects?.find((o) => o.frame === "smithy");
      if (smithyObj) {
        chimneyClock = (chimneyClock + dt) % 10.0;
        if (chimneyClock < 4.6) {
          smokeSpawnAccum += dt;
          while (smokeSpawnAccum >= 0.24) {
            smokeSpawnAccum -= 0.24;
            chimneySmoke.push({
              x: (smithyObj.x + 78) * SCALE + (Math.random() - 0.5) * 6,
              y: (smithyObj.y + 4) * SCALE,
              vx: 7 + Math.random() * 6,
              vy: -24 - Math.random() * 10,
              size: 7 + Math.random() * 4,
              life: 2.3,
              maxLife: 2.3,
              phase: Math.random() * Math.PI * 2,
              ember: Math.random() < 0.28 && state.minute >= 7 * 60 && state.minute < 21 * 60,
            });
          }
        } else {
          smokeSpawnAccum = 0;
        }
      }
      for (let i = chimneySmoke.length - 1; i >= 0; i--) {
        const p = chimneySmoke[i];
        p.x += (p.vx + Math.sin(now * 0.003 + p.phase) * 5) * dt;
        p.y += p.vy * dt;
        p.size += 5.5 * dt;
        p.life -= dt;
        if (p.life <= 0) chimneySmoke.splice(i, 1);
      }

      syncHud();
    } else if (activeModal === "dialogue") {
      if (isTypingDialogue()) {
        dialogueTyping.accum += dt * dialogueTyping.cps;
        const step = Math.floor(dialogueTyping.accum);
        if (step > 0) {
          dialogueTyping.accum -= step;
          const prevShown = dialogueTyping.shown;
          dialogueTyping.shown = Math.min(dialogueTyping.fullText.length, prevShown + step);
          $("dlg-text").textContent = dialogueTyping.fullText.slice(0, dialogueTyping.shown);
          for (let i = prevShown; i < dialogueTyping.shown; i++) {
            const ch = dialogueTyping.fullText[i];
            if (ch && ch.trim()) {
              dialogueTyping.blipTick++;
              if (dialogueTyping.blipTick % 2 === 1) sfx.talkBlip(dialogueTyping.pitch);
            }
          }
          if (!isTypingDialogue()) {
            renderDialogueChoices();
          }
        }
      }
      renderDialoguePortrait(now);
    }

    ctx.fillStyle = "#141018";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // --- RENDER: PURE 2D PIXEL ZONE / INTERIOR ---
    const z = activeZone();
    const zw = zoneW(z), zh = zoneH(z);
    cam.x = zw * TILE <= CANVAS_W
      ? Math.round((zw * TILE - CANVAS_W) / 2)
      : Math.max(0, Math.min(zw * TILE - CANVAS_W, Math.round(player.x - CANVAS_W / 2)));
    cam.y = zh * TILE <= CANVAS_H
      ? Math.round((zh * TILE - CANVAS_H) / 2)
      : Math.max(0, Math.min(zh * TILE - CANVAS_H, Math.round(player.y - CANVAS_H / 2)));

    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    ctx.imageSmoothingEnabled = false;

    const tx0 = Math.max(0, Math.floor(cam.x / TILE));
    const tx1 = Math.min(zw - 1, Math.ceil((cam.x + CANVAS_W) / TILE));
    const ty0 = Math.max(0, Math.floor(cam.y / TILE));
    const ty1 = Math.min(zh - 1, Math.ceil((cam.y + CANVAS_H) / TILE));

    if (z.isInterior) {
      drawInteriorBackground(ctx, z, now, state.minute >= 18 * 60, TILE);
    } else {
      const v = z.vx;
      const pav = z.pavement;
      for (let ty = ty0; ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          const tl = v[ty][tx], tr = v[ty][tx + 1], bl = v[ty + 1][tx], br = v[ty + 1][tx + 1];
          const variant = Math.floor(hash2(tx, ty) * 4);
          const wIdx = variant * 81 + tl * 27 + tr * 9 + bl * 3 + br;
          ctx.drawImage(
            imgs.terrain_wang81_retro,
            (wIdx % 9) * TILE,
            Math.floor(wIdx / 9) * TILE,
            TILE,
            TILE,
            tx * TILE,
            ty * TILE,
            TILE,
            TILE
          );

          const pKind = pav && pav[ty] ? pav[ty][tx] : 0;
          if (pKind > 0 && !isBridgeTile(z, tx, ty)) {
            const px = tx * TILE, py = ty * TILE;
            if (pKind === 1) {
              ctx.fillStyle = "#b8a990";
              ctx.fillRect(px, py, TILE, TILE);
              ctx.fillStyle = (tx + ty) % 2 === 0 ? "#cabaa0" : "#aa9a82";
              ctx.fillRect(px + 2, py + 2, 13, 13);
              ctx.fillRect(px + 17, py + 17, 13, 13);
              ctx.fillStyle = (tx + ty) % 2 === 0 ? "#b2a189" : "#d4c5aa";
              ctx.fillRect(px + 17, py + 2, 13, 13);
              ctx.fillRect(px + 2, py + 17, 13, 13);
              ctx.fillStyle = "#6e6151";
              ctx.fillRect(px, py + 15, TILE, 2);
              ctx.fillRect(px + 15, py, 2, TILE);
            } else if (pKind === 2) {
              ctx.fillStyle = "#cfc3b4";
              ctx.fillRect(px, py, TILE, TILE);
              ctx.fillStyle = "#dfd4c5";
              ctx.fillRect(px + 1, py + 1, TILE - 2, 14);
              ctx.fillStyle = "#b8ab9c";
              ctx.fillRect(px + 1, py + 17, TILE - 2, 14);
              ctx.fillStyle = "#7a6d5f";
              ctx.fillRect(px, py + 15, TILE, 2);
              ctx.fillRect(px + (ty % 2 ? 8 : 22), py, 2, 16);
              ctx.fillRect(px + (ty % 2 ? 22 : 8), py + 16, 2, 16);
            } else {
              ctx.fillStyle = "#9e8d74";
              ctx.fillRect(px + 3, py + 4, 12, 10);
              ctx.fillRect(px + 17, py + 18, 12, 10);
              ctx.fillStyle = "#c7b89c";
              ctx.fillRect(px + 4, py + 5, 10, 7);
              ctx.fillRect(px + 18, py + 19, 10, 7);
            }
            if (pKind === 1 || pKind === 2) {
              const has = (ox, oy) => {
                const ny = ty + oy, nx = tx + ox;
                return ny >= 0 && ny < zh && nx >= 0 && nx < zw && pav[ny][nx] > 0;
              };
              ctx.fillStyle = "#5c5042";
              if (!has(0, -1)) ctx.fillRect(px, py, TILE, 3);
              if (!has(0, 1)) ctx.fillRect(px, py + TILE - 3, TILE, 3);
              if (!has(-1, 0)) ctx.fillRect(px, py, 3, TILE);
              if (!has(1, 0)) ctx.fillRect(px + TILE - 3, py, 3, TILE);
            }
          }

          if (tl === 0 && tr === 0 && bl === 0 && br === 0 && !isBridgeTile(z, tx, ty)) {
            const phase = (now * 0.002 + hash2(tx * 13, ty * 29) * 6.28) % 6.28;
            if (Math.sin(phase) > 0.72 && hash2(tx + 5, ty + 19) < 0.35) {
              ctx.fillStyle = "#c4eeff";
              ctx.fillRect(tx * TILE + 8 + Math.floor(hash2(tx, ty + 3) * 14), ty * TILE + 12, 4, 2);
            }
          }

          if (tl === 1 && tr === 1 && bl === 1 && br === 1 && !pKind && !inField(tx, ty) && !z.stone[ty][tx]) {
            const hGrass = hash2(tx + 99, ty + 31);
            if (hGrass < 0.08) {
              const fCol = hash2(tx + 7, ty + 13) < 0.5 ? 4 : 5;
              ctx.drawImage(imgs.terrain_extras_retro, fCol * TILE, 0, TILE, TILE, tx * TILE, ty * TILE, TILE, TILE);
            } else if (hGrass > 0.86) {
              // Subtle grass blade tufts so wide lawns feel organic
              const gx = tx * TILE + Math.floor(hash2(tx + 3, ty + 41) * 20) + 4;
              const gy = ty * TILE + Math.floor(hash2(tx + 17, ty + 9) * 20) + 6;
              ctx.fillStyle = "#5aa847";
              ctx.fillRect(gx, gy, 2, 4);
              ctx.fillRect(gx + 4, gy + 2, 2, 3);
              ctx.fillStyle = "#7fd160";
              ctx.fillRect(gx, gy - 1, 2, 2);
            }
          }

          if (z.stone[ty][tx]) {
            const n = ty > 0 ? z.stone[ty - 1][tx] : 1;
            const e = tx < zw - 1 ? z.stone[ty][tx + 1] : 1;
            const s = ty < zh - 1 ? z.stone[ty + 1][tx] : 1;
            const w = tx > 0 ? z.stone[ty][tx - 1] : 1;
            const mask = (n ? 1 : 0) | (e ? 2 : 0) | (s ? 4 : 0) | (w ? 8 : 0);
            const sv = Math.floor(hash2(tx + 17, ty + 53) * 4);
            const bIdx = sv * 16 + mask;
            ctx.drawImage(
              imgs.stone_bevel_retro,
              (bIdx % 4) * TILE,
              Math.floor(bIdx / 4) * TILE,
              TILE,
              TILE,
              tx * TILE,
              ty * TILE,
              TILE,
              TILE
            );
          }

          if (state.zone === "farm") {
            const key = `${tx},${ty}`;
            if (state.tilled[key]) {
              const nowReal = nowMs();
              const sCol = (state.watered[key] > nowReal || isRainActive(nowReal)) ? 3 : 2;
              ctx.drawImage(imgs.terrain_extras_retro, sCol * TILE, 0, TILE, TILE, tx * TILE, ty * TILE, TILE, TILE);
              if (state.fertile[key]) {
                ctx.fillStyle = "rgba(58, 34, 14, 0.45)";
                for (const [dx, dy] of [[6, 7], [18, 5], [11, 16], [24, 20], [7, 24], [20, 13]]) ctx.fillRect(tx * TILE + dx, ty * TILE + dy, 3, 2);
              }
            } else if (state.tillWork[key]) {
              ctx.globalAlpha = 0.25 + (0.5 * state.tillWork[key]) / TILL_WORK;
              ctx.drawImage(imgs.terrain_extras_retro, 2 * TILE, 0, TILE, TILE, tx * TILE, ty * TILE, TILE, TILE);
              ctx.globalAlpha = 1;
            }
          }
        }
      }
    }

    for (const b of z.bridges) {
      drawBridgeWithRails(z, b);
    }

    if (state.zone === "forest") {
      // Old Mine entrance: a timber-framed opening in the north rock wall (tiles 6–7)
      const ex = 6 * TILE, ew = 2 * TILE;
      ctx.fillStyle = "#0c0807";
      ctx.fillRect(ex + 4, 0.35 * TILE, ew - 8, 1.65 * TILE);
      ctx.fillStyle = "#6b4324";
      ctx.fillRect(ex, 0.2 * TILE, 6, 1.8 * TILE);
      ctx.fillRect(ex + ew - 6, 0.2 * TILE, 6, 1.8 * TILE);
      ctx.fillRect(ex - 2, 0.15 * TILE, ew + 4, 6);
      ctx.fillStyle = "#c78e54";
      ctx.fillRect(ex + 2, 0.2 * TILE, 2, 1.8 * TILE);
      ctx.fillRect(ex, 0.15 * TILE + 2, ew, 2);
    }
    if (state.zone === "mine") {
      drawLadder(MINE_SPAWN.tx, MINE_SPAWN.ty - 1);
      if (state.mine?.ladderOpen) drawLadder(state.mine.ladder.tx, state.mine.ladder.ty);
    }

    if (state.zone === "forest") {
      ctx.fillStyle = "rgba(255,255,255,0.46)";
      for (let i = 0; i < 6; i++) {
        const sx = (29.2 + i * 0.75) * TILE + Math.sin(now * 0.002 + i) * 5;
        const sy = 19.2 * TILE - ((now * 0.025 + i * 9) % 24);
        ctx.fillRect(Math.round(sx), Math.round(sy), 4, 4);
      }
    }

    const drawList = [];

    if (z.isInterior) {
      for (const f of z.furniture || []) {
        const isFloor = !f.solid && (f.kind.startsWith("rug") || f.kind === "stairs-up" || f.kind === "stairs-down");
        drawList.push({
          sortY: isFloor ? 0 : (f.ty + f.h) * TILE - 1,
          draw: () => drawInteriorFurniture(ctx, f, now, state.minute >= 18 * 60, TILE),
        });
      }
    }

    for (const o of z.objects) {
      drawList.push({ sortY: o.sortY * SCALE, draw: () => drawObject(o, now) });
    }

    for (const [key, prop] of Object.entries(zonePropsMap())) {
      const [tx, ty] = key.split(",").map(Number);
      drawList.push({
        sortY: (ty + 1) * TILE,
        draw: () => drawProp(prop, tx, ty),
      });
    }

    if (state.zone === "farm") {
      for (const [key, id] of Object.entries(state.sprinklers)) {
        const [tx, ty] = key.split(",").map(Number);
        drawList.push({ sortY: (ty + 1) * TILE, draw: () => drawPixelFrame("mats", id, tx * TILE, ty * TILE - 4, SCALE) });
      }
      for (const egg of state.eggs) {
        drawList.push({
          sortY: egg.y,
          draw: () => drawPixelFrame("tools", "item-egg", egg.x - 16, egg.y - 26, SCALE),
        });
      }
      for (const truf of state.truffles || []) {
        drawList.push({
          sortY: truf.y,
          draw: () => drawPixelFrame("mats", "truffle", truf.x - 16, truf.y - 26, SCALE),
        });
      }
      for (const [key, crop] of Object.entries(state.crops)) {
        const [tx, ty] = key.split(",").map(Number);
        drawList.push({
          sortY: (ty + 1) * TILE,
          draw: () => drawPixelFrame("crops", `${crop.type}-${crop.stage}`, tx * TILE, ty * TILE - 8, SCALE),
        });
      }
    }

    const actors = zoneActors[state.zone];
    for (const npc of npcsHere()) {
      drawList.push({ sortY: npc.y, draw: () => drawNpcSprite(npc, now) });
    }

    for (const a of actors.animals) {
      drawList.push({ sortY: a.y, draw: () => drawAnimalSprite(a, now) });
    }

    drawList.push({ sortY: player.y, draw: () => drawPlayerSprite(now) });

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) item.draw();

    for (const p of chimneySmoke) {
      const a = Math.max(0, p.life / p.maxLife);
      const sz = Math.round(p.size);
      const px = Math.round(p.x - sz / 2);
      const py = Math.round(p.y - sz / 2);
      ctx.globalAlpha = a * 0.55;
      ctx.fillStyle = "#8d95a6";
      ctx.fillRect(px, py, sz, sz);
      ctx.globalAlpha = a * 0.38;
      ctx.fillStyle = "#e6ebf2";
      ctx.fillRect(px + 2, py + 2, Math.max(2, sz - 4), Math.max(2, sz - 4));
      if (p.ember && a > 0.55) {
        ctx.globalAlpha = a * 0.85;
        ctx.fillStyle = "#ffaa33";
        ctx.fillRect(Math.round(p.x), Math.round(p.y + 3), 3, 3);
      }
    }

    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      if (p.text) {
        ctx.font = "bold 14px sans-serif";
        ctx.fillStyle = "#1c1420";
        ctx.fillText(p.text, Math.round(p.x) - 14, Math.round(p.y) + 1);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, Math.round(p.x) - 15, Math.round(p.y));
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 4, 4);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    if (state.zone === "mine") {
      const lx = player.x - cam.x, ly = player.y - 28 - cam.y;
      const [lit, fade] = state.lantern ? [130, 380] : [70, 230];
      const dark = ctx.createRadialGradient(lx, ly, lit, lx, ly, fade);
      dark.addColorStop(0, "rgba(6, 4, 10, 0)");
      dark.addColorStop(1, "rgba(6, 4, 10, 0.88)");
      ctx.fillStyle = dark;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    } else if (z.isBasement) {
      const lx = player.x - cam.x, ly = player.y - 28 - cam.y;
      const warm = ctx.createRadialGradient(lx, ly, 160, lx, ly, 460);
      warm.addColorStop(0, "rgba(18, 10, 8, 0)");
      warm.addColorStop(1, "rgba(18, 10, 12, 0.36)");
      ctx.fillStyle = warm;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    } else if (!z.isInterior && (state.minute >= 16 * 60 || state.minute < 6 * 60)) {
      if (state.minute >= 16 * 60 && state.minute < 18.5 * 60) {
        const t = Math.min(1, (state.minute - 16 * 60) / (2.5 * 60));
        ctx.fillStyle = `rgba(255, 165, 75, ${(t * 0.22).toFixed(3)})`;
      } else {
        let nightAlpha = 0.44;
        if (state.minute >= 18.5 * 60) {
          const nt = Math.min(1, (state.minute - 18.5 * 60) / 180);
          nightAlpha = 0.16 + nt * 0.30;
        } else if (state.minute >= 4.5 * 60) {
          nightAlpha = 0.44 * Math.max(0, 1 - (state.minute - 4.5 * 60) / 90);
        }
        ctx.fillStyle = `rgba(20, 26, 74, ${nightAlpha.toFixed(3)})`;
      }
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      if (isStreetlampLit()) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (const o of z.objects) {
          if (o.sheet !== "props_exp" || o.frame !== "lamp-post-tall") continue;
          const lx = Math.round(o.x * SCALE + 20 - cam.x);
          const ly = Math.round(o.y * SCALE + 18 - cam.y);
          if (lx < -120 || lx > CANVAS_W + 120 || ly < -120 || ly > CANVAS_H + 120) continue;
          const halo = ctx.createRadialGradient(lx, ly, 4, lx, ly, 86);
          halo.addColorStop(0, "rgba(255, 224, 130, 0.42)");
          halo.addColorStop(0.45, "rgba(255, 185, 85, 0.18)");
          halo.addColorStop(1, "rgba(255, 160, 60, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(lx, ly, 86, 0, Math.PI * 2);
          ctx.fill();

          const gx = lx;
          const gy = Math.round(o.y * SCALE + 84 - cam.y);
          const pool = ctx.createRadialGradient(gx, gy, 6, gx, gy, 72);
          pool.addColorStop(0, "rgba(255, 210, 120, 0.24)");
          pool.addColorStop(1, "rgba(255, 175, 70, 0)");
          ctx.fillStyle = pool;
          ctx.beginPath();
          ctx.ellipse(gx, gy, 72, 42, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    if (zoneTransition) {
      let veilAlpha = 1;
      if (zoneTransition.phase === "out") veilAlpha = Math.min(1, zoneTransition.t / zoneTransition.outDur);
      else if (zoneTransition.phase === "in") veilAlpha = Math.max(0, 1 - zoneTransition.t / zoneTransition.inDur);
      ctx.save();
      ctx.fillStyle = `rgba(16, 12, 20, ${(veilAlpha * 0.92).toFixed(3)})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      const cardAlpha = zoneTransition.phase === "hold" ? 1 : veilAlpha;
      ctx.globalAlpha = Math.max(0, Math.min(1, cardAlpha));
      const cw = 460, ch = 122;
      const cx0 = Math.round((CANVAS_W - cw) / 2);
      const cy0 = Math.round((CANVAS_H - ch) / 2);
      ctx.fillStyle = "#1c1420";
      ctx.fillRect(cx0 - 4, cy0 - 4, cw + 8, ch + 8);
      ctx.fillStyle = "#8a5a32";
      ctx.fillRect(cx0, cy0, cw, ch);
      ctx.fillStyle = "#faf0d7";
      ctx.fillRect(cx0 + 6, cy0 + 6, cw - 12, ch - 12);
      ctx.strokeStyle = "#c99858";
      ctx.lineWidth = 2;
      ctx.strokeRect(cx0 + 11, cy0 + 11, cw - 22, ch - 22);
      ctx.textAlign = "center";
      ctx.fillStyle = "#8c572b";
      ctx.font = "bold 12px sans-serif";
      ctx.fillText(zoneTransition.kicker, CANVAS_W / 2, cy0 + 34);
      ctx.fillStyle = "#2b1c12";
      ctx.font = "bold 24px Georgia, serif";
      ctx.fillText(zoneTransition.title, CANVAS_W / 2, cy0 + 68);
      if (zoneTransition.subtitle) {
        ctx.fillStyle = "#6e4e37";
        ctx.font = "14px sans-serif";
        ctx.fillText(zoneTransition.subtitle, CANVAS_W / 2, cy0 + 96);
      }
      ctx.textAlign = "left";
      ctx.restore();
    }

    requestAnimationFrame(tick);
  }

  snapPlayerToTile(startTx, startTy);
  syncRealtimeWorld(nowMs(), true);
  updateSchedules();
  syncHud();
  if (!state.characterPicked && !activeModal) openModal("char");
  requestAnimationFrame(tick);
}

main().catch((err) => {
  console.error(err);
  document.body.innerHTML = `<pre style="color:#ff8080;padding:24px">${err.stack || err}</pre>`;
});
