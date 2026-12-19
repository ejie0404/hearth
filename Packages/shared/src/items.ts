import { CROPS } from "./crops.js";

export const TIER_NAMES = ["Basic", "Bronze", "Silver", "Gold", "Platinum", "Diamond"] as const;
export const TIER_COLORS = ["#9a8f80", "#c07a3a", "#c8d0dc", "#f2c44e", "#9fe0e0", "#8ff0ff"] as const;
export const UPGRADABLE_TOOLS = ["hoe", "water", "sickle", "axe", "hammer", "rod"] as const;
export const TOOL_POWER = [1, 2, 3, 4, 6, 10] as const;
export const TILL_WORK = 2;
export const HOUSE_WELL_RESTED_TIER = 3;
export const HOUSE_WELL_RESTED_MAX_STAMINA = 125;
export const HOUSE_GRAND_ESTATE_TIER = 4;
export const HOUSE_ECHO_HARVEST_CHANCE = 0.25;

export function sickleFodderYield(sickleTier: number): number {
  return 1 + Math.floor(Math.max(0, Math.min(5, Math.floor(sickleTier || 0))) / 2);
}
export const LIVESTOCK_CAPS: Record<"barn" | "coop" | "pigpen" | "ranch", number> = {
  barn: 8,
  coop: 8,
  pigpen: 6,
  ranch: 4,
};
export const TOOL_AOE_LABELS = ["1×1", "1×2", "1×3", "3×2", "3×3", "3×4"] as const;

export function getToolTargetTiles(
  tool: string,
  tier: number,
  tx: number,
  ty: number,
  dir: "up" | "down" | "left" | "right"
): Array<{ tx: number; ty: number }> {
  if (tool !== "hoe" && tool !== "water") {
    return [{ tx, ty }];
  }
  const t = Math.max(0, Math.min(5, Math.floor(Number.isFinite(tier) ? tier : 0)));
  if (t === 0) return [{ tx, ty }];

  const [fx, fy] =
    dir === "up" ? [0, -1] : dir === "down" ? [0, 1] : dir === "left" ? [-1, 0] : [1, 0];
  const [px, py] = dir === "up" || dir === "down" ? [1, 0] : [0, 1];

  const depth = t <= 2 ? t + 1 : t - 1; // T1->2, T2->3, T3->2, T4->3, T5->4
  const lateralOffsets = t >= 3 ? [0, -1, 1] : [0];

  const out: Array<{ tx: number; ty: number }> = [];
  for (let d = 0; d < depth; d++) {
    for (const w of lateralOffsets) {
      out.push({ tx: tx + fx * d + px * w, ty: ty + fy * d + py * w });
    }
  }
  return out;
}
export const WATER_CAP = [10, 20, 30, 45, 60, 99] as const;
export const ROD_BONUS = [0, 0.05, 0.1, 0.18, 0.26, 0.35] as const;
export const PROP_HP: Record<string, number> = { branch: 2, "rock-small": 2, stump: 6, "rock-big": 6 };
export const FARM_FIELD_BOUNDS = { x0: 4, y0: 12, x1: 16, y1: 16 } as const;

export interface ToolUpgradeCost {
  needs: Record<string, number>;
  gold: number;
  wood: number;
}

export const UPGRADE_COST: Array<ToolUpgradeCost | null> = [
  null,
  { needs: { "bar-bronze": 2 }, gold: 150, wood: 2 },
  { needs: { "bar-silver": 3 }, gold: 400, wood: 3 },
  { needs: { "bar-gold": 4 }, gold: 1000, wood: 4 },
  { needs: { "bar-platinum": 5 }, gold: 2500, wood: 5 },
  { needs: { diamond: 3, "bar-platinum": 2 }, gold: 6000, wood: 5 },
];

export interface HouseTierDef {
  tier: number;
  name: string;
  w: number;
  h: number;
  gold: number;
  wood: number;
  stone: number;
  needs: Record<string, number>;
  unlocks: string;
}

