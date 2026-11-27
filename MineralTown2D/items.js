/* Hearthroot items, bag, tool tiers, mine ores and forge recipes: data plus small pure helpers.
   Crops are added to ITEMS by game.js from its CROPS table. */

// --- Tool tiers ---
const TIER_NAMES = ["Basic", "Bronze", "Silver", "Gold", "Platinum", "Diamond"];
const TIER_COLORS = ["#9a8f80", "#c07a3a", "#c8d0dc", "#f2c44e", "#9fe0e0", "#8ff0ff"];
const UPGRADABLE_TOOLS = ["hoe", "water", "axe", "hammer", "rod"];
const TOOL_POWER = [1, 2, 3, 4, 6, 10]; // work done per swing of hoe / axe / hammer
const TILL_WORK = 5; // a Basic hoe needs 5 swings to till one tile
const WATER_CAP = [10, 20, 30, 45, 60, 99];
const ROD_BONUS = [0, 0.05, 0.1, 0.18, 0.26, 0.35];
const PROP_HP = { branch: 2, "rock-small": 2, stump: 6, "rock-big": 6 };

// Upgrading a tool to tier t (1–5) at Bram's forge. Diamond is a gem, so it has no bar.
const UPGRADE_COST = [
  null,
  { needs: { "bar-bronze": 2 }, gold: 150, wood: 2 },
  { needs: { "bar-silver": 3 }, gold: 400, wood: 3 },
  { needs: { "bar-gold": 4 }, gold: 1000, wood: 4 },
  { needs: { "bar-platinum": 5 }, gold: 2500, wood: 5 },
  { needs: { diamond: 3, "bar-platinum": 2 }, gold: 6000, wood: 5 },
];

// --- Items ---
const METALS = { bronze: "#c07a3a", silver: "#c8d0dc", gold: "#f2c44e", platinum: "#9fe0e0" };
const ITEMS = {
  "flower-pink": { label: "Spring Cosmos", price: 35, sheet: "nature", frame: "flower-pink" },
  "flower-blue": { label: "Moondrop Flower", price: 35, sheet: "nature", frame: "flower-blue" },
  "fish-small": { label: "Creek Fish", price: 50, sheet: "tools", frame: "item-fish-small" },
  "fish-trout": { label: "Brindle Trout", price: 120, sheet: "tools", frame: "item-fish-small" },
  "fish-bream": { label: "Sea Bream", price: 180, sheet: "tools", frame: "item-fish-small" },
  "fish-gold": { label: "Golden Carp", price: 250, sheet: "tools", frame: "item-fish-gold" },
  egg: { label: "Farm Egg", price: 50, sheet: "tools", frame: "item-egg" },
  "fresh-milk": { label: "Fresh Milk", price: 100, sheet: "tools", frame: "item-milk" },
  "gold-milk": { label: "Gold Milk", price: 150, sheet: "tools", frame: "item-milk" },
  truffle: { label: "Forest Truffle", price: 260, sheet: "mats", frame: "truffle" },
  diamond: { label: "Diamond", price: 500, sheet: "mats", frame: "diamond" },
};
Object.entries(METALS).forEach(([m, _], i) => {
  const name = m[0].toUpperCase() + m.slice(1);
  ITEMS[`ore-${m}`] = { label: `${name} Ore`, price: 20 * 2 ** i, sheet: "mats", frame: `ore-${m}` };
  ITEMS[`bar-${m}`] = { label: `${name} Bar`, price: 80 * 2 ** i, sheet: "mats", frame: `bar-${m}` };
});

