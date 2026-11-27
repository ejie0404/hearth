/* Hearthroot 2D — a 4-zone farming life sim set in Wickstead Hollow and the town of Brindlewick.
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

// days = watered days to ripen; regrow = days to ripen again after harvest; seasons = SEASON_NAMES indices
const CROPS = {
  turnip: { name: "Turnip", seedPrice: 20, sellPrice: 60, days: 4, seasons: [0] },
  potato: { name: "Potato", seedPrice: 30, sellPrice: 110, days: 7, seasons: [0] },
  strawberry: { name: "Strawberry", seedPrice: 50, sellPrice: 70, days: 8, regrow: 3, seasons: [0] },
  corn: { name: "Corn", seedPrice: 60, sellPrice: 95, days: 12, regrow: 4, seasons: [1, 2] },
  // sprites for these come from tools/gen_crops.py (rows 4+ of crops.png); keep new crops appended so saved seedIdx stays valid
  cabbage: { name: "Cabbage", seedPrice: 50, sellPrice: 220, days: 10, seasons: [0] },
  cucumber: { name: "Cucumber", seedPrice: 40, sellPrice: 60, days: 8, regrow: 4, seasons: [0] },
  tomato: { name: "Tomato", seedPrice: 40, sellPrice: 55, days: 9, regrow: 3, seasons: [1] },
  melon: { name: "Melon", seedPrice: 80, sellPrice: 300, days: 13, seasons: [1] },
  carrot: { name: "Carrot", seedPrice: 30, sellPrice: 95, days: 6, seasons: [2] },
  pumpkin: { name: "Pumpkin", seedPrice: 90, sellPrice: 340, days: 14, seasons: [2] },
  radish: { name: "Frost Radish", seedPrice: 30, sellPrice: 80, days: 5, seasons: [3] },
  kale: { name: "Winter Kale", seedPrice: 50, sellPrice: 65, days: 8, regrow: 4, seasons: [3] },
};
const SEED_ORDER = Object.keys(CROPS);
for (const [k, c] of Object.entries(CROPS)) ITEMS[k] = { label: c.name, price: c.sellPrice, sheet: "crops", frame: `${k}-3` };

const SHOP_MODE = { mei: "seeds", bram: "smithy", hana: "inn" };
const TOOL_NAMES = { hoe: "Hoe", water: "Watering Can", axe: "Axe", hammer: "Hammer", rod: "Fishing Rod" };
function toolEffect(id, tier) {
  if (id === "hoe") return `${Math.ceil(TILL_WORK / TOOL_POWER[tier])} swings per tile`;
  if (id === "water") return `holds ${WATER_CAP[tier]} water`;
  if (id === "rod") return `+${Math.round(ROD_BONUS[tier] * 100)}% rare fish`;
  return `power ${TOOL_POWER[tier]}`;
}
const PASS_OUT_MINUTE = 26 * 60; // 2 AM

function cropStage(def, grown) {
  return grown >= def.days ? 3 : Math.min(2, Math.floor((grown * 3) / def.days));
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
  morning() {
    [523, 659, 784, 1046].forEach((f, i) =>
      setTimeout(() => this.tone(f, 0.14, "triangle", 0.05), i * 95)
    );
  }
}
const sfx = new SoundFX();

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
  const [catalog, retroCatalog, world] = await Promise.all([
    loadJson("assets/catalog.json"),
    loadJson("assets_retro/retro_catalog.json"),
    loadJson("assets/world_maps.json"),
  ]);
  const files = {
    farmer_hearthroot: "assets/farmer-spritesheet-hearthroot.png",
    farmer_mineral_town: "assets/farmer-spritesheet-mineral_town.png",
    farmer_autumn: "assets/farmer-spritesheet-autumn.png",
    wang81: "assets/water-grass-dirt-wang81.png",
    stone_bevel: "assets/stone-bevel16.png",
    terrain_wang81_retro: "assets_retro/" + retroCatalog.terrain.wang81,
    stone_bevel_retro: "assets_retro/" + retroCatalog.terrain.stone,
    terrain_extras_retro: "assets_retro/" + retroCatalog.terrain.extras,
  };
  for (const [k, s] of Object.entries(catalog.sheets)) files[k] = "assets/" + s.file;
  for (const [k, s] of Object.entries(retroCatalog.sheets)) files[k] = "assets_retro/" + s.file;

  const entries = await Promise.all(
    Object.entries(files).map(async ([k, url]) => [k, await loadImage(url)])
  );
  return { catalog, retroCatalog, world, imgs: Object.fromEntries(entries) };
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
    } else if (id === "tonic") {
      px(6, 1, 4, 3, "#1c1420");
      px(4, 4, 8, 10, "#1c1420");
      px(7, 2, 2, 2, "#c48449");
      px(5, 7, 6, 6, "#5eb868");
      px(5, 5, 6, 2, "#d9f0e0");
      px(6, 8, 1, 3, "#b9f5c3");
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

function spawnMorningEggs() {
  return [
    { id: "egg_pip", x: 22.0 * TILE, y: 10.2 * TILE },
    { id: "egg_clover", x: 24.5 * TILE, y: 11.4 * TILE },
    { id: "egg_ginger", x: 26.0 * TILE, y: 10.0 * TILE },
  ];
}

function spawnZoneProps() {
  return {
    farm: {
      "8,11": { kind: "weed" },
      "12,12": { kind: "rock-small" },
      "10,14": { kind: "branch" },
      "14,14": { kind: "stump" },
      "6,14": { kind: "weed" },
      "13,15": { kind: "rock-big" },
      "3,18": { kind: "flower-pink" },
      "7,22": { kind: "flower-blue" },
      "21,22": { kind: "flower-pink" },
      "2,12": { kind: "bush" },
      "18,22": { kind: "bush" },
    },
    town: {
      "4,17": { kind: "flower-pink" },
      "5,18": { kind: "flower-blue" },
      "31,15": { kind: "bush" },
    },
    forest: {
      "5,8": { kind: "flower-pink" },
      "9,14": { kind: "flower-blue" },
      "26,15": { kind: "flower-pink" },
      "24,9": { kind: "flower-blue" },
      "7,9": { kind: "stump" },
      "11,15": { kind: "branch" },
      "15,7": { kind: "rock-big" },
      "22,8": { kind: "branch" },
      "28,14": { kind: "rock-small" },
      "6,17": { kind: "weed" },
      "17,18": { kind: "weed" },
      "24,19": { kind: "bush" },
    },
    harbor: {
      "6,8": { kind: "flower-blue" },
      "28,8": { kind: "flower-pink" },
      "20,7": { kind: "bush" },
    },
  };
}

function createInitialState() {
  const crops = {};
  const tilled = {};
  tilled["5,11"] = true;
  crops["5,11"] = { type: "turnip", stage: 3, grown: 4 };
  tilled["6,11"] = true;
  crops["6,11"] = { type: "turnip", stage: 2, grown: 3 };
  tilled["5,12"] = true;
  tilled["6,12"] = true;

  const worldSeed = Math.floor(Math.random() * 2 ** 31);
  return {
    worldSeed,
    dayNum: seasonStart(worldSeed, 1, 0), // game begins on the first day of Spring, Year 1
    soaked: false,
    minute: 6 * 60,
    zone: "farm",
    gold: 500,
    stamina: 100,
    water: WATER_CAP[0],
    wood: 0,
    stone: 0,
    fodder: 0,
    toolIdx: 0,
    seedIdx: 0,
    outfitIdx: 0,
    seeds: { turnip: 4, potato: 2, strawberry: 1, corn: 0 },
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
    shipped: [],
    totalShippedGold: 0,
    friends: {}, // id -> { pts, met, talked, gifted, rewarded }; talked/gifted hold the dayNum it last happened
    held: null,
    animalPetted: {},
    cowBrushed: {},
    cowMilked: {},
    animalAffection: { daisy: 0, maple: 0, pip: 0, clover: 0, ginger: 0 },
  };
}

function hydrateState(raw) {
  const base = createInitialState();
  const s = { ...base, ...raw };
  if (raw.dayNum == null) {
    // pre-calendar save: "Day N" becomes N-1 days after the new seed's first Spring day
    s.dayNum = base.dayNum + Math.max(0, (Number(raw.day) || 1) - 1);
    delete s.day;
  }
  for (const [key, c] of Object.entries(s.crops)) {
    const def = CROPS[c.type];
    if (!def) delete s.crops[key];
    else if (c.grown == null) c.grown = c.stage >= 3 ? def.days : Math.round((c.stage * def.days) / 3);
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
  s.cowBrushed = raw.cowBrushed || {};
  s.cowMilked = raw.cowMilked || {};
  s.animalPetted = raw.animalPetted || {};
  s.animalAffection = { ...base.animalAffection, ...(raw.animalAffection || {}) };
  s.toolIdx = Math.max(0, Math.min(TOOLS.length - 1, Number(s.toolIdx) || 0));
  s.outfitIdx = Math.max(0, Math.min(OUTFITS.length - 1, Number(s.outfitIdx) || 0));
  if (s.zone === "mine") s.zone = "forest"; // mine floors are not saved; wake up outside
  s.mine = null;
  if (!["farm", "town", "forest", "harbor"].includes(s.zone)) s.zone = "farm";
  return s;
}

// --- Main Game Runtime ---
async function main() {
  const { catalog, retroCatalog, world, imgs } = await loadAllAssets();
  const MAP_W = world.width;
  const MAP_H = world.height;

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
    const weekday = dateOf(state.dayNum).weekday;
    const hour = state.minute / 60;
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
  for (const [zid, z] of Object.entries(world.zones)) {
    zoneActors[zid] = {
      animals: (z.animals || []).map((a) => ({
        ...a,
        x: a.x * SCALE,
        y: a.y * SCALE,
        minX: a.minX * SCALE,
        maxX: a.maxX * SCALE,
        minY: a.minY * SCALE,
        maxY: a.maxY * SCALE,
        dir: "right",
        timer: 2,
        vx: a.kind === "cow" ? 18 : 26,
        vy: 0,
      })),
    };
  }

  const startX = world.zones[state.zone].defaultSpawn.x * SCALE;
  const startY = world.zones[state.zone].defaultSpawn.y * SCALE;
  const player = {
    x: startX,
    y: startY,
    dir: "down",
    moving: false,
    running: false,
    animT: 0,
    action: null,
    fishing: null,
  };

  const particles = [];
  let activeModal = null;
  let shopMode = "seeds";
  let shopMsg = "";
  let bagMode = "use"; // "use", or "ship" when opened at the Shipping Bin // one-off notice shown at the top of the next shop render
  let dialogueQueue = [];
  let toastTimer = 0;
  let exitCooldown = 0;
  const keys = {};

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
    keys[k] = true;
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();

    if (activeModal === "dialogue" && (k === " " || k === "e" || k === "enter")) {
      advanceDialogue();
      return;
    }
    if (activeModal) {
      if (k === "escape" || (k === "f" && activeModal === "friends") || (k === "b" && activeModal === "bag")) closeModals();
      return;
    }

    if (k >= "1" && k <= "9") selectTool(Number(k) - 1);
    if (k === "0") selectTool(9);
    if (k === "q") cycleSeed();
    if (k === "o") cycleOutfit();
    if (k === "m") toggleMute();
    if (k === "f") openModal("friends");
    if (k === "b") openModal("bag");
    if (k === " ") useToolOrInteract(false);
    if (k === "e") useToolOrInteract(true);
  });
  window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });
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
  $("btn-outfit").addEventListener("click", cycleOutfit);
  $("btn-mute").addEventListener("click", toggleMute);
  $("btn-help").addEventListener("click", () => openModal("help"));
  $("btn-friends").addEventListener("click", () => openModal("friends"));
  $("help-close").addEventListener("click", closeModals);
  $("friends-close").addEventListener("click", closeModals);
  $("bag-close").addEventListener("click", closeModals);
  $("inv-pill").addEventListener("click", () => openModal("bag"));
  $("shop-close").addEventListener("click", closeModals);
  $("dialogue-box").addEventListener("click", advanceDialogue);
  $("sleep-continue").addEventListener("click", finishSleep);
  $("btn-reset").addEventListener("click", () => {
    if (confirm("Start a fresh Wickstead Hollow save? Your current farm will be lost.")) {
      localStorage.removeItem("mineral_town_v2");
      localStorage.removeItem("mineral_town_hd_v1");
      state = createInitialState();
      player.x = world.zones.farm.defaultSpawn.x * SCALE;
      player.y = world.zones.farm.defaultSpawn.y * SCALE;
      player.fishing = null;
      closeModals();
      showZoneToast(zoneDisplayName("farm"));
      syncHud();
    }
  });

  canvas.addEventListener("click", (e) => {
    if (activeModal) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const cy = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    const wx = cx + cam.x;
    const wy = cy + cam.y;
    if (!player.fishing) {
      const dx = wx - player.x;
      const dy = wy - (player.y - 8);
      if (Math.abs(dx) > Math.abs(dy)) player.dir = dx >= 0 ? "right" : "left";
      else player.dir = dy >= 0 ? "down" : "up";
    }
    useToolOrInteract(false);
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
  function cycleOutfit() {
    state.outfitIdx = (state.outfitIdx + 1) % OUTFITS.length;
    syncHud();
  }
  function toggleMute() {
    sfx.muted = !sfx.muted;
    $("btn-mute").textContent = sfx.muted ? "SFX: Off" : "SFX: On";
  }
  function saveGame() {
    try { localStorage.setItem("mineral_town_v2", JSON.stringify(state)); } catch {}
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
    } else if (name === "bag") {
      bagMode = mode === "ship" ? "ship" : "use";
      renderBag();
      $("bag-modal").classList.remove("hidden");
    } else if (name === "friends") {
      renderFriends();
      $("friends-modal").classList.remove("hidden");
    } else if (name === "dialogue") {
      $("dialogue-box").classList.remove("hidden");
    }
  }
  function closeModals() {
    activeModal = null;
    ["dialogue-box", "shop-modal", "sleep-modal", "help-modal", "friends-modal", "bag-modal"].forEach((id) =>
      $(id).classList.add("hidden")
    );
  }
  function say(speaker, lines, onDone = null) {
    dialogueQueue = lines.map((text) => ({ speaker, text }));
    dialogueQueue._onDone = onDone;
    const first = dialogueQueue.shift();
    $("dlg-speaker").textContent = first.speaker;
    $("dlg-text").textContent = first.text;
    openModal("dialogue");
  }
  function advanceDialogue() {
    if (dialogueQueue.length > 0) {
      const next = dialogueQueue.shift();
      $("dlg-speaker").textContent = next.speaker;
      $("dlg-text").textContent = next.text;
    } else {
      const done = dialogueQueue._onDone;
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
            <small>Sells for ${c.sellPrice} G · ${c.days} days${c.regrow ? ` · Regrows every ${c.regrow} days` : ""} · ${seasons}</small>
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
        const row = document.createElement("div");
        row.className = "shop-row";
        row.innerHTML = `
          <div>
            <strong>${m.name}</strong>
            <small>${m.desc}</small>
          </div>
          <button ${state.gold < m.price ? "disabled" : ""}>Order (${m.price} G)</button>
        `;
        row.querySelector("button").addEventListener("click", () => {
          if (state.gold < m.price) return;
          state.gold -= m.price;
          state.stamina = Math.min(100, state.stamina + m.sta);
          sfx.heart();
          renderShop();
          syncHud();
          saveGame();
        });
        list.appendChild(row);
      }
    }
  }

  function currentSeason() { return seasonAt(state.worldSeed, state.dayNum); }

  function shopClosedLine(v) {
    const h = v.hours;
    const hour = (state.minute / 60) % 24;
    const fmt = (hr) => `${hr % 12 || 12} ${hr < 12 ? "AM" : "PM"}`;
    const dayName = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][h.closedDay];
    const hours = `We're open ${fmt(h.open)} – ${fmt(h.close)}${dayName ? `, closed ${dayName}s` : ""}.`;
    if (dateOf(state.dayNum).weekday === h.closedDay || hour < h.open || hour >= h.close) return `Sorry, we're closed right now. ${hours}`;
    return null;
  }

  // --- Friendship ---
  function friend(id) {
    return (state.friends[id] ||= { pts: 0, met: false, talked: -1, gifted: -1, rewarded: false });
  }
  function heartsLabel(id) {
    const h = heartsOf(friend(id).pts);
    return "♥".repeat(h) + "♡".repeat(MAX_HEARTS - h);
  }
  function isBirthday(c) {
    const d = dateOf(state.dayNum);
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

  function talkTo(v) {
    const f = friend(v.id);
    const firstMeeting = !f.met;
    const lines = [];
    if (firstMeeting) lines.push(v.intro);
    else if (isBirthday(v)) lines.push("It's my birthday today! Thanks for stopping by.");
    else {
      const tier = v.lines[Math.min(2, Math.floor(heartsOf(f.pts) / 3))];
      lines.push(tier[state.dayNum % tier.length]);
    }
    f.met = true;
    if (f.talked !== state.dayNum) {
      f.talked = state.dayNum;
      addPoints(v, TALK_PTS);
    }

    let onDone = null;
    if (v.slot?.shop) {
      const closed = shopClosedLine(v);
      if (closed) lines.push(closed);
      else onDone = () => openModal("shop", SHOP_MODE[v.id]);
    }
    if (v.id === "johnny") {
      lines.push(`Wickstead Hollow has shipped ${state.totalShippedGold || 0} G since you arrived. Splendid!`);
      if (!friend("sable").met) lines.push("Curious when the seasons will turn? Ask Sable. She lives in the cottage in Pinewood Forest.");
    }
    if (v.id === "finn" && firstMeeting) lines.push("Cast your Rod (9) off either pier for Sea Bream and Golden Carp. Bring me any fish you're holding and I'll pay a harbor bonus!");
    if (v.id === "sable") lines.push(...forecastLines());
    lines.push(...rewardLines(v));
    say(`${v.name}  ${heartsLabel(v.id)}`, lines, onDone);
    syncHud();
    saveGame();
  }

  function giveGift(v) {
    const f = friend(v.id);
    if (f.gifted === state.dayNum) {
      say(`${v.name}  ${heartsLabel(v.id)}`, ["You already gave me something today. Save it for tomorrow!"]);
      return;
    }
    const item = state.held;
    const reaction = giftReaction(v, item.id);
    const bday = isBirthday(v);
    f.met = true;
    f.gifted = state.dayNum;
    addPoints(v, giftPoints(reaction, bday) * (ITEMS[item.id]?.gift || 1));
    state.held = null;
    const text = {
      love: `${item.label}! I love these! Thank you so much!`,
      like: `Oh, ${item.label}. Thank you, that's thoughtful!`,
      neutral: `${item.label}? Thanks, I'm sure I can use it.`,
      dislike: `Um... ${item.label}. Not really my thing, but thanks.`,
    }[reaction];
    if (reaction === "dislike") spawnParticles(v.x, v.y - 70, "#9aa0a6", 1, "...");
    else {
      sfx.heart();
      spawnParticles(v.x, v.y - 70, "#ff6b91", 1, reaction === "love" ? "♥♥" : "♥");
    }
    say(`${v.name}  ${heartsLabel(v.id)}`, [bday && reaction !== "dislike" ? `On my birthday, too? ${text}` : text, ...rewardLines(v)]);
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
    $("friends-list").innerHTML = CHARACTERS.map((c) => {
      const f = friend(c.id);
      if (!f.met) return `<div class="shop-row"><div><strong>???</strong><small>Not met yet. Try: ${c.hint}</small></div></div>`;
      const today = [f.talked === state.dayNum && "Talked today", f.gifted === state.dayNum && "Gift given"].filter(Boolean).join(" · ");
      return `<div class="shop-row"><div><strong>${c.name}</strong> <span class="hearts">${heartsLabel(c.id)}</span>
        <small>${c.role} · Birthday ${MONTHS[c.birthday[0]]} ${c.birthday[1]} · ${c.hint}</small></div><small>${today}</small></div>`;
    }).join("");
  }

  function syncHud() {
    $("zone-badge").textContent = zoneDisplayName();
    const season = currentSeason();
    $("hud-season").textContent = SEASON_NAMES[season].toUpperCase();
    $("hud-season").dataset.season = season;
    $("hud-day").textContent = `${formatDate(state.dayNum, true)} · Year ${dateOf(state.dayNum).year}`;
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
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
    if (isBridgeTile(z, tx, ty)) return false;
    const v = z.vx;
    return v[ty][tx] === 0 && v[ty][tx + 1] === 0 && v[ty + 1][tx] === 0 && v[ty + 1][tx + 1] === 0;
  }

  function isBlockedPoint(wx, wy) {
    const z = activeZone();
    const tx = Math.floor(wx / TILE);
    const ty = Math.floor(wy / TILE);
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
    if (z.stone[ty][tx]) return true;
    if (isWaterTile(tx, ty)) return true;
    const p = zonePropsMap()[`${tx},${ty}`];
    if (p && ["rock-big", "stump", "bush", "mine-rock"].includes(p.kind)) return true;
    for (const o of z.objects) {
      const s = o.col;
      if (s && wx >= s.x * SCALE && wx <= (s.x + s.w) * SCALE && wy >= s.y * SCALE && wy <= (s.y + s.h) * SCALE) {
        return true;
      }
    }
    return false;
  }

  function canStand(cx, cy) {
    const hw = 10, hh = 6;
    return (
      !isBlockedPoint(cx - hw, cy - hh) &&
      !isBlockedPoint(cx + hw, cy - hh) &&
      !isBlockedPoint(cx - hw, cy + hh) &&
      !isBlockedPoint(cx + hw, cy + hh)
    );
  }

  function getTargetTile() {
    const off = { down: [0, 26], up: [0, -26], left: [-26, 0], right: [26, 0] }[player.dir];
    const tx = Math.floor((player.x + off[0]) / TILE);
    const ty = Math.floor((player.y - 4 + off[1]) / TILE);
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
  function enterZone(zid, sx, sy, dir) {
    state.zone = zid;
    player.x = sx;
    player.y = sy;
    player.dir = dir || player.dir;
    player.fishing = null;
    player.action = null;
    particles.length = 0;
    exitCooldown = 0.65;
    showZoneToast(zoneDisplayName(zid));
    syncHud();
    saveGame();
  }

  // --- Old Mine: a fresh, seeded floor each time you arrive. Deeper floors hold rarer ore. ---
  const MINE_SPAWN = { tx: 16, ty: 4 }; // the ladder back up is the tile above
  function buildMineFloor(floor) {
    let n = 0;
    const rnd = () => seedRand(state.worldSeed, state.dayNum * 97 + floor, n++);
    const vx = Array.from({ length: MAP_H + 1 }, () => Array(MAP_W + 1).fill(2));
    const stone = Array.from({ length: MAP_H }, (_, y) =>
      Array.from({ length: MAP_W }, (_, x) => (x === 0 || x === MAP_W - 1 || y <= 2 || y === MAP_H - 1 ? 1 : 0))
    );
    const nearSpawn = (x, y) => Math.abs(x - MINE_SPAWN.tx) <= 2 && y <= MINE_SPAWN.ty + 2;
    for (let i = 0; i < 9; i++) {
      const x = 2 + Math.floor(rnd() * (MAP_W - 4));
      const y = 4 + Math.floor(rnd() * (MAP_H - 6));
      if (!nearSpawn(x, y)) stone[y][x] = stone[y][x + (rnd() < 0.5 ? 1 : 0)] = 1;
    }
    const props = {};
    const count = 22 + Math.floor(rnd() * 10);
    for (let tries = 0; Object.keys(props).length < count && tries < 500; tries++) {
      const x = 1 + Math.floor(rnd() * (MAP_W - 2));
      const y = 3 + Math.floor(rnd() * (MAP_H - 4));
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
      vx,
      stone,
      bridges: [],
      fieldBounds: null,
      objects: [],
      npcs: [],
      animals: [],
      defaultSpawn: { x: MINE_SPAWN.tx * SRC_TILE + 8, y: MINE_SPAWN.ty * SRC_TILE + 10 },
      exits: [{ x0: MINE_SPAWN.tx, y0: MINE_SPAWN.ty - 1, x1: MINE_SPAWN.tx, y1: MINE_SPAWN.ty - 1, to: "forest", spawnX: 88, spawnY: 60, dir: "down" }],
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
    if (exitCooldown > 0) return;
    const tx = Math.floor(player.x / TILE);
    const ty = Math.floor(player.y / TILE);
    for (const ex of activeZone().exits) {
      if (tx >= ex.x0 && tx <= ex.x1 && ty >= ex.y0 && ty <= ex.y1) {
        if (ex.to === "mine") enterMine(1);
        else enterZone(ex.to, ex.spawnX * SCALE, ex.spawnY * SCALE, ex.dir);
        return;
      }
    }
  }

  // --- Sleep & Day Cycle ---
  // reason: "sleep" (bed), "passout" (2 AM) or "faint" (worked at 0 stamina) — the last two wake you at half stamina
  function triggerSleep(reason = "sleep") {
    const items = [...state.shipped];
    const earned = items.reduce((s, it) => s + it.price, 0);
    state._pendingSleep = { items, earned, wakeStamina: reason === "sleep" ? 100 : 50 };
    const lines = items.length
      ? items.map((it) => `• ${it.name}: +${it.price} G`).join("<br/>")
      : "No items shipped today.";
    const why = {
      passout: "<p>It's 2 AM… you collapse from exhaustion. You'll wake up with only half your Stamina.</p>",
      faint: "<p>You pushed yourself too hard and fainted! You'll wake up with only half your Stamina.</p>",
    }[reason] || "";
    $("sleep-summary").innerHTML = `
      ${why}
      <p><strong>${formatDate(state.dayNum, true)}</strong> complete!</p>
      <div style="max-height:140px;overflow:auto;font-size:12px;margin-bottom:8px;">${lines}</div>
      <div><strong>Total Earned: +${earned} G</strong></div>
    `;
    openModal("sleep");
  }

  function finishSleep() {
    const pending = state._pendingSleep || { earned: 0 };
    delete state._pendingSleep;
    state.gold += pending.earned;
    state.totalShippedGold = (state.totalShippedGold || 0) + pending.earned;
    state.shipped = [];
    const seasonBefore = currentSeason();
    const yearBefore = dateOf(state.dayNum).year;
    state.dayNum += 1;
    state.minute = 6 * 60;
    state.stamina = pending.wakeStamina ?? 100;
    state.soaked = false;
    state.animalPetted = {};
    state.cowBrushed = {};
    state.cowMilked = {};
    state.eggs = spawnMorningEggs();
    const fresh = spawnZoneProps();
    state.zoneProps.forest = fresh.forest;
    state.zoneProps.harbor = fresh.harbor;

    for (const [key, crop] of Object.entries(state.crops)) {
      const def = CROPS[crop.type];
      if (state.watered[key] && crop.grown < def.days) {
        crop.grown += state.fertile[key] ? 1.5 : 1;
        crop.stage = cropStage(def, crop.grown);
      }
    }
    state.watered = {};
    for (const [key, id] of Object.entries(state.sprinklers)) {
      const [sx, sy] = key.split(",").map(Number);
      for (const [x, y] of sprinklerTiles(id, sx, sy)) if (state.tilled[`${x},${y}`]) state.watered[`${x},${y}`] = true;
    }
    state.tillWork = {};
    for (const k of Object.keys(state.propHp)) if (!k.startsWith("farm:")) delete state.propHp[k];

    const news = [];
    const year = dateOf(state.dayNum).year;
    if (year !== yearBefore) news.push(`Happy New Year! Year ${year} begins today.`);
    const season = currentSeason();
    if (season !== seasonBefore) {
      let withered = 0;
      for (const [key, crop] of Object.entries(state.crops)) {
        if (!CROPS[crop.type].seasons.includes(season)) {
          delete state.crops[key];
          withered += 1;
        }
      }
      news.push(`${SEASON_NAMES[season]} has arrived in the valley!`);
      if (withered) news.push(`${withered} crop${withered > 1 ? "s" : ""} that couldn't take the change withered overnight.`);
    }
    for (const c of CHARACTERS) {
      if (isBirthday(c)) news.push(`Today is ${c.name}'s birthday! A gift would make their day.`);
    }

    closeModals();
    enterZone(
      "farm",
      world.zones.farm.defaultSpawn.x * SCALE,
      world.zones.farm.defaultSpawn.y * SCALE,
      "down"
    );
    sfx.morning();
    if (news.length) say(formatDate(state.dayNum, true), news);
  }

  function forecastLines() {
    const f = forecastWindow(state.worldSeed, state.dayNum);
    const next = SEASON_NAMES[f.idx];
    if (f.lo === null) {
      return [`${SEASON_NAMES[currentSeason()]} has a good while left to run. No sign of ${next} yet — ask me again in a few weeks.`];
    }
    const when = f.lo === f.hi
      ? `${next} arrives on ${formatDate(f.lo, true)}${f.until === 1 ? " — that's tomorrow" : ""}.`
      : `${next} should arrive between ${formatDate(f.lo)} and ${formatDate(f.hi)}.`;
    return [when, "Anything in your fields that can't handle the change will wither, so plan your planting!"];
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
    if (player.fishing) {
      reelFishing();
      return;
    }

    const z = activeZone();
    const { tx, ty, key } = getTargetTile();
    const cx = tx * TILE + TILE / 2;
    const cy = ty * TILE + TILE / 2;
    const propsHere = zonePropsMap();

    // 1. Held item shipping at Shipping Bin (farm tx: 7..9, ty: 4..6) OR Captain Finn fish sale
    if (state.held) {
      if (state.zone === "farm" && tx >= 7 && tx <= 9 && ty >= 4 && ty <= 6) {
        state.shipped.push({ name: state.held.label, price: state.held.price });
        spawnParticles(8 * TILE + 12, 5 * TILE, "#fae05a", 6, `+${state.held.price}G`);
        state.held = null;
        sfx.coin();
        syncHud();
        saveGame();
        return;
      }
      if (state.zone === "harbor" && state.held.id.startsWith("fish-")) {
        const finn = npcsHere().find((n) => n.id === "finn");
        if (finn && Math.hypot(finn.x - player.x, finn.y - player.y) < 56) {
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
      const near = npcsHere().find((n) => Math.hypot(n.x - player.x, n.y - player.y) < 56);
      if (near) {
        giveGift(near);
        return;
      }
    } else if (state.zone === "farm" && tx >= 7 && tx <= 9 && ty >= 4 && ty <= 6 && (smartInteract || TOOLS[state.toolIdx].id === "hand")) {
      if (state.bag.slots.length) openModal("bag", "ship");
      else spawnParticles(player.x, player.y - 44, "#fff", 1, "Nothing to ship");
      return;
    }

    // 2. NPCs across all zones
    for (const npc of npcsHere()) {
      if (Math.hypot(npc.x - player.x, npc.y - player.y) < 56) {
        talkTo(npc);
        return;
      }
    }

    // 3. Hot Spring in Pinewood Forest
    if (state.zone === "forest" && (smartInteract || TOOLS[state.toolIdx].id === "hand")) {
      if (tx >= 23 && tx <= 29 && ty >= 14 && ty <= 18) {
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

    // 4. Farmhouse Front Door (sleep) & Mailbox & Signposts
    if (state.zone === "farm" && (smartInteract || TOOLS[state.toolIdx].id === "hand")) {
      if ((tx >= 4 && tx <= 5 && ty === 5) || (Math.hypot(player.x - 5 * TILE, player.y - 6.9 * TILE) < 38 && player.dir === "up")) {
        triggerSleep();
        return;
      }
      const bench = z.objects.find((o) => o.kind === "workbench");
      if (bench && Math.hypot((bench.x + 12) * SCALE - player.x, (bench.y + 16) * SCALE - player.y) < 56) {
        openModal("shop", "craft");
        return;
      }
      if (tx === 2 && (ty === 5 || ty === 6)) {
        say("Farm Mailbox", [
          "Welcome Postcard: 'Rest at your Farmhouse door to start a new day, or explore East to Brindlewick Square, North to Pinewood Forest, and South across the bridge to Breezy Harbor!'",
          "P.S. 'The seasons here don't keep to a fixed date. Sable the stargazer in Pinewood Forest reads the almanac — ask her before you plant!'",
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
          spawnParticles(a.x, a.y - 34, "#ffe066", 7, "Sparkle! ♥");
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

    // 6. Egg pickup & Petting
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
    }

    if (smartInteract || tool.id === "hand") {
      const a = nearestAnimal(52);
      if (a) {
        if (!state.animalPetted[a.id]) {
          state.animalPetted[a.id] = true;
          state.animalAffection[a.id] = (state.animalAffection[a.id] || 0) + 1;
          sfx.heart();
          spawnParticles(a.x, a.y - 34, "#ff6b91", 4, "♥");
          syncHud();
          saveGame();
        } else {
          spawnParticles(a.x, a.y - 34, "#fff2a6", 1, `${a.name} ♥`);
        }
        return;
      }
    }

    // 7. Harvest ripe crops or forage wildflowers
    const crop = state.zone === "farm" ? state.crops[key] : null;
    if ((smartInteract || tool.id === "hand") && crop && crop.stage === 3) {
      const def = CROPS[crop.type];
      if (!take(crop.type, cx, cy - 20)) return;
      if (def.regrow) {
        crop.grown = def.days - def.regrow;
        crop.stage = cropStage(def, crop.grown);
      } else delete state.crops[key];
      sfx.pickup();
      spawnParticles(cx, cy - 8, "#a8e36b", 6, def.name);
      syncHud();
      saveGame();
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
      if ((state.zone === "farm" && tx >= 16 && tx <= 17 && ty >= 10 && ty <= 11) || isWaterTile(tx, ty)) {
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
        state.water -= 1;
        state.watered[key] = true;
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
      if (!CROPS[sk].seasons.includes(currentSeason())) {
        spawnParticles(player.x, player.y - 44, "#ffe066", 1, "Out of season!");
        return;
      }
      startToolAction("work", tool, tx, ty, 0.3);
      state.seeds[sk] -= 1;
      state.crops[key] = { type: sk, stage: 0, grown: 0 };
      sfx.seed();
      spawnParticles(cx, cy, "#edd09a", 5);
    } else if (tool.id === "rod") {
      if (isWaterTile(tx, ty)) {
        const off = { down: [0, 44], up: [0, -44], left: [-44, 0], right: [44, 0] }[player.dir];
        const wx = Math.max(TILE, Math.min((MAP_W - 1) * TILE, player.x + off[0]));
        const wy = Math.max(TILE, Math.min((MAP_H - 1) * TILE, player.y + off[1]));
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

  function drawObject(o) {
    const sx = o.x * SCALE;
    const sy = o.y * SCALE;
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
    drawShadow(npc.x, npc.y + 1, 12, 4);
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
    const prefix = a.kind === "cow" ? "cow" : "hen";
    const frame = `${prefix}-${a.dir}-${moving ? "walk" : "idle"}-${animBit}`;
    if (a.kind === "cow") {
      drawShadow(a.x, a.y + 1, 20, 6);
      drawPixelFrame(a.sheet, frame, Math.round(a.x - 32), Math.round(a.y - 52), SCALE);
    } else {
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
    const fSheet = imgs[`farmer_${style}`];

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
      state.minute += dt * 1.8;
      if (state.minute >= PASS_OUT_MINUTE) {
        state.minute = PASS_OUT_MINUTE;
        player.action = null;
        player.fishing = null;
        triggerSleep("passout");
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

      let mx = 0, my = 0;
      if (!player.action) {
        if (keys["w"] || keys["arrowup"]) my -= 1;
        if (keys["s"] || keys["arrowdown"]) my += 1;
        if (keys["a"] || keys["arrowleft"]) mx -= 1;
        if (keys["d"] || keys["arrowright"]) mx += 1;
      }

      player.moving = mx !== 0 || my !== 0;
      player.running = Boolean(keys["shift"]);
      if (player.moving) {
        if (player.fishing) player.fishing = null;
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        if (Math.abs(mx) > Math.abs(my)) player.dir = mx > 0 ? "right" : "left";
        else player.dir = my > 0 ? "down" : "up";
        const spd = player.running ? 200 : 128;
        const nx = player.x + mx * spd * dt;
        const ny = player.y + my * spd * dt;
        if (canStand(nx, player.y)) player.x = nx;
        if (canStand(player.x, ny)) player.y = ny;
        checkExits();
        if (state.zone === "mine" && state.mine?.ladderOpen && exitCooldown <= 0) {
          const { tx: ltx, ty: lty } = state.mine.ladder;
          if (Math.floor(player.x / TILE) === ltx && Math.floor(player.y / TILE) === lty) enterMine(state.mine.floor + 1);
        }
      }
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
            const sp = a.kind === "chicken" ? 28 : 18;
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

      syncHud();
    }

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // --- RENDER: PURE 2D PIXEL ZONE ---
    const z = activeZone();
    cam.x = Math.max(0, Math.min(MAP_W * TILE - CANVAS_W, Math.round(player.x - CANVAS_W / 2)));
    cam.y = Math.max(0, Math.min(MAP_H * TILE - CANVAS_H, Math.round(player.y - CANVAS_H / 2)));

    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    ctx.imageSmoothingEnabled = false;

    const tx0 = Math.max(0, Math.floor(cam.x / TILE));
    const tx1 = Math.min(MAP_W - 1, Math.ceil((cam.x + CANVAS_W) / TILE));
    const ty0 = Math.max(0, Math.floor(cam.y / TILE));
    const ty1 = Math.min(MAP_H - 1, Math.ceil((cam.y + CANVAS_H) / TILE));

    const v = z.vx;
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

        if (tl === 0 && tr === 0 && bl === 0 && br === 0 && !isBridgeTile(z, tx, ty)) {
          const phase = (now * 0.002 + hash2(tx * 13, ty * 29) * 6.28) % 6.28;
          if (Math.sin(phase) > 0.72 && hash2(tx + 5, ty + 19) < 0.35) {
            ctx.fillStyle = "#c4eeff";
            ctx.fillRect(tx * TILE + 8 + Math.floor(hash2(tx, ty + 3) * 14), ty * TILE + 12, 4, 2);
          }
        }

        if (tl === 1 && tr === 1 && bl === 1 && br === 1 && !inField(tx, ty) && !z.stone[ty][tx]) {
          if (hash2(tx + 99, ty + 31) < 0.06) {
            const fCol = hash2(tx + 7, ty + 13) < 0.5 ? 4 : 5;
            ctx.drawImage(imgs.terrain_extras_retro, fCol * TILE, 0, TILE, TILE, tx * TILE, ty * TILE, TILE, TILE);
          }
        }

        if (z.stone[ty][tx]) {
          const n = ty > 0 ? z.stone[ty - 1][tx] : 1;
          const e = tx < MAP_W - 1 ? z.stone[ty][tx + 1] : 1;
          const s = ty < MAP_H - 1 ? z.stone[ty + 1][tx] : 1;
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
            const sCol = state.watered[key] ? 3 : 2;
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

    for (const b of z.bridges) {
      drawBridgeWithRails(z, b);
    }

    if (state.zone === "forest") {
      // Old Mine entrance: a timber-framed opening in the north rock wall (tiles 5–6)
      const ex = 5 * TILE, ew = 2 * TILE;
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
        const sx = (25.2 + i * 0.65) * TILE + Math.sin(now * 0.002 + i) * 5;
        const sy = 15.6 * TILE - ((now * 0.025 + i * 9) % 24);
        ctx.fillRect(Math.round(sx), Math.round(sy), 4, 4);
      }
    }

    if (!activeModal) {
      const tgt = getTargetTile();
      if (tgt.tx >= 0 && tgt.ty >= 0 && tgt.tx < MAP_W && tgt.ty < MAP_H) {
        ctx.strokeStyle = "rgba(255, 244, 150, 0.85)";
        ctx.lineWidth = 2;
        ctx.strokeRect(tgt.tx * TILE + 1, tgt.ty * TILE + 1, TILE - 2, TILE - 2);
      }
    }

    const drawList = [];

    for (const o of z.objects) {
      drawList.push({ sortY: o.sortY * SCALE, draw: () => drawObject(o) });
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
    } else if (state.minute >= 16 * 60) {
      const t = Math.min(1, (state.minute - 16 * 60) / (5 * 60));
      if (state.minute < 18.5 * 60) {
        ctx.fillStyle = `rgba(255, 165, 75, ${(t * 0.22).toFixed(3)})`;
      } else {
        const nt = Math.min(1, (state.minute - 18.5 * 60) / 180);
        ctx.fillStyle = `rgba(28, 34, 88, ${(0.12 + nt * 0.28).toFixed(3)})`;
      }
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    requestAnimationFrame(tick);
  }

  updateSchedules();
  syncHud();
  requestAnimationFrame(tick);
}

main().catch((err) => {
  console.error(err);
  document.body.innerHTML = `<pre style="color:#ff8080;padding:24px">${err.stack || err}</pre>`;
});