export const HOUSE_TIERS: HouseTierDef[] = [
  {
    tier: 1,
    name: "Modest Cabin",
    w: 10,
    h: 9,
    gold: 0,
    wood: 0,
    stone: 0,
    needs: {},
    unlocks: "Starter cabin: simple bed, small hearth, and table.",
  },
  {
    tier: 2,
    name: "Cozy Cottage",
    w: 13,
    h: 11,
    gold: 1500,
    wood: 40,
    stone: 25,
    needs: {},
    unlocks: "Expands cabin & unlocks Home Kitchen + floral rug.",
  },
  {
    tier: 3,
    name: "Homestead House",
    w: 16,
    h: 13,
    gold: 6000,
    wood: 100,
    stone: 60,
    needs: { "bar-silver": 5 },
    unlocks: "Full homestead with stone Fireplace (+Well-Rested stamina buff) & Bookshelf.",
  },
  {
    tier: 4,
    name: "Valley Manor",
    w: 18,
    h: 14,
    gold: 20000,
    wood: 200,
    stone: 120,
    needs: { "bar-gold": 8, diamond: 2 },
    unlocks: "Grand manor & Trophy Alcove for rare Echo crops and NFT Relics.",
  },
];

export const METALS: Record<string, string> = {
  bronze: "#c07a3a",
  silver: "#c8d0dc",
  gold: "#f2c44e",
  platinum: "#9fe0e0",
};

export interface ItemDef {
  label: string;
  price: number;
  sheet: string;
  frame: string;
  place?: string;
  use?: { stamina?: number };
  gift?: number;
}

export const ITEMS: Record<string, ItemDef> = {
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
  seashell: { label: "Pearl Seashell", price: 45, sheet: "mats", frame: "flower-blue" },
  driftwood: { label: "Sea Driftwood", price: 25, sheet: "nature", frame: "branch" },
  "wild-mushroom": { label: "Mountain Morel", price: 85, sheet: "mats", frame: "truffle" },
  "sprinkler-bronze": { label: "Bronze Sprinkler", price: 150, sheet: "mats", frame: "sprinkler-bronze", place: "sprinkler" },
  "sprinkler-silver": { label: "Silver Sprinkler", price: 400, sheet: "mats", frame: "sprinkler-silver", place: "sprinkler" },
  "sprinkler-gold": { label: "Gold Sprinkler", price: 1200, sheet: "mats", frame: "sprinkler-gold", place: "sprinkler" },
  compost: { label: "Compost", price: 10, sheet: "mats", frame: "compost", place: "compost" },
  tonic: { label: "Herbal Tonic", price: 60, sheet: "mats", frame: "tonic", use: { stamina: 40 } },
  "animal-medicine": { label: "Animal Tonic", price: 150, sheet: "mats", frame: "animal-medicine" },
  "jewel-silver": { label: "Silver Ring", price: 400, sheet: "mats", frame: "jewel-silver", gift: 1 },
  "jewel-diamond": { label: "Diamond Ring", price: 1200, sheet: "mats", frame: "jewel-diamond", gift: 2 },
  "bodigizer-xl": { label: "Bodigizer XL", price: 140, sheet: "mats", frame: "bodigizer-xl", use: { stamina: 100 } },
  "grape-juice": { label: "Wild Grape Juice", price: 50, sheet: "mats", frame: "grape-juice", use: { stamina: 35 } },
  "vintage-wine": { label: "Vintage Wine", price: 120, sheet: "mats", frame: "vintage-wine", use: { stamina: 60 } },
  "apple-cider": { label: "Spiced Cider", price: 75, sheet: "mats", frame: "apple-cider", use: { stamina: 45 } },
  "country-bread": { label: "Country Bread", price: 35, sheet: "mats", frame: "country-bread", use: { stamina: 30 } },
  "honey-muffin": { label: "Honey Muffin", price: 60, sheet: "mats", frame: "honey-muffin", use: { stamina: 50 } },
  "berry-tart": { label: "Strawberry Tart", price: 110, sheet: "mats", frame: "berry-tart", use: { stamina: 90 } },
  "farm-omelette": { label: "Farm Omelette", price: 140, sheet: "mats", frame: "farm-omelette", use: { stamina: 55 } },
  "mushroom-stew": { label: "Mountain Stew", price: 185, sheet: "mats", frame: "mushroom-stew", use: { stamina: 70 } },
  "herb-baked-fish": { label: "Herb Baked Fish", price: 210, sheet: "mats", frame: "herb-baked-fish", use: { stamina: 80 } },
};