// Workbench goods. place = put down on the field while holding it; use = consume from the bag; gift = heart multiplier.
Object.assign(ITEMS, {
  "sprinkler-bronze": { label: "Bronze Sprinkler", price: 150, sheet: "mats", frame: "sprinkler-bronze", place: "sprinkler" },
  "sprinkler-silver": { label: "Silver Sprinkler", price: 400, sheet: "mats", frame: "sprinkler-silver", place: "sprinkler" },
  "sprinkler-gold": { label: "Gold Sprinkler", price: 1200, sheet: "mats", frame: "sprinkler-gold", place: "sprinkler" },
  compost: { label: "Compost", price: 10, sheet: "mats", frame: "compost", place: "compost" },
  tonic: { label: "Herbal Tonic", price: 60, sheet: "mats", frame: "tonic", use: { stamina: 40 } },
  "jewel-silver": { label: "Silver Ring", price: 400, sheet: "mats", frame: "jewel-silver", gift: 1 },
  "jewel-diamond": { label: "Diamond Ring", price: 1200, sheet: "mats", frame: "jewel-diamond", gift: 2 },
  "bodigizer-xl": { label: "Bodigizer XL", price: 140, sheet: "mats", frame: "bodigizer-xl", use: { stamina: 100 } },
  "grape-juice": { label: "Wild Grape Juice", price: 50, sheet: "mats", frame: "grape-juice", use: { stamina: 35 } },
  "vintage-wine": { label: "Vintage Wine", price: 120, sheet: "mats", frame: "vintage-wine", use: { stamina: 60 } },
  "apple-cider": { label: "Spiced Cider", price: 75, sheet: "mats", frame: "apple-cider", use: { stamina: 45 } },
  "country-bread": { label: "Country Bread", price: 35, sheet: "mats", frame: "country-bread", use: { stamina: 30 } },
  "honey-muffin": { label: "Honey Muffin", price: 60, sheet: "mats", frame: "honey-muffin", use: { stamina: 50 } },
  "berry-tart": { label: "Strawberry Tart", price: 110, sheet: "mats", frame: "berry-tart", use: { stamina: 90 } },
});

// Workbench recipes (on the farm, next to the Shipping Bin). needs = bag items; res = wood/stone/fodder counters.
// key recipes make a one-time upgrade (state[out] = true) instead of an item.
const CRAFTS = [
  { out: "sprinkler-bronze", needs: { "bar-bronze": 1 }, res: { stone: 2, wood: 1 }, desc: "Waters the 4 tiles beside it every morning." },
  { out: "sprinkler-silver", needs: { "bar-silver": 1, "bar-bronze": 1 }, res: { stone: 3, wood: 1 }, desc: "Waters all 8 tiles around it every morning." },
  { out: "sprinkler-gold", needs: { "bar-gold": 2, diamond: 1 }, res: { stone: 5, wood: 2 }, desc: "Waters the 5×5 patch around it every morning." },
  { out: "compost", needs: {}, res: { fodder: 3 }, desc: "Hold it and press E on tilled soil: crops there grow 50% faster." },
  { out: "tonic", needs: { "flower-pink": 1, "flower-blue": 1 }, res: {}, desc: "Drink it from your bag for +40 Stamina." },
  { out: "lantern", label: "Miner's Lantern", key: true, needs: { "bar-bronze": 2 }, res: { wood: 2 }, desc: "Lights up far more of the Old Mine. Crafted once." },
  { out: "jewel-silver", needs: { "bar-silver": 2 }, res: {}, desc: "Every villager loves it as a gift." },
  { out: "jewel-diamond", needs: { "bar-gold": 1, diamond: 1 }, res: {}, desc: "Loved by everyone, and worth double hearts." },
];
function craftReady(bag, counters, recipe) {
  return bagHas(bag, recipe.needs) && Object.entries(recipe.res).every(([k, n]) => (counters[k] || 0) >= n);
}

// Tiles a sprinkler waters: Bronze = the 4 beside it, Silver = all 8 around, Gold = 5×5.
const SPRINKLER_REACH = { "sprinkler-bronze": [1, "cross"], "sprinkler-silver": [1, "square"], "sprinkler-gold": [2, "square"] };
function sprinklerTiles(id, tx, ty) {
  const [r, shape] = SPRINKLER_REACH[id];
  const out = [];
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if ((dx || dy) && !(shape === "cross" && dx && dy)) out.push([tx + dx, ty + dy]);
    }
  }
  return out;
}

