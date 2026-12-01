import {
  BAG_TIERS,
  COMPOST_DURATION_MULT,
  CRAFTS,
  CROPS,
  FISH_BITE_DELAY_MS,
  FISH_BITE_WINDOW_MS,
  HOUSE_TIERS,
  HOUR_MS,
  ITEMS,
  METALS,
  MINE_CHECKPOINT_FLOORS,
  MINE_MAX_FLOOR,
  PROP_HP,
  ROD_BONUS,
  SEED_ORDER,
  SEASON_NAMES,
  SMELT,
  TIER_NAMES,
  TILL_WORK,
  TOOL_POWER,
  UPGRADE_COST,
  WATER_BUFF_MS,
  WATER_CAP,
  WEEKDAYS,
  COMBO_LEAD_IN_MS,
  COMBO_STEP_GAP_MS,
  advanceCrop,
  bagAdd,
  bagCount,
  bagHas,
  bagRemove,
  bagSize,
  comboPress,
  comboSteps,
  cosmeticMinuteOfDay,
  createCropState,
  fishCatch,
  formatCountdown,
  isMineCheckpointFloor,
  isMineElevatorFloor,
  isRainActive,
  mineDepthInfo,
  remainingCropMs,
  resolveSeasonRollover,
  rollMineBreakDrops,
  sableForecast,
  sprinklerTiles,
  weeklyState,
  willFinishBeforeSeasonEnd,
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
import {
  api,
  loadStoredSession,
  saveStoredSession,
  type AuthSession,
  type MailboxEntryDTO,
  type ServerFarmRecord,
  type StreamHandle,
} from "../net/apiClient.js";
import { AudioEngine, type BgmTrackKey } from "./audioEngine.js";
import { sortAndMergeBagSlots } from "./bagHelpers.js";
import {
  buildMatsSheet,
  getVillagerGbaSheet,
  type SheetFrame,
} from "./gbaCharacterSprites.js";
import {
  DIR_VEC,
  KEY_TO_DIR,
  SRC_TILE,
  advanceGridStep,
  getTargetTile,
  heldMoveDir,
  pushDirStack,
  releaseDirStack,
  snapToWalkableTile,
  type Dir,
  type GridPlayerState,
} from "./gridMovement.js";
import { applyHouseTierToInteriors, drawHouseTierExterior } from "./houseTiers.js";
import { drawInteriorAmbience } from "./interiorEnhancer.js";
import { drawReelPanel, type ComboView } from "./reelPanel.js";
import {
  getRetroFenceRect,
  parseRetroFenceSheet,
  type RetroFenceSheet,
} from "./retroFences.js";
import {
  drawFarmerTool,
  drawFishingLine,
  drawWaterDroplets,
  farmerFishingPose,
  farmerToolPose,
} from "./toolHolding.js";
import { createWildAnimals, drawWildAnimal, updateWildAnimals, type WildAnimal } from "./wildlife.js";
import {
  MINE_ELEVATOR_TILE,
  MINE_EXIT_TILES,
  MINE_HEIGHT,
  MINE_SPAWN_TILE,
  MINE_TILE_REN,
  MINE_WIDTH,
  drawMineCavern,
  drawMineDarkness,
  drawMineRockNode,
  generateMineFloor,
  type GeneratedMineFloor,
  type MineRockNode,
} from "./mineLayout.js";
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
const TILE = SRC_TILE; // 16 source px
const TILE_REN = TILE * SCALE; // 32px classic GBA Harvest Moon square
const SAVE_KEY = "hearthroot_save_v2";

export type ToolKey = "hoe" | "water" | "sickle" | "axe" | "pick" | "rod" | "seed";

export interface DialogueChoice {
  label: string;
  onSelect: () => void;
  itemId?: string;
  sublabel?: string;
  kind?: "chat" | "gift" | "shop" | "romance" | "action" | "cancel";
}

export interface DialogueLine {
  text: string;
  speaker?: "npc" | "player" | "narrator";
  expression?: string;
  playerExpression?: string;
}

export interface DialogueSession {
  npcId: string | null;
  npcName: string;
  npcRole?: string;
  speaker: "npc" | "player" | "narrator";
  lines: DialogueLine[];
  index: number;
  hearts: number;
  maxHearts: number;
  relationship?: "friend" | "dating" | "married";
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
  | "wallet"
  | "elevator";

export interface ShopContext {
  npcId: string;
  npcName: string;
  shopMode: string;
}

export interface FarmAnimal {
  id: string;
  name: string;
  kind: "cow" | "chicken" | "pig" | "horse";
  sheet: string;
  zone: string;
  x: number;
  y: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  vx: number;
  vy: number;
  dir: "left" | "right";
  petted: boolean;
  brushed: boolean;
  produceReady: boolean;
  affection: number;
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
  heldItemId: string | null;
  hasLantern: boolean;
  bagSlots: BagSlot[];
  bagCap: number;
  bagTier: number;
  tools: Record<string, number>;
  hearts: Record<string, number>;
  relationships: Record<string, "friend" | "dating" | "married">;
  talkedToday: Record<string, number>;
  playerName: string;
  gender: "female" | "male";
  outfitIdx: number;
  muted: boolean;
  musicEnabled: boolean;
  musicVolume: number;
  showTouchControls: boolean;
  mobileRunning: boolean;
  session: AuthSession | null;
  activeFarmLabel: string;
  accessibleFarms: Array<{ id: string; label: string; biomeId: string; isRented: boolean }>;
  mailbox: MailboxEntryDTO[];
  activeModal: ActiveModal;
  shopContext: ShopContext | null;
  dialogue: DialogueSession | null;
  interactHint: string | null;
  mineFloor: number;
  mineMaxFloor: number;
  mineDeepestFloor: number;
  toasts: ToastMessage[];
  needsCharCreator: boolean;
}

interface PlotData {
  tilled: boolean;
  fertile?: boolean;
  tillWork?: number;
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

interface FloatingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  text?: string;
}

interface ZoneTransition {
  phase: "out" | "hold" | "in";
  t: number;
  outDur: number;
  holdDur: number;
  inDur: number;
  targetZone: string;
  spawnX: number;
  spawnY: number;
  dir: Dir;
  kicker: string;
  title: string;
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

function defaultFarmAnimals(): FarmAnimal[] {
  return [
    {
      id: "cow_1",
      name: "Bessie",
      kind: "cow",
      sheet: "cow_white",
      zone: "farm",
      x: 430,
      y: 196,
      minX: 392,
      maxX: 528,
      minY: 176,
      maxY: 248,
      vx: 0,
      vy: 0,
      dir: "right",
      petted: false,
      brushed: false,
      produceReady: true,
      affection: 1,
      timer: 1.4,
    },
    {
      id: "chk_1",
      name: "Clover",
      kind: "chicken",
      sheet: "chicken_white",
      zone: "farm",
      x: 520,
      y: 196,
      minX: 400,
      maxX: 560,
      minY: 176,
      maxY: 248,
      vx: 0,
      vy: 0,
      dir: "left",
      petted: false,
      brushed: false,
      produceReady: true,
      affection: 1,
      timer: 0.9,
    },
    {
      id: "chk_2",
      name: "Nutmeg",
      kind: "chicken",
      sheet: "chicken_brown",
      zone: "farm",
      x: 544,
      y: 214,
      minX: 400,
      maxX: 560,
      minY: 176,
      maxY: 248,
      vx: 0,
      vy: 0,
      dir: "right",
      petted: false,
      brushed: false,
      produceReady: true,
      affection: 1,
      timer: 1.8,
    },
  ];
}

export class GameRuntime {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private rafId = 0;
  private lastTickMs = 0;
  private listeners = new Set<() => void>();
  private snapshotCache: HudSnapshot | null = null;
  private groundCache = new Map<string, HTMLCanvasElement>();

  private ready = false;
  private zones: Record<string, WorldZone> = {};
  private interiors: Record<string, LegacyInteriorZone> = {};
  private images = new Map<string, HTMLImageElement>();
  private catalogSheets: Record<string, CatalogSheet> = {};
  private retroFenceSheet: RetroFenceSheet | null = null;
  private audio = new AudioEngine();

  private zoneId = "farm";
  private player: GridPlayerState = {
    tx: 7,
    ty: 9,
    x: 7 * TILE + 8,
    y: 9 * TILE + 12,
    dir: "down",
    moving: false,
    running: false,
    step: null,
  };
  private dirStack: Dir[] = [];
  private touchDir: Dir | null = null;
  private mobileRunning = false;
  private pendingUse: { smart: boolean; pressedAt: number } | null = null;
  private exitCooldown = 0;
  private zoneTransition: ZoneTransition | null = null;
  private particles: FloatingParticle[] = [];

  private pswingTimer = 0;
  private pswingMax = 0.22;
  private pwaterTarget: { x: number; y: number } | null = null;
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
  private hasLantern = false;
  private heldItemId: string | null = null;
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
  private sprinklers: Record<string, string> = {};
  private hearts: Record<string, number> = {};
  private relationships: Record<string, "friend" | "dating" | "married"> = {};
  private talkedToday: Record<string, number> = {};
  private chattedToday: Record<string, number> = {};
  private giftedToday: Record<string, number> = {};
  private rewardedNpcs: Record<string, boolean> = {};
  private hotSpringUtcDay = -1;
  private animalLastUtcDay = -1;
  private pickupsUtcDay = -1;
  private collectedPickups: Record<string, boolean> = {};
  private farmAnimals: FarmAnimal[] = defaultFarmAnimals();
  private wildAnimals: WildAnimal[] = createWildAnimals();

  private mineFloor = 1;
  private mineMaxFloor = 1;
  private mineDeepestFloor = 1;
  private mineLayoutData: GeneratedMineFloor | null = null;
  private mineRocks: MineRockNode[] = [];
  private mineLadder: { tx: number; ty: number } | null = null;
  private mineExitTiles = MINE_EXIT_TILES;
  private mineLightCanvas: HTMLCanvasElement | null =
    typeof document !== "undefined" ? document.createElement("canvas") : null;

  private serverClockOffsetMs = 0;
  private cosmeticShiftMs = 0;
  private indoorEnterRealMs: number | null = null;
  private pausedCosmeticMin = 9 * 60;
  private lastRealtimeSyncSec = 0;
  private lastHudMinuteText = "";

  private keys = new Set<string>();
  private muted = false;
  private musicEnabled = true;
  private musicVolume = 0.45;
  private showTouchControls =
    typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0);
  private activeModal: ActiveModal = null;
  private shopContext: ShopContext | null = null;
  private dialogue: DialogueSession | null = null;
  private session: AuthSession | null = loadStoredSession();
  private accessibleFarms: Array<{ id: string; label: string; biomeId: string; isRented: boolean }> = [];
  private activeFarmLabel = "Wickstead Hollow (Starter)";
  private mailbox: MailboxEntryDTO[] = [];
  private stream: StreamHandle | null = null;
  private toasts: ToastMessage[] = [];
  private nextToastId = 1;
  private activeNpcs: PlacedNpc[] = [];
  private lastNpcHour = -1;

  async init(): Promise<void> {
    if (this.ready) return;
    this.loadLocalSave();
    this.audio.sfxMuted = this.muted;
    this.audio.setMusicVolume(this.musicVolume);
    this.syncBgmTrack();
    this.audio.setMusicEnabled(this.musicEnabled);
    await Promise.all([this.loadWorldAndAssets(), this.syncWorldClock()]);
    this.setupHouseAndEnhancements();
    this.applySavedCollectedPickups();
    this.snapPlayerToTile(this.player.tx, this.player.ty);
    this.syncRealtimeWorld(false);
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
    window.removeEventListener("pointerdown", this.onPointerUnlock);
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("resize", this.onResize);
    this.stream?.close();
    this.audio.destroy();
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
    if (dx === 0 && dy === 0) {
      this.touchDir = null;
    } else if (Math.abs(dx) >= Math.abs(dy)) {
      this.touchDir = dx > 0 ? "right" : "left";
    } else {
      this.touchDir = dy > 0 ? "down" : "up";
    }
  }

  toggleMobileRun(): void {
    this.mobileRunning = !this.mobileRunning;
    this.emit();
  }

  setTouchControlsVisible(v: boolean): void {
    this.showTouchControls = v;
    this.saveLocal();
    this.emit();
  }

  setModal(modal: ActiveModal, shopCtx: ShopContext | null = null): void {
    this.activeModal = modal;
    this.shopContext = shopCtx;
    if (modal) {
      this.keys.clear();
      this.dirStack.length = 0;
      this.touchDir = null;
    }
    this.emit();
  }

  playTalkBlip(pitch = 1): void {
    this.audio.talkBlip(pitch);
  }

  private startToolUse(dur: number): void {
    this.pswingTimer = dur;
    this.pswingMax = dur;
  }

  private spawnParticles(x: number, y: number, color: string, count = 6, text?: string): void {
    if (text) {
      this.particles.push({ x, y, vx: 0, vy: -20, life: 1.0, maxLife: 1.0, color, text });
      return;
    }
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const sp = 16 + Math.random() * 18;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 10,
        life: 0.36,
        maxLife: 0.36,
        color,
      });
    }
  }

  setTool(tool: ToolKey): void {
    this.activeTool = tool;
    this.heldItemId = null;
    this.pfishing = null;
    this.audio.click();
    this.emit();
  }

  selectSeed(seedKey: string): void {
    this.selectedSeed = seedKey;
    this.activeTool = "seed";
    this.heldItemId = null;
    this.pfishing = null;
    this.emit();
  }

  cycleSeed(): void {
    const owned = SEED_ORDER.filter((k) => bagCount(this.bag, `seed:${k}`) > 0);
    if (owned.length === 0) {
      this.toast("No seeds in your bag — buy some at Mei's General Store!", "info");
      return;
    }
    const idx = owned.indexOf(this.selectedSeed);
    this.selectSeed(owned[(idx + 1) % owned.length]);
    this.toast(`Selected ${CROPS[this.selectedSeed]?.name || this.selectedSeed} Seeds.`, "info");
  }

  holdBagItem(itemId: string | null): void {
    if (itemId && bagCount(this.bag, itemId) <= 0) {
      this.heldItemId = null;
    } else {
      this.heldItemId = itemId;
      if (itemId) {
        const label = ITEMS[itemId]?.label || itemId;
        this.toast(`Holding ${label} — press E to interact or X to put away.`, "info");
      }
    }
    this.saveLocal();
    this.emit();
  }

  sortBag(): void {
    this.bag = {
      ...this.bag,
      slots: sortAndMergeBagSlots(this.bag.slots),
    };
    this.audio.click();
    this.toast("Sorted & stacked your rucksack.", "info");
    this.saveLocal();
    this.emit();
  }

  discardBagItem(itemId: string, qty = 1): void {
    if (this.session?.farmId) {
      this.toast("Online farm items cannot be discarded — Ship or list them on Market instead.", "warn");
      return;
    }
    if (!bagRemove(this.bag, itemId, qty)) return;
    if (this.heldItemId === itemId && bagCount(this.bag, itemId) <= 0) {
      this.heldItemId = null;
    }
    const label = itemId.startsWith("seed:")
      ? `${CROPS[itemId.slice(5)]?.name || itemId.slice(5)} Seeds`
      : ITEMS[itemId]?.label || itemId;
    this.audio.click();
    this.toast(`Discarded ${qty}x ${label}.`, "info");
    this.saveLocal();
    this.emit();
  }

  setAppearance(name: string, gender: "female" | "male", outfitIdx: number, finishCreator = false): void {
    this.playerName = name.trim() || "Farmer";
    this.gender = gender;
    this.outfitIdx = ((outfitIdx % 3) + 3) % 3;
    if (finishCreator) this.needsCharCreator = false;
    this.saveLocal();
    this.emit();
  }

  toggleMute(): void {
    this.muted = !this.muted;
    this.audio.sfxMuted = this.muted;
    this.saveLocal();
    this.emit();
  }

  toggleMusic(): void {
    this.musicEnabled = !this.musicEnabled;
    this.audio.setMusicEnabled(this.musicEnabled);
    if (this.musicEnabled) this.audio.unlockFromGesture();
    this.saveLocal();
    this.emit();
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.45));
    this.audio.setMusicVolume(this.musicVolume);
    this.saveLocal();
    this.emit();
  }

  private syncBgmTrack(): void {
    let key: BgmTrackKey = "main";
    const nowReal = Date.now() + this.serverClockOffsetMs;
    const ws = weeklyState(nowReal);
    const min = this.currentCosmeticMinute();
    const isNight = min >= 20 * 60 || min < 5 * 60;
    const rain = isRainActive(nowReal);

    if (this.zoneId === "mine") key = "mine";
    else if (this.zoneId.startsWith("int_")) key = "interior";
    else if (this.zoneId === "harbor") key = "harbor";
    else if (this.zoneId === "forest") key = "forest";
    else if (this.zoneId === "town" || this.zoneId === "town_north" || this.zoneId === "town_east") {
      key = ws.seasonDay === 7 ? "festival" : "town";
    } else if (isNight) {
      key = "night";
    } else if (rain) {
      key = "rain";
    } else if (ws.season === 1) {
      key = "summer";
    } else if (ws.season === 2) {
      key = "autumn";
    } else if (ws.season === 3) {
      key = "winter";
    }
    this.audio.setTrack(key);
  }

  resetLocalSave(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {}
    this.zoneId = "farm";
    this.houseTier = 1;
    this.stamina = 100;
    this.water = WATER_CAP[0];
    this.gold = 500;
    this.wood = 14;
    this.stone = 10;
    this.fodder = 6;
    this.hasLantern = false;
    this.heldItemId = null;
    this.bag = {
      tier: 0,
      slots: [
        { id: "seed:turnip", qty: 6 },
        { id: "seed:potato", qty: 2 },
      ],
    };
    this.tools = { hoe: 0, water: 0, sickle: 0, axe: 0, hammer: 0, rod: 0 };
    this.plots = {};
    this.sprinklers = {};
    this.hearts = {};
    this.relationships = {};
    this.talkedToday = {};
    this.chattedToday = {};
    this.giftedToday = {};
    this.rewardedNpcs = {};
    this.collectedPickups = {};
    this.farmAnimals = defaultFarmAnimals();
    this.setupHouseAndEnhancements();
    this.groundCache.clear();
    this.snapPlayerToTile(7, 9);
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
      this.stream?.updateSubscription({
        token: session.token,
        accountId: session.accountId,
        farmId: session.farmId,
      });
    } else {
      this.hearthAvailable = "0";
      this.accessibleFarms = [];
      this.mailbox = [];
      this.activeFarmLabel = "Wickstead Hollow (Local)";
      this.stream?.updateSubscription({});
      this.emit();
    }
  }

  updateBalancesFromServer(bal: BalancesDTO): void {
    this.gold = bal.coins;
    this.hearthAvailable = bal.hearthAvailable;
    this.emit();
  }

  async switchActiveFarm(farmId: string): Promise<void> {
    if (!this.session) return;
    this.session = { ...this.session, farmId };
    saveStoredSession(this.session);
    this.stream?.updateSubscription({
      token: this.session.token,
      accountId: this.session.accountId,
      farmId,
    });
    await this.syncFromServer();
    if (this.zoneId !== "farm") {
      this.enterZone("farm", 7 * TILE + 8, 9 * TILE + 12, "down", true);
    }
    this.toast(`Switched active estate to ${this.activeFarmLabel}.`, "good");
    this.emit();
  }

  async claimMailbox(): Promise<void> {
    if (!this.session) return;
    try {
      const res = await api.claimMailbox(this.session.token);
      await this.syncFromServer();
      this.audio.coin();
      this.toast(
        `Claimed mailbox: +${res.claimedItems} item(s), +${res.claimedCoins.toLocaleString()} G!`,
        "good"
      );
    } catch (e) {
      this.toast((e as Error).message || "Failed to claim mailbox.", "warn");
    }
  }

  async syncFromServer(): Promise<void> {
    if (!this.session) return;
    try {
      const list = await api.listFarms(this.session.token);
      const formatFarm = (f: ServerFarmRecord, isRented: boolean) => ({
        id: f.id,
        biomeId: f.biome_id,
        isRented,
        label:
          f.land_nft_mint === null
            ? "Wickstead Hollow (Starter)"
            : `${f.biome_id} T${f.tier}${isRented ? " (Rented)" : " Estate"}`,
      });
      this.accessibleFarms = [
        ...list.owned.map((f) => formatFarm(f, false)),
        ...list.rented.map((f) => formatFarm(f, true)),
      ];

      let farmId = this.session.farmId;
      if (!farmId || !this.accessibleFarms.some((f) => f.id === farmId)) {
        farmId = list.owned.find((f) => f.land_nft_mint === null)?.id || this.accessibleFarms[0]?.id;
        if (farmId) {
          this.session = { ...this.session, farmId };
          saveStoredSession(this.session);
          this.stream?.updateSubscription({
            token: this.session.token,
            accountId: this.session.accountId,
            farmId,
          });
        }
      }

      if (farmId) {
        const snap = await api.getFarm(this.session.token, farmId);
        const meta = this.accessibleFarms.find((f) => f.id === farmId);
        this.activeFarmLabel = meta?.label || snap.farm.biome_id;
        this.gold = snap.balances.coins;
        this.hearthAvailable = snap.balances.hearthAvailable;
        this.mailbox = snap.mailbox || [];
        if (snap.farm.house_tier && snap.farm.house_tier !== this.houseTier) {
          this.houseTier = snap.farm.house_tier;
          applyHouseTierToInteriors(this.interiors, this.zones.farm, this.houseTier);
        }
        this.wood = snap.farm.wood;
        this.stone = snap.farm.stone;
        this.fodder = snap.farm.fodder;
        if (typeof snap.farm.stamina === "number") this.stamina = snap.farm.stamina;
        if (typeof snap.farm.bag_tier === "number") this.bag.tier = Math.max(this.bag.tier, snap.farm.bag_tier);
        if (snap.farm.tools) this.tools = { ...this.tools, ...snap.farm.tools };
        if (typeof snap.farm.has_lantern === "boolean") this.hasLantern = snap.farm.has_lantern;
        if (typeof snap.farm.mine_deepest_floor === "number") {
          this.mineDeepestFloor = Math.max(1, Math.min(MINE_MAX_FLOOR, Math.floor(snap.farm.mine_deepest_floor)));
        }

        // Hydrate authoritative farm tiles & sprinklers
        const nextPlots: Record<string, PlotData> = {};
        const nextSprinklers: Record<string, string> = {};
        for (const t of snap.tiles || []) {
          const k = `${t.gridX},${t.gridY}`;
          if (t.sprinklerId) {
            nextSprinklers[k] = t.sprinklerId;
          } else if (t.tilled || t.crop) {
            nextPlots[k] = {
              tilled: Boolean(t.tilled),
              fertile: Boolean(t.fertile),
              wateredUntilMs: Number(t.wateredUntilMs || 0),
              crop: (t.crop as unknown as CropRuntime) || null,
            };
          }
        }
        this.plots = nextPlots;
        this.sprinklers = nextSprinklers;

        // Hydrate server inventory into bag slots (ensure capacity fits server items)
        const invEntries = Object.entries(snap.inventory || {}).filter(([, qty]) => qty > 0);
        const rebuilt: BagState = { tier: this.bag.tier, slots: [] };
        for (const [id, qty] of invEntries) {
          let left = bagAdd(rebuilt, id, qty);
          while (left > 0 && rebuilt.tier < BAG_TIERS.length - 1) {
            rebuilt.tier += 1;
            left = bagAdd(rebuilt, id, left);
          }
        }
        this.bag = rebuilt;
        if (this.heldItemId && bagCount(this.bag, this.heldItemId) <= 0) {
          this.heldItemId = null;
        }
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

  private async runOnlineAction(
    payload: {
      action: string;
      gridX?: number;
      gridY?: number;
      cropId?: string;
      itemId?: string;
      toolId?: string;
      qty?: number;
      floor?: number;
    }
  ): Promise<Record<string, unknown> | null> {
    if (!this.session?.farmId) return null;
    try {
      const res = await api.farmAction(this.session.token, this.session.farmId, payload);
      if (res.balances && typeof res.balances === "object") {
        const b = res.balances as BalancesDTO;
        this.gold = b.coins;
        this.hearthAvailable = b.hearthAvailable;
      }
      if (typeof res.stamina === "number") {
        this.stamina = res.stamina;
      }
      return res;
    } catch (err) {
      this.toast((err as Error).message || "Server rejected action — re-syncing.", "warn");
      void this.syncFromServer();
      return null;
    }
  }

  advanceDialogue(): void {
    if (!this.dialogue) return;
    if (this.dialogue.index + 1 < this.dialogue.lines.length) {
      const nextIdx = this.dialogue.index + 1;
      const nextLine = this.dialogue.lines[nextIdx];
      this.dialogue = {
        ...this.dialogue,
        index: nextIdx,
        speaker: nextLine.speaker || this.dialogue.speaker,
      };
      this.audio.click();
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

  async buySeed(seedKey: string): Promise<void> {
    const crop = CROPS[seedKey];
    if (!crop) return;
    if (this.gold < crop.seedPrice) {
      this.toast(`Need ${crop.seedPrice} G for ${crop.name} Seeds.`, "warn");
      return;
    }
    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "buy_seed", cropId: seedKey, qty: 1 });
      if (!res) return;
      await this.syncFromServer();
    } else {
      if (bagAdd(this.bag, `seed:${seedKey}`, 1) > 0) {
        this.toast("Your Bag is full! Sell crops or upgrade your bag.", "warn");
        return;
      }
      this.gold -= crop.seedPrice;
    }
    this.selectedSeed = seedKey;
    this.audio.coin();
    this.toast(`Bought ${crop.name} Seeds (-${crop.seedPrice} G).`, "good");
    this.saveLocal();
    this.emit();
  }

  async buyItem(itemId: string): Promise<void> {
    if (itemId === "fodder" || itemId === "wood_bundle" || itemId === "stone_bundle") {
      const spec =
        itemId === "fodder"
          ? { cost: 40, label: "3x Fodder" }
          : itemId === "wood_bundle"
          ? { cost: 80, label: "10x Seasoned Timber" }
          : { cost: 90, label: "10x Quarried Stone" };
      if (this.gold < spec.cost) {
        this.toast(`Need ${spec.cost} G for ${spec.label}.`, "warn");
        return;
      }
      if (this.session?.farmId) {
        const res = await this.runOnlineAction({ action: "buy_item", itemId, qty: 1 });
        if (!res) return;
        await this.syncFromServer();
      } else {
        this.gold -= spec.cost;
        if (itemId === "fodder") this.fodder += 3;
        else if (itemId === "wood_bundle") this.wood += 10;
        else this.stone += 10;
      }
      this.toast(`Bought ${spec.label} (-${spec.cost} G)!`, "good");
      this.audio.coin();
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
    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "buy_item", itemId, qty: 1 });
      if (!res) return;
      await this.syncFromServer();
    } else if (item.use?.stamina) {
      this.gold -= item.price;
      this.stamina = Math.min(this.maxStamina, this.stamina + item.use.stamina);
    } else {
      if (bagAdd(this.bag, itemId, 1) > 0) {
        this.toast("Your Bag is full!", "warn");
        return;
      }
      this.gold -= item.price;
    }
    this.toast(
      item.use?.stamina
        ? `Enjoyed ${item.label} (+${item.use.stamina} Stamina).`
        : `Bought ${item.label} (-${item.price} G).`,
      "good"
    );
    this.audio.coin();
    this.saveLocal();
    this.emit();
  }

  buyAnimal(kind: "chicken" | "cow" | "pig" | "horse", sheet: string, label: string, price: number): void {
    if (this.gold < price) {
      this.toast(`Need ${price.toLocaleString()} G for ${label}.`, "warn");
      return;
    }
    const PET_NAMES = ["Sunny", "Biscuit", "Mochi", "Buttercup", "Rosy", "Dandelion", "Pepper", "Bramble", "Chestnut", "Maple"];
    const idx = this.farmAnimals.length + 1;
    const name = `${PET_NAMES[idx % PET_NAMES.length]}${idx >= PET_NAMES.length ? ` ${idx}` : ""}`;
    const bounds =
      kind === "pig"
        ? { x: 100 + (idx % 5) * 14, y: 360, minX: 84, maxX: 180, minY: 348, maxY: 380 }
        : kind === "horse"
        ? { x: 420 + (idx % 5) * 14, y: 358, minX: 408, maxX: 512, minY: 340, maxY: 380 }
        : { x: 416 + (idx % 7) * 18, y: 196 + (idx % 3) * 16, minX: 392, maxX: 552, minY: 176, maxY: 248 };

    this.gold -= price;
    this.farmAnimals.push({
      id: `pet_${Date.now()}_${idx}`,
      name,
      kind,
      sheet,
      zone: "farm",
      ...bounds,
      vx: 0,
      vy: 0,
      dir: "right",
      petted: false,
      brushed: false,
      produceReady: true,
      affection: 1,
      timer: 1.2,
    });
    this.audio.heart();
    this.toast(`${name} (${label}) settled on your farm!`, "good");
    this.saveLocal();
    this.emit();
  }

  async buyBagUpgrade(): Promise<void> {
    const next = this.bag.tier + 1;
    if (next >= BAG_TIERS.length) {
      this.toast("Bag is already at maximum capacity!", "info");
      return;
    }
    const spec = BAG_TIERS[next];
    if (this.gold < spec.price) {
      this.toast(`Need ${spec.price.toLocaleString()} G for ${spec.name}.`, "warn");
      return;
    }
    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "buy_bag" });
      if (!res) return;
      await this.syncFromServer();
    } else {
      this.gold -= spec.price;
      this.bag.tier = next;
    }
    this.audio.coin();
    this.toast(`Upgraded to ${spec.name} (${spec.slots} slots)!`, "good");
    this.saveLocal();
    this.emit();
  }

  async smeltOre(barId: string): Promise<void> {
    const recipe = SMELT.find((s) => s.out === barId);
    if (!recipe) return;
    if (this.wood < recipe.wood) {
      this.toast(`Need ${recipe.wood} Wood to fire Bram's furnace.`, "warn");
      return;
    }
    if (!bagHas(this.bag, recipe.needs)) {
      const [oreId, qty] = Object.entries(recipe.needs)[0];
      this.toast(`Need ${qty}x ${ITEMS[oreId]?.label || oreId}.`, "warn");
      return;
    }
    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "smelt", itemId: barId });
      if (!res) return;
      await this.syncFromServer();
    } else {
      for (const [id, n] of Object.entries(recipe.needs)) bagRemove(this.bag, id, n);
      if (bagAdd(this.bag, recipe.out, 1) > 0) {
        for (const [id, n] of Object.entries(recipe.needs)) bagAdd(this.bag, id, n);
        this.toast("Your Bag is full — free a slot for the metal bar!", "warn");
        return;
      }
      this.wood -= recipe.wood;
    }
    this.audio.hammer();
    this.toast(`Smelted 1x ${ITEMS[recipe.out]?.label || recipe.out}!`, "good");
    this.saveLocal();
    this.emit();
  }

  async upgradeTool(tool: string): Promise<void> {
    const cur = this.tools[tool] ?? 0;
    const cost = UPGRADE_COST[cur + 1];
    if (!cost) {
      this.toast(`${tool.toUpperCase()} is already ${TIER_NAMES[cur]} tier!`, "info");
      return;
    }
    if (this.gold < cost.gold) {
      this.toast(`Need ${cost.gold.toLocaleString()} G to upgrade ${tool}.`, "warn");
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
    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "upgrade_tool", toolId: tool });
      if (!res) return;
      await this.syncFromServer();
    } else {
      for (const [mat, qty] of Object.entries(cost.needs)) bagRemove(this.bag, mat, qty);
      this.gold -= cost.gold;
      this.wood -= cost.wood;
      this.tools[tool] = cur + 1;
    }
    if (tool === "water") this.water = WATER_CAP[this.tools.water] || 20;
    this.audio.hammer();
    this.toast(`Forged ${TIER_NAMES[this.tools[tool]]} ${tool}!`, "good");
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

    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "upgrade_house" });
      if (!res) return;
      await this.syncFromServer();
    } else {
      this.gold -= spec.gold;
      this.wood -= spec.wood;
      this.stone -= spec.stone;
      for (const [id, qty] of Object.entries(spec.needs)) bagRemove(this.bag, id, qty);
      this.houseTier = next;
    }
    applyHouseTierToInteriors(this.interiors, this.zones.farm, this.houseTier);
    this.stamina = this.maxStamina;
    this.audio.morning();
    this.toast(`Built Tier ${this.houseTier}: ${spec.name}! ${spec.unlocks}`, "good");
    this.saveLocal();
    this.emit();
  }

  async craftRecipe(recipeOutId: string): Promise<void> {
    const r = CRAFTS.find((c) => c.out === recipeOutId);
    if (!r) return;
    if (r.key && this.hasLantern) {
      this.toast("You already crafted the Miner's Lantern!", "info");
      return;
    }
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
    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "craft", itemId: recipeOutId });
      if (!res) return;
      await this.syncFromServer();
    } else {
      if (!r.key && bagAdd(this.bag, r.out, 1) > 0) {
        this.toast("Bag full! Make space before crafting.", "warn");
        return;
      }
      this.wood -= r.res.wood || 0;
      this.stone -= r.res.stone || 0;
      this.fodder -= r.res.fodder || 0;
      for (const [id, qty] of Object.entries(r.needs)) bagRemove(this.bag, id, qty);
      if (r.key) this.hasLantern = true;
    }
    this.audio.hammer();
    this.toast(`Crafted ${r.label || ITEMS[r.out]?.label || r.out}!`, "good");
    this.saveLocal();
    this.emit();
  }

  async sellBagItem(itemId: string, qty = 1): Promise<void> {
    const item = ITEMS[itemId];
    if (!item?.price) {
      this.toast("That item cannot be shipped.", "warn");
      return;
    }
    if (bagCount(this.bag, itemId) < qty) return;
    const earned = item.price * qty;
    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "ship", itemId, qty });
      if (!res) return;
      await this.syncFromServer();
    } else {
      bagRemove(this.bag, itemId, qty);
      this.gold += earned;
    }
    if (this.heldItemId === itemId && bagCount(this.bag, itemId) <= 0) this.heldItemId = null;
    this.audio.coin();
    this.toast(`Shipped ${qty}x ${item.label} for +${earned} G!`, "good");
    this.saveLocal();
    this.emit();
  }

  async eatBagItem(itemId: string): Promise<void> {
    const item = ITEMS[itemId];
    if (!item?.use?.stamina) return;
    if (bagCount(this.bag, itemId) <= 0) return;
    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "eat", itemId });
      if (!res) return;
      await this.syncFromServer();
    } else {
      bagRemove(this.bag, itemId, 1);
      this.stamina = Math.min(this.maxStamina, this.stamina + item.use.stamina);
    }
    if (this.heldItemId === itemId && bagCount(this.bag, itemId) <= 0) this.heldItemId = null;
    this.audio.heart();
    this.spawnParticles(this.player.x, this.player.y - 24, "#85cf48", 6, `STA +${item.use.stamina}`);
    this.toast(`Ate ${item.label} (+${item.use.stamina} Stamina).`, "good");
    this.saveLocal();
    this.emit();
  }

  async restAtHome(mode: "nap" | "inn" = "nap"): Promise<void> {
    if (mode === "inn") {
      if (this.gold < 40) {
        this.toast("Rosewood Inn room costs 40 G.", "warn");
        return;
      }
      this.gold -= 40;
      this.stamina = this.maxStamina;
      this.toast("Slept soundly at Rosewood Inn — Stamina fully restored!", "good");
    } else {
      if (this.session?.farmId) {
        const res = await this.runOnlineAction({ action: "rest" });
        if (!res) return;
        this.stamina = this.maxStamina;
      } else {
        const heal = this.houseTier >= 3 ? this.maxStamina : Math.round(this.maxStamina * 0.75);
        this.stamina = Math.min(this.maxStamina, this.stamina + heal);
      }
      this.toast("Rested in your bed — feeling refreshed!", "good");
    }
    this.activeModal = null;
    this.audio.morning();
    this.saveLocal();
    this.emit();
  }

  /** pressedAt: when the input happened (performance.now clock); key events pass their own timestamp. */
  triggerPrimaryAction(pressedAt = performance.now(), smartInteract = true): void {
    if (this.dialogue) {
      this.advanceDialogue();
      return;
    }
    if (this.activeModal || this.zoneTransition) return;
    if (this.pfishing) {
      if (this.pswingTimer <= 0) this.fishingPress(pressedAt);
      return;
    }
    // Buffer action mid-step exactly like localhost:8765 so inputs never feel dropped
    if (this.player.step) {
      this.pendingUse = { smart: smartInteract, pressedAt };
      return;
    }

    const nowMs = this.nowWorldMs();
    const { tx, ty, key, cx: wx, cy: wy } = getTargetTile(this.player);
    const curZ = this.currentZone();
    const objects = (curZ.objects || []) as WorldObject[];

    // 0. Held item interactions (Sprinkler/Compost placement, Shipping Bin, Captain Finn fish sale, gifting, eating)
    if (this.heldItemId && bagCount(this.bag, this.heldItemId) > 0) {
      const heldDef = ITEMS[this.heldItemId];
      if (this.zoneId === "farm" && heldDef?.place && this.isFarmTile(tx, ty)) {
        void this.placeHeldOnTile(this.heldItemId, heldDef.place, tx, ty);
        return;
      }
      const shipBin = objects.find((o) => o.frame === "shipping-bin" && Math.hypot(o.x + 12 - wx, o.y + 12 - wy) < 30);
      if (shipBin && heldDef?.price) {
        void this.sellBagItem(this.heldItemId, 1);
        return;
      }
      if (this.zoneId === "harbor" && this.heldItemId.startsWith("fish-")) {
        const finn = this.activeNpcs.find((n) => n.char.id === "finn" && Math.hypot(n.x - this.player.x, n.y - this.player.y) < 42);
        if (finn && heldDef) {
          const val = heldDef.price + 20;
          bagRemove(this.bag, this.heldItemId, 1);
          this.gold += val;
          if (bagCount(this.bag, this.heldItemId) <= 0) this.heldItemId = null;
          this.audio.coin();
          this.dialogue = {
            npcId: finn.char.id,
            npcName: finn.char.name,
            speaker: "npc",
            lines: [{ text: `Har! Now THAT'S a fresh ${heldDef.label}! Here's ${val} G cash on the dock (+20 G dock bonus)!`, expression: "laughing" }],
            index: 0,
            hearts: this.npcHearts(finn.char.id),
            maxHearts: 10,
          };
          this.saveLocal();
          this.emit();
          return;
        }
      }
      const nearNpc = this.findNearestNpc(38);
      if (nearNpc) {
        this.giveGiftToNpc(nearNpc.char, this.heldItemId);
        return;
      }
      if (heldDef?.use?.stamina) {
        void this.eatBagItem(this.heldItemId);
        return;
      }
    }

    // 1. Nearby pickupable resource (beach seashells/driftwood, mountain logs/stone/herbs/mushrooms)
    for (const o of objects) {
      if (o.pickupItemId && !o.collected && Math.hypot(o.x + 8 - this.player.x, o.y + 8 - this.player.y) < 28) {
        const q = o.pickupQty || 1;
        if (o.pickupItemId !== "wood" && o.pickupItemId !== "stone" && bagAdd(this.bag, o.pickupItemId, q) > 0) {
          this.toast("Bag full! Ship items or upgrade your rucksack.", "warn");
          return;
        }
        o.collected = true;
        if (o.pickupKey) this.collectedPickups[o.pickupKey] = true;
        if (o.pickupItemId === "wood") this.wood += q;
        else if (o.pickupItemId === "stone") this.stone += q;
        this.audio.pickup();
        this.spawnParticles(o.x + 8, o.y + 4, "#ffe066", 6, `+${q} ${o.pickupLabel || ITEMS[o.pickupItemId]?.label || o.pickupItemId}`);
        this.toast(`Picked up ${q}x ${o.pickupLabel || ITEMS[o.pickupItemId]?.label || o.pickupItemId}!`, "good");
        this.saveLocal();
        this.emit();
        return;
      }
    }

    // 2. Nearby NPC (including across shop counters)
    const nearNpc = this.findNearestNpc(40);
    if (nearNpc) {
      this.talkToNpc(nearNpc);
      return;
    }

    // 2b. Enter indoor door or staircase directly with E
    if (smartInteract) {
      const doorExit = (curZ.exits || []).find(
        (ex) => ex.to.startsWith("int_") && tx >= ex.x0 && tx <= ex.x1 && ty >= ex.y0 && ty <= ex.y1
      );
      if (doorExit) {
        this.enterZone(doorExit.to, doorExit.spawnX, doorExit.spawnY, doorExit.dir as Dir);
        return;
      }
    }

    // 3. Barn/coop/ranch animals
    for (const a of this.farmAnimals) {
      if (a.zone === this.zoneId && Math.hypot(a.x - this.player.x, a.y - this.player.y) < 30) {
        if (!a.petted) {
          a.petted = true;
          a.affection = Math.min(10, a.affection + 1);
          this.spawnParticles(a.x, a.y - 18, "#ff8fb8", 5, "♥");
          this.toast(`Petted ${a.name} (${a.kind})! ♥`, "good");
        }
        if (a.produceReady && a.kind !== "horse") {
          const out =
            a.kind === "cow"
              ? a.affection >= 3 || a.brushed
                ? "gold-milk"
                : "fresh-milk"
              : a.kind === "pig"
              ? "truffle"
              : "egg";
          if (bagAdd(this.bag, out, 1) === 0) {
            a.produceReady = false;
            this.spawnParticles(a.x, a.y - 24, "#fffcf2", 6, ITEMS[out]?.label || out);
            this.toast(`Collected ${ITEMS[out]?.label || out} from ${a.name}!`, "good");
          } else {
            this.toast("Bag full!", "warn");
          }
        }
        this.audio.heart();
        this.saveLocal();
        this.emit();
        return;
      }
    }

    // 4. Interior furniture interaction
    if (this.zoneId.startsWith("int_")) {
      const iz = this.interiors[this.zoneId];
      const legacy = getLegacy();
      for (const f of iz?.furniture || []) {
        const hitTarget = tx >= f.tx && tx < f.tx + (f.w || 1) && ty >= f.ty && ty < f.ty + (f.h || 1);
        const fx = (f.tx + (f.w || 1) * 0.5) * TILE;
        const fy = (f.ty + (f.h || 1) * 0.5) * TILE;
        if (hitTarget || Math.hypot(fx - wx, fy - wy) < 22) {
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
            this.audio.heart();
            this.toast("Simmered a warm cottage tea at your kitchen (+20 Stamina)!", "good");
            this.saveLocal();
            this.emit();
            return;
          }
          if (f.bookIdx !== undefined && legacy.LIBRARY_BOOKS?.[f.bookIdx]) {
            const bk = legacy.LIBRARY_BOOKS[f.bookIdx];
            const pages = bk.pages || bk.lines || ["An old Brindlewick archive volume."];
            this.dialogue = {
              npcId: null,
              npcName: bk.title,
              speaker: "narrator",
              lines: pages.map((text) => ({ text, speaker: "narrator" })),
              index: 0,
              hearts: 0,
              maxHearts: 0,
            };
            this.emit();
            return;
          }
          if (f.ledger) {
            this.dialogue = {
              npcId: null,
              npcName: "Brindlewick Town Charter & Ledger",
              speaker: "narrator",
              lines: [
                { text: `Population: ${legacy.CHARACTERS.length} residents across 15 homes & shops.`, speaker: "narrator" },
                { text: `Active farm plots: ${Object.keys(this.plots).length} · Active sprinklers: ${Object.keys(this.sprinklers).length}.`, speaker: "narrator" },
              ],
              index: 0,
              hearts: 0,
              maxHearts: 0,
            };
            this.emit();
            return;
          }
          if (f.shop) {
            const keeper = this.activeNpcs.find((n) => n.char.shopMode === f.shop);
            if (keeper) {
              this.setModal("shop", { npcId: keeper.char.id, npcName: keeper.char.name, shopMode: f.shop });
            } else {
              this.toast("Nobody is behind the counter right now — check back during shop hours!", "info");
            }
            return;
          }
          if (f.read) {
            this.dialogue = {
              npcId: null,
              npcName: f.read.title,
              speaker: "narrator",
              lines: f.read.lines.map((text) => ({ text, speaker: "narrator" })),
              index: 0,
              hearts: 0,
              maxHearts: 0,
            };
            this.emit();
            return;
          }
          if (f.inspect || f.label) {
            this.toast(String(f.inspect || f.label), "info");
            return;
          }
        }
      }
    }

    // 5. Special farm & world structures
    for (const o of objects) {
      if (Math.hypot(o.x + 12 - wx, o.y + 12 - wy) < 28) {
        if (o.frame === "shipping-bin") {
          void this.shipAllSellablesFromBag();
          return;
        }
        if (o.frame === "well") {
          this.water = WATER_CAP[this.tools.water || 0] || 10;
          this.audio.water();
          this.spawnParticles(wx, wy, "#5baae8", 8, "Refilled!");
          this.toast("Refilled Watering Can at the well!", "good");
          this.emit();
          return;
        }
        if (o.frame === "workbench" || o.kind === "workbench") {
          this.setModal("bag");
          return;
        }
        if (o.hotspring) {
          void this.useHotSpring();
          return;
        }
        if (o.sign) {
          this.dialogue = {
            npcId: null,
            npcName: "Wooden Signpost",
            speaker: "narrator",
            lines: [{ text: o.sign, speaker: "narrator" }],
            index: 0,
            hearts: 0,
            maxHearts: 0,
          };
          this.emit();
          return;
        }
      }
    }
    // Forest hot spring pool bounds check
    if (this.zoneId === "forest" && tx >= 27 && tx <= 34 && ty >= 17 && ty <= 22) {
      void this.useHotSpring();
      return;
    }

    // 6. Mine Floor interaction
    if (this.zoneId === "mine") {
      if (this.isTargetingMineElevator(tx, ty)) {
        this.setModal("elevator");
        return;
      }
      if (this.mineLadder && Math.abs(tx - this.mineLadder.tx) <= 1 && Math.abs(ty - this.mineLadder.ty) <= 1) {
        this.descendMineLadder();
        return;
      }
      const rockIdx = this.mineRocks.findIndex((r) => r.tx === tx && r.ty === ty);
      const fallbackIdx = rockIdx >= 0 ? rockIdx : this.mineRocks.findIndex((r) => Math.abs(r.tx - tx) <= 1 && Math.abs(r.ty - ty) <= 1);
      if (fallbackIdx >= 0 && this.spendStamina(1)) {
        const rock = this.mineRocks[fallbackIdx];
        const power = TOOL_POWER[this.tools.hammer || 0] || 1;
        rock.hp -= power;
        this.startToolUse(0.24);
        this.audio.hammer();
        if (rock.hp <= 0) {
          this.mineRocks.splice(fallbackIdx, 1);
          void this.resolveMineRockBreak(rock);
        } else {
          this.spawnParticles(rock.tx * TILE + 8, rock.ty * TILE + 8, "#a4b0c7", 4, `${rock.maxHp - rock.hp}/${rock.maxHp}`);
        }
        this.emit();
        return;
      }
    }

    // 7. Outdoor choppable / breakable props
    for (let i = objects.length - 1; i >= 0; i--) {
      const o = objects[i];
      if (!o.propType || Math.hypot(o.x + 8 - wx, o.y + 8 - wy) > 24) continue;
      if ((o.propType === "tree" || o.propType === "stump" || o.propType === "branch") && this.activeTool !== "axe") {
        continue;
      }
      if (o.propType === "rock" && this.activeTool !== "pick") continue;
      if (!this.spendStamina(3)) return;
      this.startToolUse(0.24);
      const isRock = o.propType === "rock";
      const dmg = TOOL_POWER[isRock ? this.tools.hammer || 0 : this.tools.axe || 0] || 1;
      o.hp = (o.hp || 1) - dmg;
      if (isRock) this.audio.hammer();
      else this.audio.axe();
      if (o.hp <= 0) {
        objects.splice(i, 1);
        const qty = o.dropQty || 1;
        if (o.drop === "stone") {
          this.stone += qty;
          void this.runOnlineAction({ action: "break_rock", qty });
        } else {
          this.wood += qty;
          void this.runOnlineAction({ action: "chop_wood", qty });
        }
        this.spawnParticles(o.x + 8, o.y + 8, isRock ? "#a4b0c7" : "#cf8d51", 8, `+${qty} ${o.drop === "stone" ? "Stone" : "Wood"}`);
        this.toast(`+${qty} ${o.drop === "stone" ? "Stone" : "Wood"}!`, "good");
        this.saveLocal();
      } else {
        this.spawnParticles(o.x + 8, o.y + 8, isRock ? "#a4b0c7" : "#cf8d51", 4);
      }
      this.emit();
      return;
    }

    // 8. Farming tile actions on "farm"
    if (this.zoneId === "farm" && this.isFarmTile(tx, ty)) {
      const plot = this.plots[key];

      // Harvest ripe crop regardless of equipped tool
      if (plot?.crop && plot.crop.stage >= 3) {
        void this.harvestPlot(tx, ty, key, plot);
        return;
      }

      // Inspect growing crop on E (smartInteract)
      if (smartInteract && plot?.crop && plot.crop.stage < 3 && this.activeTool !== "water" && this.activeTool !== "sickle") {
        const rem = remainingCropMs(plot.crop, nowMs, { rainActive: isRainActive(nowMs) });
        const name = CROPS[plot.crop.type]?.name || plot.crop.type;
        this.spawnParticles(wx, wy - 6, "#fff2a6", 1, `${name}: ${formatCountdown(rem)}`);
        return;
      }

      // Pick up placed sprinkler or untill empty soil with Pick/Hammer
      if (this.activeTool === "pick") {
        if (this.sprinklers[key]) {
          const sprId = this.sprinklers[key];
          if (bagAdd(this.bag, sprId, 1) > 0) {
            this.toast("Bag full — cannot pick up sprinkler.", "warn");
            return;
          }
          delete this.sprinklers[key];
          this.startToolUse(0.22);
          this.audio.hammer();
          this.toast(`Picked up ${ITEMS[sprId]?.label || sprId}.`, "info");
          void this.runOnlineAction({ action: "remove_sprinkler", gridX: tx, gridY: ty });
          this.saveLocal();
          this.emit();
          return;
        }
        if (plot?.tilled && !plot.crop && this.spendStamina(1)) {
          delete this.plots[key];
          this.startToolUse(0.22);
          this.audio.hammer();
          this.spawnParticles(wx, wy, "#bf8a52", 5);
          void this.runOnlineAction({ action: "untill", gridX: tx, gridY: ty });
          this.saveLocal();
          this.emit();
          return;
        }
      }

      if (this.activeTool === "hoe") {
        if (this.sprinklers[key] || plot?.tilled) return;
        if (!this.spendStamina(1)) return;
        this.startToolUse(0.24);
        this.audio.hoe();
        const power = TOOL_POWER[this.tools.hoe || 0] || 1;
        const nextWork = (plot?.tillWork || 0) + power;
        if (nextWork >= TILL_WORK) {
          this.plots[key] = { tilled: true, wateredUntilMs: 0, crop: null };
          this.spawnParticles(wx, wy, "#bf8a52", 6);
          void this.runOnlineAction({ action: "till", gridX: tx, gridY: ty });
        } else {
          this.plots[key] = { tilled: false, tillWork: nextWork, wateredUntilMs: 0, crop: null };
          this.spawnParticles(wx, wy, "#bf8a52", 3, `${nextWork}/${TILL_WORK}`);
        }
        this.saveLocal();
        this.emit();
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
        this.startToolUse(0.24);
        bagRemove(this.bag, seedId, 1);
        const watered = plot.wateredUntilMs > nowMs ? plot.wateredUntilMs : 0;
        plot.crop = createCropState(this.selectedSeed, spec, nowMs, {
          fertile: Boolean(plot.fertile),
          wateredUntilMs: watered,
          seasonIndex: ws.season,
        });
        this.audio.seed();
        const check = willFinishBeforeSeasonEnd(spec, nowMs, {
          fertile: Boolean(plot.fertile),
          watered: watered > nowMs,
        });
        this.spawnParticles(wx, wy, "#edd09a", 5, check.finishesInSeason ? undefined : "Near season end!");
        if (!check.finishesInSeason) {
          this.toast(`${spec.name} may finish in Monday Frost Grace (${formatCountdown(ws.msLeftInSeason)} left in season).`, "info");
        }
        void this.runOnlineAction({ action: "plant", gridX: tx, gridY: ty, cropId: this.selectedSeed });
        this.saveLocal();
        this.emit();
        return;
      }

      if (this.activeTool === "water") {
        if (!plot?.tilled) return;
        if (this.water <= 0) {
          this.toast("Watering Can is empty! Refill at your farm well or river.", "warn");
          return;
        }
        if (!this.spendStamina(1)) return;
        this.startToolUse(0.36);
        this.pwaterTarget = { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
        this.water -= 1;
        plot.wateredUntilMs = nowMs + WATER_BUFF_MS;
        if (plot.crop) plot.crop.wateredUntilMs = Math.max(plot.crop.wateredUntilMs || 0, plot.wateredUntilMs);
        this.audio.water();
        this.spawnParticles(wx, wy, "#5baae8", 6);
        void this.runOnlineAction({ action: "water", gridX: tx, gridY: ty });
        this.saveLocal();
        this.emit();
        return;
      }

      if (this.activeTool === "sickle" && plot?.crop) {
        if (this.spendStamina(1)) {
          this.startToolUse(0.22);
          plot.crop = null;
          this.audio.sickle();
          this.spawnParticles(wx, wy, "#85cf48", 5, "Cleared");
          void this.runOnlineAction({ action: "sickle", gridX: tx, gridY: ty });
          this.saveLocal();
          this.emit();
        }
        return;
      }
    }

    // 8b. Refill watering can directly at any water tile
    if (this.activeTool === "water" && this.isWaterTile(tx, ty)) {
      this.startToolUse(0.32);
      this.water = WATER_CAP[this.tools.water || 0] || 10;
      this.audio.water();
      this.spawnParticles(wx, wy, "#5baae8", 8, "Refilled!");
      this.toast("Refilled Watering Can!", "good");
      this.emit();
      return;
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
      this.audio.splash();
      this.spawnParticles(water.x, water.y, "#c4eeff", 6);
      if (session?.farmId) {
        f.online = true;
        f.biteAt = Infinity;
        api
          .farmAction(session.token, session.farmId, { action: "fish_cast" })
          .then((r) => {
            if (this.pfishing === f) f.biteAt = performance.now() + Number(r.biteInMs);
            if (typeof r.stamina === "number") this.stamina = r.stamina;
          })
          .catch((err: Error) => {
            if (this.pfishing === f) this.pfishing = null;
            this.stamina = Math.min(this.maxStamina, this.stamina + 3);
            this.toast(err.message || "Couldn't reach the server to cast.", "warn");
            this.emit();
          });
      }
    }
  }

  private async placeHeldOnTile(itemId: string, placeKind: string, tx: number, ty: number): Promise<void> {
    const key = `${tx},${ty}`;
    const cx = tx * TILE + 8;
    const cy = ty * TILE + 8;
    if (placeKind === "sprinkler") {
      if (this.plots[key]?.crop || this.sprinklers[key]) {
        this.toast("Clear the tile before placing a sprinkler.", "warn");
        return;
      }
      if (this.session?.farmId) {
        const res = await this.runOnlineAction({ action: "place_sprinkler", gridX: tx, gridY: ty, itemId });
        if (!res) return;
        await this.syncFromServer();
      } else {
        bagRemove(this.bag, itemId, 1);
        delete this.plots[key];
        this.sprinklers[key] = itemId;
      }
      if (bagCount(this.bag, itemId) <= 0) this.heldItemId = null;
      this.audio.seed();
      this.spawnParticles(cx, cy, "#5baae8", 8, "Sprinkler set!");
      this.toast(`Placed ${ITEMS[itemId]?.label || itemId}! It waters nearby tilled soil automatically.`, "good");
    } else if (placeKind === "compost") {
      const plot = this.plots[key];
      if (!plot?.tilled) {
        this.toast("Till the soil with your Hoe before applying Compost!", "warn");
        return;
      }
      if (plot.fertile) {
        this.toast("This tile is already composted.", "info");
        return;
      }
      if (this.session?.farmId) {
        const res = await this.runOnlineAction({ action: "compost", gridX: tx, gridY: ty });
        if (!res) return;
        await this.syncFromServer();
      } else {
        bagRemove(this.bag, itemId, 1);
        plot.fertile = true;
      }
      if (bagCount(this.bag, itemId) <= 0) this.heldItemId = null;
      this.audio.seed();
      this.spawnParticles(cx, cy, "#7a4f28", 8, "Composted!");
      this.toast("Applied Compost! Crops here grow 33% faster.", "good");
    }
    this.saveLocal();
    this.emit();
  }

  private async harvestPlot(tx: number, ty: number, key: string, plot: PlotData): Promise<void> {
    if (!plot.crop) return;
    const cropSpec = CROPS[plot.crop.type];
    const nowMs = this.nowWorldMs();
    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "harvest", gridX: tx, gridY: ty });
      if (!res) return;
      await this.syncFromServer();
    } else {
      if (bagAdd(this.bag, plot.crop.type, 1) > 0) {
        this.toast("Bag full! Empty a slot before harvesting.", "warn");
        return;
      }
      if (cropSpec?.regrowHours && plot.crop.picksLeft > 1) {
        plot.crop.picksLeft -= 1;
        plot.crop.stage = 0;
        plot.crop.progressMs = 0;
        plot.crop.targetMs = Math.max(
          1000,
          Math.round(cropSpec.regrowHours * HOUR_MS * (plot.fertile ? COMPOST_DURATION_MULT : 1))
        );
        plot.crop.lastTickMs = nowMs;
      } else {
        plot.crop = null;
      }
    }
    this.startToolUse(0.2);
    this.audio.pickup();
    this.spawnParticles(tx * TILE + 8, ty * TILE + 4, "#a8e36b", 7, cropSpec?.name || "Crop");
    this.toast(`Harvested ${cropSpec?.name || "Crop"}!`, "good");
    this.saveLocal();
    this.emit();
  }

  private isTargetingMineElevator(tx: number, ty: number): boolean {
    if (this.zoneId !== "mine" || !isMineElevatorFloor(this.mineFloor)) return false;
    if (tx === MINE_ELEVATOR_TILE.tx && ty === MINE_ELEVATOR_TILE.ty) return true;
    return (
      Math.abs(this.player.tx - MINE_ELEVATOR_TILE.tx) <= 1 &&
      Math.abs(this.player.ty - MINE_ELEVATOR_TILE.ty) <= 1 &&
      (this.player.dir === "left" || (this.player.dir === "up" && this.player.tx === MINE_ELEVATOR_TILE.tx))
    );
  }

  private announceCheckpointUnlock(prevDeepest: number, nextDeepest: number): void {
    if (nextDeepest <= prevDeepest) return;
    for (const cp of MINE_CHECKPOINT_FLOORS) {
      if (prevDeepest < cp && nextDeepest >= cp) {
        this.audio.pickup();
        this.toast(`Checkpoint unlocked! Mine Elevator can now reach B${cp}!`, "good");
      }
    }
  }

  private descendMineLadder(): void {
    if (this.mineFloor >= MINE_MAX_FLOOR) {
      this.toast(`You reached the deepest crystal floor (B${MINE_MAX_FLOOR})!`, "info");
      return;
    }
    const prevDeepest = this.mineDeepestFloor;
    this.mineFloor += 1;
    this.mineMaxFloor = Math.max(this.mineMaxFloor, this.mineFloor);
    this.mineDeepestFloor = Math.max(this.mineDeepestFloor, this.mineFloor);
    this.buildMineFloor();
    this.snapPlayerToTile(MINE_SPAWN_TILE.tx, MINE_SPAWN_TILE.ty);
    this.player.dir = "down";
    this.exitCooldown = 0.35;
    this.audio.door();
    const depth = mineDepthInfo(this.mineFloor);
    this.toast(`Descended to B${this.mineFloor} (-${depth.depthMeters}m) · ${depth.label}`, "info");
    if (!this.session?.farmId && isMineCheckpointFloor(this.mineFloor)) {
      this.announceCheckpointUnlock(prevDeepest, this.mineDeepestFloor);
    }
    this.saveLocal();
    this.emit();
  }

  public async rideMineElevator(targetFloor: number): Promise<void> {
    if (this.zoneId !== "mine") return;
    if (!isMineElevatorFloor(targetFloor)) {
      this.toast("Mine elevator only stops at B1, B5, B10, B15, B20, and B25.", "warn");
      return;
    }
    if (targetFloor > this.mineDeepestFloor) {
      this.toast(`Reach B${targetFloor} via ladders first to unlock this stop.`, "warn");
      return;
    }
    if (targetFloor === this.mineFloor) {
      this.setModal(null);
      return;
    }
    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "mine_elevator", floor: targetFloor });
      if (!res) return;
      if (typeof res.deepestFloor === "number") {
        this.mineDeepestFloor = Math.max(this.mineDeepestFloor, Math.min(MINE_MAX_FLOOR, res.deepestFloor));
      }
    }
    this.mineFloor = targetFloor;
    this.mineMaxFloor = Math.max(this.mineMaxFloor, targetFloor);
    this.buildMineFloor();
    this.snapPlayerToTile(MINE_SPAWN_TILE.tx, MINE_SPAWN_TILE.ty);
    this.player.dir = "down";
    this.exitCooldown = 0.35;
    this.activeModal = null;
    this.audio.door();
    const depth = mineDepthInfo(this.mineFloor);
    this.toast(`Elevator arrived at B${targetFloor} (-${depth.depthMeters}m) · ${depth.label}`, "good");
    this.saveLocal();
    this.emit();
  }

  private async resolveMineRockBreak(rock: MineRockNode): Promise<void> {
    let stoneQty = 1;
    let bonusItemId: string | null = null;
    let ladderFound = !this.mineLadder && (this.mineRocks.length <= 4 || Math.random() < 0.22);

    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "mine_swing", floor: this.mineFloor });
      if (!res) return;
      stoneQty = typeof res.stoneQty === "number" ? res.stoneQty : 1;
      if (typeof res.bonusItemId === "string") {
        bonusItemId = res.bonusItemId;
      } else if (typeof res.dropId === "string" && res.dropId !== "stone") {
        bonusItemId = res.dropId;
      }
      if (typeof res.maxFloor === "number") {
        this.mineMaxFloor = Math.max(this.mineMaxFloor, res.maxFloor);
      }
      if (typeof res.deepestFloor === "number") {
        const prevDeepest = this.mineDeepestFloor;
        this.mineDeepestFloor = Math.max(this.mineDeepestFloor, Math.min(MINE_MAX_FLOOR, res.deepestFloor));
        this.announceCheckpointUnlock(prevDeepest, this.mineDeepestFloor);
      }
      if (typeof res.ladderFound === "boolean") ladderFound = !this.mineLadder && res.ladderFound;
      await this.syncFromServer();
    } else {
      const rolled = rollMineBreakDrops(this.mineFloor, Math.random());
      stoneQty = rolled.stoneQty;
      bonusItemId = rolled.bonusItemId;
      this.stone += stoneQty;
      if (bonusItemId && bagAdd(this.bag, bonusItemId, 1) > 0) {
        this.toast("Bag full! Couldn't fit ore.", "warn");
      }
    }

    const px = rock.tx * TILE + 8;
    const py = rock.ty * TILE + 8;
    this.spawnParticles(px, py, "#b9bec9", 6, `+${stoneQty} Stone`);

    if (bonusItemId) {
      const label = ITEMS[bonusItemId]?.label || bonusItemId;
      const glintColor =
        bonusItemId === "diamond"
          ? "#8ff0ff"
          : bonusItemId.includes("platinum")
          ? "#9fe0e0"
          : bonusItemId.includes("gold")
          ? "#ffe066"
          : "#dce6f2";
      this.spawnParticles(px, py - 8, glintColor, bonusItemId === "diamond" ? 14 : 9, `+1 ${label}`);
      this.audio.pickup();
      this.toast(
        bonusItemId === "diamond"
          ? `Ultra-rare! Found +1 ${label} & +${stoneQty} Stone!`
          : `Rare find! +1 ${label} (+${stoneQty} Stone)`,
        "good"
      );
    } else {
      this.toast(`+${stoneQty} Stone`, "info");
    }

    if (ladderFound) {
      this.mineLadder = { tx: rock.tx, ty: rock.ty };
      this.audio.pickup();
      this.toast("A ladder down to the next floor appeared!", "good");
    }
    this.saveLocal();
    this.emit();
  }

  private async useHotSpring(): Promise<void> {
    const utcDay = weeklyState(this.nowWorldMs()).utcDay;
    if (this.hotSpringUtcDay === utcDay) {
      this.toast("You already soaked in the Pinewood Hot Spring today (UTC).", "info");
      return;
    }
    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "hot_spring" });
      if (!res) return;
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + 50);
    }
    this.hotSpringUtcDay = utcDay;
    this.audio.morning();
    this.spawnParticles(this.player.x, this.player.y - 20, "#c4eeff", 10, "STA +50");
    this.toast("Soaked in the Mountain Hot Spring (+50 Stamina)!", "good");
    this.saveLocal();
    this.emit();
  }

  private fishingPress(pressedAt: number): void {
    const f = this.pfishing;
    if (!f || f.reeling || f.biteAt === Infinity || f.phase === "hooking") return;
    if (f.phase === "wait") {
      this.loseFish("Too early! The fish swam off.");
    } else if (f.phase === "bite") {
      this.hookFish(f);
    } else if (f.combo) {
      const c = f.combo;
      const now = pressedAt;
      if (now < c.stepStartAt) return;
      if (!comboPress(c.steps[c.step], now - c.stepStartAt)) {
        this.loseFish("Missed the timing! The fish got away.");
        return;
      }
      c.step += 1;
      this.audio.comboStep(c.step);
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
      f.combo = {
        fishId,
        steps: comboSteps(fishId, Math.random),
        step: 0,
        stepStartAt: performance.now() + COMBO_LEAD_IN_MS,
      };
      this.audio.comboStep(0);
    };
    if (!f.online || !session?.farmId) {
      // Offline: apply ROD_BONUS[tools.rod] so rod upgrades meaningfully improve catch rarity!
      const rodBonus = ROD_BONUS[this.tools.rod || 0] || 0;
      const biasedRoll = Math.min(0.9999, Math.random() + rodBonus * 0.45);
      startCombo(fishCatch(biasedRoll));
      return;
    }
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
      .then((r) => {
        this.landFish(String(r.result), r.fishId ? String(r.fishId) : null);
        if (r.result === "caught") void this.syncFromServer();
      })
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
      this.audio.catchFish();
      this.spawnParticles(this.player.x, this.player.y - 24, "#c4eeff", 10, `${ITEMS[fishId]?.label || fishId}!`);
      this.toast(`Reeled in a ${ITEMS[fishId]?.label || fishId}!`, "good");
      this.saveLocal();
    } else if (fishId) {
      this.toast("Bag full! Fish slipped back into the water.", "warn");
    }
    this.emit();
  }

  private async shipAllSellablesFromBag(): Promise<void> {
    const toShip = this.bag.slots.filter((slot) => {
      if (slot.id.startsWith("seed:")) return false;
      const item = ITEMS[slot.id];
      return Boolean(item?.price) && !["bar-bronze", "bar-silver", "bar-gold", "bar-platinum", "diamond", "sprinkler-bronze", "sprinkler-silver", "sprinkler-gold", "compost", "jewel-silver", "jewel-diamond"].includes(slot.id);
    });
    if (toShip.length === 0) {
      this.toast("Shipping Bin: Put produce, fish, or forage in your bag, then press E here to ship!", "info");
      return;
    }
    let total = 0;
    let count = 0;
    if (this.session?.farmId) {
      for (const s of toShip) {
        const res = await this.runOnlineAction({ action: "ship", itemId: s.id, qty: s.qty });
        if (res) {
          total += Number(res.coinsEarned || 0);
          count += s.qty;
        }
      }
      await this.syncFromServer();
    } else {
      for (const s of toShip) {
        const item = ITEMS[s.id];
        if (!item?.price) continue;
        bagRemove(this.bag, s.id, s.qty);
        total += item.price * s.qty;
        count += s.qty;
      }
      this.gold += total;
    }
    this.audio.coin();
    this.spawnParticles(this.player.x, this.player.y - 22, "#fae05a", 8, `+${total} G`);
    this.toast(`Shipped ${count} item(s) for +${total.toLocaleString()} G!`, "good");
    this.saveLocal();
    this.emit();
  }

  private spendStamina(cost: number): boolean {
    if (this.stamina < cost) {
      this.toast("Too tired! Rest in your Farmhouse bed, soak in the Hot Spring, or eat food.", "warn");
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

  private isWaterTile(tx: number, ty: number): boolean {
    const z = this.currentZone();
    if (this.zoneId.startsWith("int_") || this.zoneId === "mine") return false;
    if (tx < 0 || ty < 0 || tx >= z.width || ty >= z.height) return true;
    if (this.isBridgeAt(z as WorldZone, tx, ty)) return false;
    const vx = (z as WorldZone).vx;
    if (!vx) return false;
    return vx[ty]?.[tx] === 0 && vx[ty]?.[tx + 1] === 0 && vx[ty + 1]?.[tx] === 0 && vx[ty + 1]?.[tx + 1] === 0;
  }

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

  private npcHearts(id: string): number {
    const legacy = getLegacy();
    const pts = this.hearts[id] || 0;
    return legacy.heartsOf ? legacy.heartsOf(pts) : Math.floor(pts / 100);
  }

  private isBirthday(c: LegacyCharacter): boolean {
    const ws = weeklyState(this.nowWorldMs());
    return ws.month === c.birthday[0] && ws.day === c.birthday[1];
  }

  private checkVillagerReward(c: LegacyCharacter): DialogueLine[] {
    if (!c.reward || this.rewardedNpcs[c.id] || this.npcHearts(c.id) < c.reward.at) return [];
    this.rewardedNpcs[c.id] = true;
    const g = c.reward.give || {};
    if (g.gold) this.gold += g.gold;
    if (g.wood) this.wood += g.wood;
    if (g.stone) this.stone += g.stone;
    if (g.stamina) this.stamina = Math.min(this.maxStamina, this.stamina + g.stamina);
    for (const [k, n] of Object.entries(g.seeds || {})) {
      bagAdd(this.bag, `seed:${k}`, n);
    }
    this.audio.coin();
    return [{ text: c.reward.text, speaker: "npc", expression: "happy" }];
  }

  private giveGiftToNpc(c: LegacyCharacter, itemId: string): void {
    const legacy = getLegacy();
    if (!bagRemove(this.bag, itemId, 1)) return;
    if (this.heldItemId === itemId && bagCount(this.bag, itemId) <= 0) this.heldItemId = null;

    const react = legacy.giftReaction ? legacy.giftReaction(c, itemId) : "like";
    const bday = this.isBirthday(c);
    // FIXED P0 BUG: giftPoints expects (reaction, isBirthday), NOT (character, itemId)!
    const baseGain = legacy.giftPoints ? legacy.giftPoints(react, bday) : react === "love" ? 80 : react === "dislike" ? -30 : 40;
    const gain = Number.isFinite(baseGain) ? baseGain : 40;
    const todayKey = weeklyState(this.nowWorldMs()).utcDay;
    const alreadyGifted = this.giftedToday[c.id] === todayKey;
    const applied = alreadyGifted ? Math.round(gain * 0.25) : gain;
    this.giftedToday[c.id] = todayKey;
    this.hearts[c.id] = Math.max(0, Math.min(1000, (this.hearts[c.id] || 0) + applied));

    const nm = ITEMS[itemId]?.label || itemId;
    const expr = react === "love" ? "blush" : react === "dislike" ? "sad" : "happy";
    const msg =
      react === "love"
        ? `${bday ? "A birthday present?! " : ""}Oh my goodness, ${nm}! Thank you so much — it's my absolute favorite!`
        : react === "dislike"
        ? `Oh... ${nm}? Thanks, I suppose...`
        : `${bday ? "For my birthday?! " : ""}Thank you for the ${nm}!`;

    const extra = this.checkVillagerReward(c);
    this.audio.heart();
    this.dialogue = {
      npcId: c.id,
      npcName: c.name,
      speaker: "npc",
      lines: [{ text: msg, speaker: "npc", expression: expr }, ...extra],
      index: 0,
      hearts: this.npcHearts(c.id),
      maxHearts: 10,
      relationship: this.relationships[c.id] || "friend",
    };
    this.saveLocal();
    this.emit();
  }

  private startTopicChat(c: LegacyCharacter): void {
    const legacy = getLegacy();
    const topics = legacy.getChatTopics ? legacy.getChatTopics(c) : [];
    if (!topics.length) {
      this.closeDialogue();
      return;
    }
    const today = weeklyState(this.nowWorldMs()).utcDay;
    const topic = topics[Math.abs(today + (this.hearts[c.id] || 0)) % topics.length];
    const choices: DialogueChoice[] = topic.options.map((opt) => ({
      label: opt.label,
      onSelect: () => {
        if (this.chattedToday[c.id] !== today) {
          this.chattedToday[c.id] = today;
          this.hearts[c.id] = Math.min(1000, (this.hearts[c.id] || 0) + (opt.pts || 20));
          this.audio.heart();
        }
        const extra = this.checkVillagerReward(c);
        this.dialogue = {
          npcId: c.id,
          npcName: c.name,
          speaker: "player",
          lines: [
            { text: `"${opt.label}"`, speaker: "player", playerExpression: opt.playerExpr || "happy", expression: "neutral" },
            { text: opt.reply, speaker: "npc", expression: opt.expr || "happy" },
            ...extra,
          ],
          index: 0,
          hearts: this.npcHearts(c.id),
          maxHearts: 10,
          relationship: this.relationships[c.id] || "friend",
        };
        this.saveLocal();
        this.emit();
      },
    }));

    this.dialogue = {
      npcId: c.id,
      npcName: c.name,
      npcRole: c.role,
      speaker: "npc",
      lines: [{ text: topic.prompt, speaker: "npc", expression: topic.expr || "happy" }],
      index: 0,
      hearts: this.npcHearts(c.id),
      maxHearts: 10,
      relationship: this.relationships[c.id] || "friend",
      choices,
    };
    this.emit();
  }

  private openGiftPicker(c: LegacyCharacter): void {
    const giftables = this.bag.slots.filter((b) => !b.id.startsWith("seed:"));
    if (giftables.length === 0) {
      this.toast("You have no giftable items in your bag!", "info");
      return;
    }
    const choices: DialogueChoice[] = giftables.slice(0, 8).map((slot) => {
      const def = ITEMS[slot.id];
      const tag = def?.gift ? "♥ Loved" : def?.price ? `${def.price} G` : undefined;
      return {
        label: def?.label || slot.id,
        itemId: slot.id,
        sublabel: tag ? `×${slot.qty} · ${tag}` : `×${slot.qty}`,
        kind: "gift",
        onSelect: () => this.giveGiftToNpc(c, slot.id),
      };
    });
    choices.push({ label: "Nevermind", kind: "cancel", onSelect: () => this.closeDialogue() });

    this.dialogue = {
      npcId: c.id,
      npcName: c.name,
      npcRole: c.role,
      speaker: "player",
      lines: [{ text: `Choose a gift from your rucksack for ${c.name}:`, speaker: "player", playerExpression: "happy" }],
      index: 0,
      hearts: this.npcHearts(c.id),
      maxHearts: 10,
      relationship: this.relationships[c.id] || "friend",
      choices,
    };
    this.emit();
  }

  private talkToNpc(placed: PlacedNpc): void {
    const legacy = getLegacy();
    const c = placed.char;
    const pts = this.hearts[c.id] || 0;
    const hearts = this.npcHearts(c.id);
    const tier = Math.min(2, Math.floor(hearts / 3));
    const pool = c.lines?.[tier] || c.lines?.[0] || ["Lovely day in Wickstead Hollow!"];
    const line = pool[Math.floor(Math.random() * pool.length)];

    const ws = weeklyState(this.nowWorldMs());
    const dayKey = ws.utcDay;
    if ((this.talkedToday[c.id] || -1) !== dayKey) {
      this.talkedToday[c.id] = dayKey;
      this.hearts[c.id] = Math.min(1000, pts + (legacy.TALK_PTS || 10));
    }
    const newHearts = this.npcHearts(c.id);
    const rel = this.relationships[c.id] || "friend";

    const choices: DialogueChoice[] = [];
    if (c.shopMode) {
      choices.push({
        label:
          c.shopMode === "carpenter"
            ? "Upgrade Farmhouse / Lumber"
            : c.shopMode === "smithy"
            ? "Smelt Ore & Upgrade Tools"
            : `Open ${c.role}`,
        kind: "shop",
        onSelect: () => {
          this.setModal("shop", { npcId: c.id, npcName: c.name, shopMode: c.shopMode! });
        },
      });
    }
    if (c.id === "mei") {
      choices.push({ label: "Open P2P Player Market", kind: "shop", onSelect: () => this.setModal("market") });
    }
    // FIXED P0 BUG: Mayor Johnny's ID is "johnny", not "thomas"
    if (c.id === "johnny") {
      choices.push({ label: "Open Land Rentals Board", kind: "shop", onSelect: () => this.setModal("rentals") });
    }
    if (c.id === "sable") {
      choices.push({
        label: "Ask for Weekly Weather Forecast",
        kind: "action",
        onSelect: () => {
          const lines = sableForecast(this.nowWorldMs()).map((text) => ({
            text,
            speaker: "npc" as const,
            expression: "thinking",
          }));
          this.dialogue = {
            npcId: c.id,
            npcName: c.name,
            npcRole: c.role,
            speaker: "npc",
            lines,
            index: 0,
            hearts: newHearts,
            maxHearts: 10,
            relationship: rel,
          };
          this.emit();
        },
      });
    }
    if (c.id === "finn") {
      const fishSlots = this.bag.slots.filter((s) => s.id.startsWith("fish-"));
      if (fishSlots.length > 0) {
        choices.push({
          label: `Sell All Fish (+20 G Dock Bonus)`,
          kind: "action",
          onSelect: () => {
            let earned = 0;
            let count = 0;
            for (const s of fishSlots) {
              const p = (ITEMS[s.id]?.price || 50) + 20;
              bagRemove(this.bag, s.id, s.qty);
              earned += p * s.qty;
              count += s.qty;
            }
            this.gold += earned;
            this.audio.coin();
            this.dialogue = {
              npcId: c.id,
              npcName: c.name,
              npcRole: c.role,
              speaker: "npc",
              lines: [{ text: `Har! ${count} fresh catch${count > 1 ? "es" : ""}! Here's ${earned.toLocaleString()} G straight from my dock purse!`, expression: "laughing" }],
              index: 0,
              hearts: newHearts,
              maxHearts: 10,
              relationship: rel,
            };
            this.saveLocal();
            this.emit();
          },
        });
      }
    }

    // Interactive topic chat
    if (legacy.getChatTopics) {
      choices.push({
        label: "Chat",
        kind: "chat",
        onSelect: () => this.startTopicChat(c),
      });
    }

    // Safe gift picker (choose item instead of blindly gifting slot 0!)
    if (this.bag.slots.some((b) => !b.id.startsWith("seed:"))) {
      choices.push({
        label: "Give a Gift…",
        kind: "gift",
        onSelect: () => this.openGiftPicker(c),
      });
    }

    // Romance milestones (Confess at 6+ hearts, Propose with Ring at 8+ hearts)
    if (c.romanceable && newHearts >= 6 && rel === "friend") {
      choices.push({
        label: "✦ Confess Feelings",
        kind: "romance",
        onSelect: () => {
          this.relationships[c.id] = "dating";
          this.hearts[c.id] = Math.min(1000, (this.hearts[c.id] || 0) + 50);
          this.audio.heart();
          this.dialogue = {
            npcId: c.id,
            npcName: c.name,
            npcRole: c.role,
            speaker: "npc",
            lines: [
              {
                text: c.romance?.confessLine || `Wait—really?! I've felt the exact same way ever since you arrived in Wickstead Hollow!`,
                speaker: "npc",
                expression: "blush",
              },
            ],
            index: 0,
            hearts: this.npcHearts(c.id),
            maxHearts: 10,
            relationship: "dating",
          };
          this.saveLocal();
          this.emit();
        },
      });
    } else if (c.romanceable && newHearts >= 8 && rel === "dating") {
      const ringId = bagCount(this.bag, "jewel-diamond") > 0 ? "jewel-diamond" : bagCount(this.bag, "jewel-silver") > 0 ? "jewel-silver" : null;
      if (ringId) {
        choices.push({
          label: `💍 Propose (${ITEMS[ringId]?.label})`,
          kind: "romance",
          itemId: ringId,
          onSelect: () => {
            bagRemove(this.bag, ringId, 1);
            this.relationships[c.id] = "married";
            this.hearts[c.id] = 1000;
            this.audio.morning();
            this.dialogue = {
              npcId: c.id,
              npcName: c.name,
              npcRole: c.role,
              speaker: "npc",
              lines: [
                {
                  text: c.romance?.proposeLine || `YES!! A thousand times yes! Let's build our life together in Wickstead Hollow!`,
                  speaker: "npc",
                  expression: "blush",
                },
              ],
              index: 0,
              hearts: 10,
              maxHearts: 10,
              relationship: "married",
            };
            this.saveLocal();
            this.emit();
          },
        });
      }
    }

    choices.push({
      label: "Ask about schedule",
      kind: "chat",
      onSelect: () => {
        this.dialogue = {
          npcId: c.id,
          npcName: c.name,
          npcRole: c.role,
          speaker: "npc",
          lines: [{ text: `My usual spots: ${c.hint}.`, speaker: "npc", expression: "neutral" }],
          index: 0,
          hearts: newHearts,
          maxHearts: 10,
          relationship: rel,
        };
        this.emit();
      },
    });
    choices.push({ label: "Goodbye", kind: "cancel", onSelect: () => this.closeDialogue() });

    const rewardLines = this.checkVillagerReward(c);
    const introLines: DialogueLine[] =
      pts === 0 && c.intro
        ? [
            { text: c.intro, speaker: "npc", expression: "happy" },
            { text: line, speaker: "npc", expression: newHearts >= 6 ? "blush" : "happy" },
            ...rewardLines,
          ]
        : [{ text: line, speaker: "npc", expression: newHearts >= 6 ? "blush" : "happy" }, ...rewardLines];

    this.dialogue = {
      npcId: c.id,
      npcName: c.name,
      npcRole: c.role,
      speaker: "npc",
      lines: introLines,
      index: 0,
      hearts: newHearts,
      maxHearts: 10,
      relationship: rel,
      choices,
    };
    this.audio.click();
    this.saveLocal();
    this.emit();
  }

  private findNearestNpc(radius: number): PlacedNpc | null {
    let best: PlacedNpc | null = null;
    let bestD = radius;
    for (const p of this.activeNpcs) {
      const d = Math.hypot(p.x - this.player.x, p.y - this.player.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private currentZone(): WorldZone | LegacyInteriorZone {
    if (this.zoneId === "mine") {
      return {
        id: "mine",
        name: `Old Mine — B${this.mineFloor}`,
        width: MINE_WIDTH,
        height: MINE_HEIGHT,
        bridges: [],
        fieldBounds: null,
        objects: [],
        exits: [{ ...MINE_EXIT_TILES, to: "forest", spawnX: 7 * TILE + 8, spawnY: 3 * TILE + 8, dir: "down" }],
        defaultSpawn: { x: MINE_SPAWN_TILE.tx * TILE + 8, y: MINE_SPAWN_TILE.ty * TILE + 12, dir: "down" },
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
      defaultSpawn: { x: 7 * TILE + 8, y: 9 * TILE + 12, dir: "down" },
    };
    if (this.zoneId.startsWith("int_")) {
      return this.interiors[this.zoneId] || this.zones.farm || fallbackZone;
    }
    return this.zones[this.zoneId] || this.zones.farm || fallbackZone;
  }

  private snapPlayerToTile(tx: number, ty: number): void {
    const z = this.currentZone();
    snapToWalkableTile(this.player, tx, ty, z.width, z.height, (x, y) => this.canEnterTile(x, y));
  }

  private applyZoneSwap(nextId: string, spawnX: number, spawnY: number, dir: Dir): void {
    const nowReal = Date.now();
    const wasInterior = this.zoneId.startsWith("int_");
    const willBeInterior = nextId.startsWith("int_");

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
    this.pendingUse = null;
    this.particles.length = 0;
    if (nextId === "mine") {
      this.mineFloor = 1;
      this.buildMineFloor();
    }
    this.snapPlayerToTile(Math.floor(spawnX / TILE), Math.floor(spawnY / TILE));
    this.player.dir = dir;
    this.exitCooldown = wasInterior || willBeInterior ? 0.3 : 0.45;
    this.rebuildActiveNpcs();
    this.syncBgmTrack();
    this.saveLocal();
    this.emit();
  }

  private enterZone(nextId: string, spawnX: number, spawnY: number, dir: Dir, instant = false): void {
    if (instant) {
      this.applyZoneSwap(nextId, spawnX, spawnY, dir);
      this.zoneTransition = null;
      return;
    }
    if (this.zoneTransition) return;
    if (nextId.startsWith("int_") || this.zoneId.startsWith("int_")) this.audio.door();
    const targetName =
      nextId === "mine"
        ? "Old Mine — B1"
        : nextId.startsWith("int_")
        ? this.interiors[nextId]?.name || nextId
        : this.zones[nextId]?.name || nextId;
    const kicker =
      nextId === "mine"
        ? "DESCENDING INTO MINE"
        : nextId.endsWith("_2f")
        ? "SECOND FLOOR · 2F"
        : nextId.endsWith("_b1")
        ? "UNDERGROUND · B1"
        : nextId.startsWith("int_")
        ? "ENTERING INTERIOR"
        : "ENTERING AREA";

    this.zoneTransition = {
      phase: "out",
      t: 0,
      outDur: 0.14,
      holdDur: 0.22,
      inDur: 0.16,
      targetZone: nextId,
      spawnX,
      spawnY,
      dir,
      kicker,
      title: targetName,
    };
  }

  private buildMineFloor(): void {
    this.mineLayoutData = generateMineFloor(this.mineFloor);
    this.mineRocks = this.mineLayoutData.rocks;
    this.mineLadder = null;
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

  private syncRealtimeWorld(showToasts = true): void {
    const nowReal = this.nowWorldMs();
    const ws = weeklyState(nowReal);
    const rainActive = isRainActive(nowReal) && ws.season !== 3;

    // 1. Active sprinklers water neighboring tilled tiles in 6h rolling windows
    for (const [k, sprId] of Object.entries(this.sprinklers)) {
      const [sx, sy] = k.split(",").map(Number);
      for (const [x, y] of sprinklerTiles(sprId, sx, sy)) {
        const tk = `${x},${y}`;
        const plot = this.plots[tk];
        if (!plot?.tilled) continue;
        const until = Math.max(plot.wateredUntilMs || 0, nowReal + WATER_BUFF_MS);
        plot.wateredUntilMs = until;
        if (plot.crop) plot.crop.wateredUntilMs = Math.max(plot.crop.wateredUntilMs || 0, until);
      }
    }

    // 2. Advance crops & resolve Sunday 00:00 UTC season rollover + Monday Frost 24h grace window
    const cropsMap: Record<string, CropRuntime> = {};
    for (const [key, plot] of Object.entries(this.plots)) {
      if (!plot.crop) continue;
      const def = CROPS[plot.crop.type];
      if (!def) {
        plot.crop = null;
        continue;
      }
      plot.crop = advanceCrop(plot.crop, def, nowReal, { rainActive });
      cropsMap[key] = plot.crop;
    }

    const { autoShipped, withered } = resolveSeasonRollover(cropsMap, CROPS, nowReal);
    if (autoShipped.length > 0 || withered.length > 0) {
      let autoGold = 0;
      for (const item of autoShipped) {
        if (this.plots[item.key]) this.plots[item.key].crop = null;
        autoGold += item.price;
      }
      for (const item of withered) {
        if (this.plots[item.key]) this.plots[item.key].crop = null;
      }
      if (autoGold > 0 && !this.session?.farmId) {
        this.gold += autoGold;
      }
      if (showToasts && autoShipped.length > 0) {
        this.toast(`Season Rollover: ${autoShipped.length} ripe crop(s) auto-shipped for +${autoGold} G!`, "good");
      }
      if (showToasts && withered.length > 0) {
        this.toast(`Monday Frost cleared ${withered.length} unripe out-of-season crop(s).`, "info");
      }
      this.saveLocal();
    }

    // 3. Daily 00:00 UTC animal regeneration + fodder consumption & forage respawn
    if (this.animalLastUtcDay !== ws.utcDay) {
      this.animalLastUtcDay = ws.utcDay;
      for (const a of this.farmAnimals) {
        a.petted = false;
        a.brushed = false;
        if (a.kind !== "horse") {
          if (this.fodder > 0) {
            this.fodder -= 1;
            a.produceReady = true;
            a.affection = Math.min(10, a.affection + 1);
          } else {
            a.produceReady = a.affection >= 2;
          }
        }
      }
      if (showToasts && this.fodder === 0 && this.farmAnimals.length > 0) {
        this.toast("Out of Fodder! Buy more at Meadowbrook Poultry to keep animals thriving.", "warn");
      }
      this.saveLocal();
    }

    if (this.pickupsUtcDay !== ws.utcDay) {
      this.pickupsUtcDay = ws.utcDay;
      this.collectedPickups = {};
      for (const z of Object.values(this.zones)) {
        for (const o of z.objects || []) {
          if (o.pickupItemId) o.collected = false;
        }
      }
      this.saveLocal();
    }
  }

  private applySavedCollectedPickups(): void {
    for (const z of Object.values(this.zones)) {
      for (const o of z.objects || []) {
        if (o.pickupKey && this.collectedPickups[o.pickupKey]) {
          o.collected = true;
        }
      }
    }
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
    this.retroFenceSheet = parseRetroFenceSheet(retroRes);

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
    if (this.retroFenceSheet) {
      imgFiles.fences_retro = this.retroFenceSheet.imagePath;
    }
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
    this.stream?.close();
    this.stream = api.connectStream(
      () => {
        if (this.session) void this.syncFromServer();
      },
      {
        token: this.session?.token,
        accountId: this.session?.accountId,
        farmId: this.session?.farmId,
      }
    );
  }

  private bindWindowEvents(): void {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("pointerdown", this.onPointerUnlock, { passive: true });
    window.addEventListener("blur", this.onBlur);
    window.addEventListener("wheel", this.onWheel, { passive: true });
    window.addEventListener("resize", this.onResize);
  }

  private onPointerUnlock = (): void => {
    this.audio.unlockFromGesture();
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.dirStack.length = 0;
    this.touchDir = null;
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.activeModal || this.dialogue) return;
    const order: ToolKey[] = ["hoe", "water", "sickle", "axe", "pick", "rod", "seed"];
    const idx = order.indexOf(this.activeTool);
    const next = (idx + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length;
    this.setTool(order[next]);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlockFromGesture();
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    const k = e.key.toLowerCase();

    const moveDir = KEY_TO_DIR[k];
    if (moveDir && !this.keys.has(k)) {
      pushDirStack(this.dirStack, moveDir);
    }
    this.keys.add(k);

    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k) && !this.activeModal) {
      e.preventDefault();
    }

    if (k === "escape") {
      if (this.dialogue) this.closeDialogue();
      else if (this.activeModal) this.setModal(null);
      else this.setModal("settings");
      return;
    }
    if (this.activeModal || this.dialogue) return;

    if (k === " " || k === "e" || k === "enter") {
      if (e.repeat && this.pfishing) return;
      e.preventDefault();
      this.triggerPrimaryAction(e.timeStamp, k === "e");
      return;
    }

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
    else if (k === "q") this.cycleSeed();
    else if (k === "x" && this.heldItemId) this.holdBagItem(null);
    else if (k === "b") this.setModal("bag");
    else if (k === "f") this.setModal("friends");
    else if (k === "m") this.setModal("market");
    else if (k === "r") this.setModal("rentals");
    else if (k === "g") this.setAppearance(this.playerName, this.gender === "female" ? "male" : "female", this.outfitIdx);
    else if (k === "o") this.setAppearance(this.playerName, this.gender, (this.outfitIdx + 1) % 3);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    this.keys.delete(k);
    const moveDir = KEY_TO_DIR[k];
    if (moveDir) releaseDirStack(this.dirStack, moveDir, this.keys);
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

  private checkExitsAtPlayerTile(): boolean {
    if (this.exitCooldown > 0 || this.zoneTransition) return false;
    const curZ = this.currentZone();
    const { tx, ty } = this.player;
    for (const ex of curZ.exits || []) {
      if (tx >= ex.x0 && tx <= ex.x1 && ty >= ex.y0 && ty <= ex.y1) {
        this.enterZone(ex.to, ex.spawnX, ex.spawnY, (ex.dir as Dir) || "down");
        return true;
      }
    }
    if (this.zoneId === "mine") {
      if (this.mineLadder && tx === this.mineLadder.tx && ty === this.mineLadder.ty) {
        this.descendMineLadder();
        return true;
      }
      const me = this.mineExitTiles;
      if (tx >= me.x0 && tx <= me.x1 && ty >= me.y0 && ty <= me.y1) {
        this.enterZone("forest", 7 * TILE + 8, 3 * TILE + 8, "down");
        return true;
      }
    }
    return false;
  }

  private update(dt: number, nowPerf: number): void {
    if (this.exitCooldown > 0) this.exitCooldown = Math.max(0, this.exitCooldown - dt);

    // Sync realtime crops, sprinklers, rollover & daily reset once per second
    const secNow = Math.floor(nowPerf / 1000);
    if (secNow !== this.lastRealtimeSyncSec) {
      this.lastRealtimeSyncSec = secNow;
      this.syncRealtimeWorld(true);
    }

    updateWildAnimals(this.wildAnimals, this.zoneId, this.player.x, this.player.y, dt);
    this.updateFarmAnimals(dt);
    this.updateNpcs(dt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    if (this.zoneTransition) {
      const tr = this.zoneTransition;
      tr.t += dt;
      if (tr.phase === "out" && tr.t >= tr.outDur) {
        this.applyZoneSwap(tr.targetZone, tr.spawnX, tr.spawnY, tr.dir);
        tr.phase = "hold";
        tr.t = 0;
      } else if (tr.phase === "hold" && tr.t >= tr.holdDur) {
        tr.phase = "in";
        tr.t = 0;
      } else if (tr.phase === "in" && tr.t >= tr.inDur) {
        this.zoneTransition = null;
      }
      return;
    }

    if (this.activeModal || this.dialogue) return;

    if (this.pswingTimer > 0) this.pswingTimer = Math.max(0, this.pswingTimer - dt);

    // Exact localhost:8765 movement-per-square loop!
    const running = this.keys.has("shift") || this.mobileRunning;
    const wantDir = () => (this.pswingTimer <= 0 && !this.zoneTransition ? heldMoveDir(this.dirStack, this.touchDir) : null);

    advanceGridStep(
      this.player,
      dt,
      running,
      wantDir,
      (tx, ty) => this.canEnterTile(tx, ty),
      () => {
        if (this.checkExitsAtPlayerTile()) return true;
        if (this.pendingUse) {
          const act = this.pendingUse;
          this.pendingUse = null;
          this.triggerPrimaryAction(act.pressedAt, act.smart);
          return true;
        }
        return false;
      },
      () => {
        if (this.pfishing) this.pfishing = null;
      }
    );

    // Also allow turning in place even if blocked (matching 8765)
    if (!this.player.step) {
      const wDir = wantDir();
      if (wDir && this.player.dir !== wDir) {
        this.player.dir = wDir;
      }
    }

    if (this.pfishing) {
      const f = this.pfishing;
      if (f.phase === "wait" && nowPerf >= f.biteAt) {
        f.phase = "bite";
        f.goneAt = nowPerf + FISH_BITE_WINDOW_MS;
        this.audio.bite();
        this.spawnParticles(f.wx, f.wy, "#ffffff", 6);
      } else if (f.phase === "bite" && nowPerf >= f.goneAt) {
        this.pfishing = null;
        this.toast("Got away!", "info");
        this.emit();
      } else if (f.phase === "combo" && f.combo && !f.reeling) {
        const c = f.combo;
        if (nowPerf - c.stepStartAt > c.steps[c.step].sweepMs) {
          this.loseFish("Too slow! The fish got away.");
        }
      }
    }

    const rawHourNow = Math.floor(this.currentCosmeticMinute() / 60) % 24;
    const schedHourNow = rawHourNow < 6 ? rawHourNow + 24 : rawHourNow;
    if (schedHourNow !== this.lastNpcHour) {
      this.rebuildActiveNpcs();
    }

    // Only emit HUD updates when clock text changes or player moved (avoids needless React churn!)
    const min = this.currentCosmeticMinute();
    const minKey = `${Math.floor(min)}:${this.player.tx},${this.player.ty}:${this.player.dir}`;
    if (minKey !== this.lastHudMinuteText) {
      this.lastHudMinuteText = minKey;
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
          const sp = a.kind === "horse" ? 18 : a.kind === "cow" ? 11 : 14;
          a.vx = Math.cos(ang) * sp;
          a.vy = Math.sin(ang) * sp * 0.65;
          a.dir = a.vx >= 0 ? "right" : "left";
          a.timer = 1.0 + Math.random();
        } else {
          a.vx = 0;
          a.vy = 0;
          a.timer = 1.2 + Math.random() * 2;
        }
      }
      const nx = a.x + a.vx * dt;
      const ny = a.y + a.vy * dt;
      if (nx >= a.minX && nx <= a.maxX) a.x = nx;
      else {
        a.vx *= -1;
        a.dir = a.vx >= 0 ? "right" : "left";
      }
      if (ny >= a.minY && ny <= a.maxY) a.y = ny;
      else a.vy *= -1;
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

  /** Exact tile passability matching localhost:8765's `canEnterTile` + `isBlockedPoint` */
  private canEnterTile(tx: number, ty: number): boolean {
    const z = this.currentZone();
    if (tx < 0 || ty < 0 || tx >= z.width || ty >= z.height) return false;

    // Exit tiles are always passable so building colliders never trap doors
    for (const ex of z.exits || []) {
      if (tx >= ex.x0 && tx <= ex.x1 && ty >= ex.y0 && ty <= ex.y1) return true;
    }

    if (this.zoneId === "mine") {
      if (tx === 0 || tx === z.width - 1 || ty === 0 || ty === z.height - 1) return false;
      if (isMineElevatorFloor(this.mineFloor) && tx === MINE_ELEVATOR_TILE.tx && ty === MINE_ELEVATOR_TILE.ty) {
        return false;
      }
      if (this.mineLayoutData?.walls?.[ty]?.[tx]) return false;
      if (this.mineRocks.some((r) => r.tx === tx && r.ty === ty)) return false;
      return true;
    }

    if (this.zoneId.startsWith("int_")) {
      const iz = z as LegacyInteriorZone;
      if (ty <= 1 || tx === 0 || tx === iz.width - 1 || ty === iz.height - 1) return false;
      for (const f of iz.furniture || []) {
        if (String(f.kind || "").startsWith("rug") || f.kind === "stairs-up" || f.kind === "stairs-down") continue;
        if (f.solid === false) continue;
        if (tx >= f.tx && tx < f.tx + (f.w || 1) && ty >= f.ty && ty < f.ty + (f.h || 1)) return false;
      }
      return true;
    }

    const wz = z as WorldZone;
    if (wz.stone?.[ty]?.[tx]) return false;
    if (this.isWaterTile(tx, ty)) return false;

    // Placed sprinklers block walking directly onto them
    if (this.zoneId === "farm" && this.sprinklers[`${tx},${ty}`]) return false;

    const cx = tx * TILE + TILE / 2;
    const cy = ty * TILE + TILE / 2;
    for (const o of wz.objects || []) {
      const c = o.col;
      if (!c) continue;
      if (cx >= c.x && cx <= c.x + c.w && cy >= c.y && cy <= c.y + c.h) {
        return false;
      }
    }
    return true;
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
    const nowReal = this.nowWorldMs();
    const ws = weeklyState(nowReal);
    const rainy = isRainActive(nowReal);
    const min = this.currentCosmeticMinute();
    const isNight = min >= 20 * 60 || min < 5 * 60;
    const isDusk = min >= 17 * 60 && min < 20 * 60;

    const worldW = curZ.width * TILE_REN;
    const worldH = curZ.height * TILE_REN;
    const baseZoom = Math.min(cw / 840, ch / 540);
    const zoom = Math.max(1, Math.min(2.2, Math.round(baseZoom * 4) / 4));

    let camX = this.player.x * SCALE - cw / (2 * zoom);
    let camY = this.player.y * SCALE - ch / (2 * zoom);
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
        const isFloor =
          !f.solid &&
          (String(f.kind || "").startsWith("rug") || f.kind === "stairs-up" || f.kind === "stairs-down");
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
      this.renderOutdoorGroundCached(ctx, wz, nowMs, ws.season);
      drawZoneTerrainExtras(ctx, this.zoneId, wz, nowMs);
      if (this.zoneId === "farm") this.renderFarmPlots(ctx, nowMs, nowReal, rainy && ws.season !== 3);

      // Target square reticle on farm / outdoor field
      this.drawTargetReticle(ctx, nowMs);

      const drawables: Array<{ sortY: number; draw: () => void }> = [];
      if (this.zoneId === "farm") {
        const matsImg = this.images.get("mats");
        for (const [key, sprId] of Object.entries(this.sprinklers)) {
          const [stx, sty] = key.split(",").map(Number);
          const sf = this.catalogSheets.mats?.frames?.[sprId];
          if (matsImg && sf) {
            drawables.push({
              sortY: (sty + 1) * TILE_REN,
              draw: () => ctx.drawImage(matsImg, sf.x, sf.y, sf.w, sf.h, stx * TILE_REN, sty * TILE_REN - 4, sf.w * SCALE, sf.h * SCALE),
            });
          }
        }
      }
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

      // Subtle seasonal atmosphere tint (Autumn warm gold / Winter cool frost)
      if (ws.season === 2) {
        ctx.fillStyle = "rgba(185, 110, 42, 0.08)";
        ctx.fillRect(0, 0, worldW, worldH);
      } else if (ws.season === 3) {
        ctx.fillStyle = "rgba(180, 215, 255, 0.14)";
        ctx.fillRect(0, 0, worldW, worldH);
      }

      if (isNight || isDusk) {
        ctx.fillStyle = isNight ? "rgba(18, 22, 48, 0.38)" : "rgba(72, 42, 34, 0.16)";
        ctx.fillRect(0, 0, worldW, worldH);
      }
      drawSmartLampHalos(ctx, wz.objects || [], nowMs, isNight, isDusk);
    }

    // Floating world particles & text popups
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      const sx = Math.round(p.x * SCALE);
      const sy = Math.round(p.y * SCALE);
      if (p.text) {
        ctx.font = "bold 12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#1c1420";
        ctx.fillText(p.text, sx + 1, sy + 1);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, sx, sy);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(sx, sy, 4, 4);
      }
      ctx.restore();
    }

    const f = this.pfishing;
    if (f?.phase === "combo" && f.combo) {
      drawReelPanel(
        ctx,
        f.combo,
        this.player.x * SCALE,
        this.player.y * SCALE - 70,
        this.showTouchControls ? "Tap" : "Space",
        f.reeling,
        performance.now()
      );
    }

    ctx.restore();

    // Screen-space Mine pitch-black darkness with tiny personal light cone
    if (this.zoneId === "mine" && this.mineLightCanvas) {
      const lx = (this.player.x * SCALE - Math.round(camX)) * zoom;
      const ly = (this.player.y * SCALE - 24 - Math.round(camY)) * zoom;
      const exitX = (12.5 * MINE_TILE_REN - Math.round(camX)) * zoom;
      const exitY = (1.6 * MINE_TILE_REN - Math.round(camY)) * zoom;
      drawMineDarkness(
        ctx,
        this.mineLightCanvas,
        cw,
        ch,
        lx,
        ly,
        exitX,
        exitY,
        zoom,
        this.hasLantern,
        this.mineFloor,
        nowMs
      );
    }

    // Screen-space Rain / Snow weather particles outdoors
    if (!this.zoneId.startsWith("int_") && this.zoneId !== "mine" && (rainy || ws.season === 3)) {
      this.renderWeatherParticles(ctx, cw, ch, nowMs, ws.season === 3);
    }

    // Smooth zone transition veil + GBA location card
    if (this.zoneTransition) {
      this.renderZoneTransition(ctx, cw, ch, this.zoneTransition);
    }
  }

  private drawTargetReticle(ctx: CanvasRenderingContext2D, nowMs: number): void {
    if (this.activeModal || this.dialogue) return;
    const { tx, ty } = getTargetTile(this.player);
    const show =
      (this.zoneId === "farm" && this.isFarmTile(tx, ty)) ||
      Boolean(this.heldItemId) ||
      this.zoneId === "mine";
    if (!show) return;
    const pulse = 0.45 + Math.sin(nowMs * 0.007) * 0.2;
    ctx.save();
    ctx.strokeStyle = this.heldItemId ? `rgba(110, 232, 165, ${pulse + 0.25})` : `rgba(255, 236, 153, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(tx * TILE_REN + 2, ty * TILE_REN + 2, TILE_REN - 4, TILE_REN - 4);
    ctx.restore();
  }

  private renderWeatherParticles(
    ctx: CanvasRenderingContext2D,
    cw: number,
    ch: number,
    nowMs: number,
    isSnow: boolean
  ): void {
    ctx.save();
    if (isSnow) {
      ctx.fillStyle = "rgba(244, 250, 255, 0.75)";
      for (let i = 0; i < 64; i++) {
        const x = ((hash2(i, 1) * cw + nowMs * 0.025 + Math.sin(nowMs * 0.002 + i) * 18) % cw + cw) % cw;
        const y = ((hash2(i, 2) * ch + nowMs * (0.045 + (i % 3) * 0.015)) % ch + ch) % ch;
        const sz = i % 3 === 0 ? 4 : 3;
        ctx.fillRect(Math.round(x), Math.round(y), sz, sz);
      }
    } else {
      ctx.strokeStyle = "rgba(180, 224, 255, 0.46)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 84; i++) {
        const x = ((hash2(i, 7) * cw - nowMs * 0.16) % cw + cw) % cw;
        const y = ((hash2(i, 11) * ch + nowMs * 0.55) % ch + ch) % ch;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 5, y + 14);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderZoneTransition(ctx: CanvasRenderingContext2D, cw: number, ch: number, tr: ZoneTransition): void {
    let veilAlpha = 1;
    if (tr.phase === "out") veilAlpha = Math.min(1, tr.t / tr.outDur);
    else if (tr.phase === "in") veilAlpha = Math.max(0, 1 - tr.t / tr.inDur);
    ctx.save();
    ctx.fillStyle = `rgba(16, 12, 20, ${(veilAlpha * 0.88).toFixed(3)})`;
    ctx.fillRect(0, 0, cw, ch);
    ctx.globalAlpha = Math.max(0, Math.min(1, tr.phase === "hold" ? 1 : veilAlpha));
    const cardW = Math.min(440, cw - 32);
    const cardH = 92;
    const x0 = Math.round((cw - cardW) / 2);
    const y0 = Math.round((ch - cardH) / 2);
    ctx.fillStyle = "#2b1c12";
    ctx.fillRect(x0 - 4, y0 - 4, cardW + 8, cardH + 8);
    ctx.fillStyle = "#faf0d7";
    ctx.fillRect(x0, y0, cardW, cardH);
    ctx.strokeStyle = "#c99858";
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 6, y0 + 6, cardW - 12, cardH - 12);
    ctx.textAlign = "center";
    ctx.fillStyle = "#8c572b";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(tr.kicker, cw / 2, y0 + 30);
    ctx.fillStyle = "#2b1c12";
    ctx.font = "bold 22px Georgia, serif";
    ctx.fillText(tr.title, cw / 2, y0 + 62);
    ctx.restore();
  }

  private isBridgeAt(z: WorldZone, tx: number, ty: number): boolean {
    return (z.bridges || []).some((b) => b.tx === tx && b.ty === ty);
  }

  /** Renders static terrain into an offscreen cache per zone (rebuilt only on first visit) + live water glints. */
  private renderOutdoorGroundCached(
    ctx: CanvasRenderingContext2D,
    z: WorldZone,
    nowMs: number,
    seasonIdx: number
  ): void {
    const cacheKey = `${z.id}:${seasonIdx}`;
    let cached = this.groundCache.get(cacheKey);
    if (!cached) {
      cached = document.createElement("canvas");
      cached.width = z.width * TILE_REN;
      cached.height = z.height * TILE_REN;
      const g = cached.getContext("2d")!;
      g.imageSmoothingEnabled = false;
      this.paintStaticOutdoorGround(g, z);
      this.groundCache.set(cacheKey, cached);
    }
    ctx.drawImage(cached, 0, 0);

    // Lightweight animated water glints only on water tiles
    for (let ty = 0; ty < z.height; ty++) {
      for (let tx = 0; tx < z.width; tx++) {
        if (
          z.vx?.[ty]?.[tx] === 0 &&
          z.vx?.[ty]?.[tx + 1] === 0 &&
          z.vx?.[ty + 1]?.[tx] === 0 &&
          z.vx?.[ty + 1]?.[tx + 1] === 0 &&
          !this.isBridgeAt(z, tx, ty)
        ) {
          const phase = (nowMs * 0.002 + hash2(tx * 13, ty * 29) * 6.28) % 6.28;
          if (Math.sin(phase) > 0.72 && hash2(tx + 5, ty + 19) < 0.35) {
            ctx.fillStyle = "#c4eeff";
            ctx.fillRect(tx * TILE_REN + 8 + Math.floor(hash2(tx, ty + 3) * 14), ty * TILE_REN + 12, 4, 2);
          }
        }
      }
    }
  }

  private paintStaticOutdoorGround(ctx: CanvasRenderingContext2D, z: WorldZone): void {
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

        if (tl === 1 && tr === 1 && bl === 1 && br === 1 && !pKind && !(z.id === "farm" && this.isFarmTile(tx, ty)) && !z.stone?.[ty]?.[tx]) {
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
          ctx.drawImage(
            stoneRetro,
            (bIdx % 4) * TILE_REN,
            Math.floor(bIdx / 4) * TILE_REN,
            TILE_REN,
            TILE_REN,
            px,
            py,
            TILE_REN,
            TILE_REN
          );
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

  // FIXED P0 BUG: compare wateredUntilMs against Unix epoch `nowReal`, NOT rAF `nowMs`!
  private renderFarmPlots(
    ctx: CanvasRenderingContext2D,
    nowPerf: number,
    nowReal: number,
    rainActive: boolean
  ): void {
    const extrasRetro = this.images.get("terrain_extras_retro");
    const cropsImg = this.images.get("crops");

    for (const [key, p] of Object.entries(this.plots)) {
      const [txStr, tyStr] = key.split(",");
      const tx = Number(txStr);
      const ty = Number(tyStr);

      if (!p.tilled) {
        if (p.tillWork && p.tillWork > 0 && extrasRetro) {
          ctx.save();
          ctx.globalAlpha = 0.25 + (0.5 * p.tillWork) / TILL_WORK;
          ctx.drawImage(extrasRetro, 2 * TILE_REN, 0, TILE_REN, TILE_REN, tx * TILE_REN, ty * TILE_REN, TILE_REN, TILE_REN);
          ctx.restore();
        }
        continue;
      }

      const wet = p.wateredUntilMs > nowReal || rainActive;
      if (extrasRetro) {
        ctx.drawImage(
          extrasRetro,
          (wet ? 3 : 2) * TILE_REN,
          0,
          TILE_REN,
          TILE_REN,
          tx * TILE_REN,
          ty * TILE_REN,
          TILE_REN,
          TILE_REN
        );
      } else {
        ctx.fillStyle = wet ? "#5c3b24" : "#8b5e3c";
        ctx.fillRect(tx * TILE_REN + 2, ty * TILE_REN + 2, TILE_REN - 4, TILE_REN - 4);
      }

      if (p.fertile) {
        ctx.fillStyle = "rgba(58, 34, 14, 0.5)";
        for (const [dx, dy] of [
          [6, 7],
          [18, 5],
          [11, 16],
          [24, 20],
          [7, 24],
          [20, 13],
        ]) {
          ctx.fillRect(tx * TILE_REN + dx, ty * TILE_REN + dy, 3, 2);
        }
      }

      if (p.crop && cropsImg) {
        const keyF = `${p.crop.type}-${p.crop.stage}`;
        const cf = this.catalogSheets.crops?.frames?.[keyF];
        if (cf) {
          ctx.drawImage(cropsImg, cf.x, cf.y, cf.w, cf.h, tx * TILE_REN, ty * TILE_REN - 8, cf.w * SCALE, cf.h * SCALE);
        }
        // Subtle golden ready-to-harvest sparkle on ripe crops
        if (p.crop.stage >= 3 && Math.sin(nowPerf * 0.008 + tx * 3 + ty * 7) > 0.35) {
          ctx.fillStyle = "#ffe97f";
          ctx.fillRect(tx * TILE_REN + 14, ty * TILE_REN - 6, 4, 4);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(tx * TILE_REN + 15, ty * TILE_REN - 5, 2, 2);
        }
      }
    }
  }

  private renderMine(ctx: CanvasRenderingContext2D): void {
    const natureImg = this.images.get("nature");
    const rockFrame = this.catalogSheets.nature?.frames?.["rock-big"];
    const nowPerf = performance.now();

    if (!this.mineLayoutData) {
      this.buildMineFloor();
    }
    if (this.mineLayoutData) {
      drawMineCavern(ctx, this.mineLayoutData, this.mineFloor, this.mineLadder, nowPerf, this.mineDeepestFloor);
    }

    this.drawTargetReticle(ctx, nowPerf);

    const drawables: Array<{ sortY: number; draw: () => void }> = [];
    for (const r of this.mineRocks) {
      drawables.push({
        sortY: (r.ty + 1) * TILE_REN,
        draw: () => drawMineRockNode(ctx, r, this.mineFloor, natureImg, rockFrame),
      });
    }
    this.drawEntitiesSorted(ctx, nowPerf, true, drawables);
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
      }
    }
  }

  private drawWorldObject(ctx: CanvasRenderingContext2D, o: WorldObject, nowMs: number, isNight: boolean): void {
    if (!o.sheet || !o.frame) return;
    const sx = Math.round(o.x * SCALE);
    const sy = Math.round(o.y * SCALE);
    if (o.sheet === "fences") {
      const fenceImg = this.images.get("fences_retro");
      const rect = getRetroFenceRect(this.retroFenceSheet, o.frame);
      if (fenceImg && rect) {
        ctx.drawImage(fenceImg, rect.sx, rect.sy, rect.sw, rect.sh, sx, sy, rect.dw, rect.dh);
      }
      return;
    }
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

  public getItemIconData(
    itemId: string
  ): { img: HTMLImageElement | HTMLCanvasElement; frame: SheetFrame } | null {
    const toolFrames: Record<string, string> = {
      "tool:hoe": "tool-hoe",
      "tool:water": "tool-watering-can",
      "tool:sickle": "tool-sickle",
      "tool:axe": "tool-axe",
      "tool:pick": "tool-hammer",
      "tool:rod": "tool-rod",
      "tool:seed": "tool-seeds",
    };
    if (toolFrames[itemId]) {
      const img = this.images.get("tools");
      const frame = this.catalogSheets.tools?.frames?.[toolFrames[itemId]];
      return img && frame ? { img, frame } : null;
    }
    if (itemId === "wood") {
      const img = this.images.get("nature");
      const frame = this.catalogSheets.nature?.frames?.["branch"];
      return img && frame ? { img, frame } : null;
    }
    if (itemId === "stone") {
      const img = this.images.get("nature");
      const frame = this.catalogSheets.nature?.frames?.["rock-small"];
      return img && frame ? { img, frame } : null;
    }
    if (itemId === "fodder") {
      const img = this.images.get("tools");
      const frame = this.catalogSheets.tools?.frames?.["item-fodder"];
      return img && frame ? { img, frame } : null;
    }
    if (itemId.startsWith("seed:")) {
      const cropId = itemId.slice(5);
      const cropImg = this.images.get("crops");
      const cropFrame = this.catalogSheets.crops?.frames?.[`${cropId}-3`];
      if (cropImg && cropFrame) return { img: cropImg, frame: cropFrame };
      const img = this.images.get("tools");
      const frame = this.catalogSheets.tools?.frames?.["tool-seeds"];
      return img && frame ? { img, frame } : null;
    }
    const def = ITEMS[itemId];
    if (!def) return null;
    const img = this.images.get(def.sheet);
    const frames = this.catalogSheets[def.sheet]?.frames;
    const frame = frames?.[itemId] || frames?.[def.frame];
    return img && frame ? { img, frame } : null;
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
    queue.push({ sortY: this.player.y * SCALE, draw: () => this.drawPlayer(ctx, nowMs) });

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
    const x = Math.round(this.player.x * SCALE);
    const y = Math.round(this.player.y * SCALE);

    ctx.fillStyle = "rgba(25, 20, 15, 0.28)";
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const key = `farmer_${this.gender === "male" ? "m" : "f"}_${((this.outfitIdx % 3) + 3) % 3}`;
    const img = this.images.get(key) || this.images.get("farmer_f_0");

    const dirRow = { down: 0, up: 1, right: 2, left: 3 }[this.player.dir];
    const moving = this.player.moving;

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
    const fishing = this.pswingTimer <= 0 ? this.pfishing : null;
    const carrying = Boolean(this.heldItemId && !fishing && actionProg === null);

    const pose = fishing
      ? farmerFishingPose(this.player.dir, fishing.phase !== "wait")
      : farmerToolPose(toolFrame, this.player.dir, actionProg, moving, nowMs, this.player.running);
    const bodyStateRow = carrying ? (moving ? 4 : 3) : pose.stateRow;

    const drawTool = () => {
      if (carrying || !toolImg || !tf) return;
      drawFarmerTool(ctx, toolImg, tf, toolFrame, pose, x, y, this.player.dir);
      if (fishing) {
        drawFishingLine(
          ctx,
          pose,
          x,
          y,
          this.player.dir,
          fishing.wx * SCALE,
          fishing.wy * SCALE,
          fishing.phase === "bite",
          fishing.phase !== "wait",
          nowMs
        );
      } else if (actionProg !== null && this.activeTool === "water" && this.pwaterTarget) {
        drawWaterDroplets(
          ctx,
          pose,
          x,
          y,
          this.player.dir,
          actionProg,
          this.pwaterTarget.x * SCALE,
          this.pwaterTarget.y * SCALE
        );
      }
    };

    if (pose.behind) drawTool();
    if (img) {
      ctx.drawImage(img, pose.col * 24, (bodyStateRow * 4 + dirRow) * 32, 24, 32, x - 24, y - 62, 48, 64);
    }

    // Held item overhead (matches 8765 carry sprite!)
    if (carrying && this.heldItemId) {
      const def = ITEMS[this.heldItemId];
      if (def) {
        const hiImg = this.images.get(def.sheet);
        const hiFrame = this.catalogSheets[def.sheet]?.frames?.[def.frame];
        if (hiImg && hiFrame) {
          const bob = (bodyStateRow === 3 && pose.col === 1) || (bodyStateRow === 4 && pose.col % 2 === 0) ? 2 : 0;
          ctx.drawImage(hiImg, hiFrame.x, hiFrame.y, hiFrame.w, hiFrame.h, x - 16, y - 82 + bob, hiFrame.w * SCALE, hiFrame.h * SCALE);
        }
      }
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
        this.player.dir === "down"
          ? "up"
          : this.player.dir === "up"
          ? "down"
          : this.player.dir === "left"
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
    const sheetName = a.sheet || (a.kind === "cow" ? "cow_white" : a.kind === "chicken" ? "chicken_white" : "animals_exp");
    const sheet = this.catalogSheets[sheetName];
    const img = this.images.get(sheetName);
    const moving = Math.hypot(a.vx, a.vy) > 0.5;
    const animBit = Math.floor(nowMs / (moving ? 220 : 480)) % 2 ? "b" : "a";
    const pref = a.kind === "cow" ? "cow" : a.kind === "chicken" ? "hen" : a.kind;
    const frameName = `${pref}-${a.dir}-${moving ? "walk" : "idle"}-${animBit}`;
    const frame =
      sheet?.frames?.[frameName] ||
      sheet?.frames?.[`${pref}-${a.dir}-idle-a`] ||
      (Object.values(sheet?.frames || {})[0] as CatalogFrame | undefined);
    const x = Math.round(a.x * SCALE);
    const y = Math.round(a.y * SCALE);
    ctx.fillStyle = "rgba(25, 20, 15, 0.25)";
    ctx.beginPath();
    ctx.ellipse(x, y + 2, a.kind === "chicken" ? 10 : 18, a.kind === "chicken" ? 4 : 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (img && frame) {
      const w = frame.w * SCALE;
      const h = frame.h * SCALE;
      ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, Math.round(x - w / 2), Math.round(y - h + 6), w, h);
    }
    if (a.produceReady && a.kind !== "horse") {
      ctx.fillStyle = "#ffe97f";
      ctx.fillRect(x - 2, y - 48 + Math.round(Math.sin(nowMs * 0.006 + a.x) * 2), 4, 4);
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

  private saveLocal(): void {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          playerName: this.playerName,
          gender: this.gender,
          outfitIdx: this.outfitIdx,
          needsCharCreator: this.needsCharCreator,
          zoneId: this.zoneId,
          ptx: this.player.tx,
          pty: this.player.ty,
          pdir: this.player.dir,
          cosmeticShiftMs: this.cosmeticShiftMs,
          houseTier: this.houseTier,
          gold: this.gold,
          wood: this.wood,
          stone: this.stone,
          fodder: this.fodder,
          stamina: this.stamina,
          water: this.water,
          hasLantern: this.hasLantern,
          mineDeepestFloor: this.mineDeepestFloor,
          heldItemId: this.heldItemId,
          bag: this.bag,
          tools: this.tools,
          plots: this.plots,
          sprinklers: this.sprinklers,
          hearts: this.hearts,
          relationships: this.relationships,
          talkedToday: this.talkedToday,
          chattedToday: this.chattedToday,
          giftedToday: this.giftedToday,
          rewardedNpcs: this.rewardedNpcs,
          hotSpringUtcDay: this.hotSpringUtcDay,
          animalLastUtcDay: this.animalLastUtcDay,
          farmAnimals: this.farmAnimals,
          pickupsUtcDay: this.pickupsUtcDay,
          collectedPickups: this.collectedPickups,
          muted: this.muted,
          musicEnabled: this.musicEnabled,
          musicVolume: this.musicVolume,
          musicPrefVersion: 2,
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
      if (typeof d.zoneId === "string" && d.zoneId !== "mine") this.zoneId = d.zoneId;
      if (typeof d.ptx === "number") this.player.tx = Math.floor(d.ptx);
      if (typeof d.pty === "number") this.player.ty = Math.floor(d.pty);
      if (d.pdir === "up" || d.pdir === "down" || d.pdir === "left" || d.pdir === "right") this.player.dir = d.pdir;
      if (typeof d.cosmeticShiftMs === "number") this.cosmeticShiftMs = d.cosmeticShiftMs;
      if (typeof d.houseTier === "number") this.houseTier = Math.max(1, Math.min(4, d.houseTier));
      if (typeof d.gold === "number") this.gold = d.gold;
      if (typeof d.wood === "number") this.wood = d.wood;
      if (typeof d.stone === "number") this.stone = d.stone;
      if (typeof d.fodder === "number") this.fodder = d.fodder;
      if (typeof d.stamina === "number") this.stamina = d.stamina;
      if (typeof d.water === "number") this.water = d.water;
      if (typeof d.hasLantern === "boolean") this.hasLantern = d.hasLantern;
      if (typeof d.mineDeepestFloor === "number" && Number.isFinite(d.mineDeepestFloor)) {
        this.mineDeepestFloor = Math.max(1, Math.min(MINE_MAX_FLOOR, Math.floor(d.mineDeepestFloor)));
      }
      if (typeof d.heldItemId === "string" || d.heldItemId === null) this.heldItemId = d.heldItemId;
      if (d.bag && typeof d.bag === "object" && Array.isArray((d.bag as BagState).slots)) {
        this.bag = d.bag as BagState;
      }
      if (d.tools && typeof d.tools === "object") this.tools = { ...this.tools, ...(d.tools as Record<string, number>) };
      if (d.plots && typeof d.plots === "object") this.plots = d.plots as Record<string, PlotData>;
      if (d.sprinklers && typeof d.sprinklers === "object") this.sprinklers = d.sprinklers as Record<string, string>;
      if (d.hearts && typeof d.hearts === "object") {
        // Sanitize any NaN/null hearts from older broken builds!
        const cleaned: Record<string, number> = {};
        for (const [k, v] of Object.entries(d.hearts as Record<string, unknown>)) {
          cleaned[k] = typeof v === "number" && Number.isFinite(v) ? v : 0;
        }
        this.hearts = cleaned;
      }
      if (d.relationships && typeof d.relationships === "object") {
        this.relationships = d.relationships as Record<string, "friend" | "dating" | "married">;
      }
      if (d.talkedToday && typeof d.talkedToday === "object") this.talkedToday = d.talkedToday as Record<string, number>;
      if (d.chattedToday && typeof d.chattedToday === "object") this.chattedToday = d.chattedToday as Record<string, number>;
      if (d.giftedToday && typeof d.giftedToday === "object") this.giftedToday = d.giftedToday as Record<string, number>;
      if (d.rewardedNpcs && typeof d.rewardedNpcs === "object") this.rewardedNpcs = d.rewardedNpcs as Record<string, boolean>;
      if (typeof d.hotSpringUtcDay === "number") this.hotSpringUtcDay = d.hotSpringUtcDay;
      if (typeof d.animalLastUtcDay === "number") this.animalLastUtcDay = d.animalLastUtcDay;
      if (Array.isArray(d.farmAnimals) && d.farmAnimals.length > 0) this.farmAnimals = d.farmAnimals as FarmAnimal[];
      if (typeof d.pickupsUtcDay === "number") this.pickupsUtcDay = d.pickupsUtcDay;
      if (d.collectedPickups && typeof d.collectedPickups === "object") this.collectedPickups = d.collectedPickups as Record<string, boolean>;
      if (typeof d.muted === "boolean") this.muted = d.muted;
      if (d.musicPrefVersion === 2 && typeof d.musicEnabled === "boolean") {
        this.musicEnabled = d.musicEnabled;
      }
      if (typeof d.musicVolume === "number" && Number.isFinite(d.musicVolume)) {
        this.musicVolume = Math.max(0, Math.min(1, d.musicVolume));
      }
      if (typeof d.showTouchControls === "boolean") this.showTouchControls = d.showTouchControls;
    } catch {}
  }

  private emit(): void {
    this.snapshotCache = this.buildSnapshot();
    for (const fn of this.listeners) fn();
  }

  private computeInteractHint(curZ: WorldZone | LegacyInteriorZone): string | null {
    const { tx, ty, key, cx: wx, cy: wy } = getTargetTile(this.player);
    const heldDef = this.heldItemId && bagCount(this.bag, this.heldItemId) > 0 ? ITEMS[this.heldItemId] : null;
    const objects = (curZ?.objects || []) as WorldObject[];

    // Context-aware held item actions take priority
    if (this.heldItemId && heldDef) {
      if (this.zoneId === "farm" && heldDef.place && this.isFarmTile(tx, ty)) {
        return heldDef.place === "compost"
          ? `E: Apply ${heldDef.label} to soil`
          : `E: Place ${heldDef.label} on soil`;
      }
      const shipBin = objects.find((o) => o.frame === "shipping-bin" && Math.hypot(o.x + 12 - wx, o.y + 12 - wy) < 30);
      if (shipBin && heldDef.price) {
        return `E: Ship 1x ${heldDef.label} (+${heldDef.price} G)`;
      }
      if (this.zoneId === "harbor" && this.heldItemId.startsWith("fish-")) {
        const finn = this.activeNpcs.find((n) => n.char.id === "finn" && Math.hypot(n.x - this.player.x, n.y - this.player.y) < 42);
        if (finn) {
          return `E: Sell ${heldDef.label} to ${finn.char.name} (+${heldDef.price + 20} G)`;
        }
      }
    }

    const nearNpc = this.findNearestNpc(38);
    if (nearNpc) {
      return heldDef ? `E: Gift ${heldDef.label} to ${nearNpc.char.name}` : `E: Talk to ${nearNpc.char.name}`;
    }

    const nearPickup = objects.find(
      (o) =>
        Boolean(o.pickupItemId) &&
        !o.collected &&
        Math.hypot(o.x + 8 - this.player.x, o.y + 8 - this.player.y) < 28
    );
    if (nearPickup) return `E: Pick up ${nearPickup.pickupLabel || "Item"}`;

    const nearAnimal = this.farmAnimals.find(
      (a) => a.zone === this.zoneId && Math.hypot(a.x - this.player.x, a.y - this.player.y) < 30
    );
    if (nearAnimal) {
      return nearAnimal.produceReady && nearAnimal.kind !== "horse"
        ? `E: Pet & Collect from ${nearAnimal.name}`
        : `E: Pet ${nearAnimal.name}`;
    }

    if (this.zoneId === "farm") {
      const plot = this.plots[key];
      if (plot?.crop && plot.crop.stage >= 3) {
        return `E: Harvest ${CROPS[plot.crop.type]?.name || "Crop"}`;
      }
    }

    for (const o of objects) {
      if (Math.hypot(o.x + 12 - wx, o.y + 12 - wy) < 28) {
        if (o.frame === "shipping-bin") return "E: Ship Produce";
        if (o.frame === "well") return "E: Refill Watering Can";
        if (o.frame === "workbench" || o.kind === "workbench") return "E: Open Workbench";
        if (o.hotspring) return "E: Soak in Hot Spring (+50 STA)";
        if (o.sign) return "E: Read Signpost";
      }
    }

    if (this.zoneId.startsWith("int_")) {
      const iz = this.interiors[this.zoneId];
      for (const f of iz?.furniture || []) {
        if (tx >= f.tx && tx < f.tx + (f.w || 1) && ty >= f.ty && ty < f.ty + (f.h || 1)) {
          if (f.sleep || String(f.kind || "").startsWith("bed")) return "E: Rest in Bed";
          if (f.mirror) return "E: Change Appearance";
          if (f.kind === "kitchen") return "E: Brew Cottage Tea (+20 STA)";
          if (f.shop) return `E: Browse ${f.label || "Shop"}`;
          if (f.bookIdx !== undefined || f.read) return "E: Read Book";
          if (f.ledger) return "E: Read Town Ledger";
        }
      }
    }

    const doorExit = (curZ.exits || []).find(
      (ex) => ex.to.startsWith("int_") && tx >= ex.x0 && tx <= ex.x1 && ty >= ex.y0 && ty <= ex.y1
    );
    if (doorExit) return `E: Enter ${this.interiors[doorExit.to]?.name || "Building"}`;

    if (this.isTargetingMineElevator(tx, ty)) {
      return "E: Use Mine Elevator";
    }

    if (this.zoneId === "mine" && this.mineLadder && Math.abs(tx - this.mineLadder.tx) <= 1 && Math.abs(ty - this.mineLadder.ty) <= 1) {
      return `E: Descend to Mine B${this.mineFloor + 1}`;
    }

    if (heldDef?.use?.stamina) {
      return `E: Eat ${heldDef.label} (+${heldDef.use.stamina} STA)`;
    }

    return null;
  }

  private buildSnapshot(): HudSnapshot {
    const nowReal = this.nowWorldMs();
    const ws = weeklyState(nowReal);
    const min = this.currentCosmeticMinute();
    const hh = String(Math.floor(min / 60) % 24).padStart(2, "0");
    const mm = String(Math.floor(min % 60)).padStart(2, "0");
    const curZ = this.currentZone();
    const isInterior = this.zoneId.startsWith("int_");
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
      heldItemId: this.heldItemId,
      hasLantern: this.hasLantern,
      bagSlots: [...this.bag.slots],
      bagCap: bagSize(this.bag),
      bagTier: this.bag.tier,
      tools: { ...this.tools },
      hearts: { ...this.hearts },
      relationships: { ...this.relationships },
      talkedToday: { ...this.talkedToday },
      playerName: this.playerName,
      gender: this.gender,
      outfitIdx: this.outfitIdx,
      muted: this.muted,
      musicEnabled: this.musicEnabled,
      musicVolume: this.musicVolume,
      showTouchControls: this.showTouchControls,
      mobileRunning: this.mobileRunning,
      session: this.session,
      activeFarmLabel: this.activeFarmLabel,
      accessibleFarms: [...this.accessibleFarms],
      mailbox: [...this.mailbox],
      activeModal: this.activeModal,
      shopContext: this.shopContext,
      dialogue: this.dialogue,
      interactHint: this.computeInteractHint(curZ),
      mineFloor: this.mineFloor,
      mineMaxFloor: this.mineMaxFloor,
      mineDeepestFloor: this.mineDeepestFloor,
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