Object.keys(METALS).forEach((m, i) => {
  const name = m[0].toUpperCase() + m.slice(1);
  ITEMS[`ore-${m}`] = { label: `${name} Ore`, price: 20 * 2 ** i, sheet: "mats", frame: `ore-${m}` };
  ITEMS[`bar-${m}`] = { label: `${name} Bar`, price: 80 * 2 ** i, sheet: "mats", frame: `bar-${m}` };
});
for (const [k, c] of Object.entries(CROPS)) {
  ITEMS[k] = { label: c.name, price: c.sellPrice, sheet: "crops", frame: `${k}-3` };
}

export const SHOP_BUYABLE_ITEMS = [
  "fodder",
  "wood_bundle",
  "stone_bundle",
  "compost",
  "tonic",
  "bodigizer-xl",
  "animal-medicine",
  "grape-juice",
  "vintage-wine",
  "apple-cider",
  "country-bread",
  "honey-muffin",
  "berry-tart",
] as const;

export const SHOP_STOCK_BY_MODE: Record<string, readonly string[]> = {
  bakery: ["country-bread", "honey-muffin", "berry-tart"],
  winery: ["grape-juice", "apple-cider", "vintage-wine"],
  clinic: ["tonic", "bodigizer-xl", "animal-medicine"],
  inn: ["country-bread", "apple-cider", "berry-tart"],
};

const FORAGE_SELLABLE = new Set(["flower-pink", "flower-blue", "wild-mushroom", "seashell", "driftwood"]);
const PRODUCE_SELLABLE = new Set(["egg", "fresh-milk", "gold-milk", "truffle"]);
const COOKED_SELLABLE = new Set([
  "farm-omelette",
  "mushroom-stew",
  "herb-baked-fish",
  "country-bread",
  "honey-muffin",
  "berry-tart",
  "apple-cider",
]);

export function isItemSellableAtShop(itemId: string, shopMode: string): boolean {
  if (!itemId || itemId.startsWith("seed:")) return false;
  const def = ITEMS[itemId];
  if (!def || !(def.price > 0)) return false;
  if (shopMode === "seeds") {
    return (
      Boolean(CROPS[itemId]) ||
      FORAGE_SELLABLE.has(itemId) ||
      PRODUCE_SELLABLE.has(itemId) ||
      COOKED_SELLABLE.has(itemId)
    );
  }
  if (shopMode === "bakery" || shopMode === "inn") {
    return COOKED_SELLABLE.has(itemId);
  }
  if (shopMode === "poultry") {
    return PRODUCE_SELLABLE.has(itemId);
  }
  if (shopMode === "smithy") {
    return (
      itemId.startsWith("ore-") ||
      itemId.startsWith("bar-") ||
      itemId === "diamond" ||
      itemId === "jewel-silver" ||
      itemId === "jewel-diamond"
    );
  }
  return false;
}

export interface CookingRecipe {
  out: string;
  needs: Record<string, number>;
  stamina: number;
  desc: string;
}