// Smelting at the forge: 3 ore + 1 wood → 1 bar
const SMELT = Object.keys(METALS).map((m) => ({ out: `bar-${m}`, needs: { [`ore-${m}`]: 3 }, gold: 0, wood: 1 }));

// --- Bag: { tier, slots: [{ id, qty }] }. Each upgrade costs a lot more than the last. ---
const STACK_MAX = 10;
const BAG_TIERS = [
  { name: "Pouch", slots: 4, price: 0 },
  { name: "Satchel", slots: 8, price: 800 },
  { name: "Rucksack", slots: 12, price: 2500 },
  { name: "Traveler's Pack", slots: 18, price: 7000 },
  { name: "Expedition Pack", slots: 24, price: 18000 },
  { name: "Bottomless Bag", slots: 32, price: 45000 },
];

function bagSize(bag) {
  return BAG_TIERS[bag.tier].slots;
}
function bagCount(bag, id) {
  return bag.slots.reduce((n, s) => n + (s.id === id ? s.qty : 0), 0);
}
function bagRoom(bag, id) {
  let room = (bagSize(bag) - bag.slots.length) * STACK_MAX;
  for (const s of bag.slots) if (s.id === id) room += STACK_MAX - s.qty;
  return room;
}
// Adds up to n; returns how many did not fit.
function bagAdd(bag, id, n = 1) {
  for (const s of bag.slots) {
    if (n > 0 && s.id === id && s.qty < STACK_MAX) {
      const k = Math.min(n, STACK_MAX - s.qty);
      s.qty += k;
      n -= k;
    }
  }
  while (n > 0 && bag.slots.length < bagSize(bag)) {
    const k = Math.min(n, STACK_MAX);
    bag.slots.push({ id, qty: k });
    n -= k;
  }
  return n;
}
// Removes exactly n or nothing.
function bagRemove(bag, id, n = 1) {
  if (bagCount(bag, id) < n) return false;
  for (let i = bag.slots.length - 1; i >= 0 && n > 0; i--) {
    const s = bag.slots[i];
    if (s.id !== id) continue;
    const k = Math.min(n, s.qty);
    s.qty -= k;
    n -= k;
    if (!s.qty) bag.slots.splice(i, 1);
  }
  return true;
}
function bagHas(bag, needs) {
  return Object.entries(needs).every(([id, n]) => bagCount(bag, id) >= n);
}

// --- Old Mine: what a rock holds, by floor depth ---
const MINE_ROCK_HP = { stone: 3, "ore-bronze": 4, "ore-silver": 6, "ore-gold": 9, "ore-platinum": 14, diamond: 20 };
const MINE_TABLES = [
  [1, { stone: 55, "ore-bronze": 40, "ore-silver": 5 }],
  [5, { stone: 45, "ore-bronze": 30, "ore-silver": 22, "ore-gold": 3 }],
  [10, { stone: 40, "ore-bronze": 15, "ore-silver": 25, "ore-gold": 18, "ore-platinum": 2 }],
  [15, { stone: 35, "ore-silver": 20, "ore-gold": 25, "ore-platinum": 17, diamond: 3 }],
  [20, { stone: 30, "ore-silver": 10, "ore-gold": 25, "ore-platinum": 25, diamond: 10 }],
];
// roll in [0, 1) → "stone" or an ore/gem id
function mineDrop(floor, roll) {
  const table = MINE_TABLES.filter(([min]) => floor >= min).pop()[1];
  const total = Object.values(table).reduce((a, b) => a + b, 0);
  let r = roll * total;
  for (const [id, w] of Object.entries(table)) {
    r -= w;
    if (r < 0) return id;
  }
  return "stone";
}

if (typeof module !== "undefined") {
  module.exports = {
    TIER_NAMES, UPGRADABLE_TOOLS, TOOL_POWER, TILL_WORK, WATER_CAP, UPGRADE_COST, ITEMS, SMELT, STACK_MAX, BAG_TIERS,
    MINE_ROCK_HP, bagSize, bagCount, bagRoom, bagAdd, bagRemove, bagHas, mineDrop, CRAFTS, craftReady, sprinklerTiles,
  };
}
