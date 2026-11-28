import {
  BAG_TIERS,
  CRAFTS,
  CROPS,
  FISH_BITE_DELAY_MS,
  FISH_BITE_WINDOW_MS,
  HOUSE_TIERS,
  ITEMS,
  SEED_ORDER,
  SEASON_NAMES,
  TIER_NAMES,
  UPGRADE_COST,
  WATER_CAP,
  WEEKDAYS,
  fishCatch,
  COMBO_LEAD_IN_MS,
  COMBO_STEP_GAP_MS,
  comboPress,
  comboSteps,
  bagAdd,
  bagCount,
  bagRemove,
  bagSize,
  cosmeticMinuteOfDay,
  createCropState,
  advanceCrop,
  formatCountdown,
  isRainActive,
  mineDrop,
  weeklyState,
  type BagSlot,
  type BagState,
  type BalancesDTO,
  type CropRuntime,
  type WorldClockDTO,
} from "@hearthroot/shared";
import {
  getLegacy,
  type LegacyCharacter,
  type LegacyInteriorZone,
} from "../legacy/globals.js";
import { api, type AuthSession, loadStoredSession, saveStoredSession } from "../net/apiClient.js";
import {
  buildMatsSheet,
  getVillagerGbaSheet,
  type SheetFrame,
} from "./gbaCharacterSprites.js";
import { applyHouseTierToInteriors, drawHouseTierExterior } from "./houseTiers.js";
import { drawInteriorAmbience } from "./interiorEnhancer.js";
import { drawFarmerTool, drawFishingLine, drawWaterDroplets, farmerFishingPose, farmerToolPose } from "./toolHolding.js";
import { drawReelPanel, type ComboView } from "./reelPanel.js";
import { createWildAnimals, drawWildAnimal, updateWildAnimals, type WildAnimal } from "./wildlife.js";
import {
  drawSmartLampHalos,
  drawZoneTerrainExtras,
  enhanceWorldZones,
  type WorldObject,
  type WorldZone,
} from "./worldEnhancer.js";