export const COOKING_RECIPES: CookingRecipe[] = [
  {
    out: "farm-omelette",
    needs: { egg: 1, "fresh-milk": 1 },
    stamina: 55,
    desc: "Fluffy golden omelette whisked with fresh milk (+55 Stamina).",
  },
  {
    out: "mushroom-stew",
    needs: { "wild-mushroom": 1, potato: 1 },
    stamina: 70,
    desc: "Hearty mountain morel and potato stew (+70 Stamina).",
  },
  {
    out: "herb-baked-fish",
    needs: { "fish-small": 1, turnip: 1 },
    stamina: 80,
    desc: "Crisp pan-baked creek fish with tender turnips (+80 Stamina).",
  },
  {
    out: "country-bread",
    needs: { carrot: 1, egg: 1 },
    stamina: 30,
    desc: "Warm rustic loaf baked with sweet carrots (+30 Stamina).",
  },
  {
    out: "honey-muffin",
    needs: { corn: 1, egg: 1 },
    stamina: 50,
    desc: "Sweet golden cornmeal muffin (+50 Stamina).",
  },
  {
    out: "berry-tart",
    needs: { strawberry: 2, egg: 1 },
    stamina: 90,
    desc: "Glazed strawberry tart on crisp pastry (+90 Stamina).",
  },
  {
    out: "apple-cider",
    needs: { radish: 2, "flower-pink": 1 },
    stamina: 45,
    desc: "Spiced valley brew infused with blossoms (+45 Stamina).",
  },
];

export interface CraftRecipe {
  out: string;
  label?: string;
  key?: boolean;
  needs: Record<string, number>;
  res: Record<string, number>;
  desc: string;
}

export const CRAFTS: CraftRecipe[] = [
  { out: "sprinkler-bronze", needs: { "bar-bronze": 1 }, res: { stone: 2, wood: 1 }, desc: "Waters the 4 tiles beside it in 6h windows." },
  { out: "sprinkler-silver", needs: { "bar-silver": 1, "bar-bronze": 1 }, res: { stone: 3, wood: 1 }, desc: "Waters all 8 tiles around it in 6h windows." },
  { out: "sprinkler-gold", needs: { "bar-gold": 2, diamond: 1 }, res: { stone: 5, wood: 2 }, desc: "Waters the 5×5 patch around it in 6h windows." },
  { out: "compost", needs: {}, res: { fodder: 3 }, desc: "Hold it and press E on tilled soil: crops grow 33% faster." },
  { out: "tonic", needs: { "flower-pink": 1, "flower-blue": 1 }, res: {}, desc: "Drink it from your bag for +40 Stamina." },
  { out: "lantern", label: "Miner's Lantern", key: true, needs: { "bar-bronze": 2 }, res: { wood: 2 }, desc: "Lights up far more of the Old Mine. Crafted once." },
  { out: "jewel-silver", needs: { "bar-silver": 2 }, res: {}, desc: "Every villager loves it as a gift." },
  { out: "jewel-diamond", needs: { "bar-gold": 1, diamond: 1 }, res: {}, desc: "Loved by everyone, and worth double hearts." },
];

export const SMELT = Object.keys(METALS).map((m) => ({
  out: `bar-${m}`,
  needs: { [`ore-${m}`]: 3 },
  gold: 0,
  wood: 1,
}));

export const SPRINKLER_REACH: Record<string, [number, "cross" | "square"]> = {
  "sprinkler-bronze": [1, "cross"],
  "sprinkler-silver": [1, "square"],
  "sprinkler-gold": [2, "square"],
};

export function sprinklerTiles(id: string, tx: number, ty: number): Array<[number, number]> {
  const spec = SPRINKLER_REACH[id];
  if (!spec) return [];
  const [r, shape] = spec;
  const out: Array<[number, number]> = [];
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if ((dx || dy) && !(shape === "cross" && dx && dy)) out.push([tx + dx, ty + dy]);
    }
  }
  return out;
}

export const STACK_MAX = 10;
export const BAG_TIERS = [
  { name: "Pouch", slots: 12, price: 0 },
  { name: "Satchel", slots: 18, price: 800 },
  { name: "Rucksack", slots: 24, price: 2500 },
  { name: "Traveler's Pack", slots: 32, price: 7000 },
  { name: "Expedition Pack", slots: 42, price: 18000 },
  { name: "Bottomless Bag", slots: 56, price: 45000 },
] as const;

export interface BagSlot {
  id: string;
  qty: number;
}

export interface BagState {
  tier: number;
  slots: BagSlot[];
}

export function bagSize(bag: BagState): number {
  return BAG_TIERS[bag.tier]?.slots ?? 12;
}

export function bagCount(bag: BagState, id: string): number {
  return bag.slots.reduce((n, s) => n + (s.id === id ? s.qty : 0), 0);
}

export function bagRoom(bag: BagState, id: string): number {
  let room = (bagSize(bag) - bag.slots.length) * STACK_MAX;
  for (const s of bag.slots) if (s.id === id) room += STACK_MAX - s.qty;
  return Math.max(0, room);
}

export function bagAdd(bag: BagState, id: string, n = 1): number {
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

export function bagRemove(bag: BagState, id: string, n = 1): boolean {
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

export function bagHas(bag: BagState, needs: Record<string, number>): boolean {
  return Object.entries(needs).every(([id, n]) => bagCount(bag, id) >= n);
}

export function craftReady(bag: BagState, counters: Record<string, number>, recipe: CraftRecipe): boolean {
  return bagHas(bag, recipe.needs) && Object.entries(recipe.res).every(([k, n]) => (counters[k] || 0) >= n);
}

export const MINE_MAX_FLOOR = 30;
export const MINE_CHECKPOINT_FLOORS = [5, 10, 15, 20, 25] as const;
export const MINE_ELEVATOR_FLOORS = [1, 5, 10, 15, 20, 25] as const;

export function isMineCheckpointFloor(floor: number): boolean {
  return (MINE_CHECKPOINT_FLOORS as readonly number[]).includes(Math.floor(floor));
}

export function isMineElevatorFloor(floor: number): boolean {
  return (MINE_ELEVATOR_FLOORS as readonly number[]).includes(Math.floor(floor));
}

export function mineUnlockedCheckpoints(deepestFloor: number): number[] {
  const deepest = Math.max(1, Math.min(MINE_MAX_FLOOR, Math.floor(deepestFloor || 1)));
  return [1, ...MINE_CHECKPOINT_FLOORS.filter((f) => deepest >= f)];
}

export function mineNextCheckpoint(deepestFloor: number): number | null {
  const deepest = Math.max(1, Math.min(MINE_MAX_FLOOR, Math.floor(deepestFloor || 1)));
  return MINE_CHECKPOINT_FLOORS.find((f) => f > deepest) ?? null;
}

export const MINE_ROCK_HP: Record<string, number> = {
  stone: 3,
  "ore-bronze": 4,
  "ore-silver": 6,
  "ore-gold": 9,
  "ore-platinum": 14,
  diamond: 20,
};

export type MineNodeVariant = "rock" | "dense" | "crystal";

export interface MineDepthInfo {
  floor: number;
  maxFloor: number;
  depthMeters: number;
  tier: 1 | 2 | 3 | 4;
  label: string;
  rockLabel: string;
}

export function mineDepthInfo(floor: number): MineDepthInfo {
  const f = Math.max(1, Math.min(MINE_MAX_FLOOR, Math.floor(floor || 1)));
  if (f <= 7) {
    return { floor: f, maxFloor: MINE_MAX_FLOOR, depthMeters: f * 15, tier: 1, label: "Upper Cavern", rockLabel: "Limestone" };
  }
  if (f <= 14) {
    return { floor: f, maxFloor: MINE_MAX_FLOOR, depthMeters: f * 15, tier: 2, label: "Middle Depths", rockLabel: "Dense Granite" };
  }
  if (f <= 22) {
    return { floor: f, maxFloor: MINE_MAX_FLOOR, depthMeters: f * 15, tier: 3, label: "Deep Ironstone", rockLabel: "Hard Basalt" };
  }
  return { floor: f, maxFloor: MINE_MAX_FLOOR, depthMeters: f * 15, tier: 4, label: "Crystal Core", rockLabel: "Obsidian Crust" };
}

/**
 * Rock durability scales clearly across upper (B1-B7), middle (B8-B17), and deep (B18-B30) levels
 * so deeper rocks require substantially more hits and reward upgrading the Hammer.
 */
export function mineRockHp(floor: number, variant: MineNodeVariant = "rock"): number {
  const f = Math.max(1, Math.min(MINE_MAX_FLOOR, Math.floor(floor || 1)));
  let base: number;
  if (f <= 4) base = 3;
  else if (f <= 7) base = 4;
  else if (f <= 11) base = 6;
  else if (f <= 14) base = 8;
  else if (f <= 19) base = 11;
  else if (f <= 24) base = 13;
  else base = 16;

  if (variant === "dense") return base + (f >= 15 ? 4 : 2);
  if (variant === "crystal") return base + (f >= 15 ? 6 : 3);
  return base;
}

export function mineSwingStaminaCost(floor: number, hammerTier: number, variant: MineNodeVariant = "rock"): number {
  return Math.max(
    1,
    Math.min(8, Math.ceil(mineRockHp(floor, variant) / (TOOL_POWER[Math.max(0, Math.min(TOOL_POWER.length - 1, hammerTier))] || 1)))
  );
}

export function mineStoneYield(floor: number): number {
  return floor >= 15 ? 2 : 1;
}

// Scarce ore progression: every rock always gives Stone; ores are low-% bonus finds
// and ultra-rare gems (Platinum / Diamond) remain truly scarce even on deep floors.
export const MINE_TABLES: Array<[number, Record<string, number>]> = [
  [1, { stone: 84, "ore-bronze": 13, "ore-silver": 3 }],
  [5, { stone: 80, "ore-bronze": 10, "ore-silver": 8, "ore-gold": 2 }],
  [10, { stone: 78, "ore-bronze": 6, "ore-silver": 9, "ore-gold": 5.5, "ore-platinum": 1.5 }],
  [15, { stone: 76, "ore-silver": 8, "ore-gold": 9, "ore-platinum": 5.5, diamond: 1.5 }],
  [20, { stone: 74, "ore-silver": 5, "ore-gold": 9, "ore-platinum": 9, diamond: 3 }],
  [25, { stone: 70, "ore-silver": 4, "ore-gold": 10, "ore-platinum": 11, diamond: 5 }],
  [30, { stone: 65, "ore-gold": 11, "ore-platinum": 15, diamond: 9 }],
];

function pickWeighted(table: Record<string, number>, roll: number, fallback: string): string {
  const total = Object.values(table).reduce((a, b) => a + b, 0);
  let r = roll * total;
  for (const [id, w] of Object.entries(table)) {
    r -= w;
    if (r < 0) return id;
  }
  return fallback;
}

export function mineDrop(floor: number, roll: number): string {
  return pickWeighted(MINE_TABLES.filter(([min]) => floor >= min).pop()![1], roll, "stone");
}

export function rollMineBreakDrops(
  floor: number,
  roll: number,
  variant: MineNodeVariant = "rock"
): { stoneQty: number; bonusItemId: string | null } {
  const f = Math.max(1, Math.min(MINE_MAX_FLOOR, Math.floor(floor || 1)));
  const clampedRoll = Math.max(0, Math.min(0.999999, roll));
  const boostedRoll =
    variant === "crystal"
      ? Math.min(0.999999, clampedRoll + 0.28)
      : variant === "dense"
      ? Math.min(0.999999, clampedRoll + 0.14)
      : clampedRoll;
  const picked = mineDrop(f, boostedRoll);
  return {
    stoneQty: mineStoneYield(f) + (variant === "crystal" ? 1 : 0),
    bonusItemId: picked === "stone" ? null : picked,
  };
}

// Fishing. Online, the server owns all of this: it picks the bite time on a cast, only rolls a catch for a
// reel inside the bite window (crypto RNG), and caps catches per UTC day so the endpoint can't be farmed.
export const FISH_TABLE: Record<string, number> = { "fish-small": 40, "fish-trout": 28, "fish-bream": 24, "fish-gold": 8 };
export const FISH_BITE_DELAY_MS: [number, number] = [1300, 2800]; // cast → bite, includes the cast swing
export const FISH_BITE_WINDOW_MS = 1450; // how long the "!" shows before the fish gets away
export const FISH_DAILY_CATCH_CAP = 30; // ≈ one full stamina bar of casts (100 / 3)

export function fishCatch(roll: number): string {
  return pickWeighted(FISH_TABLE, roll, "fish-small");
}