function hash2(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

const SCALE = 2;
const TILE = 16;
const TILE_REN = TILE * SCALE; // 32px classic GBA Harvest Moon tile size
const SAVE_KEY = "hearthroot_save_v2";

export type ToolKey = "hoe" | "water" | "sickle" | "axe" | "pick" | "rod" | "seed";

export interface DialogueChoice {
  label: string;
  onSelect: () => void;
}

export interface DialogueSession {
  npcId: string | null;
  npcName: string;
  speaker: "npc" | "player" | "narrator";
  lines: string[];
  index: number;
  hearts: number;
  maxHearts: number;
  choices?: DialogueChoice[];
}

export interface ToastMessage {
  id: number;
  text: string;
  kind: "info" | "good" | "warn";
}

export type ActiveModal =
  | null
  | "settings"
  | "bag"
  | "friends"
  | "shop"
  | "charcreator"
  | "sleep"
  | "market"
  | "rentals"
  | "wallet";

export interface ShopContext {
  npcId: string;
  npcName: string;
  shopMode: string;
}

export interface FarmAnimal {
  id: string;
  kind: "cow" | "chicken";
  zone: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: "left" | "right";
  petted: boolean;
  produceReady: boolean;
  timer: number;
}

export interface HudSnapshot {
  ready: boolean;
  zoneId: string;
  zoneName: string;
  isInterior: boolean;
  isIndoorPaused: boolean;
  houseTier: number;
  houseName: string;
  seasonIndex: number;
  seasonName: string;
  year: number;
  weekdayName: string;
  seasonCountdown: string;
  inGraceWindow: boolean;
  weather: string;
  cosmeticMin: number;
  timeText: string;
  isNight: boolean;
  stamina: number;
  maxStamina: number;
  water: number;
  waterCap: number;
  gold: number;
  hearthAvailable: string;
  wood: number;
  stone: number;
  fodder: number;
  activeTool: ToolKey;
  selectedSeed: string;
  bagSlots: BagSlot[];
  bagCap: number;
  bagTier: number;
  tools: Record<string, number>;
  hearts: Record<string, number>;
  talkedToday: Record<string, number>;
  playerName: string;
  gender: "female" | "male";
  outfitIdx: number;
  muted: boolean;
  showTouchControls: boolean;
  session: AuthSession | null;
  activeModal: ActiveModal;
  shopContext: ShopContext | null;
  dialogue: DialogueSession | null;
  interactHint: string | null;
  mineFloor: number;
  toasts: ToastMessage[];
  needsCharCreator: boolean;
}

interface PlotData {
  tilled: boolean;
  wateredUntilMs: number;
  crop: CropRuntime | null;
}

interface PlacedNpc {
  char: LegacyCharacter;
  x: number;
  y: number;
  dir: string;
  moving: boolean;
  patrolMin?: number;
  patrolMax?: number;
  patrolDir: number;
}

interface MineRock {
  tx: number;
  ty: number;
  hp: number;
  kind: "rock" | "ore";
}

interface CatalogFrame {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface CatalogSheet {
  file: string;
  frames: Record<string, CatalogFrame>;
}

export class GameRuntime {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private rafId = 0;
  private lastTickMs = 0;
  private listeners = new Set<() => void>();
  private snapshotCache: HudSnapshot | null = null;

  private ready = false;
  private zones: Record<string, WorldZone> = {};
  private interiors: Record<string, LegacyInteriorZone> = {};
  private images = new Map<string, HTMLImageElement>();
  private catalogSheets: Record<string, CatalogSheet> = {};

  private zoneId = "farm";
  private px = 116;
  private py = 148;
  private pdir: "down" | "up" | "left" | "right" = "down";
  private pwalkPhase = 0;
  private pswingTimer = 0;
  private pswingMax = 0.22;
  private pwaterTarget: { x: number; y: number } | null = null; // centre of the tile being watered (world px)
  // Wall-clock deadlines (performance.now ms), not frame time: the loop caps dt, and online the server's clock decides.
  // biteAt is Infinity while the cast request is in flight. online: the server owns bite time and catch; reeling: reel in flight.
  // Hooking a bite rolls the fish ("hooking" while the server does it), then `combo` is the timing minigame that
  // lands it (shared rules in @hearthroot/shared fishing.ts): rarer fish get faster sweeps and smaller zones.
  private pfishing: {
    wx: number;
    wy: number;
    phase: "wait" | "bite" | "hooking" | "combo";
    biteAt: number;
    goneAt: number;
    online: boolean;
    reeling: boolean;
    combo: ComboView | null;
  } | null = null;

  private playerName = "Farmer";
  private gender: "female" | "male" = "female";
  private outfitIdx = 0;
  private needsCharCreator = true;

  private houseTier = 1;
  private stamina = 100;
  private maxStamina = 100;
  private water: number = WATER_CAP[0];
  private gold = 500;
  private hearthAvailable = "0";
  private wood = 14;
  private stone = 10;
  private fodder = 6;
  private bag: BagState = {
    tier: 0,
    slots: [
      { id: "seed:turnip", qty: 6 },
      { id: "seed:potato", qty: 2 },
    ],
  };
  private tools: Record<string, number> = { hoe: 0, water: 0, sickle: 0, axe: 0, hammer: 0, rod: 0 };
  private activeTool: ToolKey = "hoe";
  private selectedSeed = "turnip";

  private plots: Record<string, PlotData> = {};
  private hearts: Record<string, number> = {};
  private talkedToday: Record<string, number> = {};
  private farmAnimals: FarmAnimal[] = [
    { id: "cow_1", kind: "cow", zone: "farm", x: 430, y: 158, vx: 0, vy: 0, dir: "right", petted: false, produceReady: true, timer: 1.4 },
    { id: "chk_1", kind: "chicken", zone: "farm", x: 540, y: 154, vx: 0, vy: 0, dir: "left", petted: false, produceReady: true, timer: 0.9 },
    { id: "chk_2", kind: "chicken", zone: "farm", x: 562, y: 166, vx: 0, vy: 0, dir: "right", petted: false, produceReady: false, timer: 1.8 },
  ];
  private wildAnimals: WildAnimal[] = createWildAnimals();

  private mineFloor = 1;
  private mineRocks: MineRock[] = [];
  private mineLadder: { tx: number; ty: number } | null = null;
  private mineExitTiles = { x0: 11, y0: 2, x1: 13, y1: 3 };

  private serverClockOffsetMs = 0;
  private cosmeticShiftMs = 0;
  private indoorEnterRealMs: number | null = null;
  private pausedCosmeticMin = 9 * 60;

  private keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private muted = false;
  private showTouchControls =
    typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0);
  private activeModal: ActiveModal = null;
  private shopContext: ShopContext | null = null;
  private dialogue: DialogueSession | null = null;
  private session: AuthSession | null = loadStoredSession();
  private ws: WebSocket | null = null;
  private toasts: ToastMessage[] = [];
  private nextToastId = 1;
  private audioCtx: AudioContext | null = null;
  private activeNpcs: PlacedNpc[] = [];
  private lastNpcHour = -1;
  private lastZoneTransitionAt = 0;

  async init(): Promise<void> {
    if (this.ready) return;
    this.loadLocalSave();
    await Promise.all([this.loadWorldAndAssets(), this.syncWorldClock()]);
    this.setupHouseAndEnhancements();
    this.rebuildActiveNpcs();
    if (this.session) {
      await this.syncFromServer();
    }
    this.connectWs();
    this.bindWindowEvents();
    this.ready = true;
    this.lastTickMs = performance.now();
    this.emit();
    this.loop(this.lastTickMs);
  }

  destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("resize", this.onResize);
    this.ws?.close();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getSnapshot(): HudSnapshot {
    if (!this.snapshotCache) {
      this.snapshotCache = this.buildSnapshot();
    }
    return this.snapshotCache;
  }

  attachCanvas(canvas: HTMLCanvasElement | null): void {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.onResize();
  }

  setTouchMove(dx: number, dy: number): void {
    this.touchMove.x = dx;
    this.touchMove.y = dy;
  }

  setTouchControlsVisible(v: boolean): void {
    this.showTouchControls = v;
    this.saveLocal();
    this.emit();
  }

  setModal(modal: ActiveModal, shopCtx: ShopContext | null = null): void {
    this.activeModal = modal;
    this.shopContext = shopCtx;
    this.emit();
  }

  private startToolUse(dur: number): void {
    this.pswingTimer = dur;
    this.pswingMax = dur;
  }

  setTool(tool: ToolKey): void {
    this.activeTool = tool;
    this.pfishing = null;
    this.playTone(520, 0.04, "triangle");
    this.emit();
  }

  selectSeed(seedKey: string): void {
    this.selectedSeed = seedKey;
    this.activeTool = "seed";
    this.pfishing = null;
    this.emit();
  }

  setAppearance(name: string, gender: "female" | "male", outfitIdx: number, finishCreator = false): void {
    this.playerName = name.trim() || "Farmer";
    this.gender = gender;
    this.outfitIdx = outfitIdx % 3;
    if (finishCreator) this.needsCharCreator = false;
    this.saveLocal();
    this.emit();
  }

  toggleMute(): void {
    this.muted = !this.muted;
    this.saveLocal();
    this.emit();
  }

  resetLocalSave(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {}
    this.zoneId = "farm";
    this.px = 116;
    this.py = 148;
    this.houseTier = 1;
    this.stamina = 100;
    this.water = WATER_CAP[0];
    this.gold = 500;
    this.wood = 14;
    this.stone = 10;
    this.fodder = 6;
    this.bag = {
      tier: 0,
      slots: [
        { id: "seed:turnip", qty: 6 },
        { id: "seed:potato", qty: 2 },
      ],
    };
    this.tools = { hoe: 0, water: 0, sickle: 0, axe: 0, hammer: 0, rod: 0 };
    this.plots = {};
    this.hearts = {};
    this.setupHouseAndEnhancements();
    this.rebuildActiveNpcs();
    this.activeModal = null;
    this.toast("Started a fresh Wickstead Hollow homestead (Tier 1 Cabin).", "info");
    this.saveLocal();
    this.emit();
  }

  setSession(session: AuthSession | null): void {
    this.session = session;
    saveStoredSession(session);
    if (session) {
      void this.syncFromServer();
    } else {
      this.hearthAvailable = "0";
      this.emit();
    }
  }

  updateBalancesFromServer(bal: BalancesDTO): void {
    this.gold = bal.coins;
    this.hearthAvailable = bal.hearthAvailable;
    this.emit();
  }

  async syncFromServer(): Promise<void> {
    if (!this.session) return;
    try {
      let farmId = this.session.farmId;
      if (!farmId) {
        const list = await api.listFarms(this.session.token);
        farmId = list.owned.find((f) => f.land_nft_mint === null)?.id || list.owned[0]?.id;
        if (farmId) {
          this.session = { ...this.session, farmId };
          saveStoredSession(this.session);
        }
      }
      if (farmId) {
        const snap = await api.getFarm(this.session.token, farmId);
        this.gold = snap.balances.coins;
        this.hearthAvailable = snap.balances.hearthAvailable;
        if (snap.farm.house_tier && snap.farm.house_tier !== this.houseTier) {
          this.houseTier = snap.farm.house_tier;
          applyHouseTierToInteriors(this.interiors, this.zones.farm, this.houseTier);
        }
        this.wood = Math.max(this.wood, snap.farm.wood);
        this.stone = Math.max(this.stone, snap.farm.stone);
      } else {
        const bal = await api.getBalances(this.session.token);
        this.gold = bal.coins;
        this.hearthAvailable = bal.hearthAvailable;
      }
    } catch {
      // Offline local fallback
    }
    this.emit();
  }

  advanceDialogue(): void {
    if (!this.dialogue) return;
    if (this.dialogue.index + 1 < this.dialogue.lines.length) {
      this.dialogue = { ...this.dialogue, index: this.dialogue.index + 1 };
      this.playTone(620, 0.03, "sine");
      this.emit();
      return;
    }
    if (this.dialogue.choices && this.dialogue.choices.length > 0) return;
    this.dialogue = null;
    this.emit();
  }

  closeDialogue(): void {
    this.dialogue = null;
    this.emit();
  }

  chooseDialogue(idx: number): void {
    if (!this.dialogue?.choices?.[idx]) return;
    const fn = this.dialogue.choices[idx].onSelect;
    this.dialogue = null;
    fn();
    this.emit();
  }

  buySeed(seedKey: string): void {
    const crop = CROPS[seedKey];
    if (!crop) return;
    if (this.gold < crop.seedPrice) {
      this.toast(`Need ${crop.seedPrice} G for ${crop.name} Seeds.`, "warn");
      return;
    }
    if (bagAdd(this.bag, `seed:${seedKey}`, 1) > 0) {
      this.toast("Your Bag is full! Sell crops or upgrade your bag.", "warn");
      return;
    }
    this.gold -= crop.seedPrice;
    this.selectedSeed = seedKey;
    this.playTone(740, 0.06, "triangle");
    this.toast(`Bought ${crop.name} Seeds (-${crop.seedPrice} G).`, "good");
    this.saveLocal();
    this.emit();
  }

  buyItem(itemId: string): void {
    if (itemId === "fodder") {
      if (this.gold < 40) {
        this.toast("Need 40 G for Animal Fodder.", "warn");
        return;
      }
      this.gold -= 40;
      this.fodder += 3;
      this.toast("Bought 3x Fodder for barn/coop animals!", "good");
      this.playTone(720, 0.06, "triangle");
      this.saveLocal();
      this.emit();
      return;
    }
    const item = ITEMS[itemId];
    if (!item || !item.price) return;
    if (this.gold < item.price) {
      this.toast(`Need ${item.price} G for ${item.label}.`, "warn");
      return;
    }
    if (item.use?.stamina) {
      this.gold -= item.price;
      this.stamina = Math.min(this.maxStamina, this.stamina + item.use.stamina);
      this.toast(`Enjoyed ${item.label} (+${item.use.stamina} Stamina).`, "good");
    } else {
      if (bagAdd(this.bag, itemId, 1) > 0) {
        this.toast("Your Bag is full!", "warn");
        return;
      }
      this.gold -= item.price;
      this.toast(`Bought ${item.label} (-${item.price} G).`, "good");
    }
    this.playTone(720, 0.06, "triangle");
    this.saveLocal();
    this.emit();
  }

  buyBagUpgrade(): void {
    const next = this.bag.tier + 1;
    if (next >= BAG_TIERS.length) {
      this.toast("Bag is already at maximum capacity!", "info");
      return;
    }
    const spec = BAG_TIERS[next];
    if (this.gold < spec.price) {
      this.toast(`Need ${spec.price} G for ${spec.name}.`, "warn");
      return;
    }
    this.gold -= spec.price;
    this.bag.tier = next;
    this.playTone(840, 0.09, "triangle");
    this.toast(`Upgraded to ${spec.name} (${spec.slots} slots)!`, "good");
    this.saveLocal();
    this.emit();
  }

  upgradeTool(tool: string): void {
    const cur = this.tools[tool] ?? 0;
    const cost = UPGRADE_COST[cur + 1];
    if (!cost) {
      this.toast(`${tool.toUpperCase()} is already ${TIER_NAMES[cur]} tier!`, "info");
      return;
    }
    if (this.gold < cost.gold) {
      this.toast(`Need ${cost.gold} G to upgrade ${tool}.`, "warn");
      return;
    }
    if (this.wood < cost.wood) {
      this.toast(`Need ${cost.wood} Wood to forge ${tool}.`, "warn");
      return;
    }
    for (const [mat, qty] of Object.entries(cost.needs)) {
      if (bagCount(this.bag, mat) < qty) {
        this.toast(`Need ${qty}x ${ITEMS[mat]?.label || mat}.`, "warn");
        return;
      }
    }
    for (const [mat, qty] of Object.entries(cost.needs)) {
      bagRemove(this.bag, mat, qty);
    }
    this.gold -= cost.gold;
    this.wood -= cost.wood;
    this.tools[tool] = cur + 1;
    if (tool === "water") this.water = WATER_CAP[this.tools.water] || 20;
    this.playTone(880, 0.1, "triangle");
    this.toast(`Upgraded ${tool} to ${TIER_NAMES[this.tools[tool]]}!`, "good");
    this.saveLocal();
    this.emit();
  }

  async upgradeHouse(): Promise<void> {
    const next = this.houseTier + 1;
    const spec = HOUSE_TIERS[next - 1];
    if (!spec) {
      this.toast("Your Farmhouse is already the Tier 4 Valley Manor!", "info");
      return;
    }
    if (this.gold < spec.gold) {
      this.toast(`Need ${spec.gold.toLocaleString()} G for ${spec.name}.`, "warn");
      return;
    }
    if (this.wood < spec.wood || this.stone < spec.stone) {
      this.toast(`Need ${spec.wood} Wood and ${spec.stone} Stone.`, "warn");
      return;
    }
    for (const [id, qty] of Object.entries(spec.needs)) {
      if (bagCount(this.bag, id) < qty) {
        this.toast(`Need ${qty}x ${ITEMS[id]?.label || id} in your bag.`, "warn");
        return;
      }
    }

    this.gold -= spec.gold;
    this.wood -= spec.wood;
    this.stone -= spec.stone;
    for (const [id, qty] of Object.entries(spec.needs)) {
      bagRemove(this.bag, id, qty);
    }
    this.houseTier = next;
    applyHouseTierToInteriors(this.interiors, this.zones.farm, this.houseTier);
    this.stamina = this.maxStamina;
    this.playTone(920, 0.14, "triangle");
    this.toast(`Built Tier ${next}: ${spec.name}! ${spec.unlocks}`, "good");

    if (this.session?.farmId) {
      api.farmAction(this.session.token, this.session.farmId, { action: "upgrade_house" }).catch(() => {});
    }
    this.saveLocal();
    this.emit();
  }

  craftRecipe(recipeOutId: string): void {
    const r = CRAFTS.find((c) => c.out === recipeOutId);
    if (!r) return;
    if (this.wood < (r.res.wood || 0) || this.stone < (r.res.stone || 0) || this.fodder < (r.res.fodder || 0)) {
      this.toast("Missing Wood / Stone / Fodder resources!", "warn");
      return;
    }
    for (const [id, qty] of Object.entries(r.needs)) {
      if (bagCount(this.bag, id) < qty) {
        this.toast(`Need ${qty}x ${ITEMS[id]?.label || id}.`, "warn");
        return;
      }
    }
    if (bagAdd(this.bag, r.out, 1) > 0) {
      this.toast("Bag full!", "warn");
      return;
    }
    this.wood -= r.res.wood || 0;
    this.stone -= r.res.stone || 0;
    this.fodder -= r.res.fodder || 0;
    for (const [id, qty] of Object.entries(r.needs)) {
      bagRemove(this.bag, id, qty);
    }
    this.playTone(760, 0.08, "triangle");
    this.toast(`Crafted ${r.label || ITEMS[r.out]?.label || r.out}!`, "good");
    this.saveLocal();
    this.emit();
  }

  sellBagItem(itemId: string, qty = 1): void {
    const item = ITEMS[itemId];
    if (!item?.price) {
      this.toast("That item cannot be shipped.", "warn");
      return;
    }
    if (!bagRemove(this.bag, itemId, qty)) return;
    const earned = item.price * qty;
    this.gold += earned;
    this.playTone(820, 0.06, "triangle");
    this.toast(`Shipped ${qty}x ${item.label} for +${earned} G!`, "good");
    this.saveLocal();
    this.emit();
  }

  eatBagItem(itemId: string): void {
    const item = ITEMS[itemId];
    if (!item?.use?.stamina) return;
    if (!bagRemove(this.bag, itemId, 1)) return;
    this.stamina = Math.min(this.maxStamina, this.stamina + item.use.stamina);
    this.playTone(680, 0.08, "sine");
    this.toast(`Ate ${item.label} (+${item.use.stamina} Stamina).`, "good");
    this.saveLocal();
    this.emit();
  }

  restAtHome(mode: "nap" | "inn" = "nap"): void {
    if (mode === "inn") {
      if (this.gold < 40) {
        this.toast("Rosewood Inn room costs 40 G.", "warn");
        return;
      }
      this.gold -= 40;
      this.stamina = this.maxStamina;
      this.toast("Slept soundly at Rosewood Inn — Stamina fully restored!", "good");
    } else {
      const heal = this.houseTier >= 3 ? this.maxStamina : Math.round(this.maxStamina * 0.75);
      this.stamina = Math.min(this.maxStamina, this.stamina + heal);
      this.toast("Rested in your bed — feeling refreshed!", "good");
    }
    this.activeModal = null;
    this.playTone(540, 0.14, "sine");
    this.saveLocal();
    this.emit();
  }

  /** pressedAt: when the input happened (performance.now clock); key events pass their own timestamp. */
  triggerPrimaryAction(pressedAt = performance.now()): void {
    if (this.dialogue) {
      this.advanceDialogue();
      return;
    }
    if (this.activeModal) return;
    if (this.pfishing) {
      if (this.pswingTimer <= 0) this.fishingPress(pressedAt); // ignore presses during the cast itself
      return;
    }

    const nowMs = this.nowWorldMs();
    const { wx, wy, tx, ty } = this.facingPoint();
    const curZ = this.currentZone();
    const objects = (curZ.objects || []) as WorldObject[];

    // 1. Nearby pickupable resource (beach seashells/driftwood, mountain logs/stone/herbs/mushrooms)
    for (const o of objects) {
      if (o.pickupItemId && !o.collected && Math.hypot(o.x + 8 - this.px, o.y + 8 - this.py) < 28) {
        o.collected = true;
        const q = o.pickupQty || 1;
        if (o.pickupItemId === "wood") {
          this.wood += q;
        } else if (o.pickupItemId === "stone") {
          this.stone += q;
        } else {
          bagAdd(this.bag, o.pickupItemId, q);
        }
        this.playTone(780, 0.06, "triangle");
        this.toast(`Picked up ${q}x ${o.pickupLabel || ITEMS[o.pickupItemId]?.label || o.pickupItemId}!`, "good");
        this.saveLocal();
        this.emit();
        return;
      }
    }

    // 2. Nearby NPC
    const nearNpc = this.findNearestNpc(32);
    if (nearNpc) {
      this.talkToNpc(nearNpc);
      return;
    }

    // 3. Barn/coop animals
    for (const a of this.farmAnimals) {
      if (a.zone === this.zoneId && Math.hypot(a.x - this.px, a.y - this.py) < 26) {
        if (!a.petted) {
          a.petted = true;
          this.toast(`Petted ${a.kind}! ♥`, "good");
        }
        if (a.produceReady) {
          a.produceReady = false;
          const out = a.kind === "cow" ? "fresh-milk" : "egg";
          if (bagAdd(this.bag, out, 1) === 0) {
            this.toast(`Collected ${ITEMS[out]?.label || out}!`, "good");
          } else {
            this.toast("Bag full!", "warn");
          }
        }
        this.playTone(660, 0.06, "sine");
        this.saveLocal();
        this.emit();
        return;
      }
    }

    // 4. Interior furniture interaction
    if (this.zoneId.startsWith("int_")) {
      const iz = this.interiors[this.zoneId];
      for (const f of iz?.furniture || []) {
        const fx = (f.tx + (f.w || 1) * 0.5) * TILE;
        const fy = (f.ty + (f.h || 1) * 0.5) * TILE;
        if (Math.hypot(fx - wx, fy - wy) < 28 || Math.hypot(fx - this.px, fy - this.py) < 26) {
          if (f.sleep || String(f.kind || "").startsWith("bed")) {
            this.activeModal = "sleep";
            this.emit();
            return;
          }
          if (f.mirror) {
            this.activeModal = "charcreator";
            this.emit();
            return;
          }
          if (f.kind === "kitchen") {
            this.stamina = Math.min(this.maxStamina, this.stamina + 20);
            this.toast("Simmered a warm cottage tea at your kitchen (+20 Stamina)!", "good");
            this.saveLocal();
            this.emit();
            return;
          }
          if (f.read) {
            this.dialogue = {
              npcId: null,
              npcName: f.read.title,
              speaker: "narrator",
              lines: f.read.lines,
              index: 0,
              hearts: 0,
              maxHearts: 0,
            };
            this.emit();
            return;
          }
          if (f.label) {
            this.toast(f.label, "info");
            return;
          }
        }
      }
    }

    // 5. Special farm & world structures
    for (const o of objects) {
      if (Math.hypot(o.x + 12 - wx, o.y + 12 - wy) < 30) {
        if (o.frame === "shipping-bin") {
          this.shipAllSellablesFromBag();
          return;
        }
        if (o.frame === "well") {
          this.water = WATER_CAP[this.tools.water || 0] || 10;
          this.playTone(540, 0.08, "sine");
          this.toast("Refilled Watering Can at the well!", "good");
          this.emit();
          return;
        }
        if (o.frame === "workbench") {
          this.setModal("bag");
          return;
        }
        if (o.hotspring) {
          this.stamina = Math.min(this.maxStamina, this.stamina + 35);
          this.playTone(510, 0.12, "sine");
          this.toast("Soaked in the Mountain Hot Spring (+35 Stamina)!", "good");
          this.saveLocal();
          this.emit();
          return;
        }
        if (o.sign) {
          this.dialogue = {
            npcId: null,
            npcName: "Wooden Signpost",
            speaker: "narrator",
            lines: [o.sign],
            index: 0,
            hearts: 0,
            maxHearts: 0,
          };
          this.emit();
          return;
        }
      }
    }

    // 6. Mine Floor interaction
    if (this.zoneId === "mine") {
      if (this.mineLadder && Math.abs(tx - this.mineLadder.tx) <= 1 && Math.abs(ty - this.mineLadder.ty) <= 1) {
        this.mineFloor += 1;
        this.buildMineFloor();
        this.toast(`Descended to Old Mine Floor ${this.mineFloor}!`, "info");
        this.emit();
        return;
      }
      const rockIdx = this.mineRocks.findIndex((r) => Math.abs(r.tx - tx) <= 1 && Math.abs(r.ty - ty) <= 1);
      if (rockIdx >= 0 && this.spendStamina(3)) {
        const rock = this.mineRocks[rockIdx];
        const power = 1 + (this.tools.hammer || 0);
        rock.hp -= power;
        this.startToolUse(0.2);
        this.playTone(260, 0.06, "square");
        if (rock.hp <= 0) {
          this.mineRocks.splice(rockIdx, 1);
          const dropId = mineDrop(this.mineFloor, Math.random());
          if (dropId === "stone") {
            this.stone += 1;
            this.toast("+1 Stone!", "info");
          } else {
            bagAdd(this.bag, dropId, 1);
            this.toast(`Found 1x ${ITEMS[dropId]?.label || dropId}!`, "good");
          }
          if (!this.mineLadder && (this.mineRocks.length <= 3 || Math.random() < 0.25)) {
            this.mineLadder = { tx: rock.tx, ty: rock.ty };
            this.toast("A ladder down to the next floor appeared!", "good");
          }
          this.saveLocal();
        }
        this.emit();
        return;
      }
    }

    // 7. Outdoor choppable / breakable props
    for (let i = objects.length - 1; i >= 0; i--) {
      const o = objects[i];
      if (!o.propType || Math.hypot(o.x + 8 - wx, o.y + 8 - wy) > 26) continue;
      if ((o.propType === "tree" || o.propType === "stump" || o.propType === "branch") && this.activeTool !== "axe") {
        continue;
      }
      if (o.propType === "rock" && this.activeTool !== "pick") continue;
      if (!this.spendStamina(3)) return;
      this.startToolUse(0.2);
      const dmg = o.propType === "rock" ? 1 + (this.tools.hammer || 0) : 1 + (this.tools.axe || 0);
      o.hp = (o.hp || 1) - dmg;
      this.playTone(210, 0.06, "square");
      if (o.hp <= 0) {
        objects.splice(i, 1);
        if (o.drop === "wood") this.wood += o.dropQty || 1;
        else if (o.drop === "stone") this.stone += o.dropQty || 1;
        this.toast(`+${o.dropQty || 1} ${o.drop === "stone" ? "Stone" : "Wood"}!`, "good");
        this.saveLocal();
      }
      this.emit();
      return;
    }

    // 8. Farming tile actions on "farm"
    if (this.zoneId === "farm" && this.isFarmTile(tx, ty)) {
      const key = `${tx},${ty}`;
      const plot = this.plots[key];
      this.startToolUse(0.18);

      if (plot?.crop && plot.crop.stage >= 3) {
        const cropSpec = CROPS[plot.crop.type];
        if (bagAdd(this.bag, plot.crop.type, 1) > 0) {
          this.toast("Bag full! Empty a slot before harvesting.", "warn");
          return;
        }
        if (cropSpec?.regrowHours && plot.crop.picksLeft > 1) {
          plot.crop.picksLeft -= 1;
          plot.crop.stage = 1;
          plot.crop.progressMs = Math.max(0, plot.crop.targetMs - cropSpec.regrowHours * 3_600_000);
        } else {
          plot.crop = null;
        }
        this.playTone(880, 0.08, "triangle");
        this.toast(`Harvested ${cropSpec?.name || "Crop"}!`, "good");
        if (this.session?.farmId) {
          api.farmAction(this.session.token, this.session.farmId, { action: "harvest", gridX: tx, gridY: ty }).catch(() => {});
        }
        this.saveLocal();
        this.emit();
        return;
      }

      if (this.activeTool === "hoe") {
        if (!plot?.tilled && this.spendStamina(2)) {
          this.plots[key] = { tilled: true, wateredUntilMs: 0, crop: null };
          this.playTone(300, 0.05, "triangle");
          this.saveLocal();
          this.emit();
        }
        return;
      }

      if (this.activeTool === "seed") {
        const seedId = `seed:${this.selectedSeed}`;
        if (!plot?.tilled) {
          this.toast("Till the soil with your Hoe first!", "warn");
          return;
        }
        if (plot.crop) {
          this.toast("A crop is already growing here.", "info");
          return;
        }
        if (bagCount(this.bag, seedId) <= 0) {
          this.toast(`Out of ${CROPS[this.selectedSeed]?.name || this.selectedSeed} seeds!`, "warn");
          return;
        }
        const ws = weeklyState(nowMs);
        const spec = CROPS[this.selectedSeed];
        if (spec && !spec.seasons.includes(ws.season)) {
          this.toast(`${spec.name} only grows in ${spec.seasons.map((s) => SEASON_NAMES[s]).join("/")}.`, "warn");
          return;
        }
        bagRemove(this.bag, seedId, 1);
        plot.crop = createCropState(this.selectedSeed, spec, nowMs, { seasonIndex: ws.season });
        this.playTone(620, 0.05, "sine");
        this.saveLocal();
        this.emit();
        return;
      }

      if (this.activeTool === "water") {
        if (!plot?.tilled) return;
        if (this.water <= 0) {
          this.toast("Watering Can is empty! Refill at your farm well.", "warn");
          return;
        }
        if (!this.spendStamina(1)) return;
        this.startToolUse(0.36);
        this.pwaterTarget = { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
        this.water -= 1;
        plot.wateredUntilMs = nowMs + 8 * 3_600_000;
        if (plot.crop) plot.crop.wateredUntilMs = plot.wateredUntilMs;
        this.playTone(460, 0.06, "sine");
        this.saveLocal();
        this.emit();
        return;
      }

      if (this.activeTool === "sickle" && plot?.crop) {
        if (this.spendStamina(1)) {
          plot.crop = null;
          this.playTone(340, 0.05, "sawtooth");
          this.saveLocal();
          this.emit();
        }
        return;
      }
    }

    // 9. Fishing rod: cast, wait for a bite, hook it with a press, then land it with the timing combo
    const water = this.activeTool === "rod" ? this.nearWaterTile(wx, wy) : null;
    if (water) {
      if (!this.spendStamina(3)) return;
      this.startToolUse(0.22);
      const [lo, hi] = FISH_BITE_DELAY_MS;
      const session = this.session;
      const f: NonNullable<GameRuntime["pfishing"]> = {
        wx: water.x,
        wy: water.y,
        phase: "wait",
        biteAt: performance.now() + lo + Math.random() * (hi - lo),
        goneAt: Infinity,
        online: false,
        reeling: false,
        combo: null,
      };
      this.pfishing = f;
      this.playTone(300, 0.08, "sine");
      if (session?.farmId) {
        // Signed in: the server picks the bite time; wait for it before the bite can show.
        f.online = true;
        f.biteAt = Infinity;
        api
          .farmAction(session.token, session.farmId, { action: "fish_cast" })
          .then((r) => {
            if (this.pfishing === f) f.biteAt = performance.now() + Number(r.biteInMs);
          })
          .catch((err: Error) => {
            if (this.pfishing === f) this.pfishing = null;
            this.stamina = Math.min(this.maxStamina, this.stamina + 3); // the cast never happened
            this.toast(err.message || "Couldn't reach the server to cast.", "warn");
            this.emit();
          });
      }
    }
  }

  private fishingPress(pressedAt: number): void {
    const f = this.pfishing;
    if (!f || f.reeling || f.biteAt === Infinity || f.phase === "hooking") return; // a request is in flight
    if (f.phase === "wait") {
      this.loseFish("Too early! The fish swam off.");
    } else if (f.phase === "bite") {
      this.hookFish(f);
    } else if (f.combo) {
      const c = f.combo;
      // Judged by when the key went down, not when this code ran, so a frame hitch can't turn a good press into a miss.
      const now = pressedAt;
      if (now < c.stepStartAt) return; // presses during the lead-in or the "Hit!" pause don't count
      if (!comboPress(c.steps[c.step], now - c.stepStartAt)) {
        this.loseFish("Missed the timing! The fish got away.");
        return;
      }
      c.step += 1;
      this.playTone(520 + c.step * 90, 0.06, "triangle");
      if (c.step === c.steps.length) this.landHookedFish(f);
      else c.stepStartAt = now + COMBO_STEP_GAP_MS;
    }
  }

  private loseFish(message: string): void {
    this.pfishing = null;
    this.toast(message, "info");
    this.emit();
  }

  private hookFish(f: NonNullable<GameRuntime["pfishing"]>): void {
    const session = this.session;
    const startCombo = (fishId: string) => {
      f.phase = "combo";
      f.combo = { fishId, steps: comboSteps(fishId, Math.random), step: 0, stepStartAt: performance.now() + COMBO_LEAD_IN_MS };
      this.playTone(620, 0.06, "triangle");
    };
    if (!f.online || !session?.farmId) {
      startCombo(fishCatch(Math.random())); // offline: local roll, only ever worth this browser's save
      return;
    }
    // Online the server rolls the fish on hook (its rarity sets the combo) and counts it toward the daily cap.
    f.phase = "hooking";
    api
      .farmAction(session.token, session.farmId, { action: "fish_hook" })
      .then((r) => {
        if (this.pfishing !== f) return;
        if (r.result === "hooked") startCombo(String(r.fishId));
        else this.loseFish(r.result === "too_early" ? "Too early! The fish swam off." : "Got away!");
      })
      .catch((err: Error) => {
        if (this.pfishing === f) this.loseFish(err.message || "Couldn't reach the server to hook the fish.");
      });
  }

  private landHookedFish(f: NonNullable<GameRuntime["pfishing"]>): void {
    const session = this.session;
    if (!f.online || !session?.farmId) {
      this.pfishing = null;
      this.landFish("caught", f.combo?.fishId ?? null);
      return;
    }
    f.reeling = true;
    api
      .farmAction(session.token, session.farmId, { action: "fish_reel" })
      .then((r) => this.landFish(String(r.result), r.fishId ? String(r.fishId) : null))
      .catch((err: Error) => this.toast(err.message || "Couldn't reach the server to reel in.", "warn"))
      .finally(() => {
        if (this.pfishing === f) this.pfishing = null;
        this.emit();
      });
  }

  private landFish(result: string, fishId: string | null): void {
    if (result === "too_early") this.toast("Too early! The fish swam off.", "info");
    else if (result === "got_away") this.toast("Got away!", "info");
    else if (fishId && bagAdd(this.bag, fishId, 1) === 0) {
      this.playTone(840, 0.1, "triangle");
      this.toast(`Reeled in a ${ITEMS[fishId]?.label || fishId}!`, "good");
      this.saveLocal();
    } else if (fishId) {
      this.toast("Bag full! Fish slipped back into the water.", "warn");
    }
    this.emit();
  }

  private shipAllSellablesFromBag(): void {
    let total = 0;
    let count = 0;
    for (let i = this.bag.slots.length - 1; i >= 0; i--) {
      const slot = this.bag.slots[i];
      if (slot.id.startsWith("seed:")) continue;
      const item = ITEMS[slot.id];
      if (item?.price && !["bar-silver", "bar-gold", "diamond"].includes(slot.id)) {
        total += item.price * slot.qty;
        count += slot.qty;
        this.bag.slots.splice(i, 1);
      }
    }
    if (count === 0) {
      this.toast("Shipping Bin: Put produce, fish, or shells in your bag, then interact here to ship!", "info");
      return;
    }
    this.gold += total;
    this.playTone(880, 0.1, "triangle");
    this.toast(`Shipped ${count} items for +${total.toLocaleString()} G!`, "good");
    this.saveLocal();
    this.emit();
  }

  private spendStamina(cost: number): boolean {
    if (this.stamina < cost) {
      this.toast("Too tired! Rest in your Farmhouse bed or eat food.", "warn");
      return false;
    }
    this.stamina = Math.max(0, this.stamina - cost);
    return true;
  }

  private isFarmTile(tx: number, ty: number): boolean {
    const fb = this.zones.farm?.fieldBounds;
    if (!fb) return false;
    return tx >= fb.x0 && tx <= fb.x1 && ty >= fb.y0 && ty <= fb.y1;
  }

  /** Centre (world px) of the nearest water tile within 2 tiles of (wx, wy), or null. */
  private nearWaterTile(wx: number, wy: number): { x: number; y: number } | null {
    const z = this.zones[this.zoneId];
    if (!z?.vx) return null;
    const tx = Math.floor(wx / TILE);
    const ty = Math.floor(wy / TILE);
    let best: { x: number; y: number } | null = null;
    let bestD = Infinity;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (z.vx[ty + dy]?.[tx + dx] !== 0 || dx * dx + dy * dy >= bestD) continue;
        bestD = dx * dx + dy * dy;
        best = { x: (tx + dx + 0.5) * TILE, y: (ty + dy + 0.5) * TILE };
      }
    }
    return best;
  }

  private talkToNpc(placed: PlacedNpc): void {
    const legacy = getLegacy();
    const c = placed.char;
    const pts = this.hearts[c.id] || 0;
    const hearts = legacy.heartsOf ? legacy.heartsOf(pts) : Math.floor(pts / 100);
    const tier = Math.min(2, Math.floor(hearts / 3));
    const pool = c.lines?.[tier] || c.lines?.[0] || ["Lovely day in Wickstead Hollow!"];
    const line = pool[Math.floor(Math.random() * pool.length)];

    const ws = weeklyState(this.nowWorldMs());
    const dayKey = ws.weekIndex * 10 + ws.weekday;
    if ((this.talkedToday[c.id] || -1) !== dayKey) {
      this.talkedToday[c.id] = dayKey;
      this.hearts[c.id] = Math.min(1000, pts + (legacy.TALK_PTS || 10));
    }

    const choices: DialogueChoice[] = [];
    if (c.shopMode) {
      choices.push({
        label: c.shopMode === "carpenter" ? "Upgrade Farmhouse / Carpenter" : `Open ${c.role}`,
        onSelect: () => {
          this.setModal("shop", { npcId: c.id, npcName: c.name, shopMode: c.shopMode! });
        },
      });
    }
    if (c.id === "mei") {
      choices.push({ label: "Open P2P Player Market", onSelect: () => this.setModal("market") });
    }
    if (c.id === "thomas") {
      choices.push({ label: "Open Land Rentals Board", onSelect: () => this.setModal("rentals") });
    }
    const giftCandidate = this.bag.slots.find((b) => !b.id.startsWith("seed:"));
    if (giftCandidate) {
      const nm = ITEMS[giftCandidate.id]?.label || giftCandidate.id;
      choices.push({
        label: `Give Gift (${nm})`,
        onSelect: () => {
          bagRemove(this.bag, giftCandidate.id, 1);
          const gain = legacy.giftPoints ? legacy.giftPoints(c, giftCandidate.id) : 40;
          const react = legacy.giftReaction ? legacy.giftReaction(c, giftCandidate.id) : "like";
          this.hearts[c.id] = Math.max(0, Math.min(1000, (this.hearts[c.id] || 0) + gain));
          const msg =
            react === "love"
              ? `Oh my goodness, ${nm}! Thank you so much — it's my favorite!`
              : react === "dislike"
              ? `Oh... thanks, I suppose.`
              : `Thank you for the ${nm}!`;
          this.dialogue = {
            npcId: c.id,
            npcName: c.name,
            speaker: "npc",
            lines: [msg],
            index: 0,
            hearts: legacy.heartsOf ? legacy.heartsOf(this.hearts[c.id]) : Math.floor(this.hearts[c.id] / 100),
            maxHearts: 10,
          };
          this.saveLocal();
          this.emit();
        },
      });
    }
    choices.push({
      label: "Ask about schedule",
      onSelect: () => {
        this.dialogue = {
          npcId: c.id,
          npcName: c.name,
          speaker: "npc",
          lines: [`My usual spots: ${c.hint}.`],
          index: 0,
          hearts,
          maxHearts: 10,
        };
        this.emit();
      },
    });
    choices.push({ label: "Goodbye", onSelect: () => this.closeDialogue() });

    this.dialogue = {
      npcId: c.id,
      npcName: c.name,
      speaker: "npc",
      lines: pts === 0 && c.intro ? [c.intro, line] : [line],
      index: 0,
      hearts: legacy.heartsOf ? legacy.heartsOf(this.hearts[c.id]) : Math.floor((this.hearts[c.id] || 0) / 100),
      maxHearts: 10,
      choices,
    };
    this.playTone(640, 0.05, "sine");
    this.saveLocal();
    this.emit();
  }

  private findNearestNpc(radius: number): PlacedNpc | null {
    let best: PlacedNpc | null = null;
    let bestD = radius;
    for (const p of this.activeNpcs) {
      const d = Math.hypot(p.x - this.px, p.y - this.py);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private facingPoint(): { wx: number; wy: number; tx: number; ty: number } {
    const off = 16;
    let wx = this.px;
    let wy = this.py - 4;
    if (this.pdir === "up") wy -= off;
    else if (this.pdir === "down") wy += off;
    else if (this.pdir === "left") wx -= off;
    else wx += off;
    return { wx, wy, tx: Math.floor(wx / TILE), ty: Math.floor(wy / TILE) };
  }

  private currentZone(): WorldZone | LegacyInteriorZone {
    if (this.zoneId === "mine") {
      return {
        id: "mine",
        name: `Old Mine — B${this.mineFloor}`,
        width: 24,
        height: 18,
        bridges: [],
        fieldBounds: null,
        objects: [],
        exits: [{ x0: 11, y0: 1, x1: 13, y1: 1, to: "forest", spawnX: 7 * TILE + 8, spawnY: 3 * TILE + 8, dir: "down" }],
        defaultSpawn: { x: 12 * TILE, y: 3 * TILE + 8, dir: "down" },
      };
    }
    const fallbackZone: WorldZone = {
      id: "farm",
      name: "Wickstead Hollow",
      width: 44,
      height: 32,
      bridges: [],
      fieldBounds: null,
      objects: [],
      exits: [],
      defaultSpawn: { x: 116, y: 148, dir: "down" },
    };
    if (this.zoneId.startsWith("int_")) {
      return this.interiors[this.zoneId] || this.zones.farm || fallbackZone;
    }
    return this.zones[this.zoneId] || this.zones.farm || fallbackZone;
  }

  private enterZone(nextId: string, spawnX: number, spawnY: number, dir: string): void {
    const nowReal = Date.now();
    const wasInterior = this.zoneId.startsWith("int_");
    const willBeInterior = nextId.startsWith("int_");

    // Pause Time-of-Day clock seamlessly whenever player is inside ANY building/establishment
    if (!wasInterior && willBeInterior) {
      const effectiveReal = nowReal + this.serverClockOffsetMs - this.cosmeticShiftMs;
      this.pausedCosmeticMin = cosmeticMinuteOfDay(effectiveReal);
      this.indoorEnterRealMs = nowReal;
    } else if (wasInterior && !willBeInterior && this.indoorEnterRealMs !== null) {
      this.cosmeticShiftMs += nowReal - this.indoorEnterRealMs;
      this.indoorEnterRealMs = null;
    }

    this.zoneId = nextId;
    this.pfishing = null;
    this.px = spawnX;
    this.py = spawnY;
    if (dir === "up" || dir === "down" || dir === "left" || dir === "right") {
      this.pdir = dir;
    }
    if (nextId === "mine") {
      this.mineFloor = 1;
      this.buildMineFloor();
    }
    this.lastZoneTransitionAt = performance.now();
    this.rebuildActiveNpcs();
    this.playTone(480, 0.05, "triangle");
    this.emit();
  }

  private buildMineFloor(): void {
    this.mineRocks = [];
    this.mineLadder = null;
    for (let ty = 4; ty < 16; ty++) {
      for (let tx = 2; tx < 22; tx++) {
        if (Math.random() < 0.24) {
          this.mineRocks.push({
            tx,
            ty,
            hp: Math.min(6, 2 + Math.floor(this.mineFloor / 2)),
            kind: Math.random() < 0.35 ? "ore" : "rock",
          });
        }
      }
    }
  }

  private nowWorldMs(): number {
    return Date.now() + this.serverClockOffsetMs;
  }

  private currentCosmeticMinute(): number {
    if (this.zoneId.startsWith("int_") && this.indoorEnterRealMs !== null) {
      return this.pausedCosmeticMin;
    }
    return cosmeticMinuteOfDay(this.nowWorldMs() - this.cosmeticShiftMs);
  }

  private rebuildActiveNpcs(): void {
    const legacy = getLegacy();
    const min = this.currentCosmeticMinute();
    const rawHour = Math.floor(min / 60) % 24;
    const schedHour = rawHour < 6 ? rawHour + 24 : rawHour;
    this.lastNpcHour = schedHour;
    const day = weeklyState(this.nowWorldMs()).weekday;
    const list: PlacedNpc[] = [];
    for (const c of legacy.CHARACTERS || []) {
      let slot = legacy.scheduleSlot ? legacy.scheduleSlot(c, day, schedHour) : c.schedule[0];
      if (!slot && c.home === this.zoneId) {
        const homeSlot = [...(c.schedule || [])].reverse().find((s) => s.zone === c.home);
        slot = homeSlot || { zone: c.home, x: 112, y: 112, from: 0, to: 26 };
      }
      if (!slot || slot.zone !== this.zoneId) continue;
      list.push({
        char: c,
        x: slot.x,
        y: slot.y,
        dir: "down",
        moving: false,
        patrolMin: slot.patrol?.[0],
        patrolMax: slot.patrol?.[1],
        patrolDir: 1,
      });
    }
    this.activeNpcs = list;
  }

  private async loadWorldAndAssets(): Promise<void> {
    const [mapsRes, catRes, retroRes, expRes] = await Promise.all([
      fetch("/assets/world_maps.json").then((r) => r.json()),
      fetch("/assets/catalog.json").then((r) => r.json()),
      fetch("/assets_retro/retro_catalog.json").then((r) => r.json()),
      fetch("/assets/expansion/expansion_catalog.json").then((r) => r.json()),
    ]);

    this.zones = mapsRes.zones || mapsRes;
    this.catalogSheets = { ...(catRes.sheets || {}), ...(expRes.sheets || {}) };

    const imgFiles: Record<string, string> = {
      terrain_wang81_retro: `/assets_retro/${retroRes.terrain.wang81}`,
      stone_bevel_retro: `/assets_retro/${retroRes.terrain.stone}`,
      terrain_extras_retro: `/assets_retro/${retroRes.terrain.extras}`,
      farmer_f_0: "/assets/farmer-f-spritesheet-hearthroot.png",
      farmer_f_1: "/assets/farmer-f-spritesheet-autumn.png",
      farmer_f_2: "/assets/farmer-f-spritesheet-mineral_town.png",
      farmer_m_0: "/assets/farmer-spritesheet-hearthroot.png",
      farmer_m_1: "/assets/farmer-spritesheet-autumn.png",
      farmer_m_2: "/assets/farmer-spritesheet-mineral_town.png",
    };
    for (const [k, s] of Object.entries(this.catalogSheets)) {
      const prefix = ["buildings_exp", "props_exp", "villagers_extra", "animals_exp"].includes(k)
        ? "/assets/expansion/"
        : "/assets/";
      imgFiles[k] = `${prefix}${s.file}`;
    }

    await Promise.all(
      Object.entries(imgFiles).map(
        ([k, src]) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => {
              this.images.set(k, img);
              resolve();
            };
            img.onerror = () => resolve();
            img.src = src;
          })
      )
    );

    const mats = buildMatsSheet();
    this.images.set("mats", mats.img as unknown as HTMLImageElement);
    this.catalogSheets.mats = { file: "mats", frames: mats.frames };
  }

  private async syncWorldClock(): Promise<void> {
    try {
      const wc: WorldClockDTO = await api.getWorldClock();
      this.serverClockOffsetMs = wc.serverNowUtcMs - Date.now();
    } catch {
      this.serverClockOffsetMs = 0;
    }
  }

  private setupHouseAndEnhancements(): void {
    const legacy = getLegacy();
    this.interiors = { ...(legacy.INTERIOR_ZONES || {}) };
    applyHouseTierToInteriors(this.interiors, this.zones.farm, this.houseTier);
    enhanceWorldZones(this.zones);
  }

  private connectWs(): void {
    this.ws?.close();
    this.ws = api.connectStream(() => {
      if (this.session) void this.syncFromServer();
    });
  }

  private bindWindowEvents(): void {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("resize", this.onResize);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    const k = e.key.toLowerCase();
    this.keys.add(k);

    if (k === " " || k === "e" || k === "enter") {
      if (e.repeat && this.pfishing) return; // a held key isn't a timed press in the fishing combo
      if (!this.activeModal) {
        e.preventDefault();
        this.triggerPrimaryAction(e.timeStamp);
      }
      return;
    }
    if (k === "escape") {
      if (this.dialogue) this.closeDialogue();
      else if (this.activeModal) this.setModal(null);
      else this.setModal("settings");
      return;
    }
    if (this.activeModal || this.dialogue) return;

    const toolMap: Record<string, ToolKey> = {
      "1": "hoe",
      "2": "water",
      "3": "sickle",
      "4": "axe",
      "5": "pick",
      "6": "rod",
      "7": "seed",
    };
    if (toolMap[k]) this.setTool(toolMap[k]);
    else if (k === "b") this.setModal("bag");
    else if (k === "f") this.setModal("friends");
    else if (k === "m") this.setModal("market");
    else if (k === "r") this.setModal("rentals");
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onResize = (): void => {
    if (!this.canvas) return;
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
  };

  private loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTickMs) / 1000));
    this.lastTickMs = now;
    this.update(dt, now);
    this.render(now);
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number, nowPerf: number): void {
    const nowReal = this.nowWorldMs();
    const ws = weeklyState(nowReal);
    const rainActive = isRainActive(nowReal) && ws.season !== 3;
    for (const plot of Object.values(this.plots)) {
      if (!plot.crop) continue;
      plot.crop = advanceCrop(plot.crop, CROPS[plot.crop.type], nowReal, { rainActive });
    }

    updateWildAnimals(this.wildAnimals, this.zoneId, this.px, this.py, dt);
    this.updateFarmAnimals(dt);
    this.updateNpcs(dt);

    if (this.activeModal || this.dialogue) return;

    let dx = this.touchMove.x;
    let dy = this.touchMove.y;
    if (this.keys.has("w") || this.keys.has("arrowup")) dy -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) dy += 1;
    if (this.keys.has("a") || this.keys.has("arrowleft")) dx -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) dx += 1;

    if (dx !== 0 || dy !== 0) {
      this.pfishing = null; // walking away reels the line in, as in the 8765 build
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      if (Math.abs(dx) > Math.abs(dy)) this.pdir = dx > 0 ? "right" : "left";
      else this.pdir = dy > 0 ? "down" : "up";

      const speed = 96;
      const nx = this.px + dx * speed * dt;
      const ny = this.py + dy * speed * dt;
      if (!this.isBlocked(nx, this.py)) this.px = nx;
      if (!this.isBlocked(this.px, ny)) this.py = ny;
      this.pwalkPhase += dt * 9;
    } else {
      this.pwalkPhase = 0;
    }

    if (this.pswingTimer > 0) this.pswingTimer = Math.max(0, this.pswingTimer - dt);
    if (this.pfishing) {
      const f = this.pfishing;
      if (f.phase === "wait" && nowPerf >= f.biteAt) {
        f.phase = "bite";
        f.goneAt = nowPerf + FISH_BITE_WINDOW_MS;
        this.playTone(980, 0.08, "square");
      } else if (f.phase === "bite" && nowPerf >= f.goneAt) {
        this.pfishing = null;
        this.toast("Got away!", "info");
      } else if (f.phase === "combo" && f.combo && !f.reeling) {
        const c = f.combo;
        if (nowPerf - c.stepStartAt > c.steps[c.step].sweepMs) this.loseFish("Too slow! The fish got away."); // marker ran off the bar
      }
    }

    const rawHourNow = Math.floor(this.currentCosmeticMinute() / 60) % 24;
    const schedHourNow = rawHourNow < 6 ? rawHourNow + 24 : rawHourNow;
    if (schedHourNow !== this.lastNpcHour) {
      this.rebuildActiveNpcs();
    }

    if (nowPerf - this.lastZoneTransitionAt > 350) {
      const curZ = this.currentZone();
      const ptx = Math.floor(this.px / TILE);
      const ptyFeet = Math.floor(this.py / TILE);
      const ptyBody = Math.floor((this.py - 5) / TILE);
      for (const ex of curZ.exits || []) {
        const hitFeet = ptx >= ex.x0 && ptx <= ex.x1 && ptyFeet >= ex.y0 && ptyFeet <= ex.y1;
        const hitBody = ptx >= ex.x0 && ptx <= ex.x1 && ptyBody >= ex.y0 && ptyBody <= ex.y1;
        if (hitFeet || hitBody) {
          this.enterZone(ex.to, ex.spawnX, ex.spawnY, ex.dir);
          break;
        }
      }
      if (this.zoneId === "mine") {
        const me = this.mineExitTiles;
        if (ptx >= me.x0 && ptx <= me.x1 && ptyFeet >= me.y0 && ptyFeet <= me.y1 && this.pdir === "up") {
          this.enterZone("forest", 7 * TILE + 8, 3 * TILE + 8, "down");
        }
      }
    }

    if (Math.floor(nowPerf / 400) !== Math.floor((nowPerf - dt * 1000) / 400)) {
      this.emit();
    }
  }

  private updateFarmAnimals(dt: number): void {
    for (const a of this.farmAnimals) {
      if (a.zone !== this.zoneId) continue;
      a.timer -= dt;
      if (a.timer <= 0) {
        if (a.vx === 0 && a.vy === 0) {
          const ang = Math.random() * Math.PI * 2;
          a.vx = Math.cos(ang) * 14;
          a.vy = Math.sin(ang) * 10;
          a.dir = a.vx >= 0 ? "right" : "left";
          a.timer = 1.0 + Math.random();
        } else {
          a.vx = 0;
          a.vy = 0;
          a.timer = 1.2 + Math.random() * 2;
        }
      }
      a.x = Math.max(390, Math.min(620, a.x + a.vx * dt));
      a.y = Math.max(138, Math.min(200, a.y + a.vy * dt));
    }
  }

  private updateNpcs(dt: number): void {
    for (const n of this.activeNpcs) {
      if (n.patrolMin !== undefined && n.patrolMax !== undefined && !this.dialogue) {
        n.x += n.patrolDir * 16 * dt;
        n.moving = true;
        n.dir = n.patrolDir > 0 ? "right" : "left";
        if (n.x <= n.patrolMin) {
          n.x = n.patrolMin;
          n.patrolDir = 1;
        } else if (n.x >= n.patrolMax) {
          n.x = n.patrolMax;
          n.patrolDir = -1;
        }
      } else {
        n.moving = false;
      }
    }
  }

  private isBlocked(x: number, y: number): boolean {
    const z = this.currentZone();
    const totalW = z.width * TILE;
    const totalH = z.height * TILE;
    const margin = this.zoneId.startsWith("int_") ? 16 : 8;
    if (x < margin || x > totalW - margin || y < margin || y > totalH - 6) {
      const tx = Math.floor(x / TILE);
      const ty = Math.floor(y / TILE);
      for (const ex of z.exits || []) {
        if (tx >= ex.x0 && tx <= ex.x1 && ty >= ex.y0 && ty <= ex.y1) return false;
      }
      return true;
    }

    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    const tyHead = Math.floor((y - 6) / TILE);

    // Doorway & zone exit tiles are always walkable so building colliders never block doors
    for (const ex of z.exits || []) {
      const hitFeet = tx >= ex.x0 && tx <= ex.x1 && ty >= ex.y0 && ty <= ex.y1;
      const hitHead = tx >= ex.x0 && tx <= ex.x1 && tyHead >= ex.y0 && tyHead <= ex.y1;
      if (hitFeet || hitHead) return false;
    }

    const onBridge = (z.bridges || []).some((b) => (b as { tx: number; ty: number }).tx === tx && (b as { tx: number; ty: number }).ty === ty);
    if (!onBridge && !this.zoneId.startsWith("int_") && "vx" in z && Array.isArray(z.vx)) {
      const row = z.vx[ty];
      if (Array.isArray(row) && row[tx] === 0) return true;
    }

    for (const o of z.objects || []) {
      const c = (o as WorldObject).col;
      if (!c) continue;
      if (x + 5 > c.x && x - 5 < c.x + c.w && y + 2 > c.y && y - 6 < c.y + c.h) {
        return true;
      }
    }

    if (this.zoneId.startsWith("int_")) {
      const iz = z as LegacyInteriorZone;
      if (ty <= 1) return true;
      for (const f of iz.furniture || []) {
        if (String(f.kind || "").startsWith("rug")) continue;
        const fx = f.tx * TILE;
        const fy = f.ty * TILE;
        const fw = (f.w || 1) * TILE;
        const fh = (f.h || 1) * TILE;
        if (x + 4 > fx && x - 4 < fx + fw && y > fy + 4 && y - 6 < fy + fh) {
          return true;
        }
      }
    }

    if (this.zoneId === "mine") {
      for (const r of this.mineRocks) {
        if (Math.floor(x / TILE) === r.tx && Math.floor(y / TILE) === r.ty) return true;
      }
    }
    return false;
  }

  private render(nowMs: number): void {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) return;

    const cw = canvas.width;
    const ch = canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#141018";
    ctx.fillRect(0, 0, cw, ch);

    if (!this.ready) return;

    const curZ = this.currentZone();
    const min = this.currentCosmeticMinute();
    const isNight = min >= 20 * 60 || min < 5 * 60;
    const isDusk = min >= 17 * 60 && min < 20 * 60;

    const worldW = curZ.width * TILE_REN;
    const worldH = curZ.height * TILE_REN;
    const baseZoom = Math.min(cw / 840, ch / 540);
    const zoom = Math.max(1, Math.min(2.2, Math.round(baseZoom * 4) / 4));

    let camX = this.px * SCALE - cw / (2 * zoom);
    let camY = this.py * SCALE - ch / (2 * zoom);
    if (worldW * zoom <= cw) camX = -(cw / zoom - worldW) / 2;
    else camX = Math.max(0, Math.min(worldW - cw / zoom, camX));
    if (worldH * zoom <= ch) camY = -(ch / zoom - worldH) / 2;
    else camY = Math.max(0, Math.min(worldH - ch / zoom, camY));

    ctx.save();
    ctx.scale(zoom, zoom);
    ctx.translate(-Math.round(camX), -Math.round(camY));

    if (this.zoneId === "mine") {
      this.renderMine(ctx);
    } else if (this.zoneId.startsWith("int_")) {
      const iz = curZ as LegacyInteriorZone;
      const legacy = getLegacy();
      if (legacy.drawInteriorBackground) {
        legacy.drawInteriorBackground(ctx, iz, nowMs, isNight, TILE_REN);
      } else {
        ctx.fillStyle = "#c99866";
        ctx.fillRect(0, 0, worldW, worldH);
      }
      const intDrawables: Array<{ sortY: number; draw: () => void }> = [];
      for (const f of iz.furniture || []) {
        const isFloor = !f.solid && (String(f.kind || "").startsWith("rug") || f.kind === "stairs-up" || f.kind === "stairs-down");
        intDrawables.push({
          sortY: isFloor ? 0 : (f.ty + (f.h || 1)) * TILE_REN - 1,
          draw: () => {
            if (legacy.drawInteriorFurniture) {
              legacy.drawInteriorFurniture(ctx, f, nowMs, isNight, TILE_REN);
            }
          },
        });
      }
      this.drawEntitiesSorted(ctx, nowMs, isNight, intDrawables);
      drawInteriorAmbience(ctx, iz, nowMs, isNight, TILE_REN);
    } else {
      const wz = curZ as WorldZone;
      this.renderOutdoorGround(ctx, wz, nowMs);
      drawZoneTerrainExtras(ctx, this.zoneId, wz, nowMs);
      if (this.zoneId === "farm") this.renderFarmPlots(ctx, nowMs);

      const drawables: Array<{ sortY: number; draw: () => void }> = [];
      for (const o of wz.objects || []) {
        if (o.pickupItemId) {
          if (!o.collected) {
            drawables.push({ sortY: o.sortY * SCALE, draw: () => this.drawPickupSprite(ctx, o, nowMs) });
          }
          continue;
        }
        drawables.push({
          sortY: o.sortY * SCALE,
          draw: () => this.drawWorldObject(ctx, o, nowMs, isNight),
        });
      }
      this.drawEntitiesSorted(ctx, nowMs, isNight, drawables);

      if (isNight || isDusk) {
        ctx.fillStyle = isNight ? "rgba(18, 22, 48, 0.36)" : "rgba(72, 42, 34, 0.16)";
        ctx.fillRect(0, 0, worldW, worldH);
      }
      drawSmartLampHalos(ctx, wz.objects || [], nowMs, isNight, isDusk);
    }

    const f = this.pfishing;
    if (f?.phase === "combo" && f.combo) {
      drawReelPanel(ctx, f.combo, this.px * SCALE, this.py * SCALE - 70, this.showTouchControls ? "Tap" : "Space", f.reeling, performance.now());
    }

    ctx.restore();
  }

  private isBridgeAt(z: WorldZone, tx: number, ty: number): boolean {
    return (z.bridges || []).some((b) => b.tx === tx && b.ty === ty);
  }

  private renderOutdoorGround(ctx: CanvasRenderingContext2D, z: WorldZone, nowMs: number): void {
    const wangRetro = this.images.get("terrain_wang81_retro");
    const stoneRetro = this.images.get("stone_bevel_retro");
    const extrasRetro = this.images.get("terrain_extras_retro");
    const zw = z.width;
    const zh = z.height;

    for (let ty = 0; ty < zh; ty++) {
      for (let tx = 0; tx < zw; tx++) {
        const px = tx * TILE_REN;
        const py = ty * TILE_REN;
        const tl = z.vx?.[ty]?.[tx] ?? 1;
        const tr = z.vx?.[ty]?.[tx + 1] ?? 1;
        const br = z.vx?.[ty + 1]?.[tx + 1] ?? 1;
        const bl = z.vx?.[ty + 1]?.[tx] ?? 1;

        if (wangRetro) {
          const variant = Math.floor(hash2(tx, ty) * 4);
          const wIdx = variant * 81 + tl * 27 + tr * 9 + bl * 3 + br;
          ctx.drawImage(
            wangRetro,
            (wIdx % 9) * TILE_REN,
            Math.floor(wIdx / 9) * TILE_REN,
            TILE_REN,
            TILE_REN,
            px,
            py,
            TILE_REN,
            TILE_REN
          );
        } else {
          ctx.fillStyle = tl === 0 ? "#4898d8" : "#6db84b";
          ctx.fillRect(px, py, TILE_REN, TILE_REN);
        }

        const pKind = z.pavement?.[ty]?.[tx] || 0;
        if (pKind > 0 && !this.isBridgeAt(z, tx, ty)) {
          if (pKind === 1) {
            ctx.fillStyle = "#b8a990";
            ctx.fillRect(px, py, TILE_REN, TILE_REN);
            ctx.fillStyle = (tx + ty) % 2 === 0 ? "#cabaa0" : "#aa9a82";
            ctx.fillRect(px + 2, py + 2, 13, 13);
            ctx.fillRect(px + 17, py + 17, 13, 13);
            ctx.fillStyle = (tx + ty) % 2 === 0 ? "#b2a189" : "#d4c5aa";
            ctx.fillRect(px + 17, py + 2, 13, 13);
            ctx.fillRect(px + 2, py + 17, 13, 13);
            ctx.fillStyle = "#6e6151";
            ctx.fillRect(px, py + 15, TILE_REN, 2);
            ctx.fillRect(px + 15, py, 2, TILE_REN);
          } else if (pKind === 2) {
            ctx.fillStyle = "#cfc3b4";
            ctx.fillRect(px, py, TILE_REN, TILE_REN);
            ctx.fillStyle = "#dfd4c5";
            ctx.fillRect(px + 1, py + 1, TILE_REN - 2, 14);
            ctx.fillStyle = "#b8ab9c";
            ctx.fillRect(px + 1, py + 17, TILE_REN - 2, 14);
            ctx.fillStyle = "#7a6d5f";
            ctx.fillRect(px, py + 15, TILE_REN, 2);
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
            const has = (ox: number, oy: number) => {
              const ny = ty + oy;
              const nx = tx + ox;
              return ny >= 0 && ny < zh && nx >= 0 && nx < zw && Boolean(z.pavement?.[ny]?.[nx]);
            };
            ctx.fillStyle = "#5c5042";
            if (!has(0, -1)) ctx.fillRect(px, py, TILE_REN, 3);
            if (!has(0, 1)) ctx.fillRect(px, py + TILE_REN - 3, TILE_REN, 3);
            if (!has(-1, 0)) ctx.fillRect(px, py, 3, TILE_REN);
            if (!has(1, 0)) ctx.fillRect(px + TILE_REN - 3, py, 3, TILE_REN);
          }
        }

        if (tl === 0 && tr === 0 && bl === 0 && br === 0 && !this.isBridgeAt(z, tx, ty)) {
          const phase = (nowMs * 0.002 + hash2(tx * 13, ty * 29) * 6.28) % 6.28;
          if (Math.sin(phase) > 0.72 && hash2(tx + 5, ty + 19) < 0.35) {
            ctx.fillStyle = "#c4eeff";
            ctx.fillRect(px + 8 + Math.floor(hash2(tx, ty + 3) * 14), py + 12, 4, 2);
          }
        }

        if (tl === 1 && tr === 1 && bl === 1 && br === 1 && !pKind && !this.isFarmTile(tx, ty) && !z.stone?.[ty]?.[tx]) {
          const hGrass = hash2(tx + 99, ty + 31);
          if (hGrass < 0.08 && extrasRetro) {
            const fCol = hash2(tx + 7, ty + 13) < 0.5 ? 4 : 5;
            ctx.drawImage(extrasRetro, fCol * TILE_REN, 0, TILE_REN, TILE_REN, px, py, TILE_REN, TILE_REN);
          } else if (hGrass > 0.86) {
            const gx = px + Math.floor(hash2(tx + 3, ty + 41) * 20) + 4;
            const gy = py + Math.floor(hash2(tx + 17, ty + 9) * 20) + 6;
            ctx.fillStyle = "#5aa847";
            ctx.fillRect(gx, gy, 2, 4);
            ctx.fillRect(gx + 4, gy + 2, 2, 3);
            ctx.fillStyle = "#7fd160";
            ctx.fillRect(gx, gy - 1, 2, 2);
          }
        }

        if (z.stone?.[ty]?.[tx] && stoneRetro) {
          const n = ty > 0 ? Boolean(z.stone[ty - 1]?.[tx]) : true;
          const e = tx < zw - 1 ? Boolean(z.stone[ty]?.[tx + 1]) : true;
          const s = ty < zh - 1 ? Boolean(z.stone[ty + 1]?.[tx]) : true;
          const w = tx > 0 ? Boolean(z.stone[ty]?.[tx - 1]) : true;
          const mask = (n ? 1 : 0) | (e ? 2 : 0) | (s ? 4 : 0) | (w ? 8 : 0);
          const sv = Math.floor(hash2(tx + 17, ty + 53) * 4);
          const bIdx = sv * 16 + mask;
          ctx.drawImage(stoneRetro, (bIdx % 4) * TILE_REN, Math.floor(bIdx / 4) * TILE_REN, TILE_REN, TILE_REN, px, py, TILE_REN, TILE_REN);
        }
      }
    }

    for (const b of z.bridges || []) {
      this.drawBridgeWithRails(ctx, z, b);
    }
  }

  private drawBridgeWithRails(ctx: CanvasRenderingContext2D, z: WorldZone, b: { tx: number; ty: number; frame: string }): void {
    const extrasRetro = this.images.get("terrain_extras_retro");
    const bx = b.tx * TILE_REN;
    const by = b.ty * TILE_REN;
    if (extrasRetro) {
      const col = b.frame === "bridge-h" ? 1 : 0;
      ctx.drawImage(extrasRetro, col * TILE_REN, 0, TILE_REN, TILE_REN, bx, by, TILE_REN, TILE_REN);
    } else {
      ctx.fillStyle = "#9e683b";
      ctx.fillRect(bx, by, TILE_REN, TILE_REN);
    }
    if (b.frame === "bridge-v") {
      if (!this.isBridgeAt(z, b.tx - 1, b.ty)) {
        ctx.fillStyle = "#2b1912";
        ctx.fillRect(bx, by, 6, TILE_REN);
        ctx.fillStyle = "#c78e54";
        ctx.fillRect(bx + 2, by, 2, TILE_REN);
        ctx.fillStyle = "#6b4324";
        ctx.fillRect(bx + 4, by, 2, TILE_REN);
      }
      if (!this.isBridgeAt(z, b.tx + 1, b.ty)) {
        ctx.fillStyle = "#2b1912";
        ctx.fillRect(bx + TILE_REN - 6, by, 6, TILE_REN);
        ctx.fillStyle = "#c78e54";
        ctx.fillRect(bx + TILE_REN - 4, by, 2, TILE_REN);
        ctx.fillStyle = "#6b4324";
        ctx.fillRect(bx + TILE_REN - 2, by, 2, TILE_REN);
      }
    } else if (b.frame === "bridge-h") {
      if (!this.isBridgeAt(z, b.tx, b.ty - 1)) {
        ctx.fillStyle = "#2b1912";
        ctx.fillRect(bx, by, TILE_REN, 6);
        ctx.fillStyle = "#c78e54";
        ctx.fillRect(bx, by + 2, TILE_REN, 2);
      }
      if (!this.isBridgeAt(z, b.tx, b.ty + 1)) {
        ctx.fillStyle = "#2b1912";
        ctx.fillRect(bx, by + TILE_REN - 6, TILE_REN, 6);
        ctx.fillStyle = "#9c6638";
        ctx.fillRect(bx, by + TILE_REN - 4, TILE_REN, 2);
      }
    }
  }

  private renderFarmPlots(ctx: CanvasRenderingContext2D, nowMs: number): void {
    const extrasRetro = this.images.get("terrain_extras_retro");
    const cropsImg = this.images.get("crops");
    const rainActive = isRainActive(this.nowWorldMs()) && weeklyState(this.nowWorldMs()).season !== 3;

    for (const [key, p] of Object.entries(this.plots)) {
      if (!p.tilled) continue;
      const [txStr, tyStr] = key.split(",");
      const tx = Number(txStr);
      const ty = Number(tyStr);
      const wet = p.wateredUntilMs > nowMs || rainActive;
      if (extrasRetro) {
        ctx.drawImage(extrasRetro, (wet ? 3 : 2) * TILE_REN, 0, TILE_REN, TILE_REN, tx * TILE_REN, ty * TILE_REN, TILE_REN, TILE_REN);
      } else {
        ctx.fillStyle = wet ? "#5c3b24" : "#8b5e3c";
        ctx.fillRect(tx * TILE_REN + 2, ty * TILE_REN + 2, TILE_REN - 4, TILE_REN - 4);
      }
      if (p.crop && cropsImg) {
        const keyF = `${p.crop.type}-${p.crop.stage}`;
        const cf = this.catalogSheets.crops?.frames?.[keyF];
        if (cf) {
          ctx.drawImage(cropsImg, cf.x, cf.y, cf.w, cf.h, tx * TILE_REN, ty * TILE_REN - 8, cf.w * SCALE, cf.h * SCALE);
        }
      }
    }
  }

  private renderMine(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#2b2733";
    ctx.fillRect(0, 0, 24 * TILE_REN, 18 * TILE_REN);
    ctx.fillStyle = "#484254";
    ctx.fillRect(TILE_REN, TILE_REN, 22 * TILE_REN, 16 * TILE_REN);

    ctx.fillStyle = "#b58b52";
    ctx.fillRect(11 * TILE_REN, 1 * TILE_REN, 3 * TILE_REN, 2 * TILE_REN);
    ctx.fillStyle = "#3a2514";
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(11 * TILE_REN + 4, 1 * TILE_REN + i * 14, 3 * TILE_REN - 8, 4);
    }

    if (this.mineLadder) {
      ctx.fillStyle = "#c99652";
      ctx.fillRect(this.mineLadder.tx * TILE_REN + 4, this.mineLadder.ty * TILE_REN + 4, 24, 24);
      ctx.fillStyle = "#1a141f";
      ctx.fillRect(this.mineLadder.tx * TILE_REN + 10, this.mineLadder.ty * TILE_REN + 8, 12, 16);
    }

    for (const r of this.mineRocks) {
      const rx = r.tx * TILE_REN;
      const ry = r.ty * TILE_REN;
      ctx.fillStyle = "#221f28";
      ctx.fillRect(rx + 4, ry + 6, 24, 22);
      ctx.fillStyle = r.kind === "ore" ? "#7a85a8" : "#6c6d78";
      ctx.fillRect(rx + 6, ry + 8, 20, 16);
      if (r.kind === "ore") {
        ctx.fillStyle = "#e8c456";
        ctx.fillRect(rx + 10, ry + 12, 6, 4);
        ctx.fillRect(rx + 18, ry + 16, 4, 4);
      }
    }
    this.drawEntitiesSorted(ctx, performance.now(), true, []);
  }

  private drawPickupSprite(ctx: CanvasRenderingContext2D, o: WorldObject, nowMs: number): void {
    const sx = Math.round(o.x * SCALE);
    const sy = Math.round(o.y * SCALE + Math.sin(nowMs * 0.004 + o.x * 0.1) * 2);
    ctx.fillStyle = "rgba(25, 20, 15, 0.25)";
    ctx.beginPath();
    ctx.ellipse(sx + 16, Math.round(o.y * SCALE) + 26, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const sp = o.pickupSprite;
    if (sp) {
      const img = this.images.get(sp.sheet);
      const frame = this.catalogSheets[sp.sheet]?.frames?.[sp.frame];
      if (img && frame) {
        ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, sx, sy, frame.w * SCALE, frame.h * SCALE);
        return;
      }
    }
  }

  private drawWorldObject(ctx: CanvasRenderingContext2D, o: WorldObject, nowMs: number, isNight: boolean): void {
    if (!o.sheet || !o.frame) return;
    const sx = Math.round(o.x * SCALE);
    const sy = Math.round(o.y * SCALE);
    let frameName = o.frame;
    if (frameName === "fountain-grand") {
      frameName = Math.floor(nowMs / 280) % 2 === 0 ? "fountain-grand-a" : "fountain-grand-b";
    } else if (frameName === "lamp-post-tall") {
      frameName = isNight ? "lamp-post-tall-night" : "lamp-post-tall-day";
    } else if (frameName === "farmhouse" && isNight && this.catalogSheets.buildings_exp?.frames?.["farmhouse-night"]) {
      frameName = "farmhouse-night";
    }

    if (o.frame.startsWith("tree-")) {
      ctx.fillStyle = "rgba(25, 20, 15, 0.28)";
      ctx.beginPath();
      ctx.ellipse(sx + 56, sy + 126, 32, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.frame === "lamp-post-tall") {
      ctx.fillStyle = "rgba(25, 20, 15, 0.28)";
      ctx.beginPath();
      ctx.ellipse(sx + 20, sy + 92, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const sheet = this.catalogSheets[o.sheet];
    const img = this.images.get(o.sheet);
    const frame = sheet?.frames?.[frameName] || sheet?.frames?.[o.frame];
    if (img && frame) {
      ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, sx, sy, frame.w * SCALE, frame.h * SCALE);
    }

    if (o.frame === "fountain-grand") {
      ctx.fillStyle = "rgba(232, 251, 255, 0.85)";
      const phase = (nowMs * 0.006) % (Math.PI * 2);
      for (let i = 0; i < 6; i++) {
        const a = phase + (i * Math.PI) / 3;
        ctx.fillRect(Math.round(sx + 64 + Math.cos(a) * 18), Math.round(sy + 48 + Math.sin(a) * 8), 3, 2);
      }
    } else if (o.frame === "farmhouse") {
      drawHouseTierExterior(ctx, sx, sy, this.houseTier, nowMs, isNight);
    }
  }

  public getFarmerPreviewSheet(gender: "female" | "male", outfitIdx: number): HTMLImageElement | null {
    const key = `farmer_${gender === "male" ? "m" : "f"}_${((outfitIdx % 3) + 3) % 3}`;
    return this.images.get(key) || this.images.get("farmer_f_0") || null;
  }

  public getVillagerPreviewData(
    c: LegacyCharacter
  ): { sheet: HTMLCanvasElement | HTMLImageElement; frame: SheetFrame } | null {
    const sheetMeta = this.catalogSheets[c.sheet];
    const baseImg = this.images.get(c.sheet);
    if (!sheetMeta || !baseImg) return null;
    const sheet = getVillagerGbaSheet(c, baseImg, sheetMeta.frames);
    const frame =
      sheetMeta.frames[`${c.prefix}-down-idle-a`] ||
      sheetMeta.frames[`${c.prefix}-down-idle`] ||
      Object.values(sheetMeta.frames)[0];
    return frame ? { sheet, frame } : null;
  }

  private drawEntitiesSorted(
    ctx: CanvasRenderingContext2D,
    nowMs: number,
    _isNight: boolean,
    extras: Array<{ sortY: number; draw: () => void }>
  ): void {
    const queue = [...extras];
    queue.push({ sortY: this.py * SCALE, draw: () => this.drawPlayer(ctx, nowMs) });

    for (const n of this.activeNpcs) {
      queue.push({ sortY: n.y * SCALE, draw: () => this.drawNpc(ctx, n, nowMs) });
    }
    for (const a of this.farmAnimals) {
      if (a.zone === this.zoneId) {
        queue.push({ sortY: a.y * SCALE, draw: () => this.drawFarmAnimal(ctx, a, nowMs) });
      }
    }
    for (const wa of this.wildAnimals) {
      if (wa.zone === this.zoneId) {
        queue.push({ sortY: wa.y * SCALE, draw: () => drawWildAnimal(ctx, wa, nowMs, SCALE) });
      }
    }

    queue.sort((a, b) => a.sortY - b.sortY);
    for (const item of queue) item.draw();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, nowMs: number): void {
    const x = Math.round(this.px * SCALE);
    const y = Math.round(this.py * SCALE);

    ctx.fillStyle = "rgba(25, 20, 15, 0.28)";
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const key = `farmer_${this.gender === "male" ? "m" : "f"}_${((this.outfitIdx % 3) + 3) % 3}`;
    const img = this.images.get(key) || this.images.get("farmer_f_0");

    const dirRow = { down: 0, up: 1, right: 2, left: 3 }[this.pdir];
    const moving = this.pwalkPhase > 0;

    const toolFrameMap: Record<ToolKey, string> = {
      hoe: "tool-hoe",
      water: "tool-watering-can",
      sickle: "tool-sickle",
      axe: "tool-axe",
      pick: "tool-hammer",
      rod: "tool-rod",
      seed: "tool-seeds",
    };
    const toolImg = this.images.get("tools");
    const toolFrame = toolFrameMap[this.activeTool];
    const tf = this.catalogSheets.tools?.frames?.[toolFrame];
    const actionProg = this.pswingTimer > 0 ? 1 - this.pswingTimer / this.pswingMax : null;
    const fishing = this.pswingTimer <= 0 ? this.pfishing : null; // line goes out once the cast swing ends
    const pose = fishing
      ? farmerFishingPose(this.pdir, fishing.phase !== "wait") // rod jerks up on the bite and stays up while landing it
      : farmerToolPose(toolFrame, this.pdir, actionProg, moving, nowMs);
    const drawTool = () => {
      if (!toolImg || !tf) return;
      drawFarmerTool(ctx, toolImg, tf, toolFrame, pose, x, y, this.pdir);
      if (fishing) {
        drawFishingLine(ctx, pose, x, y, this.pdir, fishing.wx * SCALE, fishing.wy * SCALE, fishing.phase === "bite", fishing.phase !== "wait", nowMs);
      } else if (actionProg !== null && this.activeTool === "water" && this.pwaterTarget) {
        drawWaterDroplets(ctx, pose, x, y, this.pdir, actionProg, this.pwaterTarget.x * SCALE, this.pwaterTarget.y * SCALE);
      }
    };

    if (pose.behind) drawTool();
    if (img) {
      ctx.drawImage(img, pose.col * 24, (pose.stateRow * 4 + dirRow) * 32, 24, 32, x - 24, y - 62, 48, 64);
    }
    if (!pose.behind) drawTool();
  }

  private drawNpc(ctx: CanvasRenderingContext2D, n: PlacedNpc, nowMs: number): void {
    const c = n.char;
    const x = Math.round(n.x * SCALE);
    const y = Math.round(n.y * SCALE);
    const srx = c.ageGroup === "child" ? 9 : 12;

    ctx.fillStyle = "rgba(25, 20, 15, 0.28)";
    ctx.beginPath();
    ctx.ellipse(x, y + 2, srx, c.ageGroup === "child" ? 3 : 4, 0, 0, Math.PI * 2);
    ctx.fill();

    let dir = n.dir;
    if (this.dialogue?.npcId === c.id) {
      dir =
        this.pdir === "down"
          ? "up"
          : this.pdir === "up"
          ? "down"
          : this.pdir === "left"
          ? "right"
          : "left";
    }

    const sheetMeta = this.catalogSheets[c.sheet];
    const baseImg = this.images.get(c.sheet);
    if (!sheetMeta || !baseImg) return;

    const gbaSheet = getVillagerGbaSheet(c, baseImg, sheetMeta.frames);
    const step = Math.floor(nowMs / 220) % 2 ? "b" : "a";
    const idleBit = Math.floor(nowMs / 480) % 2 ? "b" : "a";
    const candidates = n.moving
      ? [
          `${c.prefix}-${dir}-walk-${step}`,
          `${c.prefix}-${dir}-idle`,
          `${c.prefix}-down-idle-${idleBit}`,
          `${c.prefix}-down-idle-a`,
        ]
      : [
          `${c.prefix}-${dir}-idle-${idleBit}`,
          `${c.prefix}-${dir}-idle`,
          `${c.prefix}-down-idle-${idleBit}`,
          `${c.prefix}-down-idle-a`,
        ];
    const frameName = candidates.find((nm) => Boolean(sheetMeta.frames[nm])) || `${c.prefix}-down-idle-a`;
    const f = sheetMeta.frames[frameName];
    if (f) {
      ctx.drawImage(gbaSheet, f.x, f.y, f.w, f.h, x - 24, y - 62, 48, 64);
    }
  }

  private drawFarmAnimal(ctx: CanvasRenderingContext2D, a: FarmAnimal, nowMs: number): void {
    const sheetName = a.kind === "cow" ? "cow_white" : "chicken_white";
    const sheet = this.catalogSheets[sheetName];
    const img = this.images.get(sheetName);
    const moving = Math.hypot(a.vx, a.vy) > 0.5;
    const animBit = Math.floor(nowMs / (moving ? 220 : 480)) % 2 ? "b" : "a";
    const pref = a.kind === "cow" ? "cow" : "hen";
    const frameName = `${pref}-${a.dir}-${moving ? "walk" : "idle"}-${animBit}`;
    const frame = sheet?.frames?.[frameName] || (Object.values(sheet?.frames || {})[0] as CatalogFrame | undefined);
    const x = Math.round(a.x * SCALE);
    const y = Math.round(a.y * SCALE);
    ctx.fillStyle = "rgba(25, 20, 15, 0.25)";
    ctx.beginPath();
    ctx.ellipse(x, y + 2, a.kind === "cow" ? 20 : 10, a.kind === "cow" ? 6 : 4, 0, 0, Math.PI * 2);
    ctx.fill();
    if (img && frame) {
      const offX = a.kind === "cow" ? 32 : 16;
      const offY = a.kind === "cow" ? 52 : 28;
      ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, x - offX, y - offY, frame.w * SCALE, frame.h * SCALE);
    }
  }

  private toast(text: string, kind: ToastMessage["kind"] = "info"): void {
    const id = this.nextToastId++;
    this.toasts = [...this.toasts.slice(-3), { id, text, kind }];
    this.emit();
    setTimeout(() => {
      this.toasts = this.toasts.filter((t) => t.id !== id);
      this.emit();
    }, 3600);
  }

  private playTone(freq: number, dur: number, type: OscillatorType): void {
    if (this.muted) return;
    try {
      if (!this.audioCtx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.audioCtx = new AC();
      }
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.06, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start();
      osc.stop(this.audioCtx.currentTime + dur);
    } catch {}
  }

  private saveLocal(): void {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          playerName: this.playerName,
          gender: this.gender,
          outfitIdx: this.outfitIdx,
          needsCharCreator: this.needsCharCreator,
          houseTier: this.houseTier,
          gold: this.gold,
          wood: this.wood,
          stone: this.stone,
          fodder: this.fodder,
          stamina: this.stamina,
          water: this.water,
          bag: this.bag,
          tools: this.tools,
          plots: this.plots,
          hearts: this.hearts,
          muted: this.muted,
          showTouchControls: this.showTouchControls,
        })
      );
    } catch {}
  }

  private loadLocalSave(): void {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as Record<string, unknown>;
      if (typeof d.playerName === "string") this.playerName = d.playerName;
      if (d.gender === "male" || d.gender === "female") this.gender = d.gender;
      if (typeof d.outfitIdx === "number") this.outfitIdx = d.outfitIdx;
      if (typeof d.needsCharCreator === "boolean") this.needsCharCreator = d.needsCharCreator;
      if (typeof d.houseTier === "number") this.houseTier = Math.max(1, Math.min(4, d.houseTier));
      if (typeof d.gold === "number") this.gold = d.gold;
      if (typeof d.wood === "number") this.wood = d.wood;
      if (typeof d.stone === "number") this.stone = d.stone;
      if (typeof d.fodder === "number") this.fodder = d.fodder;
      if (typeof d.stamina === "number") this.stamina = d.stamina;
      if (typeof d.water === "number") this.water = d.water;
      if (d.bag && typeof d.bag === "object" && Array.isArray((d.bag as BagState).slots)) {
        this.bag = d.bag as BagState;
      }
      if (d.tools && typeof d.tools === "object") this.tools = d.tools as Record<string, number>;
      if (d.plots && typeof d.plots === "object") this.plots = d.plots as Record<string, PlotData>;
      if (d.hearts && typeof d.hearts === "object") this.hearts = d.hearts as Record<string, number>;
      if (typeof d.muted === "boolean") this.muted = d.muted;
      if (typeof d.showTouchControls === "boolean") this.showTouchControls = d.showTouchControls;
    } catch {}
  }

  private emit(): void {
    this.snapshotCache = this.buildSnapshot();
    for (const fn of this.listeners) fn();
  }

  private buildSnapshot(): HudSnapshot {
    const nowReal = this.nowWorldMs();
    const ws = weeklyState(nowReal);
    const min = this.currentCosmeticMinute();
    const hh = String(Math.floor(min / 60) % 24).padStart(2, "0");
    const mm = String(Math.floor(min % 60)).padStart(2, "0");
    const curZ = this.currentZone();
    const isInterior = this.zoneId.startsWith("int_");
    const nearNpc = this.findNearestNpc(34);
    let interactHint: string | null = null;
    if (nearNpc) {
      interactHint = `E: Talk to ${nearNpc.char.name}`;
    } else {
      const nearPickup = (curZ?.objects || []).find(
        (o) =>
          Boolean((o as WorldObject).pickupItemId) &&
          !(o as WorldObject).collected &&
          Math.hypot((o as WorldObject).x + 8 - this.px, (o as WorldObject).y + 8 - this.py) < 28
      ) as WorldObject | undefined;
      if (nearPickup) {
        interactHint = `E: Pick up ${nearPickup.pickupLabel || "Item"}`;
      }
    }

    const rainy = isRainActive(nowReal);
    const weather = ws.season === 3 ? (rainy ? "Snowy" : "Crisp") : rainy ? "Rainy" : "Sunny";

    return {
      ready: this.ready,
      zoneId: this.zoneId,
      zoneName: curZ?.name || "Wickstead Hollow",
      isInterior,
      isIndoorPaused: isInterior,
      houseTier: this.houseTier,
      houseName: HOUSE_TIERS[this.houseTier - 1]?.name || "Modest Cabin",
      seasonIndex: ws.season,
      seasonName: ws.seasonName,
      year: ws.year,
      weekdayName: WEEKDAYS[ws.weekday] || "Sun",
      seasonCountdown: formatCountdown(ws.msLeftInSeason),
      inGraceWindow: ws.inGraceWindow,
      weather,
      cosmeticMin: min,
      timeText: `${hh}:${mm}`,
      isNight: min >= 20 * 60 || min < 5 * 60,
      stamina: this.stamina,
      maxStamina: this.maxStamina,
      water: this.water,
      waterCap: WATER_CAP[this.tools.water || 0] || 10,
      gold: this.gold,
      hearthAvailable: this.hearthAvailable,
      wood: this.wood,
      stone: this.stone,
      fodder: this.fodder,
      activeTool: this.activeTool,
      selectedSeed: this.selectedSeed,
      bagSlots: [...this.bag.slots],
      bagCap: bagSize(this.bag),
      bagTier: this.bag.tier,
      tools: { ...this.tools },
      hearts: { ...this.hearts },
      talkedToday: { ...this.talkedToday },
      playerName: this.playerName,
      gender: this.gender,
      outfitIdx: this.outfitIdx,
      muted: this.muted,
      showTouchControls: this.showTouchControls,
      session: this.session,
      activeModal: this.activeModal,
      shopContext: this.shopContext,
      dialogue: this.dialogue,
      interactHint,
      mineFloor: this.mineFloor,
      toasts: [...this.toasts],
      needsCharCreator: this.needsCharCreator,
    };
  }

  public getSeedOrder(): string[] {
    return SEED_ORDER;
  }
}

export const gameRuntime = new GameRuntime();

// Farmer portraits follow the 8765 build's outfit order (mineral_town, hearthroot, autumn); the
// web sheets above are hearthroot, autumn, mineral_town. Maps a web outfit index to a portrait index.
export const portraitOutfitIdx = (outfitIdx: number): number => ((((outfitIdx % 3) + 3) % 3) + 1) % 3;
