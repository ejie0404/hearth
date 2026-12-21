import {
  BAG_TIERS,
  COMPOST_DURATION_MULT,
  COOKING_RECIPES,
  CRAFTS,
  CROPS,
  FARM_FIELD_BOUNDS,
  FISH_BITE_DELAY_MS,
  FISH_BITE_WINDOW_MS,
  HOUSE_ECHO_HARVEST_CHANCE,
  HOUSE_GRAND_ESTATE_TIER,
  HOUSE_TIERS,
  HOUSE_WELL_RESTED_MAX_STAMINA,
  HOUSE_WELL_RESTED_TIER,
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
  activeWeeklyEvent,
  advanceCrop,
  applyCompostToCrop,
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
  getToolTargetTiles,
  isMineCheckpointFloor,
  isMineElevatorFloor,
  isRainActive,
  isSeasonalBirthday,
  legacyBirthdayToSeasonal,
  mineDepthInfo,
  mineSwingStaminaCost,
  remainingCropMs,
  resolveSeasonRollover,
  rollMineBreakDrops,
  sableForecast,
  sickleFodderYield,
  sprinklerTiles,
  weeklyState,
  weeklyWeather,
  willFinishBeforeSeasonEnd,
  type BagSlot,
  type BagState,
  type BalancesDTO,
  type CropRuntime,
  type WorldClockDTO,
} from "@hearthroot/shared";
import {
  getLegacy,
  type LegacyBridge,
  type LegacyCharacter,
  type LegacyInteriorZone,
} from "../legacy/globals.js";
import {
  api,
  loadStoredSession,
  saveStoredSession,
  type AuthSession,
  type FarmActionPayload,
  type MailboxEntryDTO,
  type ServerFarmRecord,
  type StreamHandle,
} from "../net/apiClient.js";
import { AudioEngine, type BgmTrackKey, type FootstepSurface } from "./audioEngine.js";
import { sortAndMergeBagSlots } from "./bagHelpers.js";
import {
  buildMatsSheet,
  getVillagerBackSprite,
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
import {
  drawChickenCoopExterior,
  drawPigBarnExterior,
} from "./animalBuildings.js";
import {
  FEEDER_MAX_STOCK,
  FEEDER_META,
  advanceAnimalDayRollover,
  canAddAnimalToPen,
  daysUntilDeath,
  defaultFeederStocks,
  depositFodderIntoFeeder,
  getAnimalHungerStage,
  indoorHabitatForAnimal,
  normalizeFarmAnimal,
  normalizeFeederStocks,
  penForAnimalKind,
  penForInteriorZone,
  summarizeLivestockHunger,
  type FeederPenId,
  type FeederStocks,
  type LivestockHungerSummary,
} from "./animalFeeding.js";
import { applyHouseTierToInteriors, drawHouseTierExterior } from "./houseTiers.js";
import { generateDailyFarmGrass } from "./farmGrass.js";
import { drawInteriorAmbience } from "./interiorEnhancer.js";
import {
  ANIMAL_TOUCH_COOLDOWN_MS,
  collectNewlyTouchedAnimals,
  findInteractableNpc,
  findTargetedRanchGate,
  isTileInRanchGate,
  ranchGateKey,
} from "./interactions.js";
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
  drawHotSpringSteam,
  drawSmartLampHalos,
  drawZoneTerrainExtras,
  enhanceWorldZones,
  type WorldObject,
  type WorldZone,
} from "./worldEnhancer.js";
import {
  advanceHotSpringSoak,
  isHotSpringRimBlocked,
  isPointInHotSpring,
  type HotSpringSoakState,
} from "./hotSpring.js";

function hash2(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

const SCALE = 2;
const TILE = SRC_TILE; // 16 source px
const TILE_REN = TILE * SCALE; // 32px classic GBA Harvest Moon square
const LEGACY_SAVE_KEY = "hearthroot_save_v2";
const GIFT_DAILY_CAP = 2;

export function resolveSaveStorageKey(accountId?: string | null): string {
  return accountId
    ? "hearthcroft_save_v2_" + accountId.replace(/[^a-zA-Z0-9_-]/g, "_")
    : "hearthcroft_save_v2_guest";
}

export interface GiftCandidate {
  id: string;
  qty: number;
  reaction: "love" | "like" | "neutral" | "dislike";
}

const GIFT_REACTION_RANK: Record<GiftCandidate["reaction"], number> = {
  love: 0,
  like: 1,
  neutral: 2,
  dislike: 3,
};

export function paginateGiftCandidates(
  slots: Array<{ id: string; qty: number }>,
  getReaction: (itemId: string) => "love" | "like" | "neutral" | "dislike",
  page = 0,
  pageSize = 7
): {
  items: GiftCandidate[];
  page: number;
  totalPages: number;
  totalItems: number;
  hasPrev: boolean;
  hasNext: boolean;
} {
  const merged = new Map<string, number>();
  for (const s of slots) {
    if (!s.id || s.id.startsWith("seed:") || s.qty <= 0) continue;
    merged.set(s.id, (merged.get(s.id) || 0) + s.qty);
  }
  const all: GiftCandidate[] = Array.from(merged.entries()).map(([id, qty]) => ({
    id,
    qty,
    reaction: getReaction(id),
  }));
  all.sort((a, b) => {
    const rDiff = GIFT_REACTION_RANK[a.reaction] - GIFT_REACTION_RANK[b.reaction];
    if (rDiff !== 0) return rDiff;
    return a.id.localeCompare(b.id);
  });
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalPages = Math.max(1, Math.ceil(all.length / safeSize));
  const clampedPage = Math.max(0, Math.min(totalPages - 1, Math.floor(page)));
  const start = clampedPage * safeSize;
  return {
    items: all.slice(start, start + safeSize),
    page: clampedPage,
    totalPages,
    totalItems: all.length,
    hasPrev: clampedPage > 0,
    hasNext: clampedPage + 1 < totalPages,
  };
}

function getLegacyOptional(): LegacyBridge | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { __HEARTH_LEGACY__?: LegacyBridge };
  return w.__HEARTH_LEGACY__ ?? null;
}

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
  | "workbench"
  | "friends"
  | "shop"
  | "charcreator"
  | "sleep"
  | "market"
  | "rentals"
  | "wallet"
  | "elevator"
  | "cooking"
  | "livestock"
  | "worldmap"
  | "calendar";

export type ModalId = ActiveModal;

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
  fedToday: boolean;
  daysUnfed: number;
  timer: number;
}

export interface HudSnapshot {
  ready: boolean;
  loadProgress: number;
  loadLabel: string;
  serverOnline: boolean;
  hasLocalSave: boolean;
  worldEntered: boolean;
  zoneId: string;
  zoneName: string;
  isInterior: boolean;
  isIndoorPaused: boolean;
  houseTier: number;
  houseName: string;
  echoHarvestActive: boolean;
  seasonIndex: number;
  seasonName: string;
  seasonDay: number;
  year: number;
  weekdayName: string;
  seasonCountdown: string;
  inGraceWindow: boolean;
  weeklyEvent: {
    kind: "harvest_moon" | "harvest_festival" | "season_grace" | null;
    label: string;
    shortLabel: string;
    description: string;
  };
  todayBirthdays: Array<{ id: string; name: string; role: string }>;
  npcLocations: Array<{
    id: string;
    name: string;
    role: string;
    zoneId: string;
    zoneLabel: string;
    hearts: number;
    relationship: "friend" | "dating" | "married";
    birthdaySeason: number;
    birthdayDay: number;
    romanceable: boolean;
  }>;
  spouseId: string | null;
  weather: string;
  cosmeticMin: number;
  timeText: string;
  isNight: boolean;
  stamina: number;
  maxStamina: number;
  wellRested: boolean;
  water: number;
  waterCap: number;
  gold: number;
  hearthAvailable: string;
  wood: number;
  stone: number;
  fodder: number;
  feeders: FeederStocks;
  livestockSummary: LivestockHungerSummary;
  livestockList: Array<{
    id: string;
    name: string;
    kind: "cow" | "chicken" | "pig" | "horse";
    zone: string;
    affection: number;
    brushed: boolean;
    fedToday: boolean;
    daysUnfed: number;
    produceReady: boolean;
  }>;
  ridingHorse: boolean;
  hasHorse: boolean;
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
  sfxVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
  showTouchControls: boolean;
  mobileRunning: boolean;
  autoRun: boolean;
  journalOpen: boolean;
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
  checklist: { dismissed: boolean; steps: Array<{ id: string; label: string; done: boolean }> };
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
      id: "daisy",
      name: "Daisy",
      kind: "cow",
      sheet: "cow_white",
      ...indoorHabitatForAnimal("cow", 0),
      vx: 0,
      vy: 0,
      dir: "right",
      petted: false,
      brushed: false,
      produceReady: true,
      affection: 1,
      fedToday: false,
      daysUnfed: 1,
      timer: 1.4,
    },
    {
      id: "maple",
      name: "Maple",
      kind: "cow",
      sheet: "cow_brown",
      ...indoorHabitatForAnimal("cow", 2),
      vx: 0,
      vy: 0,
      dir: "left",
      petted: false,
      brushed: false,
      produceReady: true,
      affection: 1,
      fedToday: false,
      daysUnfed: 1,
      timer: 1.7,
    },
    {
      id: "pip",
      name: "Pip",
      kind: "chicken",
      sheet: "chicken_white",
      ...indoorHabitatForAnimal("chicken", 0),
      vx: 0,
      vy: 0,
      dir: "left",
      petted: false,
      brushed: false,
      produceReady: true,
      affection: 1,
      fedToday: false,
      daysUnfed: 1,
      timer: 0.9,
    },
    {
      id: "clover",
      name: "Clover",
      kind: "chicken",
      sheet: "chicken_brown",
      ...indoorHabitatForAnimal("chicken", 1),
      vx: 0,
      vy: 0,
      dir: "right",
      petted: false,
      brushed: false,
      produceReady: true,
      affection: 1,
      fedToday: false,
      daysUnfed: 1,
      timer: 1.8,
    },
    {
      id: "ginger",
      name: "Ginger",
      kind: "chicken",
      sheet: "chicken_white",
      ...indoorHabitatForAnimal("chicken", 4),
      vx: 0,
      vy: 0,
      dir: "left",
      petted: false,
      brushed: false,
      produceReady: true,
      affection: 1,
      fedToday: false,
      daysUnfed: 1,
      timer: 1.3,
    },
    {
      id: "truffles",
      name: "Truffles",
      kind: "pig",
      sheet: "animals_exp",
      ...indoorHabitatForAnimal("pig", 0),
      vx: 0,
      vy: 0,
      dir: "left",
      petted: false,
      brushed: false,
      produceReady: true,
      affection: 1,
      fedToday: false,
      daysUnfed: 1,
      timer: 1.1,
    },
    {
      id: "chestnut",
      name: "Chestnut",
      kind: "horse",
      sheet: "animals_exp",
      ...indoorHabitatForAnimal("horse", 0),
      vx: 0,
      vy: 0,
      dir: "right",
      petted: false,
      brushed: false,
      produceReady: false,
      affection: 1,
      fedToday: false,
      daysUnfed: 1,
      timer: 1.6,
    },
  ];
}

function createStarterSeedLoadout(worldMs: number): { bag: BagState; selectedSeed: string } {
  const season = weeklyState(worldMs).season;
  const starterKey = SEED_ORDER.find((k) => CROPS[k].seasons.includes(season)) || "turnip";
  const secondKey = SEED_ORDER.find((k) => k !== starterKey && CROPS[k].seasons.includes(season));
  const slots: BagSlot[] = [{ id: `seed:${starterKey}`, qty: 6 }];
  if (secondKey) slots.push({ id: `seed:${secondKey}`, qty: 2 });
  return {
    bag: { tier: 0, slots },
    selectedSeed: starterKey,
  };
}

export class GameRuntime {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private rafId = 0;
  private lastTickMs = 0;
  private listeners = new Set<() => void>();
  private snapshotCache: HudSnapshot | null = null;
  private groundCache = new Map<string, HTMLCanvasElement>();
  private wildStaticObstaclesCache = new Map<string, Array<{ x: number; y: number; w: number; h: number }>>();

  private ready = false;
  private initPromise: Promise<void> | null = null;
  private initEpoch = 0;
  private loadProgress = 0;
  private loadLabel = "Waking up Wickstead Hollow…";
  private serverOnline = false;
  private hasLocalSave = false;
  private worldEntered = false;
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
  private ridingHorse = false;
  private activeBiomeId = "wickstead_hollow";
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
  private bag: BagState;
  private tools: Record<string, number> = { hoe: 0, water: 0, sickle: 0, axe: 0, hammer: 0, rod: 0 };
  private activeTool: ToolKey = "hoe";
  private selectedSeed: string;

  constructor() {
    const starter = createStarterSeedLoadout(Date.now());
    this.bag = starter.bag;
    this.selectedSeed = starter.selectedSeed;
  }

  private plots: Record<string, PlotData> = {};
  private sprinklers: Record<string, string> = {};
  private hearts: Record<string, number> = {};
  private relationships: Record<string, "friend" | "dating" | "married"> = {};
  private talkedToday: Record<string, number> = {};
  private chattedToday: Record<string, number> = {};
  private giftedToday: Record<string, number> = {};
  private flirtedToday: Record<string, number> = {};
  private datedToday: Record<string, number> = {};
  private spouseTreatToday: Record<string, number> = {};
  private giftsTodayCount: Record<string, { day: number; count: number }> = {};
  private rewardedNpcs: Record<string, boolean> = {};
  private heartsVersion = 0;
  private npcLocationsCacheKey = "";
  private npcLocationsCache: HudSnapshot["npcLocations"] = [];
  private hotSpringUtcDay = -1;
  private kitchenTeaUtcDay = -1;
  private hotSpringSoak: HotSpringSoakState = { inWater: false, timerSec: 0, notifiedFull: false };
  private lastHotSpringEnterToastMs = 0;
  private animalLastUtcDay = -1;
  private pickupsUtcDay = -1;
  private collectedPickups: Record<string, boolean> = {};
  private feeders: FeederStocks = defaultFeederStocks();
  private cutGrassTiles: Record<string, number> = {};
  private farmGrass: Record<string, boolean> = {};
  private farmGrassUtcDay = -1;
  private farmAnimals: FarmAnimal[] = defaultFarmAnimals();
  private wildAnimals: WildAnimal[] = createWildAnimals();
  private checklistDismissed = false;
  private checklistFlags = { farmed: false, tendedAnimal: false, visitedTown: false, usedGuide: false };

  private mineFloor = 1;
  private mineMaxFloor = 1;
  private mineDeepestFloor = 1;
  private mineLayoutData: GeneratedMineFloor | null = null;
  private mineRocks: MineRockNode[] = [];
  private mineLadder: { tx: number; ty: number } | null = null;
  private breakingMineRock: MineRockNode | null = null;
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
  private sfxVolume = 0.85;
  private musicEnabled = true;
  private musicVolume = 0.45;
  private animalTouchCooldowns = new Map<string, number>();
  private touchingAnimals = new Set<string>();
  private wildSoundCooldowns = new Map<string, number>();
  private showTouchControls =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches &&
    window.innerWidth <= 1024;
  private autoRun = true;
  private journalOpen = false;
  private lastCam = { camX: 0, camY: 0, zoom: 1, dpr: 1 };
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
  private pendingLivestockNotice: { text: string; kind: ToastMessage["kind"] } | null = null;
  private livestockNoticeTimer: number | null = null;
  private itemIconCache = new Map<string, { img: HTMLImageElement | HTMLCanvasElement; frame: SheetFrame } | null>();
  private activeNpcs: PlacedNpc[] = [];
  private lastNpcHour = -1;
  private openRanchGates = new Set<string>();

  private isUiBlockingInput(): boolean {
    return Boolean(this.activeModal || this.dialogue || this.needsCharCreator);
  }

  private setLoadProgress(pct: number, label?: string): void {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    if (clamped === this.loadProgress && (!label || label === this.loadLabel)) return;
    this.loadProgress = clamped;
    if (label) this.loadLabel = label;
    this.emit();
  }

  unlockAudio(): void {
    this.audio.unlockFromGesture();
  }

  setWorldEntered(entered: boolean): void {
    this.worldEntered = entered;
    this.keys.clear();
    this.dirStack.length = 0;
    this.touchDir = null;
    if (entered) {
      this.audio.unlockFromGesture();
      this.audio.click();
      this.syncBgmTrack();
      if (this.pendingLivestockNotice) {
        const notice = this.pendingLivestockNotice;
        this.pendingLivestockNotice = null;
        if (this.livestockNoticeTimer !== null) {
          window.clearTimeout(this.livestockNoticeTimer);
        }
        this.livestockNoticeTimer = window.setTimeout(() => {
          this.livestockNoticeTimer = null;
          if (this.worldEntered && this.ready) {
            this.toast(notice.text, notice.kind);
          }
        }, 300);
      }
    } else {
      if (this.livestockNoticeTimer !== null) {
        window.clearTimeout(this.livestockNoticeTimer);
        this.livestockNoticeTimer = null;
      }
      this.activeModal = null;
      this.dialogue = null;
    }
    this.emit();
  }

  async init(): Promise<void> {
    if (this.ready) return;
    if (this.initPromise) return this.initPromise;
    const p = this.runInit().catch((err) => {
      if (this.initPromise === p) this.initPromise = null;
      throw err;
    });
    this.initPromise = p;
    return p;
  }

  private async runInit(): Promise<void> {
    const epoch = this.initEpoch;
    this.setLoadProgress(6, "Reading homestead ledger…");
    this.loadLocalSave();
    this.audio.sfxMuted = this.muted;
    this.audio.setSfxVolume(this.sfxVolume);
    this.audio.setMusicVolume(this.musicVolume);
    this.audio.musicMuted = !this.musicEnabled;
    this.syncBgmTrack();
    await Promise.all([this.loadWorldAndAssets(), this.syncWorldClock()]);
    if (this.initEpoch !== epoch) return;
    if (!this.hasLocalSave && !this.session) {
      const starter = createStarterSeedLoadout(this.nowWorldMs());
      this.bag = starter.bag;
      this.selectedSeed = starter.selectedSeed;
    }
    this.itemIconCache.clear();
    this.setLoadProgress(90, "Waking up Wickstead's villagers…");
    this.setupHouseAndEnhancements();
    this.applySavedCollectedPickups();
    this.snapPlayerToTile(this.player.tx, this.player.ty);
    this.syncRealtimeWorld(false);
    this.rebuildActiveNpcs();
    if (this.session) {
      this.setLoadProgress(95, "Syncing your Solana estate…");
      await this.syncFromServer();
      if (this.initEpoch !== epoch) return;
    }
    this.connectWs();
    this.bindWindowEvents();
    this.ready = true;
    this.loadProgress = 100;
    this.loadLabel = "Wickstead Hollow is ready!";
    this.lastTickMs = performance.now();
    this.emit();
    cancelAnimationFrame(this.rafId);
    this.loop(this.lastTickMs);
  }

  destroy(): void {
    this.initEpoch += 1;
    this.initPromise = null;
    this.ready = false;
    if (this.livestockNoticeTimer !== null) {
      window.clearTimeout(this.livestockNoticeTimer);
      this.livestockNoticeTimer = null;
    }
    cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("pointerdown", this.onPointerUnlock);
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("resize", this.onResize);
    this.stream?.close();
    this.stream = null;
    this.itemIconCache.clear();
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
    if (this.canvas) {
      this.canvas.removeEventListener("pointerdown", this.onCanvasPointerDown);
      this.canvas.removeEventListener("contextmenu", this.onCanvasContextMenu);
    }
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    if (this.canvas) {
      this.canvas.addEventListener("pointerdown", this.onCanvasPointerDown);
      this.canvas.addEventListener("contextmenu", this.onCanvasContextMenu);
    }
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

  setAutoRun(v: boolean): void {
    this.autoRun = v;
    this.saveLocal();
    this.emit();
  }

  toggleJournal(): void {
    this.journalOpen = !this.journalOpen;
    if (this.journalOpen && this.checklistDismissed) {
      this.checklistDismissed = false;
    }
    this.audio.click();
    this.emit();
  }

  setModal(modal: ActiveModal, shopCtx: ShopContext | null = null): void {
    this.activeModal = modal;
    this.shopContext = shopCtx;
    if (modal) {
      this.keys.clear();
      this.dirStack.length = 0;
      this.touchDir = null;
      if (modal === "worldmap" || modal === "calendar") {
        this.markChecklistFlag("usedGuide");
        this.saveLocal();
      }
    }
    this.emit();
  }

  dismissChecklist(): void {
    this.checklistDismissed = true;
    this.saveLocal();
    this.emit();
  }

  private markChecklistFlag(flag: keyof GameRuntime["checklistFlags"]): void {
    if (!this.checklistFlags[flag]) {
      this.checklistFlags[flag] = true;
    }
  }

  brushAnimal(animalId: string): void {
    const a = this.farmAnimals.find((an) => an.id === animalId);
    if (!a) return;
    if (!a.brushed) {
      a.brushed = true;
      a.affection = Math.min(10, a.affection + 1);
      this.markChecklistFlag("tendedAnimal");
      this.audio.heart();
      this.spawnParticles(a.x, a.y - 20, "#ffe48f", 7, "✨ Brushed!");
      this.toast(`Brushed ${a.name}! Coat is gleaming (+1 Affection).`, "good");
      if (this.session?.farmId) {
        void this.runOnlineAction({ action: "brush_animal", animalId: a.id });
      }
      this.saveLocal();
      this.emit();
    } else {
      this.toast(`${a.name} was already brushed today.`, "info");
    }
  }

  treatAnimal(animalId: string): void {
    const a = this.farmAnimals.find((an) => an.id === animalId);
    if (!a) return;
    if (bagCount(this.bag, "animal-medicine") < 1) {
      this.toast("No Animal Tonic in your bag! Buy some at Meadowbrook Clinic.", "warn");
      return;
    }
    bagRemove(this.bag, "animal-medicine", 1);
    if (bagCount(this.bag, "animal-medicine") <= 0 && this.heldItemId === "animal-medicine") {
      this.heldItemId = null;
    }
    a.daysUnfed = 0;
    a.fedToday = true;
    a.affection = Math.min(10, a.affection + 1);
    this.markChecklistFlag("tendedAnimal");
    this.audio.heart();
    this.spawnParticles(a.x, a.y - 22, "#ff7aa8", 7, "♥ Treated!");
    this.toast(`Gave Animal Tonic to ${a.name}! Health & hunger restored.`, "good");
    if (this.session?.farmId) {
      void this.runOnlineAction({ action: "treat_animal", animalId: a.id });
    }
    this.saveLocal();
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
      this.toast("Online farm items cannot be discarded — list them on Market instead.", "warn");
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
    if (!this.muted) this.audio.click();
    this.saveLocal();
    this.emit();
  }

  setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.85));
    this.audio.setSfxVolume(this.sfxVolume);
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
    } else if (ws.season === 3) {
      key = "winter";
    } else if (rain) {
      key = "rain";
    } else if (ws.season === 1) {
      key = "summer";
    } else if (ws.season === 2) {
      key = "autumn";
    }
    this.audio.setTrack(key);
  }

  private syncMaxStaminaFromHouseTier(): void {
    this.maxStamina = this.houseTier >= HOUSE_WELL_RESTED_TIER ? HOUSE_WELL_RESTED_MAX_STAMINA : 100;
    this.stamina = Math.min(this.stamina, this.maxStamina);
  }

  resetLocalSave(): void {
    try {
      localStorage.removeItem(resolveSaveStorageKey(this.session?.accountId));
      if (!this.session?.accountId) {
        localStorage.removeItem(LEGACY_SAVE_KEY);
      }
    } catch {}
    this.zoneId = "farm";
    this.houseTier = 1;
    this.ridingHorse = false;
    this.activeBiomeId = "wickstead_hollow";
    this.maxStamina = 100;
    this.stamina = 100;
    this.water = WATER_CAP[0];
    this.gold = 500;
    this.wood = 14;
    this.stone = 10;
    this.fodder = 6;
    this.hasLantern = false;
    this.heldItemId = null;
    const starter = createStarterSeedLoadout(this.nowWorldMs());
    this.bag = starter.bag;
    this.selectedSeed = starter.selectedSeed;
    this.tools = { hoe: 0, water: 0, sickle: 0, axe: 0, hammer: 0, rod: 0 };
    this.plots = {};
    this.sprinklers = {};
    this.hearts = {};
    this.relationships = {};
    this.talkedToday = {};
    this.chattedToday = {};
    this.giftedToday = {};
    this.flirtedToday = {};
    this.datedToday = {};
    this.spouseTreatToday = {};
    this.giftsTodayCount = {};
    this.rewardedNpcs = {};
    this.heartsVersion += 1;
    this.kitchenTeaUtcDay = -1;
    this.collectedPickups = {};
    this.feeders = defaultFeederStocks();
    this.cutGrassTiles = {};
    this.farmGrass = {};
    this.farmGrassUtcDay = -1;
    this.openRanchGates.clear();
    this.animalTouchCooldowns.clear();
    this.touchingAnimals.clear();
    this.wildSoundCooldowns.clear();
    this.farmAnimals = defaultFarmAnimals();
    this.checklistDismissed = false;
    this.checklistFlags = { farmed: false, tendedAnimal: false, visitedTown: false, usedGuide: false };
    this.setupHouseAndEnhancements();
    this.groundCache.clear();
    this.snapPlayerToTile(7, 9);
    this.rebuildActiveNpcs();
    this.activeModal = null;
    this.toast("Started a fresh Wickstead Hollow homestead (Tier 1 Cabin).", "info");
    this.saveLocal();
    this.emit();
  }

  setSession(session: AuthSession | null): Promise<void> {
    const prevAccountId = this.session?.accountId ?? null;
    const nextAccountId = session?.accountId ?? null;
    this.session = session;
    saveStoredSession(session);
    if (prevAccountId !== nextAccountId) {
      this.heartsVersion += 1;
      try {
        const scopedKey = resolveSaveStorageKey(nextAccountId);
        if (localStorage.getItem(scopedKey) || !nextAccountId) {
          this.loadLocalSave();
        }
      } catch {}
    }
    if (session) {
      this.stream?.updateSubscription({
        token: session.token,
        accountId: session.accountId,
        farmId: session.farmId,
      });
      this.emit();
      return this.syncFromServer();
    } else {
      this.hearthAvailable = "0";
      this.accessibleFarms = [];
      this.mailbox = [];
      this.activeBiomeId = "wickstead_hollow";
      this.activeFarmLabel = "Wickstead Hollow (Local)";
      this.stream?.updateSubscription({});
      this.emit();
      return Promise.resolve();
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
        this.activeBiomeId = snap.farm.biome_id || "wickstead_hollow";
        this.gold = snap.balances.coins;
        this.hearthAvailable = snap.balances.hearthAvailable;
        this.mailbox = snap.mailbox || [];
        if (snap.farm.house_tier && snap.farm.house_tier !== this.houseTier) {
          this.houseTier = snap.farm.house_tier;
          applyHouseTierToInteriors(this.interiors, this.zones.farm, this.houseTier);
        }
        this.syncMaxStaminaFromHouseTier();
        if (typeof snap.farm.max_stamina === "number" && snap.farm.max_stamina > this.maxStamina) {
          this.maxStamina = snap.farm.max_stamina;
        }
        this.wood = snap.farm.wood;
        this.stone = snap.farm.stone;
        this.fodder = snap.farm.fodder;
        if (typeof snap.farm.stamina === "number") {
          this.stamina = Math.min(this.maxStamina, snap.farm.stamina);
        }
        if (typeof snap.farm.tea_utc_day === "number") {
          this.kitchenTeaUtcDay = snap.farm.tea_utc_day;
        }
        if (typeof snap.farm.bag_tier === "number") {
          this.bag.tier = Math.max(0, Math.min(BAG_TIERS.length - 1, Math.floor(snap.farm.bag_tier)));
        }
        if (snap.farm.tools) this.tools = { ...this.tools, ...snap.farm.tools };
        if (typeof snap.farm.has_lantern === "boolean") this.hasLantern = snap.farm.has_lantern;
        if (typeof snap.farm.mine_deepest_floor === "number") {
          this.mineDeepestFloor = Math.max(1, Math.min(MINE_MAX_FLOOR, Math.floor(snap.farm.mine_deepest_floor)));
        }

        // Hydrate authoritative animals & feeders
        if (Array.isArray(snap.animals)) {
          const existingById = new Map(this.farmAnimals.map((a) => [a.id, a]));
          const speciesIdx: Record<string, number> = {};
          this.farmAnimals = snap.animals.map((sa) => {
            const kind = sa.kind;
            const slot = speciesIdx[kind] || 0;
            speciesIdx[kind] = slot + 1;
            const prev = existingById.get(sa.id);
            const habitat = indoorHabitatForAnimal(kind, slot);
            const defaultSheet =
              sa.sheet ||
              prev?.sheet ||
              (kind === "cow" ? "cow_white" : kind === "chicken" ? "chicken_white" : "animals_exp");
            return normalizeFarmAnimal({
              id: sa.id,
              name: sa.name,
              kind,
              sheet: defaultSheet,
              zone: prev?.zone || sa.zone || habitat.zone,
              x: prev?.x ?? habitat.x,
              y: prev?.y ?? habitat.y,
              minX: prev?.minX ?? habitat.minX,
              maxX: prev?.maxX ?? habitat.maxX,
              minY: prev?.minY ?? habitat.minY,
              maxY: prev?.maxY ?? habitat.maxY,
              vx: prev?.vx ?? 0,
              vy: prev?.vy ?? 0,
              dir: prev?.dir ?? "right",
              petted: Boolean(sa.petted),
              brushed: Boolean(sa.brushed),
              produceReady: Boolean(sa.produceReady),
              affection: Number(sa.affection ?? 1),
              fedToday: Boolean(sa.fedToday),
              daysUnfed: Number(sa.daysUnfed ?? (sa.fedToday ? 0 : 1)),
              timer: prev?.timer ?? 1.2,
            });
          });
          if (this.ridingHorse && !this.farmAnimals.some((a) => a.kind === "horse")) {
            this.ridingHorse = false;
          }
        }
        if (snap.feeders && typeof snap.feeders === "object") {
          this.feeders = normalizeFeederStocks(snap.feeders);
        }
        if (snap.pickups) {
          const todayUtc = weeklyState(this.nowWorldMs()).utcDay;
          if (Array.isArray(snap.pickups)) {
            this.pickupsUtcDay = todayUtc;
            this.collectedPickups = {};
            for (const pk of snap.pickups) {
              if (typeof pk === "string") this.collectedPickups[pk] = true;
            }
          } else if (typeof snap.pickups === "object") {
            const pObj = snap.pickups as { utcDay?: number; collected?: string[] | Record<string, boolean> };
            if (typeof pObj.utcDay === "number") this.pickupsUtcDay = pObj.utcDay;
            if (Array.isArray(pObj.collected)) {
              this.collectedPickups = {};
              for (const pk of pObj.collected) {
                if (typeof pk === "string") this.collectedPickups[pk] = true;
              }
            } else if (pObj.collected && typeof pObj.collected === "object") {
              this.collectedPickups = { ...pObj.collected };
            }
          }
          this.applySavedCollectedPickups(true);
        }
        if (snap.npcBonds) {
          const applyBond = (
            npcId: string,
            pts: unknown,
            rel?: string,
            talkedDay?: number,
            giftedDay?: number,
            rewarded?: boolean
          ) => {
            if (typeof pts === "number" && Number.isFinite(pts)) {
              this.hearts[npcId] = Math.max(0, Math.min(1000, pts));
            }
            if (rel === "friend" || rel === "dating" || rel === "married") {
              this.relationships[npcId] = rel;
            }
            if (typeof talkedDay === "number") this.talkedToday[npcId] = talkedDay;
            if (typeof giftedDay === "number") this.giftedToday[npcId] = giftedDay;
            if (typeof rewarded === "boolean") this.rewardedNpcs[npcId] = rewarded;
          };
          if (Array.isArray(snap.npcBonds)) {
            for (const b of snap.npcBonds) {
              applyBond(b.npcId, b.heartsPts, b.relationship, b.talkedToday, b.giftedToday, b.rewarded);
            }
          } else if (typeof snap.npcBonds === "object") {
            for (const [npcId, b] of Object.entries(snap.npcBonds)) {
              if (!b || typeof b !== "object") continue;
              const rec = b as Record<string, unknown>;
              const pts =
                typeof rec.points === "number"
                  ? rec.points
                  : typeof rec.heartsPts === "number"
                  ? rec.heartsPts
                  : rec.hearts;
              applyBond(
                npcId,
                pts,
                typeof rec.relationship === "string" ? rec.relationship : undefined,
                typeof rec.talkedDay === "number"
                  ? rec.talkedDay
                  : typeof rec.talkedToday === "number"
                  ? rec.talkedToday
                  : undefined,
                typeof rec.giftedDay === "number"
                  ? rec.giftedDay
                  : typeof rec.giftedToday === "number"
                  ? rec.giftedToday
                  : undefined,
                typeof rec.rewarded === "boolean" ? rec.rewarded : undefined
              );
            }
          }
          this.heartsVersion += 1;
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
        for (const [k, existing] of Object.entries(this.plots)) {
          if (!nextPlots[k] && !nextSprinklers[k] && !existing.tilled && existing.tillWork && existing.tillWork > 0) {
            nextPlots[k] = existing;
          }
        }
        this.plots = nextPlots;
        this.sprinklers = nextSprinklers;

        // Hydrate server inventory into bag slots using authoritative bag_tier
        const invEntries = Object.entries(snap.inventory || {}).filter(([, qty]) => qty > 0);
        const rebuilt: BagState = { tier: this.bag.tier, slots: [] };
        for (const [id, qty] of invEntries) {
          bagAdd(rebuilt, id, qty);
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
    payload: FarmActionPayload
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
    } else {
      if (bagAdd(this.bag, itemId, 1) > 0) {
        this.toast("Bag full!", "warn");
        return;
      }
      this.gold -= item.price;
    }
    this.toast(`Bought ${item.label} (-${item.price} G).`, "good");
    this.audio.coin();
    this.saveLocal();
    this.emit();
  }

  buyAnimal(kind: "chicken" | "cow" | "pig" | "horse", sheet: string, label: string, price: number): void {
    const penCheck = canAddAnimalToPen(this.farmAnimals, kind);
    const buildingName = FEEDER_META[penForAnimalKind(kind)].buildingName;
    if (!penCheck.ok) {
      this.toast(`${buildingName} is full (${penCheck.count}/${penCheck.cap})! Rehome an animal in Livestock first.`, "warn");
      return;
    }
    if (this.gold < price) {
      this.toast(`Need ${price.toLocaleString()} G for ${label}.`, "warn");
      return;
    }
    const PET_NAMES = ["Sunny", "Biscuit", "Mochi", "Buttercup", "Rosy", "Dandelion", "Pepper", "Bramble", "Chestnut", "Maple"];
    const idx = this.farmAnimals.length + 1;
    const sameSpeciesCount = this.farmAnimals.filter((a) => a.kind === kind).length;
    const name = `${PET_NAMES[idx % PET_NAMES.length]}${idx >= PET_NAMES.length ? ` ${idx}` : ""}`;
    const bounds = indoorHabitatForAnimal(kind, sameSpeciesCount);
    const animalId = `pet_${Date.now()}_${idx}`;

    this.gold -= price;
    this.farmAnimals.push({
      id: animalId,
      name,
      kind,
      sheet,
      ...bounds,
      vx: 0,
      vy: 0,
      dir: "right",
      petted: false,
      brushed: false,
      produceReady: kind !== "horse",
      affection: 1,
      fedToday: true,
      daysUnfed: 0,
      timer: 1.2,
    });
    if (this.session?.farmId) {
      void this.runOnlineAction({ action: "buy_animal", kind, sheet, name, animalId }).then((res) => {
        if (res) void this.syncFromServer();
      });
    }
    this.audio.animal(kind);
    if (typeof window !== "undefined") {
      window.setTimeout(() => this.audio.heart(), 260);
    }
    this.toast(`${name} (${label}) settled inside your ${buildingName}!`, "good");
    this.saveLocal();
    this.emit();
  }

  renameAnimal(animalId: string, nextName: string): void {
    const trimmed = nextName.trim().slice(0, 24);
    if (!trimmed) return;
    const animal = this.farmAnimals.find((a) => a.id === animalId);
    if (!animal) return;
    animal.name = trimmed;
    this.audio.click();
    this.toast(`Renamed to ${trimmed}!`, "good");
    if (this.session?.farmId) {
      void this.runOnlineAction({ action: "rename_animal", animalId, name: trimmed });
    }
    this.saveLocal();
    this.emit();
  }

  rehomeAnimal(animalId: string): void {
    const idx = this.farmAnimals.findIndex((a) => a.id === animalId);
    if (idx < 0) return;
    const removed = this.farmAnimals[idx]!;
    this.farmAnimals.splice(idx, 1);
    if (removed.kind === "horse" && !this.farmAnimals.some((a) => a.kind === "horse")) {
      this.ridingHorse = false;
    }
    this.audio.click();
    this.toast(`Rehomed ${removed.name} to a sunny valley meadow.`, "info");
    if (this.session?.farmId) {
      void this.runOnlineAction({ action: "rehome_animal", animalId });
    }
    this.saveLocal();
    this.emit();
  }

  toggleHorseMount(): void {
    if (this.isUiBlockingInput() || this.zoneTransition) return;
    if (this.ridingHorse) {
      this.ridingHorse = false;
      this.audio.click();
      this.toast("Dismounted your horse.", "info");
      this.emit();
      return;
    }
    const horse = this.farmAnimals.find((a) => a.kind === "horse");
    if (!horse) {
      this.toast("You don't own a horse yet — adopt one at Meadowbrook Poultry & Ranch!", "warn");
      return;
    }
    if (this.zoneId.startsWith("int_") || this.zoneId === "mine") {
      this.toast("You can only ride your horse outdoors!", "warn");
      return;
    }
    if (isPointInHotSpring(this.zoneId, this.player.x, this.player.y)) {
      this.toast("Step out of the Hot Spring before mounting your horse!", "warn");
      return;
    }
    if (this.pfishing) {
      this.toast("Finish fishing before mounting your horse!", "warn");
      return;
    }
    this.ridingHorse = true;
    this.audio.animal("horse");
    this.toast(`Mounted ${horse.name}! (1.45× speed — press H to dismount)`, "good");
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
    this.audio.forge();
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
    this.audio.forge();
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
    this.syncMaxStaminaFromHouseTier();
    this.stamina = this.maxStamina;
    this.audio.morning();
    this.toast(`Built Tier ${this.houseTier}: ${spec.name}! ${spec.unlocks}`, "good");
    this.saveLocal();
    this.emit();
  }

  drinkCottageTea(): void {
    const todayKey = weeklyState(this.nowWorldMs()).utcDay;
    if (this.kitchenTeaUtcDay === todayKey) {
      this.toast("You already enjoyed warm cottage tea today — try again tomorrow (UTC)!", "info");
      return;
    }
    this.kitchenTeaUtcDay = todayKey;
    this.stamina = Math.min(this.maxStamina, this.stamina + 20);
    this.audio.eat();
    this.spawnParticles(this.player.x, this.player.y - 24, "#85cf48", 6, "STA +20");
    this.toast("Simmered a warm cottage tea at your kitchen (+20 Stamina)!", "good");
    this.saveLocal();
    this.emit();
  }

  async cookRecipe(outId: string): Promise<void> {
    if (this.houseTier < 2) {
      this.toast("Upgrade your Farmhouse to Tier 2 (Cozy Cottage) to cook meals!", "warn");
      return;
    }
    const recipe = COOKING_RECIPES.find((c) => c.out === outId);
    if (!recipe) return;
    for (const [id, qty] of Object.entries(recipe.needs)) {
      if (bagCount(this.bag, id) < qty) {
        this.toast(`Need ${qty}x ${ITEMS[id]?.label || id}.`, "warn");
        return;
      }
    }
    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "cook", itemId: outId, recipeId: outId });
      if (!res) return;
      await this.syncFromServer();
    } else {
      for (const [id, qty] of Object.entries(recipe.needs)) bagRemove(this.bag, id, qty);
      if (bagAdd(this.bag, recipe.out, 1) > 0) {
        for (const [id, qty] of Object.entries(recipe.needs)) bagAdd(this.bag, id, qty);
        this.toast("Bag full! Make space before cooking.", "warn");
        return;
      }
    }
    this.audio.eat();
    this.toast(`Cooked 1x ${ITEMS[recipe.out]?.label || recipe.out}!`, "good");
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
      for (const [id, qty] of Object.entries(r.needs)) bagRemove(this.bag, id, qty);
      if (!r.key && bagAdd(this.bag, r.out, 1) > 0) {
        for (const [id, qty] of Object.entries(r.needs)) bagAdd(this.bag, id, qty);
        this.toast("Bag full! Make space before crafting.", "warn");
        return;
      }
      this.wood -= r.res.wood || 0;
      this.stone -= r.res.stone || 0;
      this.fodder -= r.res.fodder || 0;
      if (r.key) this.hasLantern = true;
    }
    this.audio.hammer();
    this.toast(`Crafted ${r.label || ITEMS[r.out]?.label || r.out}!`, "good");
    this.saveLocal();
    this.emit();
  }

  async sellItemToShop(itemId: string, qty = 1, mode: "shop" | "finn" = "shop"): Promise<void> {
    const def = ITEMS[itemId];
    const sellQty = Math.floor(qty);
    if (!def || itemId.startsWith("seed:") || def.price <= 0 || !Number.isFinite(sellQty) || sellQty < 1) {
      return;
    }
    if (bagCount(this.bag, itemId) < sellQty) {
      return;
    }
    const earned = (def.price + (mode === "finn" ? 20 : 0)) * sellQty;
    if (this.session?.farmId) {
      const res = await this.runOnlineAction({
        action: mode === "finn" ? "sell_fish" : "sell_item",
        itemId,
        qty: sellQty,
      });
      if (!res) return;
      await this.syncFromServer();
    } else {
      bagRemove(this.bag, itemId, sellQty);
      this.gold += earned;
      if (this.heldItemId === itemId && bagCount(this.bag, itemId) <= 0) {
        this.heldItemId = null;
      }
      this.saveLocal();
      this.emit();
    }
    this.audio.coin();
    if (earned) {
      this.spawnParticles(this.player.x, this.player.y - 24, "#ffe066", 6, `+${earned} G`);
    }
    this.toast(`Sold ${sellQty}× ${def.label} for ${earned.toLocaleString()} G!`, "good");
  }

  async sellBagItem(_itemId: string, _qty = 1): Promise<void> {
    this.toast("Shipping is currently disabled. Trade items on the Market or gift them to villagers!", "info");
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
    this.audio.eat();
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
      if (this.session?.farmId) {
        const res = await this.runOnlineAction({ action: "inn_rest" });
        if (!res) return;
        await this.syncFromServer();
      } else {
        this.gold -= 40;
        this.stamina = this.maxStamina;
      }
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
    if (this.isUiBlockingInput() || this.zoneTransition) return;
    if (this.pfishing) {
      if (this.pswingTimer <= 0) this.fishingPress(pressedAt);
      return;
    }
    if (this.pswingTimer > 0) return;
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
      if (shipBin) {
        this.toast("The Shipping Bin is currently closed.", "info");
        return;
      }
      if (this.zoneId === "harbor" && this.heldItemId.startsWith("fish-")) {
        const finn = this.findNearbyInteractableNpc();
        if (finn && finn.char.id === "finn" && heldDef) {
          const soldItemId = this.heldItemId;
          const val = heldDef.price + 20;
          const beforeCount = bagCount(this.bag, soldItemId);
          void this.sellItemToShop(soldItemId, 1, "finn").then(() => {
            if (bagCount(this.bag, soldItemId) < beforeCount) {
              this.dialogue = {
                npcId: finn.char.id,
                npcName: finn.char.name,
                npcRole: finn.char.role,
                speaker: "npc",
                lines: [{ text: `Har! Now THAT'S a fresh ${heldDef.label}! Here's ${val} G cash on the dock (+20 G dock bonus)!`, expression: "laughing" }],
                index: 0,
                hearts: this.npcHearts(finn.char.id),
                maxHearts: 10,
                relationship: this.relationships[finn.char.id] || "friend",
              };
              this.emit();
            }
          });
          return;
        }
      }
      if (this.heldItemId === "animal-medicine") {
        const nearAnimal = this.farmAnimals.find(
          (a) => a.zone === this.zoneId && Math.hypot(a.x - this.player.x, a.y - this.player.y) < 30
        );
        if (nearAnimal) {
          this.treatAnimal(nearAnimal.id);
          return;
        }
      }
      const nearNpc = this.findNearbyInteractableNpc();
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
          this.toast("Bag full! Upgrade your rucksack at Mei's General Store.", "warn");
          return;
        }
        o.collected = true;
        if (o.pickupKey) this.collectedPickups[o.pickupKey] = true;
        if (o.pickupItemId === "wood") this.wood += q;
        else if (o.pickupItemId === "stone") this.stone += q;
        if (this.session?.farmId) {
          void this.runOnlineAction({
            action: "forage_pickup",
            itemId: o.pickupItemId,
            qty: q,
            pickupKey: o.pickupKey,
          });
        }
        this.audio.pickup();
        this.spawnParticles(o.x + 8, o.y + 4, "#ffe066", 6, `+${q} ${o.pickupLabel || ITEMS[o.pickupItemId]?.label || o.pickupItemId}`);
        this.toast(`Picked up ${q}x ${o.pickupLabel || ITEMS[o.pickupItemId]?.label || o.pickupItemId}!`, "good");
        this.saveLocal();
        this.emit();
        return;
      }
    }

    // 1b. Interactive Ranch Gates (open/close only when player interacts facing the gate)
    const targetedGate = findTargetedRanchGate(objects, tx, ty);
    if (targetedGate) {
      this.toggleRanchGate(targetedGate);
      return;
    }

    // 2. Nearby NPC (facing adjacent square, touching, or across an interior shop counter)
    const nearNpc = this.findNearbyInteractableNpc();
    if (nearNpc) {
      this.talkToNpc(nearNpc);
      return;
    }

    // 2b. Enter indoor door, staircase, or interior back/side door directly with E
    if (smartInteract) {
      const doorExit = (curZ.exits || []).find(
        (ex) =>
          (ex.to.startsWith("int_") ||
            (this.zoneId.startsWith("int_") && (ex.y0 === 1 || ex.x0 === curZ.width - 1))) &&
          tx >= ex.x0 &&
          tx <= ex.x1 &&
          ty >= ex.y0 &&
          ty <= ex.y1
      );
      if (doorExit) {
        this.enterZone(doorExit.to, doorExit.spawnX, doorExit.spawnY, doorExit.dir as Dir);
        return;
      }
    }

    // 3. Barn/coop/ranch animals
    for (const a of this.farmAnimals) {
      if (a.zone === this.zoneId && Math.hypot(a.x - this.player.x, a.y - this.player.y) < 30) {
        let pettedNow = false;
        let collectedNow = false;
        let collectedItemId: string | undefined;
        if (!a.petted) {
          a.petted = true;
          a.affection = Math.min(10, a.affection + 1);
          pettedNow = true;
          this.spawnParticles(a.x, a.y - 18, "#ff8fb8", 5, "♥");
          const hungerSuffix = !a.fedToday
            ? ` (Hungry — add Fodder to ${FEEDER_META[penForAnimalKind(a.kind)].label}!)`
            : "";
          this.toast(`Petted ${a.name} (${a.kind})! ♥${hungerSuffix}`, "good");
        } else if (!a.fedToday) {
          const left = daysUntilDeath(a);
          const stage = getAnimalHungerStage(a);
          const label = FEEDER_META[penForAnimalKind(a.kind)].label;
          this.toast(`${a.name} is ${stage} (${left}d left)! Add Fodder to the ${label}.`, "warn");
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
            collectedNow = true;
            collectedItemId = out;
            this.spawnParticles(a.x, a.y - 24, "#fffcf2", 6, ITEMS[out]?.label || out);
            this.toast(`Collected ${ITEMS[out]?.label || out} from ${a.name}!`, "good");
          } else {
            this.toast("Bag full!", "warn");
          }
        }
        if (pettedNow || collectedNow) {
          this.markChecklistFlag("tendedAnimal");
        }
        if ((pettedNow || collectedNow) && this.session?.farmId) {
          void this.runOnlineAction({
            action: "pet_collect_animal",
            animalId: a.id,
            ...(collectedItemId ? { itemId: collectedItemId } : {}),
          });
        }
        const nowPerf = performance.now();
        this.animalTouchCooldowns.set(a.id, nowPerf + ANIMAL_TOUCH_COOLDOWN_MS);
        this.touchingAnimals.add(a.id);
        this.audio.animal(a.kind);
        if (typeof window !== "undefined") {
          if (collectedNow) window.setTimeout(() => this.audio.pickup(), 150);
          else if (pettedNow) window.setTimeout(() => this.audio.heart(), 180);
        }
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
          if (Boolean(f.sleep)) {
            this.activeModal = "sleep";
            this.emit();
            return;
          }
          if (f.mirror) {
            this.activeModal = "charcreator";
            this.emit();
            return;
          }
          if (f.kind === "kitchen" && this.zoneId === "int_farmhouse") {
            if (this.houseTier >= 2) {
              this.setModal("cooking");
              return;
            }
            this.drinkCottageTea();
            return;
          }
          if (
            this.zoneId === "int_farmhouse" &&
            (f.kind === "trophy" || f.frame === "trophy" || f.kind === "display-case")
          ) {
            const houseLabel =
              this.houseTier >= HOUSE_GRAND_ESTATE_TIER
                ? `Grand Estate (Tier ${this.houseTier})`
                : `${HOUSE_TIERS[this.houseTier - 1]?.name || "Cabin"} (Tier ${this.houseTier})`;
            const friendCount = Object.values(this.hearts).filter((pts) => (pts || 0) >= 300).length;
            const spouseId = this.getMarriedSpouseId();
            const spouseName = spouseId
              ? legacy.CHARACTERS?.find((ch) => ch.id === spouseId)?.name || spouseId
              : "None yet";
            const echoText =
              this.houseTier >= HOUSE_GRAND_ESTATE_TIER
                ? `Echo Harvest (+${Math.round(HOUSE_ECHO_HARVEST_CHANCE * 100)}% bonus crop): ACTIVE`
                : `Echo Harvest (+${Math.round(HOUSE_ECHO_HARVEST_CHANCE * 100)}% bonus crop): Unlocks at Tier ${HOUSE_GRAND_ESTATE_TIER}`;
            this.dialogue = {
              npcId: null,
              npcName: "Estate Milestones — Trophy Alcove",
              speaker: "narrator",
              lines: [
                {
                  text: `Residence: ${houseLabel} · Livestock Herd: ${this.farmAnimals.length} animal(s) · Deepest Mine Floor: B${this.mineDeepestFloor}/B${MINE_MAX_FLOOR}.`,
                  speaker: "narrator",
                },
                {
                  text: `Villager Friends (3+ Hearts): ${friendCount} · Spouse: ${spouseName} · ${echoText}.`,
                  speaker: "narrator",
                },
              ],
              index: 0,
              hearts: 0,
              maxHearts: 0,
            };
            this.audio.click();
            this.emit();
            return;
          }
          if (f.kind === "tv") {
            const lines = sableForecast(nowMs).map((text) => ({ text, speaker: "narrator" as const }));
            this.dialogue = {
              npcId: null,
              npcName: String(f.label || "Weather Broadcast"),
              speaker: "narrator",
              lines,
              index: 0,
              hearts: 0,
              maxHearts: 0,
            };
            this.audio.click();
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
          if (f.kind === "feed-trough") {
            const penId = penForInteriorZone(this.zoneId);
            if (penId) {
              this.depositIntoFeeder(penId, fx, fy);
              return;
            }
          }
          if (f.inspect || f.label) {
            this.toast(String(f.inspect || f.label), "info");
            return;
          }
        }
      }
    }

    // 5. Special farm & world structures (check animal feeders first)
    for (const o of objects) {
      if (o.feederId) {
        const cx = o.x + (o.w || 24) / 2;
        const cy = o.y + 8;
        if (Math.hypot(cx - wx, cy - wy) < 34 || Math.hypot(cx - this.player.x, cy - this.player.y) < 34) {
          this.depositIntoFeeder(o.feederId, cx, cy);
          return;
        }
      }
    }

    for (const o of objects) {
      const cx = o.frame === "well" ? o.x + 15 : o.x + 12;
      const cy = o.frame === "well" ? o.y + 22 : o.y + 12;
      const rad = o.frame === "well" ? 30 : 28;
      if (Math.hypot(cx - wx, cy - wy) < rad) {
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
          this.setModal("workbench");
          return;
        }
        if (o.hotspring) {
          this.dialogue = {
            npcId: null,
            npcName: "Wooden Signpost",
            speaker: "narrator",
            lines: [
              {
                text: "Pinewood Mountain Hot Spring — Step down the cedar deck into the steaming mineral waters to restore +5 Stamina every 2 seconds.",
                speaker: "narrator",
              },
            ],
            index: 0,
            hearts: 0,
            maxHearts: 0,
          };
          this.emit();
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
      if (fallbackIdx >= 0) {
        const rock = this.mineRocks[fallbackIdx];
        if (this.breakingMineRock === rock) return;
        const hammerTier = this.tools.hammer || 0;
        const swingCost = mineSwingStaminaCost(this.mineFloor, hammerTier, rock.variant);
        if (!this.spendStamina(swingCost)) return;
        const power = TOOL_POWER[hammerTier] || 1;
        rock.hp -= power;
        this.startToolUse(0.24);
        this.audio.hammer();
        if (rock.hp <= 0) {
          if (this.session?.farmId) {
            rock.hp = 1;
            this.breakingMineRock = rock;
            void this.resolveMineRockBreak(rock);
          } else {
            this.audio.stoneBreak();
            this.mineRocks.splice(fallbackIdx, 1);
            void this.resolveMineRockBreak(rock);
          }
        } else {
          this.spawnParticles(rock.tx * TILE + 8, rock.ty * TILE + 8, "#a4b0c7", 4, `${rock.maxHp - rock.hp}/${rock.maxHp}`);
        }
        this.emit();
        return;
      }
    }

    // Prevent swinging farm/gathering tools while soaking inside the hot spring
    if (isPointInHotSpring(this.zoneId, this.player.x, this.player.y)) {
      if (!smartInteract) {
        this.toast("Relaxing in the Hot Spring — step onto the cedar deck to use tools.", "info");
      }
      return;
    }

    // 7. Outdoor choppable / breakable props
    for (let i = objects.length - 1; i >= 0; i--) {
      const o = objects[i];
      if (!o.propType) continue;
      const anchorX = o.col ? o.col.x + o.col.w / 2 : o.x + 8;
      const anchorY = o.col ? o.col.y + o.col.h / 2 : o.y + 8;
      if (Math.hypot(anchorX - wx, anchorY - wy) > 24) continue;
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
        if (isRock) this.audio.stoneBreak();
        else this.audio.woodBreak();
        objects.splice(i, 1);
        const qty = o.dropQty || 1;
        if (o.drop === "stone") {
          this.stone += qty;
          void this.runOnlineAction({ action: "break_rock", qty });
        } else {
          this.wood += qty;
          void this.runOnlineAction({ action: "chop_wood", qty });
        }
        this.spawnParticles(anchorX, anchorY, isRock ? "#a4b0c7" : "#cf8d51", 8, `+${qty} ${o.drop === "stone" ? "Stone" : "Wood"}`);
        this.toast(`+${qty} ${o.drop === "stone" ? "Stone" : "Wood"}!`, "good");
        this.saveLocal();
      } else {
        this.spawnParticles(anchorX, anchorY, isRock ? "#a4b0c7" : "#cf8d51", 4);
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
          this.audio.pickup();
          this.toast(`Picked up ${ITEMS[sprId]?.label || sprId}.`, "info");
          void this.runOnlineAction({ action: "remove_sprinkler", gridX: tx, gridY: ty });
          this.saveLocal();
          this.emit();
          return;
        }
        if (plot?.tilled && !plot.crop && this.spendStamina(1)) {
          delete this.plots[key];
          this.startToolUse(0.22);
          this.audio.hoe(true);
          this.spawnParticles(wx, wy, "#bf8a52", 5);
          void this.runOnlineAction({ action: "untill", gridX: tx, gridY: ty });
          this.saveLocal();
          this.emit();
          return;
        }
      }

      if (this.activeTool === "hoe") {
        const rawTargets = getToolTargetTiles("hoe", this.tools.hoe || 0, tx, ty, this.player.dir);
        const targets = rawTargets.filter(
          (t) => this.isFarmTile(t.tx, t.ty) && !this.sprinklers[`${t.tx},${t.ty}`] && !this.plots[`${t.tx},${t.ty}`]?.tilled
        );
        if (targets.length === 0) return;
        const staminaCost = Math.max(1, Math.ceil(targets.length * 0.75));
        if (!this.spendStamina(staminaCost)) return;
        this.markChecklistFlag("farmed");
        this.startToolUse(0.24);
        const power = TOOL_POWER[this.tools.hoe || 0] || 1;
        let anyTilled = false;
        const onlineTills: FarmActionPayload[] = [];
        for (const t of targets) {
          const tk = `${t.tx},${t.ty}`;
          const tPlot = this.plots[tk];
          const nextWork = (tPlot?.tillWork || 0) + power;
          const twx = t.tx * TILE + 8;
          const twy = t.ty * TILE + 8;
          if (nextWork >= TILL_WORK) {
            this.plots[tk] = { tilled: true, wateredUntilMs: 0, crop: null };
            this.spawnParticles(twx, twy, "#bf8a52", 6);
            anyTilled = true;
            onlineTills.push({ action: "till", gridX: t.tx, gridY: t.ty });
          } else {
            this.plots[tk] = { tilled: false, tillWork: nextWork, wateredUntilMs: 0, crop: null };
            this.spawnParticles(twx, twy, "#bf8a52", 3, `${nextWork}/${TILL_WORK}`);
          }
        }
        this.audio.hoe(anyTilled);
        if (onlineTills.length > 0) void this.runOnlineActionsSequential(onlineTills);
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
        if (spec && !this.isCropAllowedOnBiome(this.selectedSeed, ws.season)) {
          const biomeHint =
            this.activeBiomeId === "ember_ridge"
              ? " (Ember Ridge also supports Corn & Tomato year-round.)"
              : "";
          this.toast(`${spec.name} only grows in ${spec.seasons.map((s) => SEASON_NAMES[s]).join("/")}.${biomeHint}`, "warn");
          return;
        }
        this.startToolUse(0.24);
        bagRemove(this.bag, seedId, 1);
        this.markChecklistFlag("farmed");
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
        if (!check.finishesInSeason && this.activeBiomeId !== "frostpeak") {
          this.toast(`${spec.name} may finish in Monday Frost Grace (${formatCountdown(ws.msLeftInSeason)} left in season).`, "info");
        }
        void this.runOnlineAction({ action: "plant", gridX: tx, gridY: ty, cropId: this.selectedSeed });
        this.saveLocal();
        this.emit();
        return;
      }

      if (this.activeTool === "water") {
        const rawTargets = getToolTargetTiles("water", this.tools.water || 0, tx, ty, this.player.dir);
        const targets = rawTargets.filter((t) => this.isFarmTile(t.tx, t.ty) && Boolean(this.plots[`${t.tx},${t.ty}`]?.tilled));
        if (targets.length === 0) return;
        if (this.water <= 0) {
          this.toast("Watering Can is empty! Refill at your farm well or river.", "warn");
          return;
        }
        if (this.stamina < 1) {
          this.spendStamina(1);
          return;
        }
        const wateredTargets = targets.slice(0, Math.min(targets.length, this.water, Math.floor(this.stamina)));
        if (!this.spendStamina(wateredTargets.length)) return;
        this.markChecklistFlag("farmed");
        this.startToolUse(0.36);
        this.pwaterTarget = { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
        this.water -= wateredTargets.length;
        const onlineWaters: FarmActionPayload[] = [];
        for (const t of wateredTargets) {
          const tPlot = this.plots[`${t.tx},${t.ty}`];
          if (!tPlot) continue;
          tPlot.wateredUntilMs = nowMs + WATER_BUFF_MS;
          if (tPlot.crop) tPlot.crop.wateredUntilMs = Math.max(tPlot.crop.wateredUntilMs || 0, tPlot.wateredUntilMs);
          this.spawnParticles(t.tx * TILE + 8, t.ty * TILE + 8, "#5baae8", 6);
          onlineWaters.push({ action: "water", gridX: t.tx, gridY: t.ty });
        }
        this.audio.water();
        if (onlineWaters.length > 0) void this.runOnlineActionsSequential(onlineWaters);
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

    // 8a. Cut spawned wild grass tuft OR pasture grass with Sickle into Fodder material
    if (this.activeTool === "sickle" && (this.zoneId === "farm" || this.zoneId === "forest")) {
      const wz = this.currentZone() as WorldZone;
      const inBounds = tx >= 0 && ty >= 0 && tx < wz.width && ty < wz.height;
      const plot = this.zoneId === "farm" ? this.plots[key] : undefined;
      const ws = weeklyState(nowMs);
      const todayDay = ws.utcDay;
      const grassKey = `${this.zoneId}:${tx},${ty}`;
      const isWildFarmGrass = this.zoneId === "farm" && Boolean(this.farmGrass[key]);
      const tl = wz.vx?.[ty]?.[tx] ?? 1;
      const tr = wz.vx?.[ty]?.[tx + 1] ?? 1;
      const br = wz.vx?.[ty + 1]?.[tx + 1] ?? 1;
      const bl = wz.vx?.[ty + 1]?.[tx] ?? 1;
      const isPureGrass = tl === 1 && tr === 1 && br === 1 && bl === 1;
      const hasPave = Boolean(wz.pavement?.[ty]?.[tx]);
      const hasStone = Boolean(wz.stone?.[ty]?.[tx]);
      const hasBridge = this.isBridgeAt(wz, tx, ty);
      const cx = tx * TILE + TILE / 2;
      const cy = ty * TILE + TILE / 2;
      const blockedByObj = (wz.objects || []).some(
        (o) => o.col && cx >= o.col.x && cx <= o.col.x + o.col.w && cy >= o.col.y && cy <= o.col.y + o.col.h
      );
      const isCuttablePasture =
        inBounds &&
        !plot?.tilled &&
        !plot?.crop &&
        this.cutGrassTiles[grassKey] !== todayDay &&
        isPureGrass &&
        !hasPave &&
        !hasStone &&
        !hasBridge &&
        !blockedByObj;

      if (isWildFarmGrass || isCuttablePasture) {
        if (ws.season === 3) {
          this.toast("The grass is frozen under Winter snow — buy Fodder at Meadowbrook Poultry!", "warn");
          return;
        }
        const fodderGain = sickleFodderYield(this.tools.sickle || 0);
        if (this.spendStamina(1)) {
          this.startToolUse(0.22);
          if (isWildFarmGrass) this.farmGrass[key] = false;
          this.cutGrassTiles[grassKey] = todayDay;
          this.fodder += fodderGain;
          if (this.session?.farmId) {
            void this.runOnlineAction({ action: "cut_grass", gridX: tx, gridY: ty, zoneId: this.zoneId, tileKey: grassKey });
          }
          this.audio.sickle();
          this.spawnParticles(wx, wy, isWildFarmGrass ? "#8ee04e" : "#c8e058", isWildFarmGrass ? 7 : 6, `+${fodderGain} Fodder`);
          this.toast(
            `${isWildFarmGrass ? "Cut wild farm grass" : "Cut fresh grass"} (+${fodderGain} Fodder · Total: ${this.fodder})`,
            "good"
          );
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
      if (this.ridingHorse) {
        this.ridingHorse = false;
      }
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
      const hadCrop = Boolean(plot.crop);
      if (this.session?.farmId) {
        const res = await this.runOnlineAction({ action: "compost", gridX: tx, gridY: ty });
        if (!res) return;
        await this.syncFromServer();
      } else {
        bagRemove(this.bag, itemId, 1);
        plot.fertile = true;
        if (plot.crop) {
          plot.crop = applyCompostToCrop(plot.crop);
        }
      }
      if (bagCount(this.bag, itemId) <= 0) this.heldItemId = null;
      this.audio.seed();
      this.spawnParticles(cx, cy, "#7a4f28", 8, "Composted!");
      this.toast(
        hadCrop ? "Applied Compost to growing crop! Growth sped up by 33%." : "Applied Compost! Crops here grow 33% faster.",
        "good"
      );
    }
    this.saveLocal();
    this.emit();
  }

  private async harvestPlot(tx: number, ty: number, key: string, plot: PlotData): Promise<void> {
    if (!plot.crop) return;
    const cropSpec = CROPS[plot.crop.type];
    const cropId = plot.crop.type;
    const nowMs = this.nowWorldMs();
    let echoBonus = 0;
    if (this.session?.farmId) {
      const res = await this.runOnlineAction({ action: "harvest", gridX: tx, gridY: ty });
      if (!res) return;
      echoBonus = typeof res.echoBonus === "number" ? res.echoBonus : 0;
      await this.syncFromServer();
    } else {
      if (bagAdd(this.bag, cropId, 1) > 0) {
        this.toast("Bag full! Empty a slot before harvesting.", "warn");
        return;
      }
      if (this.houseTier >= HOUSE_GRAND_ESTATE_TIER && Math.random() < HOUSE_ECHO_HARVEST_CHANCE) {
        if (bagAdd(this.bag, cropId, 1) === 0) {
          echoBonus = 1;
        }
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
    this.markChecklistFlag("farmed");
    this.startToolUse(0.2);
    this.audio.harvest();
    this.spawnParticles(tx * TILE + 8, ty * TILE + 4, "#a8e36b", 7, cropSpec?.name || "Crop");
    if (echoBonus > 0) {
      this.spawnParticles(tx * TILE + 8, ty * TILE - 6, "#ffe478", 8, "✨ Echo Harvest!");
      this.toast(`Harvested ${cropSpec?.name || "Crop"} (+${echoBonus} Echo Harvest bonus)!`, "good");
    } else {
      this.toast(`Harvested ${cropSpec?.name || "Crop"}!`, "good");
    }
    this.saveLocal();
    this.emit();
  }

  private isTargetingMineElevator(tx: number, ty: number): boolean {
    if (this.zoneId !== "mine" || !isMineElevatorFloor(this.mineFloor)) return false;
    if (tx === MINE_ELEVATOR_TILE.tx && ty === MINE_ELEVATOR_TILE.ty) return true;
    return (
      this.player.tx === MINE_ELEVATOR_TILE.tx &&
      this.player.ty === MINE_ELEVATOR_TILE.ty + 1 &&
      this.player.dir === "up"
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
    let ladderFound =
      this.mineFloor < MINE_MAX_FLOOR &&
      !this.mineLadder &&
      (this.mineRocks.length <= 4 || Math.random() < 0.22);

    try {
      if (this.session?.farmId) {
        const res = await this.runOnlineAction({ action: "mine_swing", floor: this.mineFloor, variant: rock.variant });
        if (!res) return;
        const idx = this.mineRocks.indexOf(rock);
        if (idx >= 0) this.mineRocks.splice(idx, 1);
        this.audio.stoneBreak();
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
        if (typeof res.ladderFound === "boolean") {
          ladderFound = this.mineFloor < MINE_MAX_FLOOR && !this.mineLadder && res.ladderFound;
        }
        await this.syncFromServer();
      } else {
        const rolled = rollMineBreakDrops(this.mineFloor, Math.random(), rock.variant);
        stoneQty = rolled.stoneQty;
        bonusItemId = rolled.bonusItemId;
        this.stone += stoneQty;
        if (bonusItemId && bagAdd(this.bag, bonusItemId, 1) > 0) {
          this.toast(`Bag full! Couldn't fit ${ITEMS[bonusItemId]?.label || bonusItemId}.`, "warn");
          bonusItemId = null;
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
    } finally {
      if (this.breakingMineRock === rock) {
        this.breakingMineRock = null;
      }
    }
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
      // Offline: apply ROD_BONUS[tools.rod] + weekly event fishRareBonus (Harvest Moon)
      const rodBonus = ROD_BONUS[this.tools.rod || 0] || 0;
      const evt = activeWeeklyEvent(this.nowWorldMs());
      const biasedRoll = Math.min(0.9999, Math.random() + rodBonus * 0.45 + (evt.fishRareBonus || 0));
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
    this.toast("The Shipping Bin is currently closed. Use the Market or gift items to villagers!", "info");
  }

  private spendStamina(cost: number): boolean {
    if (this.stamina < cost) {
      this.toast("Too tired! Rest in your Farmhouse bed, soak in the Hot Spring, or eat food.", "warn");
      return false;
    }
    this.stamina = Math.max(0, this.stamina - cost);
    return true;
  }

  private async runOnlineActionsSequential(actions: FarmActionPayload[]): Promise<void> {
    if (!this.session?.farmId || actions.length === 0) return;
    for (const payload of actions) {
      const res = await this.runOnlineAction(payload);
      if (!res) break;
    }
  }

  private isCropAllowedOnBiome(cropId: string, season: number): boolean {
    const spec = CROPS[cropId];
    if (!spec) return false;
    if (spec.seasons.includes(season)) return true;
    if (this.activeBiomeId === "frostpeak") return true;
    if (this.activeBiomeId === "ember_ridge" && (cropId === "corn" || cropId === "tomato")) return true;
    return false;
  }

  private isFarmTile(tx: number, ty: number): boolean {
    const fb = this.zones.farm?.fieldBounds || FARM_FIELD_BOUNDS;
    return tx >= fb.x0 && tx <= fb.x1 && ty >= fb.y0 && ty <= fb.y1;
  }

  private isWaterTile(tx: number, ty: number): boolean {
    const z = this.currentZone();
    if (this.zoneId.startsWith("int_") || this.zoneId === "mine") return false;
    if (tx < 0 || ty < 0 || tx >= z.width || ty >= z.height) return false;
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
        const ntx = tx + dx;
        const nty = ty + dy;
        if (ntx < 0 || nty < 0 || ntx >= z.width || nty >= z.height) continue;
        if (this.isBridgeAt(z as WorldZone, ntx, nty)) continue;
        if (z.vx[nty]?.[ntx] !== 0 || dx * dx + dy * dy >= bestD) continue;
        bestD = dx * dx + dy * dy;
        best = { x: (ntx + 0.5) * TILE, y: (nty + 0.5) * TILE };
      }
    }
    return best;
  }

  public getMarriedSpouseId(): string | null {
    for (const [id, rel] of Object.entries(this.relationships)) {
      if (rel === "married") return id;
    }
    return null;
  }

  private npcHearts(id: string): number {
    const legacy = getLegacyOptional();
    const pts = this.hearts[id] || 0;
    return legacy?.heartsOf ? legacy.heartsOf(pts) : Math.floor(pts / 100);
  }

  private isBirthday(c: LegacyCharacter): boolean {
    const ws = weeklyState(this.nowWorldMs());
    return isSeasonalBirthday(c.birthday, ws);
  }

  private getGiftsTodayCount(npcId: string, dayKey: number): number {
    const entry = this.giftsTodayCount[npcId];
    return entry && entry.day === dayKey ? entry.count : 0;
  }

  private pickContextualNpcLine(
    c: LegacyCharacter,
    tier: number,
    nowMs: number,
    rel: "friend" | "dating" | "married"
  ): string {
    const ws = weeklyState(nowMs);
    const min = this.currentCosmeticMinute();
    const hour = Math.floor(min / 60) % 24;
    const isEvening = hour >= 18 && hour < 21;
    const isNight = hour >= 21 || hour < 5;
    const rainy = isRainActive(nowMs);
    const evt = activeWeeklyEvent(nowMs);
    const bday = this.isBirthday(c);

    if (rel === "married") {
      if (bday) {
        return `Happy birthday to me—and waking up beside you is already the best present I could ever ask for!`;
      }
      const partnerLines = c.romance?.partnerLines?.length
        ? c.romance.partnerLines
        : [
            isNight
              ? `Late evening already, sweetheart! Come unwind inside with me.`
              : isEvening
              ? `Welcome home, love. How did the farm treat you today?`
              : `Good morning, sweetheart! Our home in Wickstead Hollow always feels brighter with you here.`,
            `Seeing you out in the fields makes me so proud of the life we're building together.`,
            `Don't overwork yourself today, okay? Let me know if you'd like a warm bite to eat!`,
          ];
      return partnerLines[Math.floor(Math.random() * partnerLines.length)];
    }

    if (bday) {
      return `It's my birthday today! Spending a moment chatting with friends in Wickstead Hollow makes it extra special.`;
    }
    if (evt.kind === "harvest_festival" && Math.random() < 0.55) {
      return `Happy Harvest Festival! Everyone in town is celebrating—gifts feel twice as heartfelt today!`;
    }
    if (evt.kind === "harvest_moon" && Math.random() < 0.5) {
      return `Can you feel that Golden Dew Harvest Moon magic tonight? The waters are shimmering with rare fish!`;
    }
    if (rainy && Math.random() < 0.35) {
      return ws.season === 3
        ? `Crisp snow flurries today—make sure to dress warmly and keep your crops watered!`
        : `A gentle rain is falling over the valley today. Great weather for staying cozy or letting the rain water your fields!`;
    }

    const rawPool = c.lines?.[tier] || c.lines?.[0] || ["Lovely day in Wickstead Hollow!"];
    const timeFiltered =
      isEvening || isNight
        ? rawPool.filter((l) => !/\b(good\s+)?morning\b/i.test(l))
        : rawPool;
    const pool = timeFiltered.length > 0 ? timeFiltered : rawPool;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private checkVillagerReward(c: LegacyCharacter): DialogueLine[] {
    if (!c.reward || this.rewardedNpcs[c.id] || this.npcHearts(c.id) < c.reward.at) return [];
    const g = c.reward.give || {};
    const seedEntries = Object.entries(g.seeds || {});
    if (seedEntries.length > 0) {
      const testBag: BagState = {
        tier: this.bag.tier,
        slots: this.bag.slots.map((s) => ({ ...s })),
      };
      for (const [k, n] of seedEntries) {
        if (bagAdd(testBag, `seed:${k}`, n) > 0) {
          return [
            {
              text: "I have a special gift for you, but your rucksack is full! Free up a little bag space and talk to me again to claim it.",
              speaker: "npc",
              expression: "happy",
            },
          ];
        }
      }
    }
    this.rewardedNpcs[c.id] = true;
    if (g.gold) this.gold += g.gold;
    if (g.wood) this.wood += g.wood;
    if (g.stone) this.stone += g.stone;
    if (g.fodder) this.fodder += g.fodder;
    if (g.stamina) this.stamina = Math.min(this.maxStamina, this.stamina + g.stamina);
    for (const [k, n] of seedEntries) {
      bagAdd(this.bag, `seed:${k}`, n);
    }
    this.audio.coin();
    return [{ text: c.reward.text, speaker: "npc", expression: "happy" }];
  }

  private giveGiftToNpc(c: LegacyCharacter, itemId: string): void {
    const legacy = getLegacy();
    const nowMs = this.nowWorldMs();
    const todayKey = weeklyState(nowMs).utcDay;
    const countToday = this.getGiftsTodayCount(c.id, todayKey);
    if (countToday >= GIFT_DAILY_CAP) {
      this.toast(`${c.name} has already received ${GIFT_DAILY_CAP} gifts today!`, "info");
      this.dialogue = {
        npcId: c.id,
        npcName: c.name,
        npcRole: c.role,
        speaker: "npc",
        lines: [
          {
            text: `You've already given me two wonderful gifts today! Save something special for tomorrow.`,
            speaker: "npc",
            expression: "happy",
          },
        ],
        index: 0,
        hearts: this.npcHearts(c.id),
        maxHearts: 10,
        relationship: this.relationships[c.id] || "friend",
      };
      this.emit();
      return;
    }

    if (!bagRemove(this.bag, itemId, 1)) return;
    if (this.heldItemId === itemId && bagCount(this.bag, itemId) <= 0) this.heldItemId = null;

    const react = legacy.giftReaction ? legacy.giftReaction(c, itemId) : "like";
    const bday = this.isBirthday(c);
    // FIXED P0 BUG: giftPoints expects (reaction, isBirthday), NOT (character, itemId)!
    const rawBase = legacy.giftPoints ? legacy.giftPoints(react, bday) : react === "love" ? 80 : react === "dislike" ? -30 : 40;
    const safeBase = Number.isFinite(rawBase) ? rawBase : 40;
    const evt = activeWeeklyEvent(nowMs);
    const baseGain = safeBase > 0 ? safeBase * (ITEMS[itemId]?.gift || 1) : safeBase;
    const gain = baseGain > 0 ? Math.round(baseGain * evt.giftBonusMult) : baseGain;
    const applied = countToday > 0 ? Math.round(gain * 0.25) : gain;
    this.giftsTodayCount[c.id] = { day: todayKey, count: countToday + 1 };
    this.giftedToday[c.id] = todayKey;
    this.hearts[c.id] = Math.max(0, Math.min(1000, (this.hearts[c.id] || 0) + applied));
    this.heartsVersion += 1;

    const nm = ITEMS[itemId]?.label || itemId;
    const expr = react === "love" ? "blush" : react === "dislike" ? "sad" : "happy";
    const msg =
      react === "love"
        ? `${bday ? "A birthday present?! " : ""}Oh my goodness, ${nm}! Thank you so much — it's my absolute favorite!`
        : react === "dislike"
        ? `Oh... ${nm}? Thanks, I suppose...`
        : `${bday ? "For my birthday?! " : ""}Thank you for the ${nm}!`;

    const extra = this.checkVillagerReward(c);
    if (this.session?.farmId) {
      void this.runOnlineAction({ action: "gift_npc", npcId: c.id, itemId, qty: 1 });
    }
    if (react === "dislike") this.audio.click();
    else this.audio.heart();
    this.dialogue = {
      npcId: c.id,
      npcName: c.name,
      npcRole: c.role,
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
    const nowMs = this.nowWorldMs();
    const today = weeklyState(nowMs).utcDay;
    const topic = topics[Math.abs(today + (this.hearts[c.id] || 0)) % topics.length];
    const choices: DialogueChoice[] = topic.options.map((opt) => ({
      label: opt.label,
      onSelect: () => {
        if (this.chattedToday[c.id] !== today) {
          this.chattedToday[c.id] = today;
          const evt = activeWeeklyEvent(this.nowWorldMs());
          const ptsGain = Math.round((opt.pts || 20) * evt.giftBonusMult);
          this.hearts[c.id] = Math.min(1000, (this.hearts[c.id] || 0) + ptsGain);
          this.heartsVersion += 1;
          this.audio.heart();
        }
        const extra = this.checkVillagerReward(c);
        this.dialogue = {
          npcId: c.id,
          npcName: c.name,
          npcRole: c.role,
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

  private openGiftPicker(c: LegacyCharacter, page = 0): void {
    const legacy = getLegacy();
    const todayKey = weeklyState(this.nowWorldMs()).utcDay;
    const countToday = this.getGiftsTodayCount(c.id, todayKey);
    if (countToday >= GIFT_DAILY_CAP) {
      this.toast(`${c.name} has already received ${GIFT_DAILY_CAP} gifts today!`, "info");
      this.dialogue = {
        npcId: c.id,
        npcName: c.name,
        npcRole: c.role,
        speaker: "npc",
        lines: [
          {
            text: `You've already given me two gifts today! Come back tomorrow if you have more surprises.`,
            speaker: "npc",
            expression: "happy",
          },
        ],
        index: 0,
        hearts: this.npcHearts(c.id),
        maxHearts: 10,
        relationship: this.relationships[c.id] || "friend",
      };
      this.emit();
      return;
    }

    const paged = paginateGiftCandidates(
      this.bag.slots,
      (id) => (legacy.giftReaction ? legacy.giftReaction(c, id) : "neutral"),
      page,
      7
    );
    if (paged.totalItems === 0) {
      this.toast("You have no giftable items in your bag!", "info");
      return;
    }

    const choices: DialogueChoice[] = paged.items.map((slot) => {
      const def = ITEMS[slot.id];
      const reactTag =
        slot.reaction === "love"
          ? "♥ Loved"
          : slot.reaction === "like"
          ? "★ Liked"
          : slot.reaction === "dislike"
          ? "✕ Disliked"
          : def?.price
          ? `${def.price} G`
          : undefined;
      return {
        label: def?.label || slot.id,
        itemId: slot.id,
        sublabel: reactTag ? `×${slot.qty} · ${reactTag}` : `×${slot.qty}`,
        kind: "gift",
        onSelect: () => this.giveGiftToNpc(c, slot.id),
      };
    });
    if (paged.hasPrev) {
      choices.push({
        label: "← Prev Page",
        kind: "action",
        onSelect: () => this.openGiftPicker(c, paged.page - 1),
      });
    }
    if (paged.hasNext) {
      choices.push({
        label: "Next Page →",
        kind: "action",
        onSelect: () => this.openGiftPicker(c, paged.page + 1),
      });
    }
    choices.push({ label: "Nevermind", kind: "cancel", onSelect: () => this.closeDialogue() });

    const remainingGifts = GIFT_DAILY_CAP - countToday;
    this.dialogue = {
      npcId: c.id,
      npcName: c.name,
      npcRole: c.role,
      speaker: "player",
      lines: [
        {
          text: `Choose a gift for ${c.name} (Page ${paged.page + 1}/${paged.totalPages} · ${remainingGifts} gift${remainingGifts === 1 ? "" : "s"} left today):`,
          speaker: "player",
          playerExpression: "happy",
        },
      ],
      index: 0,
      hearts: this.npcHearts(c.id),
      maxHearts: 10,
      relationship: this.relationships[c.id] || "friend",
      choices,
    };
    this.emit();
  }

  private talkToNpc(placed: PlacedNpc): void {
    this.keys.clear();
    this.dirStack.length = 0;
    this.touchDir = null;
    const legacy = getLegacy();
    const c = placed.char;
    const nowMs = this.nowWorldMs();
    const pts = this.hearts[c.id] || 0;
    const hearts = this.npcHearts(c.id);
    const tier = Math.min(2, Math.floor(hearts / 3));

    const ws = weeklyState(nowMs);
    const dayKey = ws.utcDay;
    const evt = activeWeeklyEvent(nowMs);
    if ((this.talkedToday[c.id] || -1) !== dayKey) {
      this.talkedToday[c.id] = dayKey;
      const talkGain = Math.round((legacy.TALK_PTS || 10) * evt.giftBonusMult);
      this.hearts[c.id] = Math.min(1000, pts + talkGain);
      this.heartsVersion += 1;
    }
    const newHearts = this.npcHearts(c.id);
    const rel = this.relationships[c.id] || "friend";
    const line = this.pickContextualNpcLine(c, tier, nowMs, rel);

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
            void (async () => {
              const byId = new Map<string, number>();
              for (const s of fishSlots) {
                byId.set(s.id, (byId.get(s.id) || 0) + s.qty);
              }
              let earned = 0;
              let count = 0;
              for (const [id, qty] of byId.entries()) {
                const before = bagCount(this.bag, id);
                await this.sellItemToShop(id, qty, "finn");
                const sold = Math.max(0, before - bagCount(this.bag, id));
                if (sold > 0) {
                  const p = (ITEMS[id]?.price || 50) + 20;
                  earned += p * sold;
                  count += sold;
                }
              }
              if (count > 0) {
                this.dialogue = {
                  npcId: c.id,
                  npcName: c.name,
                  npcRole: c.role,
                  speaker: "npc",
                  lines: [{ text: `Har! ${count} fresh catch${count > 1 ? "es" : ""}! Here's ${earned.toLocaleString()} G straight from my dock purse!`, expression: "laughing" }],
                  index: 0,
                  hearts: newHearts,
                  maxHearts: 10,
                  relationship: this.relationships[c.id] || "friend",
                };
                this.emit();
              }
            })();
          },
        });
      }
    }

    // Post-marriage daily home-cooked treat
    if (rel === "married" && this.spouseTreatToday[c.id] !== dayKey) {
      choices.push({
        label: "🥐 Breakfast for You",
        kind: "romance",
        onSelect: () => {
          this.spouseTreatToday[c.id] = dayKey;
          const added = bagAdd(this.bag, "farm-omelette", 1) === 0;
          let treatText: string;
          if (added) {
            this.audio.heart();
            this.toast(`${c.name} packed a warm Farm Omelette into your bag!`, "good");
            treatText = `I made a fresh Farm Omelette for you this morning—tuck it away for when you're out in the fields!`;
          } else {
            this.stamina = Math.min(this.maxStamina, this.stamina + 25);
            this.audio.heart();
            this.toast(`Bag full — ${c.name} shared a warm bite (+25 STA)!`, "good");
            treatText = `Your rucksack is stuffed full, so let's share a warm bite right here instead! (+25 Stamina)`;
          }
          this.dialogue = {
            npcId: c.id,
            npcName: c.name,
            npcRole: c.role,
            speaker: "npc",
            lines: [{ text: treatText, speaker: "npc", expression: "happy" }],
            index: 0,
            hearts: this.npcHearts(c.id),
            maxHearts: 10,
            relationship: "married",
          };
          this.saveLocal();
          this.emit();
        },
      });
    }

    // Interactive topic chat
    if (legacy.getChatTopics) {
      choices.push({
        label: "Chat",
        kind: "chat",
        onSelect: () => this.startTopicChat(c),
      });
    }

    // Safe paginated gift picker
    if (this.bag.slots.some((b) => !b.id.startsWith("seed:"))) {
      choices.push({
        label: "Give a Gift…",
        kind: "gift",
        onSelect: () => this.openGiftPicker(c, 0),
      });
    }

    // Flirt (4+ hearts, romanceable)
    if (c.romanceable && newHearts >= 4 && c.romance?.flirt?.length) {
      const flirtLines = c.romance.flirt;
      choices.push({
        label: "💬 Flirt",
        kind: "romance",
        onSelect: () => {
          const curNow = this.nowWorldMs();
          const curDay = weeklyState(curNow).utcDay;
          const curEvt = activeWeeklyEvent(curNow);
          const idx = Math.abs(curDay + (this.hearts[c.id] || 0)) % flirtLines.length;
          const flirtLine = flirtLines[idx];
          if (this.flirtedToday[c.id] !== curDay) {
            this.flirtedToday[c.id] = curDay;
            const gain = Math.round(15 * curEvt.giftBonusMult);
            this.hearts[c.id] = Math.min(1000, (this.hearts[c.id] || 0) + gain);
            this.heartsVersion += 1;
            this.audio.heart();
          }
          const extra = this.checkVillagerReward(c);
          this.dialogue = {
            npcId: c.id,
            npcName: c.name,
            npcRole: c.role,
            speaker: "npc",
            lines: [{ text: flirtLine, speaker: "npc", expression: "blush" }, ...extra],
            index: 0,
            hearts: this.npcHearts(c.id),
            maxHearts: 10,
            relationship: this.relationships[c.id] || "friend",
          };
          this.saveLocal();
          this.emit();
        },
      });
    }

    // Go on a Date (dating or married)
    if ((rel === "dating" || rel === "married") && c.romance?.datePrompt && c.romance?.dateOptions?.length) {
      const datePrompt = c.romance.datePrompt;
      const dateOptions = c.romance.dateOptions;
      choices.push({
        label: "✨ Go on a Date…",
        kind: "romance",
        onSelect: () => {
          const curDay = weeklyState(this.nowWorldMs()).utcDay;
          if (this.datedToday[c.id] === curDay) {
            this.dialogue = {
              npcId: c.id,
              npcName: c.name,
              npcRole: c.role,
              speaker: "npc",
              lines: [
                {
                  text: `We already went on a wonderful date today! Let's plan another outing tomorrow.`,
                  speaker: "npc",
                  expression: "blush",
                },
              ],
              index: 0,
              hearts: this.npcHearts(c.id),
              maxHearts: 10,
              relationship: this.relationships[c.id] || "friend",
            };
            this.emit();
            return;
          }
          const dateChoices: DialogueChoice[] = dateOptions.map((opt) => ({
            label: opt.label,
            kind: "romance",
            onSelect: () => {
              const dtNow = this.nowWorldMs();
              const dtDay = weeklyState(dtNow).utcDay;
              const dtEvt = activeWeeklyEvent(dtNow);
              this.datedToday[c.id] = dtDay;
              const gain = Math.round((opt.pts || 30) * dtEvt.giftBonusMult);
              this.hearts[c.id] = Math.min(1000, (this.hearts[c.id] || 0) + gain);
              this.heartsVersion += 1;
              this.audio.heart();
              const extra = this.checkVillagerReward(c);
              this.dialogue = {
                npcId: c.id,
                npcName: c.name,
                npcRole: c.role,
                speaker: "player",
                lines: [
                  { text: opt.label, speaker: "player", playerExpression: opt.playerExpr || "happy", expression: "blush" },
                  { text: opt.reply, speaker: "npc", expression: opt.expr || "blush" },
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
          dateChoices.push({ label: "Maybe later", kind: "cancel", onSelect: () => this.closeDialogue() });
          this.dialogue = {
            npcId: c.id,
            npcName: c.name,
            npcRole: c.role,
            speaker: "npc",
            lines: [{ text: datePrompt, speaker: "npc", expression: "blush" }],
            index: 0,
            hearts: this.npcHearts(c.id),
            maxHearts: 10,
            relationship: this.relationships[c.id] || "friend",
            choices: dateChoices,
          };
          this.emit();
        },
      });
    }

    // Romance milestones (Confess at 6+ hearts, Propose with Ring at 8+ hearts & House Tier 2 & single spouse)
    if (c.romanceable && newHearts >= 6 && rel === "friend") {
      choices.push({
        label: "✦ Confess Feelings",
        kind: "romance",
        onSelect: () => {
          this.relationships[c.id] = "dating";
          this.hearts[c.id] = Math.min(1000, (this.hearts[c.id] || 0) + 50);
          this.heartsVersion += 1;
          this.audio.heart();
          if (this.session?.farmId) {
            void this.runOnlineAction({ action: "set_relationship", npcId: c.id, relationship: "dating" });
          }
          this.dialogue = {
            npcId: c.id,
            npcName: c.name,
            npcRole: c.role,
            speaker: "npc",
            lines: [
              {
                text:
                  c.romance?.confess ||
                  c.romance?.confessLine ||
                  `Wait—really?! I've felt the exact same way ever since you arrived in Wickstead Hollow!`,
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
      const existingSpouse = this.getMarriedSpouseId();
      if (existingSpouse && existingSpouse !== c.id) {
        const spouseName = legacy.CHARACTERS?.find((ch) => ch.id === existingSpouse)?.name || existingSpouse;
        choices.push({
          label: `💍 Married to ${spouseName}`,
          sublabel: "Only one spouse per homestead",
          kind: "romance",
          onSelect: () => {
            this.toast(`Your heart already belongs to ${spouseName}!`, "info");
            this.dialogue = {
              npcId: c.id,
              npcName: c.name,
              npcRole: c.role,
              speaker: "narrator",
              lines: [
                {
                  text: `You are already married to ${spouseName}. Only one spouse may share your Wickstead Hollow farmhouse.`,
                  speaker: "narrator",
                  expression: "neutral",
                },
              ],
              index: 0,
              hearts: this.npcHearts(c.id),
              maxHearts: 10,
              relationship: "dating",
            };
            this.emit();
          },
        });
      } else if (this.houseTier < 2) {
        choices.push({
          label: "💍 Propose (Requires Cottage Tier 2)",
          sublabel: "Upgrade Farmhouse at Oden's Carpenter Shop",
          kind: "romance",
          onSelect: () => {
            this.toast("Upgrade to Cozy Cottage (House Tier 2) before proposing!", "info");
            this.dialogue = {
              npcId: c.id,
              npcName: c.name,
              npcRole: c.role,
              speaker: "narrator",
              lines: [
                {
                  text: `You'll need at least a Cozy Cottage (House Tier 2) before getting married! Visit Oden at the Carpenter Shop to expand your farmhouse.`,
                  speaker: "narrator",
                  expression: "neutral",
                },
              ],
              index: 0,
              hearts: this.npcHearts(c.id),
              maxHearts: 10,
              relationship: "dating",
            };
            this.emit();
          },
        });
      } else {
        const ringId =
          bagCount(this.bag, "jewel-diamond") > 0
            ? "jewel-diamond"
            : bagCount(this.bag, "jewel-silver") > 0
            ? "jewel-silver"
            : null;
        if (ringId) {
          choices.push({
            label: `💍 Propose (${ITEMS[ringId]?.label})`,
            kind: "romance",
            itemId: ringId,
            onSelect: () => {
              bagRemove(this.bag, ringId, 1);
              this.relationships[c.id] = "married";
              this.hearts[c.id] = 1000;
              this.heartsVersion += 1;
              this.audio.morning();
              if (this.session?.farmId) {
                void this.runOnlineAction({
                  action: "set_relationship",
                  npcId: c.id,
                  relationship: "married",
                  itemId: ringId,
                });
              }
              this.dialogue = {
                npcId: c.id,
                npcName: c.name,
                npcRole: c.role,
                speaker: "npc",
                lines: [
                  {
                    text:
                      c.romance?.propose ||
                      c.romance?.proposeLine ||
                      `YES!! A thousand times yes! Let's build our life together in Wickstead Hollow!`,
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
        } else {
          choices.push({
            label: "💍 Propose (Needs Silver or Diamond Ring)",
            sublabel: "Craft at Workbench or mine gems",
            kind: "romance",
            onSelect: () => {
              this.toast("Carry a Silver Ring or Diamond Ring in your bag to propose!", "info");
              this.closeDialogue();
            },
          });
        }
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

  private isRanchGateOpen(o: WorldObject): boolean {
    return this.openRanchGates.has(ranchGateKey(this.zoneId, o));
  }

  private toggleRanchGate(o: WorldObject): void {
    const key = ranchGateKey(this.zoneId, o);
    const label = o.gateLabel || "Gate";
    let opening = false;
    if (this.openRanchGates.has(key)) {
      if (isTileInRanchGate(o, this.player.tx, this.player.ty)) {
        this.toast(`Step clear of the ${label} to close it.`, "info");
        return;
      }
      this.openRanchGates.delete(key);
    } else {
      this.openRanchGates.add(key);
      opening = true;
    }
    this.audio.gate(opening);
    this.saveLocal();
    this.emit();
  }

  private isFacingInteriorCounter(): boolean {
    if (!this.zoneId.startsWith("int_")) return false;
    const iz = this.interiors[this.zoneId];
    if (!iz) return false;
    const { tx, ty } = getTargetTile(this.player);
    for (const f of iz.furniture || []) {
      const kind = String(f.kind || "");
      const isCounter =
        Boolean(f.shop) ||
        kind.includes("counter") ||
        kind.includes("desk") ||
        kind.includes("bar") ||
        kind === "table";
      if (isCounter && tx >= f.tx && tx < f.tx + (f.w || 1) && ty >= f.ty && ty < f.ty + (f.h || 1)) {
        return true;
      }
    }
    return false;
  }

  private findNearbyInteractableNpc(): PlacedNpc | null {
    return findInteractableNpc(this.player, this.activeNpcs, this.isFacingInteriorCounter());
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
    if (nextId === "town") {
      this.markChecklistFlag("visitedTown");
    }
    if (this.ridingHorse && (willBeInterior || nextId === "mine")) {
      this.ridingHorse = false;
    }
    this.pfishing = null;
    this.pendingUse = null;
    this.hotSpringSoak = { inWater: false, timerSec: 0, notifiedFull: false };
    this.particles.length = 0;
    this.animalTouchCooldowns.clear();
    this.touchingAnimals.clear();
    this.wildSoundCooldowns.clear();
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
      const offSeasonSafe =
        this.activeBiomeId === "frostpeak" ||
        (this.activeBiomeId === "ember_ridge" && (plot.crop.type === "corn" || plot.crop.type === "tomato"));
      if (!offSeasonSafe) {
        cropsMap[key] = plot.crop;
      }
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

    // 3. Daily 00:00 UTC animal rollover (feeding, produce, hunger & starvation) + forage respawn
    if (this.animalLastUtcDay < 0) {
      this.animalLastUtcDay = ws.utcDay;
      this.saveLocal();
    } else if (ws.utcDay > this.animalLastUtcDay) {
      const rawDaysElapsed = ws.utcDay - this.animalLastUtcDay;
      this.animalLastUtcDay = ws.utcDay;
      this.cutGrassTiles = {};
      const outcome = advanceAnimalDayRollover(this.farmAnimals, this.feeders, rawDaysElapsed);
      this.farmAnimals = outcome.survivors;
      this.feeders = outcome.feeders;
      if (outcome.diedAnimals.length > 0) {
        const names = outcome.diedAnimals.map((d) => d.name).join(", ");
        const msg = `💔 ${names} passed away after 5 days without food. Keep your feeders stocked with Fodder!`;
        if (showToasts) {
          this.toast(msg, "warn");
        } else {
          this.pendingLivestockNotice = { text: msg, kind: "warn" };
        }
      } else if (this.farmAnimals.length > 0) {
        const summary = summarizeLivestockHunger(this.farmAnimals);
        let notice: { text: string; kind: ToastMessage["kind"] } | null = null;
        if (summary.starvingCount > 0 || summary.sickCount > 0) {
          notice = {
            text: `⚠️ ${summary.starvingCount + summary.sickCount} farm animal(s) are starving! Add Fodder to their feeders urgently.`,
            kind: "warn",
          };
        } else if (summary.hungryCount > 0 && this.fodder === 0) {
          notice = {
            text: `${summary.hungryCount} animals are hungry & Fodder is 0! Cut grass with Sickle (3) or visit Meadowbrook Poultry.`,
            kind: "warn",
          };
        } else if (summary.hungryCount > 0) {
          notice = {
            text: `Morning! ${summary.hungryCount} animal(s) are waiting for Fodder in their pen feeders.`,
            kind: "info",
          };
        }
        if (notice) {
          if (showToasts) {
            this.toast(notice.text, notice.kind);
          } else {
            this.pendingLivestockNotice = notice;
          }
        }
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

    if (this.farmGrassUtcDay !== ws.utcDay && this.zones.farm) {
      this.farmGrassUtcDay = ws.utcDay;
      this.farmGrass = generateDailyFarmGrass(this.zones.farm, ws.utcDay, new Set(Object.keys(this.plots)));
      this.saveLocal();
    }

    if (this.worldEntered) {
      this.syncBgmTrack();
    }
  }

  private applySavedCollectedPickups(resetMissing = false): void {
    for (const z of Object.values(this.zones)) {
      for (const o of z.objects || []) {
        if (o.pickupKey) {
          if (this.collectedPickups[o.pickupKey]) o.collected = true;
          else if (resetMissing) o.collected = false;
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
    this.setLoadProgress(12, "Unpacking Wickstead Hollow maps…");
    const [mapsRes, catRes, retroRes, expRes] = await Promise.all([
      fetch("/assets/world_maps.json").then((r) => r.json()),
      fetch("/assets/catalog.json").then((r) => r.json()),
      fetch("/assets_retro/retro_catalog.json").then((r) => r.json()),
      fetch("/assets/expansion/expansion_catalog.json").then((r) => r.json()),
    ]);
    this.setLoadProgress(24, "Loading farmsteads, crops & sprites…");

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
      screen_title_bg: "/assets/screens/title_bg.jpg?v=2",
      screen_loading_bg: "/assets/screens/loading_bg.jpg",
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

    const entries = Object.entries(imgFiles);
    let loaded = 0;
    const total = Math.max(1, entries.length);
    await Promise.all(
      entries.map(
        ([k, src]) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            const done = () => {
              loaded += 1;
              const pct = 24 + (loaded / total) * 60;
              const label =
                loaded < total * 0.45
                  ? "Painting fields & countryside tiles…"
                  : loaded < total * 0.8
                    ? "Gathering tools, animals & villagers…"
                    : "Polishing lanterns & weather effects…";
              this.setLoadProgress(pct, label);
              resolve();
            };
            img.onload = () => {
              this.images.set(k, img);
              done();
            };
            img.onerror = done;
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
      this.serverOnline = true;
    } catch {
      this.serverClockOffsetMs = 0;
      this.serverOnline = false;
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
    if (!this.worldEntered || this.isUiBlockingInput()) return;
    const order: ToolKey[] = ["hoe", "water", "sickle", "axe", "pick", "rod", "seed"];
    const idx = order.indexOf(this.activeTool);
    const next = (idx + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length;
    this.setTool(order[next]);
  };

  private onCanvasContextMenu = (e: MouseEvent): void => {
    if (!this.worldEntered || this.isUiBlockingInput()) return;
    e.preventDefault();
  };

  private faceTowardCanvasClientPoint(clientX: number, clientY: number): void {
    if (!this.canvas || this.player.step) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const sx = ((clientX - rect.left) / rect.width) * this.canvas.width;
    const sy = ((clientY - rect.top) / rect.height) * this.canvas.height;
    const worldRenX = sx / this.lastCam.zoom + this.lastCam.camX;
    const worldRenY = sy / this.lastCam.zoom + this.lastCam.camY;
    const worldSrcX = worldRenX / SCALE;
    const worldSrcY = worldRenY / SCALE;
    const dx = worldSrcX - this.player.x;
    const dy = worldSrcY - this.player.y;
    if (Math.hypot(dx, dy) < 3) return;
    if (Math.abs(dx) >= Math.abs(dy)) {
      this.player.dir = dx >= 0 ? "right" : "left";
    } else {
      this.player.dir = dy >= 0 ? "down" : "up";
    }
  }

  private onCanvasPointerDown = (e: PointerEvent): void => {
    if (!this.worldEntered) return;
    this.audio.unlockFromGesture();
    if (this.dialogue) {
      if (e.button === 0 || e.button === 2) {
        e.preventDefault();
        this.advanceDialogue();
      }
      return;
    }
    if (this.isUiBlockingInput() || this.zoneTransition) return;
    if (e.pointerType === "touch") return;
    if (e.button !== 0 && e.button !== 2) return;
    e.preventDefault();
    if (this.pfishing) {
      this.fishingPress(e.timeStamp);
      return;
    }
    this.faceTowardCanvasClientPoint(e.clientX, e.clientY);
    this.triggerPrimaryAction(e.timeStamp, true);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.worldEntered) return;
    this.audio.unlockFromGesture();
    const k = e.key.toLowerCase();

    if (k === "escape") {
      if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      if (this.dialogue) this.closeDialogue();
      else if (this.activeModal) this.setModal(null);
      else if (this.journalOpen) {
        this.journalOpen = false;
        this.emit();
      } else if (!this.needsCharCreator) this.setModal("settings");
      return;
    }

    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (this.isUiBlockingInput()) return;

    const moveDir = KEY_TO_DIR[k];
    if (moveDir && !this.keys.has(k)) {
      pushDirStack(this.dirStack, moveDir);
    }
    this.keys.add(k);

    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
      e.preventDefault();
    }

    // Stardew Valley action keys: Space / C (Use Tool), E / X (Interact / Check), Enter
    if (k === " " || k === "e" || k === "enter" || k === "c") {
      e.preventDefault();
      if (e.repeat) return;
      this.triggerPrimaryAction(e.timeStamp, k !== "c");
      return;
    }
    if (k === "x") {
      e.preventDefault();
      if (e.repeat) return;
      if (this.heldItemId && !this.computeInteractHint(this.currentZone())) {
        this.holdBagItem(null);
      } else {
        this.triggerPrimaryAction(e.timeStamp, true);
      }
      return;
    }
    if (e.repeat) return;

    const toolMap: Record<string, ToolKey> = {
      "1": "hoe",
      "2": "water",
      "3": "sickle",
      "4": "axe",
      "5": "pick",
      "6": "rod",
      "7": "seed",
    };
    if (toolMap[k]) {
      this.setTool(toolMap[k]);
      return;
    }

    // Slots 8, 9, 0, - select Quick Bag items 1..4 (12-slot Stardew hotbar)
    const quickKeys = ["8", "9", "0", "-"];
    const qIdx = quickKeys.indexOf(k);
    if (qIdx >= 0) {
      const seen = new Set<string>();
      const quickIds: string[] = [];
      for (const s of this.bag.slots) {
        if (!s.id || s.qty <= 0 || s.id.startsWith("seed:") || seen.has(s.id)) continue;
        seen.add(s.id);
        quickIds.push(s.id);
      }
      const targetId = quickIds[qIdx];
      if (targetId) {
        this.holdBagItem(this.heldItemId === targetId ? null : targetId);
      }
      return;
    }

    if (k === "q") this.cycleSeed();
    else if (k === "b" || k === "i") this.setModal("bag");
    else if (k === "m" || k === "n") this.setModal("worldmap");
    else if (k === "j") this.toggleJournal();
    else if (k === "f") this.setModal("friends");
    else if (k === "k") this.setModal("market");
    else if (k === "l") this.setModal("calendar");
    else if (k === "r") this.setModal("rentals");
    else if (k === "h") this.toggleHorseMount();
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

  private getWildAnimalObstacles(zoneId: string): Array<{ x: number; y: number; w: number; h: number }> {
    const z = this.zones[zoneId];
    if (!z || !this.wildAnimals.some((a) => a.zone === zoneId)) return [];
    let statics = this.wildStaticObstaclesCache.get(zoneId);
    if (!statics) {
      statics = [];
      for (let ty = 0; ty < z.height; ty++) {
        for (let tx = 0; tx < z.width; tx++) {
          if (z.stone?.[ty]?.[tx] || this.isWaterTile(tx, ty)) {
            statics.push({ x: tx * TILE, y: ty * TILE, w: TILE, h: TILE });
          }
        }
      }
      this.wildStaticObstaclesCache.set(zoneId, statics);
    }
    const out = statics.slice();
    for (const o of z.objects || []) {
      if (o.pickupItemId && o.collected) continue;
      if (o.kind === "ranch-gate" && this.openRanchGates.has(ranchGateKey(zoneId, o))) continue;
      if (o.col) out.push({ x: o.col.x, y: o.col.y, w: o.col.w, h: o.col.h });
    }
    return out;
  }

  private update(dt: number, nowPerf: number): void {
    if (this.exitCooldown > 0) this.exitCooldown = Math.max(0, this.exitCooldown - dt);

    // Sync realtime crops, sprinklers, rollover & daily reset once per second
    const secNow = Math.floor(nowPerf / 1000);
    if (secNow !== this.lastRealtimeSyncSec) {
      this.lastRealtimeSyncSec = secNow;
      this.syncRealtimeWorld(true);
    }

    updateWildAnimals(
      this.wildAnimals,
      this.zoneId,
      this.player.x,
      this.player.y,
      dt,
      this.getWildAnimalObstacles(this.zoneId)
    );
    if (this.worldEntered && !this.isUiBlockingInput() && !this.zoneTransition) {
      this.checkWildAnimalSounds(nowPerf);
    }
    this.updateFarmAnimals(dt, nowPerf);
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

    if (this.isUiBlockingInput()) return;

    // Automatic periodic stamina recovery while soaking inside the Pinewood Hot Spring
    const inHotSpring = isPointInHotSpring(this.zoneId, this.player.x, this.player.y);
    if (inHotSpring && this.ridingHorse) {
      this.ridingHorse = false;
      this.toast("Dismounted before soaking in the Hot Spring.", "info");
      this.emit();
    }
    const soakRes = advanceHotSpringSoak(this.hotSpringSoak, inHotSpring, dt, this.stamina, this.maxStamina);
    this.hotSpringSoak = soakRes.nextState;
    if (soakRes.justEntered) {
      this.audio.splash();
      this.spawnParticles(this.player.x, this.player.y - 6, "#c4f7f5", 6);
      if (this.stamina < this.maxStamina && nowPerf - this.lastHotSpringEnterToastMs > 8000) {
        this.lastHotSpringEnterToastMs = nowPerf;
        this.toast("Soaking in the Mountain Hot Spring — restoring +5 Stamina every 2s.", "info");
      }
    }
    if (soakRes.staminaGain > 0) {
      this.stamina = Math.min(this.maxStamina, this.stamina + soakRes.staminaGain);
      this.audio.water();
      this.spawnParticles(this.player.x, this.player.y - 22, "#9be8e3", 5, `+${soakRes.staminaGain} STA`);
      if (this.session?.farmId) {
        void this.runOnlineAction({ action: "hot_spring", qty: soakRes.staminaGain });
      }
      if (soakRes.becameFull) {
        this.audio.heart();
        this.toast("Fully refreshed from the Mountain Hot Spring!", "good");
      }
      this.saveLocal();
      this.emit();
    }

    if (this.pswingTimer > 0) this.pswingTimer = Math.max(0, this.pswingTimer - dt);

    // Exact localhost:8765 movement-per-square loop!
    if (this.ridingHorse && !this.farmAnimals.some((a) => a.kind === "horse")) {
      this.ridingHorse = false;
    }
    const running = this.autoRun
      ? !this.keys.has("shift")
      : this.keys.has("shift") || this.mobileRunning;
    const speedMult = this.ridingHorse ? 1.45 : 1;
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
        this.audio.step(this.currentStepSurface());
      },
      speedMult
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

    // Only emit HUD updates when visible HUD state (clock, countdown, weather, or interact hint) changes
    const nowReal = this.nowWorldMs();
    const min = this.currentCosmeticMinute();
    const ws = weeklyState(nowReal);
    const rainy = isRainActive(nowReal);
    const hint = this.computeInteractHint(this.currentZone()) || "";
    const minKey = `${Math.floor(min)}|${ws.season}:${ws.weekday}:${formatCountdown(ws.msLeftInSeason)}:${ws.inGraceWindow ? 1 : 0}|${rainy ? 1 : 0}|${hint}`;
    if (minKey !== this.lastHudMinuteText) {
      this.lastHudMinuteText = minKey;
      this.emit();
    }
  }

  private checkWildAnimalSounds(nowPerf: number): void {
    if (!this.worldEntered) return;
    for (const wa of this.wildAnimals) {
      if (wa.zone !== this.zoneId) continue;
      const dist = Math.hypot(wa.x - this.player.x, wa.y - this.player.y);
      if (dist < 40) {
        const nextAllowed = this.wildSoundCooldowns.get(wa.id) ?? 0;
        if (nowPerf >= nextAllowed) {
          this.wildSoundCooldowns.set(wa.id, nowPerf + 5200);
          this.audio.wildAnimal(wa.species);
        }
      }
    }
  }

  private currentStepSurface(): FootstepSurface {
    if (this.zoneId.startsWith("int_")) return "wood";
    if (this.zoneId === "mine") return "stone";
    const tx = this.player.step?.toTx ?? this.player.tx;
    const ty = this.player.step?.toTy ?? this.player.ty;
    if (this.zoneId === "farm" && this.plots[`${tx},${ty}`]?.tilled) return "dirt";
    const wz = this.zones[this.zoneId];
    if (wz) {
      if (this.isBridgeAt(wz, tx, ty)) return "wood";
      if ((wz.pavement?.[ty]?.[tx] || 0) > 0) return "stone";
      if ((wz.vx?.[ty]?.[tx] ?? 1) === 2) return "dirt";
    }
    return "grass";
  }

  private depositIntoFeeder(penId: FeederPenId, fx: number, fy: number): void {
    const res = depositFodderIntoFeeder(penId, this.feeders, this.farmAnimals, this.fodder);
    const meta = FEEDER_META[penId];
    if (!res.ok) {
      if (res.reason === "no_fodder") {
        this.toast(`No Fodder! Cut grass with Sickle (3) or buy Fodder at Meadowbrook Poultry.`, "warn");
      } else {
        this.toast(`${meta.label} is full (${FEEDER_MAX_STOCK}/${FEEDER_MAX_STOCK} Fodder).`, "info");
      }
      return;
    }

    this.fodder -= res.fodderSpent;
    this.markChecklistFlag("tendedAnimal");
    if (this.session?.farmId) {
      void this.runOnlineAction({
        action: "feed_trough",
        zone: penId,
        penId,
        ...(res.fedAnimal ? { animalId: res.fedAnimal.id } : {}),
      });
    }
    if (res.fedAnimal) {
      const a = res.fedAnimal;
      this.audio.animal(a.kind);
      if (typeof window !== "undefined") window.setTimeout(() => this.audio.heart(), 140);
      this.spawnParticles(fx, fy - 12, "#f2c14e", 5, "-1 Fodder");
      this.spawnParticles(a.x, a.y - 22, "#9ae06c", 7, "♥ Fed!");
      const suffix =
        res.remainingHungryInPen > 0
          ? ` (${res.remainingHungryInPen} left hungry in pen)`
          : " (All fed today!)";
      this.toast(`${a.name} ate from the ${meta.label}!${suffix}`, "good");
    } else {
      this.audio.pickup();
      this.spawnParticles(fx, fy - 12, "#f2c14e", 6, `+1 Feed (${res.feederStock}/${FEEDER_MAX_STOCK})`);
      this.toast(`Stocked ${meta.label} (${res.feederStock}/${FEEDER_MAX_STOCK} Fodder for tomorrow).`, "good");
    }
    this.saveLocal();
    this.emit();
  }

  private updateFarmAnimals(dt: number, nowPerf: number): void {
    for (const a of this.farmAnimals) {
      if (a.zone !== this.zoneId) continue;
      const stage = getAnimalHungerStage(a);
      const speedMult = stage === "starving" ? 0.35 : stage === "sick" ? 0.55 : 1;
      a.timer -= dt;
      if (a.timer <= 0) {
        if (a.vx === 0 && a.vy === 0) {
          const ang = Math.random() * Math.PI * 2;
          const sp = (a.kind === "horse" ? 18 : a.kind === "cow" ? 11 : 14) * speedMult;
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

    if (this.worldEntered && !this.isUiBlockingInput() && !this.zoneTransition) {
      const touched = collectNewlyTouchedAnimals(
        this.player,
        this.zoneId,
        this.farmAnimals,
        nowPerf,
        this.animalTouchCooldowns,
        this.touchingAnimals
      );
      for (const a of touched) {
        this.audio.animal(a.kind);
        this.spawnParticles(a.x, a.y - 18, "#fff2a6", 2, "♪");
      }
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
    if (isHotSpringRimBlocked(this.zoneId, tx, ty)) return false;

    // Placed sprinklers block walking directly onto them
    if (this.zoneId === "farm" && this.sprinklers[`${tx},${ty}`]) return false;

    const bx0 = tx * TILE + 4;
    const by0 = ty * TILE + 4;
    const bx1 = bx0 + 8;
    const by1 = by0 + 8;
    for (const o of wz.objects || []) {
      if (o.kind === "ranch-gate" && !this.isRanchGateOpen(o) && isTileInRanchGate(o, tx, ty)) {
        return false;
      }
      const c = o.col;
      if (!c) continue;
      if (bx1 > c.x && bx0 < c.x + c.w && by1 > c.y && by0 < c.y + c.h) {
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
    this.lastCam = { camX, camY, zoom, dpr: Math.max(1, Math.min(2, window.devicePixelRatio || 1)) };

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
      const intPenId = penForInteriorZone(this.zoneId);
      const intDrawables: Array<{ sortY: number; draw: () => void }> = [];
      for (const f of iz.furniture || []) {
        const isFloor =
          !f.solid &&
          (String(f.kind || "").startsWith("rug") ||
            f.kind === "mud-bath" ||
            f.kind === "hay-pile" ||
            f.kind === "stairs-up" ||
            f.kind === "stairs-down");
        intDrawables.push({
          sortY: isFloor ? 0 : (f.ty + (f.h || 1)) * TILE_REN - 1,
          draw: () => {
            if (legacy.drawInteriorFurniture) {
              legacy.drawInteriorFurniture(ctx, f, nowMs, isNight, TILE_REN);
            }
            if (f.kind === "feed-trough" && intPenId) {
              const fx = f.tx * TILE_REN;
              const fy = f.ty * TILE_REN;
              const fw = (f.w || 1) * TILE_REN;
              const fh = (f.h || 1) * TILE_REN;
              const stock = this.feeders[intPenId] || 0;
              if (stock === 0) {
                ctx.fillStyle = "#3f2411";
                ctx.fillRect(fx + 5, fy + 9, fw - 10, Math.max(8, fh - 17));
              } else {
                const fillRatio = Math.max(0.35, Math.min(1, stock / 4));
                const hayW = Math.round((fw - 12) * fillRatio);
                ctx.fillStyle = "#e6b84c";
                ctx.fillRect(fx + 6, fy + 9, hayW, Math.max(7, fh - 17));
                ctx.fillStyle = "#fff19c";
                ctx.fillRect(fx + 7, fy + 10, Math.max(3, hayW - 4), 3);
              }
              const hungryInPen = this.farmAnimals.filter(
                (a) => penForAnimalKind(a.kind) === intPenId && !a.fedToday
              ).length;
              this.drawFeederStatusBadge(ctx, fx + fw / 2, fy - 2, stock, hungryInPen, nowMs);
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
      if (this.zoneId === "farm" || this.zoneId === "forest") {
        this.renderCutGrassPatches(ctx, ws.utcDay);
      }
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
        const natureImg = this.images.get("nature");
        const weedFrame = this.catalogSheets.nature?.frames?.["weed"];
        if (natureImg && weedFrame) {
          for (const [gKey, active] of Object.entries(this.farmGrass)) {
            if (!active) continue;
            const [gtx, gty] = gKey.split(",").map(Number);
            if (!Number.isFinite(gtx) || !Number.isFinite(gty)) continue;
            drawables.push({
              sortY: (gty + 0.72) * TILE_REN,
              draw: () => {
                const sway = Math.round(Math.sin(nowMs * 0.003 + gtx * 1.3 + gty * 0.9) * 1.2);
                const gx = gtx * TILE_REN;
                const gy = gty * TILE_REN;
                ctx.fillStyle = "rgba(25, 20, 15, 0.2)";
                ctx.beginPath();
                ctx.ellipse(gx + 16, gy + 26, 10, 4, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.drawImage(
                  natureImg,
                  weedFrame.x,
                  weedFrame.y,
                  weedFrame.w,
                  weedFrame.h,
                  gx + sway,
                  gy - 2,
                  weedFrame.w * SCALE,
                  weedFrame.h * SCALE
                );
              },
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
      drawHotSpringSteam(ctx, this.zoneId, nowMs);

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

    // Floating in-world [E] / [Space] keycap indicator above targeted interactable/transactable unit
    if (!this.isUiBlockingInput()) {
      const target = this.resolveInteractTarget(curZ);
      if (target && target.worldX !== null && target.worldY !== null) {
        this.drawWorldInteractBadge(ctx, target.worldX * SCALE, target.worldY * SCALE, nowMs);
      }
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
        nowMs,
        this.mineLadder,
        isMineElevatorFloor(this.mineFloor) ? MINE_ELEVATOR_TILE : null,
        this.mineLayoutData ? this.mineLayoutData.floorProps.filter((p) => p.kind === "fungi") : []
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
    if (this.isUiBlockingInput()) return;
    const { tx, ty } = getTargetTile(this.player);
    const show =
      (this.zoneId === "farm" && this.isFarmTile(tx, ty)) ||
      Boolean(this.heldItemId) ||
      this.zoneId === "mine";
    if (!show) return;
    const pulse = 0.45 + Math.sin(nowMs * 0.007) * 0.2;
    ctx.save();
    ctx.lineWidth = 2;

    if (
      this.zoneId === "farm" &&
      !this.heldItemId &&
      (this.activeTool === "hoe" || this.activeTool === "water") &&
      this.isFarmTile(tx, ty)
    ) {
      const aoeTiles = getToolTargetTiles(
        this.activeTool,
        this.tools[this.activeTool] || 0,
        tx,
        ty,
        this.player.dir
      ).filter((t) => this.isFarmTile(t.tx, t.ty));
      for (const tile of aoeTiles) {
        const isPrimary = tile.tx === tx && tile.ty === ty;
        ctx.strokeStyle = isPrimary
          ? `rgba(255, 236, 153, ${pulse})`
          : this.activeTool === "water"
          ? `rgba(116, 206, 255, ${(pulse * 0.65).toFixed(3)})`
          : `rgba(255, 224, 130, ${(pulse * 0.6).toFixed(3)})`;
        ctx.strokeRect(tile.tx * TILE_REN + 2, tile.ty * TILE_REN + 2, TILE_REN - 4, TILE_REN - 4);
      }
      ctx.restore();
      return;
    }

    ctx.strokeStyle = this.heldItemId ? `rgba(110, 232, 165, ${pulse + 0.25})` : `rgba(255, 236, 153, ${pulse})`;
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
      this.paintStaticOutdoorGround(g, z, seasonIdx);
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

  private paintStaticOutdoorGround(ctx: CanvasRenderingContext2D, z: WorldZone, seasonIdx = 0): void {
    const wangRetro = this.images.get("terrain_wang81_retro");
    const stoneRetro = this.images.get("stone_bevel_retro");
    const extrasRetro = this.images.get("terrain_extras_retro");
    const zw = z.width;
    const zh = z.height;
    const isWinter = seasonIdx === 3;

    for (let ty = 0; ty < zh; ty++) {
      for (let tx = 0; tx < zw; tx++) {
        const px = tx * TILE_REN;
        const py = ty * TILE_REN;
        const tl = z.vx?.[ty]?.[tx] ?? 1;
        const tr = z.vx?.[ty]?.[tx + 1] ?? 1;
        const br = z.vx?.[ty + 1]?.[tx + 1] ?? 1;
        const bl = z.vx?.[ty + 1]?.[tx] ?? 1;
        const allGrass = tl === 1 && tr === 1 && bl === 1 && br === 1;
        const anyGrass = tl === 1 || tr === 1 || bl === 1 || br === 1;
        const allWater = tl === 0 && tr === 0 && bl === 0 && br === 0;

        if (isWinter && allGrass) {
          ctx.fillStyle = "#e3eef7";
          ctx.fillRect(px, py, TILE_REN, TILE_REN);
          const snowVar = hash2(tx * 7 + 3, ty * 11 + 5);
          if (snowVar < 0.45) {
            ctx.fillStyle = "#d4e4f2";
            ctx.fillRect(px + 4, py + 6, 12, 6);
            ctx.fillRect(px + 18, py + 20, 10, 6);
          } else if (snowVar > 0.72) {
            ctx.fillStyle = "#f4faff";
            ctx.fillRect(px + 6, py + 12, 10, 4);
            ctx.fillRect(px + 20, py + 6, 6, 4);
          }
        } else if (wangRetro) {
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
          if (isWinter && anyGrass && !allWater) {
            ctx.fillStyle = "rgba(225, 240, 255, 0.56)";
            ctx.fillRect(px, py, TILE_REN, TILE_REN);
          }
        } else {
          ctx.fillStyle = tl === 0 ? "#4898d8" : isWinter ? "#e3eef7" : "#6db84b";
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
          if (isWinter) {
            if (hGrass > 0.82) {
              const gx = px + Math.floor(hash2(tx + 3, ty + 41) * 20) + 4;
              const gy = py + Math.floor(hash2(tx + 17, ty + 9) * 20) + 6;
              ctx.fillStyle = "#b5cfe4";
              ctx.fillRect(gx, gy, 3, 2);
              ctx.fillStyle = "#ffffff";
              ctx.fillRect(gx + 1, gy - 1, 2, 2);
            }
          } else if (hGrass < 0.08 && extrasRetro) {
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
    const sx = Math.round(o.x * SCALE);
    const sy = Math.round(o.y * SCALE);
    if (o.kind === "ranch-gate") {
      this.drawRanchGate(ctx, o, sx, sy);
      return;
    }
    if (o.kind === "fence-corner-tl" || o.kind === "fence-corner-tr") {
      this.drawFenceCornerTop(ctx, o.kind, sx, sy);
      return;
    }
    if (o.kind === "fence-end-l" || o.kind === "fence-end-r") {
      this.drawFenceEndPost(ctx, o.kind, sx, sy);
      return;
    }
    if (o.kind === "workbench") {
      this.drawWorkbenchObject(ctx, sx, sy);
      return;
    }
    if (o.frame === "coop") {
      drawChickenCoopExterior(ctx, sx, sy, nowMs, isNight);
      return;
    }
    if (o.frame === "pig-shelter") {
      drawPigBarnExterior(ctx, sx, sy, nowMs, isNight);
      return;
    }
    if (o.frame === "well") {
      this.drawStoneWell(ctx, sx, sy, nowMs);
      return;
    }
    if (!o.sheet || !o.frame) return;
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
    } else if (o.frame === "winery") {
      // Side wooden door & stone step on the right wall opening straight into the adjacent vineyard
      const dx = sx + 210;
      const dy = sy + 148;
      ctx.fillStyle = "#26160c";
      ctx.fillRect(dx, dy, 12, 34);
      ctx.fillStyle = "#8c5328";
      ctx.fillRect(dx + 2, dy + 2, 8, 30);
      ctx.fillStyle = "#b87a42";
      ctx.fillRect(dx + 3, dy + 4, 6, 12);
      ctx.fillRect(dx + 3, dy + 18, 6, 12);
      ctx.fillStyle = "#f2c95e";
      ctx.fillRect(dx + 7, dy + 18, 2, 3);
      // Warm stone side threshold step
      ctx.fillStyle = "#5c5347";
      ctx.fillRect(dx + 10, dy + 26, 8, 10);
      ctx.fillStyle = "#b8aa96";
      ctx.fillRect(dx + 11, dy + 27, 6, 7);
    }
  }

  private drawRanchGate(ctx: CanvasRenderingContext2D, o: WorldObject, sx: number, sy: number): void {
    const gw = Math.round((o.w || 32) * SCALE);
    const isOpen = this.isRanchGateOpen(o);

    if (isOpen) {
      // Double wooden ranch gate doors swung neatly open against the hinge posts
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

    // Closed double-leaf wooden ranch gate matching fences_retro.png rails & iron hardware
    ctx.fillStyle = "rgba(25, 20, 15, 0.24)";
    ctx.fillRect(sx + 1, sy + 27, gw - 2, 4);

    const half = Math.floor(gw / 2);
    for (const side of [0, 1]) {
      const lx = side === 0 ? sx : sx + half + 1;
      const lw = half - 1;
      // Outer wooden frame & top/bottom horizontal rails aligned with fences_retro.png
      ctx.fillStyle = "#1c1410";
      ctx.fillRect(lx, sy + 7, lw, 9);
      ctx.fillRect(lx, sy + 18, lw, 9);
      // Vertical gate stiles (outer hinge stile + inner latch stile)
      ctx.fillRect(lx + 1, sy + 5, 7, 24);
      ctx.fillRect(lx + lw - 8, sy + 5, 7, 24);

      // Warm wood rail fills + highlights
      ctx.fillStyle = "#b3753d";
      ctx.fillRect(lx + 1, sy + 9, lw - 2, 5);
      ctx.fillRect(lx + 1, sy + 20, lw - 2, 5);
      ctx.fillStyle = "#d89b5a";
      ctx.fillRect(lx + 1, sy + 9, lw - 2, 2);
      ctx.fillRect(lx + 1, sy + 20, lw - 2, 2);
      ctx.fillStyle = "#7d4d25";
      ctx.fillRect(lx + 1, sy + 13, lw - 2, 2);
      ctx.fillRect(lx + 1, sy + 24, lw - 2, 2);

      // Vertical stiles with top cap highlight
      for (const stX of [lx + 2, lx + lw - 7]) {
        ctx.fillStyle = "#b3753d";
        ctx.fillRect(stX, sy + 7, 5, 20);
        ctx.fillStyle = "#d89b5a";
        ctx.fillRect(stX, sy + 7, 2, 19);
        ctx.fillStyle = "#e8b97b";
        ctx.fillRect(stX, sy + 6, 5, 2);
        ctx.fillStyle = "#7d4d25";
        ctx.fillRect(stX + 4, sy + 8, 1, 19);
      }

      // Diagonal wooden cross-brace plank on each gate leaf
      ctx.fillStyle = "#9b6230";
      for (let step = 0; step < 9; step++) {
        const bx = side === 0 ? lx + 7 + step * 2 : lx + lw - 9 - step * 2;
        const by = sy + 11 + step;
        ctx.fillRect(bx, by, 3, 2);
      }

      // Iron hinge straps on outer edge
      const hx = side === 0 ? lx : lx + lw - 5;
      ctx.fillStyle = "#47525e";
      ctx.fillRect(hx, sy + 9, 5, 4);
      ctx.fillRect(hx, sy + 20, 5, 4);
      ctx.fillStyle = "#c8d6e3";
      ctx.fillRect(hx + 1, sy + 10, 3, 2);
      ctx.fillRect(hx + 1, sy + 21, 3, 2);
    }

    // Center iron latch bridging the two gate doors
    ctx.fillStyle = "#47525e";
    ctx.fillRect(sx + half - 4, sy + 14, 8, 5);
    ctx.fillStyle = "#e2ebf2";
    ctx.fillRect(sx + half - 3, sy + 15, 6, 2);
  }

  private renderCutGrassPatches(ctx: CanvasRenderingContext2D, todayDay: number): void {
    const prefix = `${this.zoneId}:`;
    for (const [k, d] of Object.entries(this.cutGrassTiles)) {
      if (d !== todayDay || !k.startsWith(prefix)) continue;
      const [txStr, tyStr] = k.slice(prefix.length).split(",");
      const tx = Number(txStr);
      const ty = Number(tyStr);
      if (!Number.isFinite(tx) || !Number.isFinite(ty)) continue;
      const px = tx * TILE_REN;
      const py = ty * TILE_REN;
      ctx.fillStyle = "rgba(86, 134, 54, 0.45)";
      ctx.fillRect(px + 6, py + 9, 4, 2);
      ctx.fillRect(px + 18, py + 7, 5, 2);
      ctx.fillRect(px + 11, py + 20, 6, 2);
      ctx.fillRect(px + 22, py + 23, 4, 2);
    }
  }

  private drawFeederStatusBadge(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    stock: number,
    hungryInPen: number,
    nowMs: number
  ): void {
    if (stock === 0 && hungryInPen === 0) return;
    const isEmptyAlert = stock === 0 && hungryInPen > 0;
    const bob = isEmptyAlert ? Math.round(Math.sin(nowMs * 0.008) * 1.5) : 0;
    const text = isEmptyAlert ? "EMPTY!" : `x${stock}`;
    ctx.save();
    ctx.font = "bold 9px sans-serif";
    const tw = Math.ceil(ctx.measureText(text).width) + 10;
    const bx = Math.round(cx - tw / 2);
    const by = Math.round(cy - 10 + bob);
    ctx.fillStyle = isEmptyAlert ? "#b83024" : "#3a2514";
    ctx.fillRect(bx - 1, by - 1, tw + 2, 13);
    ctx.fillStyle = isEmptyAlert ? "#ffece6" : "#fff4d1";
    ctx.fillRect(bx, by, tw, 11);
    ctx.fillStyle = isEmptyAlert ? "#b83024" : "#6c4814";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, Math.round(cx), by + 6);
    ctx.restore();
  }

  private drawFenceCornerTop(ctx: CanvasRenderingContext2D, kind: "fence-corner-tl" | "fence-corner-tr", sx: number, sy: number): void {
    // Horizontal rails extending right (tl) or left (tr) matching fences_retro.png
    const rx = kind === "fence-corner-tl" ? sx + 16 : sx;
    const rw = 16;
    for (const ry of [sy + 8, sy + 19]) {
      ctx.fillStyle = "#1c1410";
      ctx.fillRect(rx, ry, rw, 8);
      ctx.fillStyle = "#b3753d";
      ctx.fillRect(rx, ry + 2, rw, 4);
      ctx.fillStyle = "#d89b5a";
      ctx.fillRect(rx, ry + 2, rw, 2);
      ctx.fillStyle = "#7d4d25";
      ctx.fillRect(rx, ry + 5, rw, 1);
    }
    // Vertical corner post going straight down to meet fence-v seamlessly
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
  }

  private drawFenceEndPost(ctx: CanvasRenderingContext2D, kind: "fence-end-l" | "fence-end-r", sx: number, sy: number): void {
    // Horizontal rails extending inward only (right for fence-end-l, left for fence-end-r)
    const rx = kind === "fence-end-l" ? sx + 16 : sx;
    const rw = 16;
    for (const ry of [sy + 8, sy + 19]) {
      ctx.fillStyle = "#1c1410";
      ctx.fillRect(rx, ry, rw, 8);
      ctx.fillStyle = "#b3753d";
      ctx.fillRect(rx, ry + 2, rw, 4);
      ctx.fillStyle = "#d89b5a";
      ctx.fillRect(rx, ry + 2, rw, 2);
      ctx.fillStyle = "#7d4d25";
      ctx.fillRect(rx, ry + 5, rw, 1);
    }
    // Clean finished end post matching fences_retro.png post geometry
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
    // Tiny grass tufts at base matching fences_retro.png
    ctx.fillStyle = "#4d9132";
    ctx.fillRect(sx + 8, sy + 28, 2, 3);
    ctx.fillRect(sx + 22, sy + 28, 2, 3);
  }

  private drawWorkbenchObject(ctx: CanvasRenderingContext2D, sx: number, sy: number): void {
    ctx.fillStyle = "rgba(25, 20, 15, 0.25)";
    ctx.beginPath();
    ctx.ellipse(sx + 24, sy + 44, 22, 5, 0, 0, Math.PI * 2);
    ctx.fill();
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
  }

  private drawStoneWell(ctx: CanvasRenderingContext2D, sx: number, sy: number, nowMs: number): void {
    // Rescaled (~60x74 rendered px) FoMT-style mossy cobblestone well with terracotta shingled roof & windlass
    const ox = sx - 4;
    const oy = sy - 4;

    // Soft cast drop shadow
    ctx.fillStyle = "rgba(25, 20, 15, 0.28)";
    ctx.beginPath();
    ctx.ellipse(ox + 34, oy + 71, 28, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // --- Cobblestone base cylinder (y: 44..72) ---
    ctx.fillStyle = "#262d31";
    ctx.fillRect(ox + 10, oy + 46, 48, 25);
    ctx.fillRect(ox + 12, oy + 43, 44, 30);
    ctx.fillRect(ox + 16, oy + 71, 36, 3);

    // Base stone wall fill + layered cobblestone blocks
    ctx.fillStyle = "#7e8d8f";
    ctx.fillRect(ox + 12, oy + 47, 44, 22);
    ctx.fillStyle = "#627073";
    ctx.fillRect(ox + 12, oy + 61, 44, 8);

    // Individual staggered masonry stones
    const stones: Array<[number, number, number, number, string]> = [
      [14, 52, 10, 5, "#98a7a6"],
      [26, 52, 12, 5, "#a6b5b2"],
      [40, 52, 10, 5, "#8b9b9b"],
      [51, 52, 4, 5, "#748385"],
      [13, 59, 8, 5, "#879697"],
      [23, 59, 11, 5, "#9ba9a8"],
      [36, 59, 11, 5, "#92a1a1"],
      [49, 59, 6, 5, "#6f7d80"],
      [15, 65, 11, 4, "#748385"],
      [28, 65, 12, 4, "#859496"],
      [42, 65, 11, 4, "#6c7b7e"],
    ];
    for (const [bx, by, bw, bh, col] of stones) {
      ctx.fillStyle = "#3c464a";
      ctx.fillRect(ox + bx - 1, oy + by - 1, bw + 2, bh + 2);
      ctx.fillStyle = col;
      ctx.fillRect(ox + bx, oy + by, bw, bh);
      ctx.fillStyle = "#b8c7c2";
      ctx.fillRect(ox + bx, oy + by, bw, 1);
    }

    // Moss patches clinging to lower & side cobblestones
    ctx.fillStyle = "#487f35";
    ctx.fillRect(ox + 13, oy + 64, 7, 5);
    ctx.fillRect(ox + 45, oy + 62, 8, 6);
    ctx.fillRect(ox + 21, oy + 50, 5, 3);
    ctx.fillStyle = "#73b54e";
    ctx.fillRect(ox + 14, oy + 64, 4, 2);
    ctx.fillRect(ox + 46, oy + 62, 5, 2);

    // Top stone rim + shimmering turquoise well water inside
    ctx.fillStyle = "#262d31";
    ctx.fillRect(ox + 10, oy + 41, 48, 10);
    ctx.fillStyle = "#a8b7b4";
    ctx.fillRect(ox + 12, oy + 43, 44, 6);
    ctx.fillStyle = "#c7d4cf";
    ctx.fillRect(ox + 13, oy + 43, 42, 2);
    // Water basin opening
    ctx.fillStyle = "#1c4a6b";
    ctx.fillRect(ox + 17, oy + 44, 34, 5);
    ctx.fillStyle = "#3594c7";
    ctx.fillRect(ox + 19, oy + 45, 30, 4);
    ctx.fillStyle = "#6ed2f5";
    const glintX = ox + 22 + Math.floor(((Math.sin(nowMs * 0.004) + 1) * 0.5) * 18);
    ctx.fillRect(glintX, oy + 46, 6, 2);

    // --- Sturdy oak timber posts ---
    for (const px of [ox + 14, ox + 48]) {
      ctx.fillStyle = "#26160c";
      ctx.fillRect(px, oy + 20, 6, 26);
      ctx.fillStyle = "#9c6333";
      ctx.fillRect(px + 1, oy + 21, 4, 24);
      ctx.fillStyle = "#d19252";
      ctx.fillRect(px + 1, oy + 21, 2, 24);
    }

    // --- Windlass axle, iron crank, rope & wooden bucket ---
    ctx.fillStyle = "#26160c";
    ctx.fillRect(ox + 18, oy + 29, 32, 6);
    ctx.fillStyle = "#b87a42";
    ctx.fillRect(ox + 19, oy + 30, 30, 4);
    ctx.fillStyle = "#deb171";
    ctx.fillRect(ox + 19, oy + 30, 30, 1);
    // Coiled rope on axle + hanging line
    ctx.fillStyle = "#d9c28c";
    ctx.fillRect(ox + 30, oy + 29, 8, 6);
    ctx.fillStyle = "#9e8554";
    ctx.fillRect(ox + 32, oy + 29, 1, 6);
    ctx.fillRect(ox + 35, oy + 29, 1, 6);
    ctx.fillStyle = "#cbb27a";
    ctx.fillRect(ox + 33, oy + 35, 2, 9);
    // Hanging wooden bucket above water
    ctx.fillStyle = "#26160c";
    ctx.fillRect(ox + 29, oy + 40, 10, 7);
    ctx.fillStyle = "#a86c39";
    ctx.fillRect(ox + 30, oy + 41, 8, 5);
    ctx.fillStyle = "#6c7b87";
    ctx.fillRect(ox + 30, oy + 43, 8, 1);
    // Iron windlass crank handle on right post
    ctx.fillStyle = "#262d31";
    ctx.fillRect(ox + 54, oy + 30, 6, 3);
    ctx.fillRect(ox + 58, oy + 30, 3, 9);
    ctx.fillStyle = "#9db0bf";
    ctx.fillRect(ox + 54, oy + 31, 5, 1);
    ctx.fillRect(ox + 59, oy + 31, 1, 7);

    // --- Warm terracotta shingled pitched roof (y: 2..26) ---
    // Roof dark outline silhouette
    ctx.fillStyle = "#2d160e";
    for (let row = 0; row < 11; row++) {
      const rx = ox + 26 - row * 2;
      const rw = 16 + row * 4;
      ctx.fillRect(rx, oy + 3 + row * 2, rw, 3);
    }
    // Roof inner terracotta fill + horizontal shingle bands
    for (let row = 1; row < 10; row++) {
      const rx = ox + 26 - row * 2 + 2;
      const rw = 16 + row * 4 - 4;
      ctx.fillStyle = row % 2 === 0 ? "#c75d34" : "#b24c28";
      ctx.fillRect(rx, oy + 3 + row * 2, rw, 2);
      // Sunlit highlight on left roof slope
      ctx.fillStyle = row % 2 === 0 ? "#df7a49" : "#cc6539";
      ctx.fillRect(rx, oy + 3 + row * 2, Math.floor(rw * 0.45), 2);
      // Shingle notch lines
      ctx.fillStyle = "#7a3018";
      for (let sxOff = 4; sxOff < rw - 3; sxOff += 6) {
        ctx.fillRect(rx + sxOff, oy + 4 + row * 2, 1, 1);
      }
    }
    // Warm timber ridge cap & eave trim
    ctx.fillStyle = "#e6a862";
    ctx.fillRect(ox + 26, oy + 4, 16, 2);
    ctx.fillStyle = "#5c331a";
    ctx.fillRect(ox + 6, oy + 23, 56, 3);
    ctx.fillStyle = "#9c6333";
    ctx.fillRect(ox + 8, oy + 23, 52, 1);
  }

  private drawWorldInteractBadge(ctx: CanvasRenderingContext2D, wx: number, wy: number, nowMs: number): void {
    const bob = Math.round(Math.sin(nowMs * 0.0065) * 2.5);
    const bw = 54;
    const bh = 22;
    const bx = Math.round(wx - bw / 2);
    const by = Math.round(wy - bh - 8 + bob);

    ctx.save();
    // Drop shadow
    ctx.fillStyle = "rgba(18, 11, 7, 0.42)";
    ctx.fillRect(bx + 2, by + 3, bw, bh);

    // Outer wooden gold pill frame
    ctx.fillStyle = "#d69d52";
    ctx.fillRect(bx - 1, by, bw + 2, bh);
    ctx.fillRect(bx, by - 1, bw, bh + 2);
    // Dark espresso interior
    ctx.fillStyle = "rgba(36, 22, 13, 0.94)";
    ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);

    // Downward pointer caret
    ctx.fillStyle = "#d69d52";
    ctx.fillRect(Math.round(wx - 4), by + bh, 8, 2);
    ctx.fillRect(Math.round(wx - 2), by + bh + 2, 4, 2);
    ctx.fillStyle = "rgba(36, 22, 13, 0.94)";
    ctx.fillRect(Math.round(wx - 3), by + bh - 1, 6, 2);

    // Left keycap: [E]
    const ex = bx + 4;
    const ey = by + 3;
    ctx.fillStyle = "#6b4122";
    ctx.fillRect(ex, ey, 16, 16);
    ctx.fillStyle = "#f7e7c2";
    ctx.fillRect(ex + 1, ey + 1, 14, 12);
    ctx.fillStyle = "#d8b882";
    ctx.fillRect(ex + 1, ey + 13, 14, 2);
    ctx.fillStyle = "#3a2312";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("E", ex + 8, ey + 8);

    // Right keycap: [ ⎵ ] horizontal spacebar bracket icon
    const sx = bx + 23;
    ctx.fillStyle = "#6b4122";
    ctx.fillRect(sx, ey, 27, 16);
    ctx.fillStyle = "#f7e7c2";
    ctx.fillRect(sx + 1, ey + 1, 25, 12);
    ctx.fillStyle = "#d8b882";
    ctx.fillRect(sx + 1, ey + 13, 25, 2);
    // Crisp horizontal spacebar bracket (└────┘)
    ctx.fillStyle = "#3a2312";
    ctx.fillRect(sx + 5, ey + 5, 2, 5);
    ctx.fillRect(sx + 20, ey + 5, 2, 5);
    ctx.fillRect(sx + 5, ey + 8, 17, 2);
    ctx.restore();
  }

  public getItemIconData(
    itemId: string
  ): { img: HTMLImageElement | HTMLCanvasElement; frame: SheetFrame } | null {
    if (this.ready && this.itemIconCache.has(itemId)) {
      return this.itemIconCache.get(itemId) ?? null;
    }
    const resolved = this.resolveItemIconData(itemId);
    if (this.ready && resolved) {
      this.itemIconCache.set(itemId, resolved);
    }
    return resolved;
  }

  private resolveItemIconData(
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
    if (!sheetMeta || !baseImg || !baseImg.complete || baseImg.naturalWidth === 0) return null;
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
    const inHotSpring = isPointInHotSpring(this.zoneId, this.player.x, this.player.y);

    if (!inHotSpring) {
      ctx.fillStyle = "rgba(25, 20, 15, 0.28)";
      ctx.beginPath();
      ctx.ellipse(x, y + 1, this.ridingHorse ? 20 : 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const key = `farmer_${this.gender === "male" ? "m" : "f"}_${((this.outfitIdx % 3) + 3) % 3}`;
    const img = this.images.get(key) || this.images.get("farmer_f_0");

    const dirRow = { down: 0, up: 1, right: 2, left: 3 }[this.player.dir];
    const moving = this.player.moving;

    if (this.ridingHorse && !inHotSpring) {
      const horse = this.farmAnimals.find((a) => a.kind === "horse");
      const sheetName = horse?.sheet || "animals_exp";
      const horseSheet = this.catalogSheets[sheetName];
      const horseImg = this.images.get(sheetName);
      const horseDir = this.player.dir === "left" ? "left" : "right";
      const walkCycle = ["walk-a", "idle-a", "walk-b", "idle-a"] as const;
      const horseFrameName = moving
        ? `horse-${horseDir}-${walkCycle[Math.floor(nowMs / 130) % 4]}`
        : `horse-${horseDir}-idle-${Math.floor(nowMs / 480) % 2 ? "b" : "a"}`;
      const hf =
        horseSheet?.frames?.[horseFrameName] ||
        horseSheet?.frames?.[`horse-${horseDir}-idle-a`] ||
        (Object.values(horseSheet?.frames || {})[0] as CatalogFrame | undefined);
      const gallopBob = moving ? Math.round(Math.sin(nowMs * 0.02) * 1.5) : 0;
      if (horseImg && hf) {
        const hw = hf.w * SCALE;
        const hh = hf.h * SCALE;
        ctx.drawImage(horseImg, hf.x, hf.y, hf.w, hf.h, Math.round(x - hw / 2), Math.round(y - hh + 11), hw, hh);
      }
      const riderY = y - 18 + gallopBob;
      const riderStateRow = this.heldItemId ? 3 : 0;
      if (img) {
        ctx.drawImage(img, 0, (riderStateRow * 4 + dirRow) * 32, 24, 32, x - 24, riderY - 62, 48, 64);
      }
      if (this.heldItemId) {
        const def = ITEMS[this.heldItemId];
        if (def) {
          const hiImg = this.images.get(def.sheet);
          const hiFrames = this.catalogSheets[def.sheet]?.frames;
          const hiFrame = hiFrames?.[this.heldItemId] || hiFrames?.[def.frame];
          if (hiImg && hiFrame) {
            ctx.drawImage(hiImg, hiFrame.x, hiFrame.y, hiFrame.w, hiFrame.h, x - 16, riderY - 82, hiFrame.w * SCALE, hiFrame.h * SCALE);
          }
        }
      }
      return;
    }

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

    if (inHotSpring) {
      const bob = Math.round(Math.sin(nowMs * 0.0032) * 1.2);
      if (img) {
        // Clipped waist-deep upper body + head soaking in the mineral bath
        ctx.drawImage(img, pose.col * 24, (bodyStateRow * 4 + dirRow) * 32, 24, 19, x - 24, y - 50 + bob, 48, 38);
      }
      // Animated turquoise/white waterline ripple ring around the soaking player
      const rippleRx = 16 + Math.sin(nowMs * 0.005) * 2;
      ctx.save();
      ctx.fillStyle = "rgba(138, 230, 227, 0.35)";
      ctx.beginPath();
      ctx.ellipse(x, y - 12 + bob, rippleRx - 2, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(232, 255, 252, 0.78)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y - 12 + bob, rippleRx, 5.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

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
        const hiFrames = this.catalogSheets[def.sheet]?.frames;
        const hiFrame = hiFrames?.[this.heldItemId] || hiFrames?.[def.frame];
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
      ? [`${c.prefix}-${dir}-walk-${step}`, `${c.prefix}-${dir}-idle-${idleBit}`, `${c.prefix}-${dir}-idle`]
      : [`${c.prefix}-${dir}-idle-${idleBit}`, `${c.prefix}-${dir}-idle`];
    const frameName = candidates.find((nm) => Boolean(sheetMeta.frames[nm]));
    if (frameName) {
      const f = sheetMeta.frames[frameName];
      ctx.drawImage(gbaSheet, f.x, f.y, f.w, f.h, x - 24, y - 62, 48, 64);
      return;
    }
    if (dir === "up") {
      const backStep = n.moving ? (`walk-${step}` as const) : (`idle-${idleBit}` as const);
      const backCanvas = getVillagerBackSprite(c, baseImg, sheetMeta.frames, backStep);
      if (backCanvas) {
        ctx.drawImage(backCanvas, 0, 0, backCanvas.width, backCanvas.height, x - 24, y - 62, 48, 64);
        return;
      }
    }
    const fallbackName =
      [`${c.prefix}-down-idle-${idleBit}`, `${c.prefix}-down-idle-a`, `${c.prefix}-down-idle`].find((nm) =>
        Boolean(sheetMeta.frames[nm])
      ) || `${c.prefix}-down-idle-a`;
    const f = sheetMeta.frames[fallbackName];
    if (f) {
      ctx.drawImage(gbaSheet, f.x, f.y, f.w, f.h, x - 24, y - 62, 48, 64);
    }
  }

  private drawFarmAnimal(ctx: CanvasRenderingContext2D, a: FarmAnimal, nowMs: number): void {
    const sheetName = a.sheet || (a.kind === "cow" ? "cow_white" : a.kind === "chicken" ? "chicken_white" : "animals_exp");
    const sheet = this.catalogSheets[sheetName];
    const img = this.images.get(sheetName);
    const moving = Math.hypot(a.vx, a.vy) > 0.5;
    const pref = a.kind === "cow" ? "cow" : a.kind === "chicken" ? "hen" : a.kind;
    let frameName: string;
    if (moving) {
      const walkCycle = ["walk-a", "idle-a", "walk-b", "idle-a"] as const;
      const stepMs = a.kind === "horse" ? 165 : a.kind === "cow" ? 210 : a.kind === "pig" ? 155 : 140;
      const phase = walkCycle[Math.floor(nowMs / stepMs) % 4];
      frameName = `${pref}-${a.dir}-${phase}`;
    } else {
      const animBit = Math.floor(nowMs / 480) % 2 ? "b" : "a";
      frameName = `${pref}-${a.dir}-idle-${animBit}`;
    }
    const frame =
      sheet?.frames?.[frameName] ||
      sheet?.frames?.[`${pref}-${a.dir}-idle-a`] ||
      (Object.values(sheet?.frames || {})[0] as CatalogFrame | undefined);
    const stage = getAnimalHungerStage(a);
    const shiver = stage === "starving" ? Math.round(Math.sin(nowMs * 0.03 + a.x)) : 0;
    const x = Math.round(a.x * SCALE) + shiver;
    const y = Math.round(a.y * SCALE);
    const shadowSpec =
      a.kind === "horse"
        ? { rx: 20, ry: 5, irx: 14, iry: 3, footOffsetY: 11 }
        : a.kind === "cow"
          ? { rx: 19, ry: 5, irx: 13, iry: 3, footOffsetY: 7 }
          : a.kind === "pig"
            ? { rx: 15, ry: 4.5, irx: 10, iry: 2.5, footOffsetY: 7 }
            : { rx: 10, ry: 3.5, irx: 6.5, iry: 2, footOffsetY: 3 };
    ctx.fillStyle = "rgba(22, 16, 10, 0.28)";
    ctx.beginPath();
    ctx.ellipse(x - shiver, y, shadowSpec.rx, shadowSpec.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(18, 12, 8, 0.16)";
    ctx.beginPath();
    ctx.ellipse(x - shiver, y + 1, shadowSpec.irx, shadowSpec.iry, 0, 0, Math.PI * 2);
    ctx.fill();
    const footOffsetY = shadowSpec.footOffsetY;
    let spriteH = 36;
    if (img && frame) {
      const w = frame.w * SCALE;
      const h = frame.h * SCALE;
      spriteH = h;
      ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, Math.round(x - w / 2), Math.round(y - h + footOffsetY), w, h);
    }
    const topAnchorY = y - spriteH + footOffsetY - 12;
    if (a.produceReady && a.kind !== "horse") {
      const spX = stage === "fed" ? x - 2 : x + 12;
      ctx.fillStyle = "#ffe97f";
      ctx.fillRect(spX, topAnchorY + Math.round(Math.sin(nowMs * 0.006 + a.x) * 2), 4, 4);
    }
    if (stage !== "fed" && stage !== "dead") {
      this.drawAnimalHungerBubble(ctx, x - shiver, topAnchorY, stage, nowMs, a.x);
    }
  }

  private drawAnimalHungerBubble(
    ctx: CanvasRenderingContext2D,
    x: number,
    topY: number,
    stage: "hungry" | "sick" | "starving",
    nowMs: number,
    seed: number
  ): void {
    const bob = Math.round(Math.sin(nowMs * 0.006 + seed) * 2);
    const bx = Math.round(x - 9);
    const by = Math.round(topY - 18 + bob);
    const bw = 18;
    const bh = 16;

    const border = stage === "starving" ? "#9e1c1c" : stage === "sick" ? "#b84a18" : "#4a2e1b";
    const fill = stage === "starving" ? "#ffd6d6" : stage === "sick" ? "#ffebd6" : "#fff7dc";

    // Crisp pixel speech bubble + pointer tail
    ctx.fillStyle = border;
    ctx.fillRect(bx + 1, by, bw - 2, bh);
    ctx.fillRect(bx, by + 1, bw, bh - 2);
    ctx.fillRect(x - 2, by + bh, 4, 2);
    ctx.fillRect(x - 1, by + bh + 2, 2, 1);

    ctx.fillStyle = fill;
    ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
    ctx.fillRect(x - 1, by + bh - 2, 2, 3);

    if (stage === "hungry") {
      // Tiny golden wheat / fodder stalk icon inside bubble
      ctx.fillStyle = "#8a5a18";
      ctx.fillRect(x - 1, by + 10, 2, 3);
      ctx.fillStyle = "#e3a72b";
      ctx.fillRect(x - 3, by + 5, 6, 5);
      ctx.fillStyle = "#fff199";
      ctx.fillRect(x - 2, by + 4, 4, 3);
    } else if (stage === "sick") {
      // Bold orange-red "!" warning
      ctx.fillStyle = "#b83814";
      ctx.fillRect(x - 1, by + 4, 2, 5);
      ctx.fillRect(x - 1, by + 10, 2, 2);
    } else {
      // Bold crimson "!!" urgent starving alert
      ctx.fillStyle = "#a61212";
      ctx.fillRect(x - 3, by + 4, 2, 5);
      ctx.fillRect(x - 3, by + 10, 2, 2);
      ctx.fillRect(x + 1, by + 4, 2, 5);
      ctx.fillRect(x + 1, by + 10, 2, 2);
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
      const storageKey = resolveSaveStorageKey(this.session?.accountId);
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          schemaVersion: 2,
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
          flirtedToday: this.flirtedToday,
          datedToday: this.datedToday,
          spouseTreatToday: this.spouseTreatToday,
          giftsTodayCount: this.giftsTodayCount,
          rewardedNpcs: this.rewardedNpcs,
          hotSpringUtcDay: this.hotSpringUtcDay,
          kitchenTeaUtcDay: this.kitchenTeaUtcDay,
          animalLastUtcDay: this.animalLastUtcDay,
          farmAnimals: this.farmAnimals,
          feeders: this.feeders,
          cutGrassTiles: this.cutGrassTiles,
          farmGrass: this.farmGrass,
          farmGrassUtcDay: this.farmGrassUtcDay,
          pickupsUtcDay: this.pickupsUtcDay,
          collectedPickups: this.collectedPickups,
          openRanchGates: [...this.openRanchGates],
          checklistDismissed: this.checklistDismissed,
          checklistFlags: this.checklistFlags,
          muted: this.muted,
          sfxVolume: this.sfxVolume,
          musicEnabled: this.musicEnabled,
          musicVolume: this.musicVolume,
          musicPrefVersion: 2,
          touchControlsPrefVersion: 2,
          showTouchControls: this.showTouchControls,
          autoRun: this.autoRun,
        })
      );
      this.hasLocalSave = true;
    } catch {}
  }

  private loadLocalSave(): void {
    try {
      const scopedKey = resolveSaveStorageKey(this.session?.accountId);
      const raw = localStorage.getItem(scopedKey) ?? localStorage.getItem(LEGACY_SAVE_KEY);
      if (!raw) return;
      this.hasLocalSave = true;
      const d = JSON.parse(raw) as Record<string, unknown>;
      if (typeof d.playerName === "string") this.playerName = d.playerName;
      if (d.gender === "male" || d.gender === "female") this.gender = d.gender;
      if (typeof d.outfitIdx === "number") this.outfitIdx = d.outfitIdx;
      if (typeof d.needsCharCreator === "boolean") this.needsCharCreator = d.needsCharCreator;
      if (d.zoneId === "mine") {
        this.zoneId = "forest";
        this.player.tx = 7;
        this.player.ty = 3;
        this.player.dir = "down";
      } else {
        if (typeof d.zoneId === "string") this.zoneId = d.zoneId;
        if (typeof d.ptx === "number") this.player.tx = Math.floor(d.ptx);
        if (typeof d.pty === "number") this.player.ty = Math.floor(d.pty);
        if (d.pdir === "up" || d.pdir === "down" || d.pdir === "left" || d.pdir === "right") this.player.dir = d.pdir;
      }
      if (typeof d.cosmeticShiftMs === "number") this.cosmeticShiftMs = d.cosmeticShiftMs;
      if (typeof d.houseTier === "number") this.houseTier = Math.max(1, Math.min(4, d.houseTier));
      this.syncMaxStaminaFromHouseTier();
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
      if (d.flirtedToday && typeof d.flirtedToday === "object") this.flirtedToday = d.flirtedToday as Record<string, number>;
      if (d.datedToday && typeof d.datedToday === "object") this.datedToday = d.datedToday as Record<string, number>;
      if (d.spouseTreatToday && typeof d.spouseTreatToday === "object") {
        this.spouseTreatToday = d.spouseTreatToday as Record<string, number>;
      }
      if (d.giftsTodayCount && typeof d.giftsTodayCount === "object") {
        const cleanedGifts: Record<string, { day: number; count: number }> = {};
        for (const [k, v] of Object.entries(d.giftsTodayCount as Record<string, unknown>)) {
          if (v && typeof v === "object") {
            const rec = v as { day?: unknown; count?: unknown };
            if (typeof rec.day === "number" && typeof rec.count === "number") {
              cleanedGifts[k] = { day: rec.day, count: rec.count };
            }
          }
        }
        this.giftsTodayCount = cleanedGifts;
      }
      if (d.rewardedNpcs && typeof d.rewardedNpcs === "object") this.rewardedNpcs = d.rewardedNpcs as Record<string, boolean>;
      this.heartsVersion += 1;
      if (typeof d.hotSpringUtcDay === "number") this.hotSpringUtcDay = d.hotSpringUtcDay;
      if (typeof d.kitchenTeaUtcDay === "number") this.kitchenTeaUtcDay = d.kitchenTeaUtcDay;
      if (typeof d.animalLastUtcDay === "number") this.animalLastUtcDay = d.animalLastUtcDay;
      if (d.feeders && typeof d.feeders === "object") this.feeders = normalizeFeederStocks(d.feeders);
      if (d.cutGrassTiles && typeof d.cutGrassTiles === "object") {
        this.cutGrassTiles = d.cutGrassTiles as Record<string, number>;
      }
      if (d.farmGrass && typeof d.farmGrass === "object") {
        this.farmGrass = d.farmGrass as Record<string, boolean>;
      }
      if (typeof d.farmGrassUtcDay === "number") this.farmGrassUtcDay = d.farmGrassUtcDay;
      if (Array.isArray(d.farmAnimals)) {
        const speciesIdx: Record<string, number> = {};
        this.farmAnimals = (d.farmAnimals as FarmAnimal[]).map((rawAnimal) => {
          const norm = normalizeFarmAnimal(rawAnimal);
          const withBrush = { ...norm, brushed: Boolean((rawAnimal as Partial<FarmAnimal>).brushed) };
          const idx = speciesIdx[withBrush.kind] || 0;
          speciesIdx[withBrush.kind] = idx + 1;
          if (!withBrush.zone || withBrush.zone === "farm") {
            return { ...withBrush, ...indoorHabitatForAnimal(withBrush.kind, idx) };
          }
          return withBrush;
        });
      }
      if (typeof d.pickupsUtcDay === "number") this.pickupsUtcDay = d.pickupsUtcDay;
      if (d.collectedPickups && typeof d.collectedPickups === "object") this.collectedPickups = d.collectedPickups as Record<string, boolean>;
      if (Array.isArray(d.openRanchGates)) {
        this.openRanchGates = new Set(d.openRanchGates.filter((k): k is string => typeof k === "string"));
      }
      if (typeof d.checklistDismissed === "boolean") this.checklistDismissed = d.checklistDismissed;
      if (d.checklistFlags && typeof d.checklistFlags === "object") {
        const cf = d.checklistFlags as Record<string, unknown>;
        this.checklistFlags = {
          farmed: Boolean(cf.farmed),
          tendedAnimal: Boolean(cf.tendedAnimal),
          visitedTown: Boolean(cf.visitedTown) || this.zoneId === "town",
          usedGuide: Boolean(cf.usedGuide),
        };
      } else if (this.zoneId === "town") {
        this.checklistFlags.visitedTown = true;
      }
      if (typeof d.muted === "boolean") this.muted = d.muted;
      if (typeof d.sfxVolume === "number" && Number.isFinite(d.sfxVolume)) {
        this.sfxVolume = Math.max(0, Math.min(1, d.sfxVolume));
      }
      if (d.musicPrefVersion === 2 && typeof d.musicEnabled === "boolean") {
        this.musicEnabled = d.musicEnabled;
      }
      if (typeof d.musicVolume === "number" && Number.isFinite(d.musicVolume)) {
        this.musicVolume = Math.max(0, Math.min(1, d.musicVolume));
      }
      if (d.touchControlsPrefVersion === 2 && typeof d.showTouchControls === "boolean") {
        this.showTouchControls = d.showTouchControls;
      }
      if (typeof d.autoRun === "boolean") this.autoRun = d.autoRun;
    } catch {}
  }

  private emit(): void {
    this.snapshotCache = this.buildSnapshot();
    for (const fn of this.listeners) fn();
  }

  private computeInteractHint(curZ: WorldZone | LegacyInteriorZone): string | null {
    return this.resolveInteractTarget(curZ)?.hint ?? null;
  }

  private resolveInteractTarget(
    curZ: WorldZone | LegacyInteriorZone
  ): { hint: string; worldX: number | null; worldY: number | null } | null {
    const { tx, ty, key, cx: wx, cy: wy } = getTargetTile(this.player);
    const heldDef = this.heldItemId && bagCount(this.bag, this.heldItemId) > 0 ? ITEMS[this.heldItemId] : null;
    const objects = (curZ?.objects || []) as WorldObject[];

    // Context-aware held item actions take priority
    if (this.heldItemId && heldDef) {
      if (this.zoneId === "farm" && heldDef.place && this.isFarmTile(tx, ty)) {
        return {
          hint:
            heldDef.place === "compost"
              ? `E: Apply ${heldDef.label} to soil`
              : `E: Place ${heldDef.label} on soil`,
          worldX: wx,
          worldY: ty * TILE,
        };
      }
      if (this.zoneId === "harbor" && this.heldItemId.startsWith("fish-")) {
        const finn = this.findNearbyInteractableNpc();
        if (finn && finn.char.id === "finn") {
          return {
            hint: `E: Sell ${heldDef.label} to ${finn.char.name} (+${heldDef.price + 20} G)`,
            worldX: finn.x,
            worldY: finn.y - 28,
          };
        }
      }
      if (this.heldItemId === "animal-medicine") {
        const nearAnimal = this.farmAnimals.find(
          (a) => a.zone === this.zoneId && Math.hypot(a.x - this.player.x, a.y - this.player.y) < 30
        );
        if (nearAnimal) {
          return {
            hint: `E: Treat ${nearAnimal.name} with ${heldDef.label}`,
            worldX: nearAnimal.x,
            worldY: nearAnimal.y - 22,
          };
        }
      }
    }

    const targetedGate = findTargetedRanchGate(objects, tx, ty);
    if (targetedGate) {
      const label = targetedGate.gateLabel || "Gate";
      return {
        hint: this.isRanchGateOpen(targetedGate) ? `E: Close ${label}` : `E: Open ${label}`,
        worldX: targetedGate.x + (targetedGate.w || 32) / 2,
        worldY: targetedGate.y,
      };
    }

    const nearNpc = this.findNearbyInteractableNpc();
    if (nearNpc) {
      return {
        hint: heldDef ? `E: Gift ${heldDef.label} to ${nearNpc.char.name}` : `E: Talk to ${nearNpc.char.name}`,
        worldX: nearNpc.x,
        worldY: nearNpc.y - 28,
      };
    }

    const nearPickup = objects.find(
      (o) =>
        Boolean(o.pickupItemId) &&
        !o.collected &&
        Math.hypot(o.x + 8 - this.player.x, o.y + 8 - this.player.y) < 28
    );
    if (nearPickup) {
      return {
        hint: `E: Pick up ${nearPickup.pickupLabel || "Item"}`,
        worldX: nearPickup.x + 8,
        worldY: nearPickup.y - 4,
      };
    }

    const nearAnimal = this.farmAnimals.find(
      (a) => a.zone === this.zoneId && Math.hypot(a.x - this.player.x, a.y - this.player.y) < 30
    );
    if (nearAnimal) {
      const stage = getAnimalHungerStage(nearAnimal);
      const daysLeft = daysUntilDeath(nearAnimal);
      const hungerTag =
        stage === "starving"
          ? ` (STARVING · ${daysLeft}d!)`
          : stage === "sick"
          ? ` (Weak · ${daysLeft}d)`
          : stage === "hungry"
          ? ` (Hungry · ${daysLeft}d)`
          : "";
      return {
        hint:
          nearAnimal.produceReady && nearAnimal.kind !== "horse"
            ? `E: Pet & Collect from ${nearAnimal.name}${hungerTag}`
            : `E: Pet ${nearAnimal.name}${hungerTag}`,
        worldX: nearAnimal.x,
        worldY: nearAnimal.y - 22,
      };
    }

    if (this.zoneId === "farm") {
      const plot = this.plots[key];
      if (plot?.crop && plot.crop.stage >= 3) {
        return {
          hint: `E: Harvest ${CROPS[plot.crop.type]?.name || "Crop"}`,
          worldX: wx,
          worldY: ty * TILE - 4,
        };
      }
      if (this.activeTool === "sickle" && this.farmGrass[key]) {
        const ws = weeklyState(this.nowWorldMs());
        const yieldQty = sickleFodderYield(this.tools.sickle || 0);
        return {
          hint: ws.season === 3 ? "Frozen Winter Grass (Buy Fodder in town)" : `E: Cut Grass (+${yieldQty} Fodder)`,
          worldX: wx,
          worldY: ty * TILE - 2,
        };
      }
    }

    for (const o of objects) {
      if (o.feederId) {
        const cx = o.x + (o.w || 24) / 2;
        const cy = o.y + 8;
        if (Math.hypot(cx - wx, cy - wy) < 34 || Math.hypot(cx - this.player.x, cy - this.player.y) < 34) {
          const meta = FEEDER_META[o.feederId];
          const stock = this.feeders[o.feederId] || 0;
          const hungryInPen = this.farmAnimals.filter((a) => penForAnimalKind(a.kind) === o.feederId && !a.fedToday).length;
          const status = hungryInPen > 0 ? `${stock}/${FEEDER_MAX_STOCK} · ${hungryInPen} hungry` : `${stock}/${FEEDER_MAX_STOCK}`;
          const hint =
            this.fodder > 0
              ? `E: Add Fodder to ${meta.label} (${status})`
              : `E: ${meta.label} (${status}) — Cut grass w/ Sickle (3)`;
          return { hint, worldX: cx, worldY: o.y - 6 };
        }
      }
      const cx = o.frame === "well" ? o.x + 15 : o.x + 12;
      const cy = o.frame === "well" ? o.y + 22 : o.y + 12;
      const rad = o.frame === "well" ? 30 : 28;
      if (Math.hypot(cx - wx, cy - wy) < rad) {
        if (o.frame === "shipping-bin") return { hint: "E: Shipping Bin (Closed)", worldX: o.x + 12, worldY: o.y };
        if (o.frame === "well") return { hint: "E: Refill Watering Can", worldX: o.x + 15, worldY: o.y - 2 };
        if (o.frame === "workbench" || o.kind === "workbench") return { hint: "E: Open Workbench", worldX: o.x + 12, worldY: o.y };
        if (o.hotspring) return { hint: "E: Read Hot Spring Sign", worldX: o.x + 12, worldY: o.y };
        if (o.sign) return { hint: "E: Read Signpost", worldX: o.x + 12, worldY: o.y - 4 };
      }
    }

    if (this.zoneId.startsWith("int_")) {
      const iz = this.interiors[this.zoneId];
      for (const f of iz?.furniture || []) {
        const hitTarget = tx >= f.tx && tx < f.tx + (f.w || 1) && ty >= f.ty && ty < f.ty + (f.h || 1);
        const fx = (f.tx + (f.w || 1) / 2) * TILE;
        const fy = (f.ty + (f.h || 1) * 0.5) * TILE;
        if (hitTarget || (f.kind === "feed-trough" && Math.hypot(fx - wx, fy - wy) < 26)) {
          const hintY = f.ty * TILE - 4;
          if (Boolean(f.sleep)) return { hint: "E: Rest in Bed", worldX: fx, worldY: hintY };
          if (f.mirror) return { hint: "E: Change Appearance", worldX: fx, worldY: hintY };
          if (f.kind === "kitchen" && this.zoneId === "int_farmhouse") {
            const todayKey = weeklyState(this.nowWorldMs()).utcDay;
            return {
              hint:
                this.houseTier >= 2
                  ? "E: Open Home Kitchen (Cook & Tea)"
                  : this.kitchenTeaUtcDay === todayKey
                  ? "E: Cottage Tea (Enjoyed today)"
                  : "E: Brew Cottage Tea (+20 STA)",
              worldX: fx,
              worldY: hintY,
            };
          }
          if (f.kind === "tv") {
            return { hint: "E: Watch Weather Forecast", worldX: fx, worldY: hintY };
          }
          if (
            this.zoneId === "int_farmhouse" &&
            (f.kind === "trophy" || f.frame === "trophy" || f.kind === "display-case")
          ) {
            return { hint: "E: Inspect Trophy Alcove", worldX: fx, worldY: hintY };
          }
          if (f.shop) return { hint: `E: Browse ${f.label || "Shop"}`, worldX: fx, worldY: hintY };
          if (f.kind === "feed-trough") {
            const penId = penForInteriorZone(this.zoneId);
            if (penId) {
              const meta = FEEDER_META[penId];
              const stock = this.feeders[penId] || 0;
              const hungryInPen = this.farmAnimals.filter((a) => penForAnimalKind(a.kind) === penId && !a.fedToday).length;
              return {
                hint:
                  this.fodder > 0
                    ? `E: Add Fodder to ${meta.label} (${stock}/${FEEDER_MAX_STOCK}${hungryInPen > 0 ? ` · ${hungryInPen} hungry` : ""})`
                    : `E: ${meta.label} — Need Fodder`,
                worldX: fx,
                worldY: hintY,
              };
            }
          }
          if (f.bookIdx !== undefined || f.read) return { hint: "E: Read Book", worldX: fx, worldY: hintY };
          if (f.ledger) return { hint: "E: Read Town Ledger", worldX: fx, worldY: hintY };
        }
      }
    }

    const doorExit = (curZ.exits || []).find(
      (ex) =>
        (ex.to.startsWith("int_") ||
          (this.zoneId.startsWith("int_") && (ex.y0 === 1 || ex.x0 === curZ.width - 1))) &&
        tx >= ex.x0 &&
        tx <= ex.x1 &&
        ty >= ex.y0 &&
        ty <= ex.y1
    );
    if (doorExit) {
      const exMeta = doorExit as { isBackDoor?: boolean; isSideDoor?: boolean; label?: string };
      let hint: string;
      if (this.zoneId.startsWith("int_") && !doorExit.to.startsWith("int_")) {
        const dest = exMeta.label || (doorExit.x0 === curZ.width - 1 ? "Vineyard" : "Backyard");
        hint = `E: Exit to ${dest}`;
      } else {
        const baseName = this.interiors[doorExit.to]?.name || "Building";
        hint = exMeta.isSideDoor
          ? `E: Enter ${baseName} (Vineyard Door)`
          : exMeta.isBackDoor
          ? `E: Enter ${baseName} (Back Door)`
          : `E: Enter ${baseName}`;
      }
      return {
        hint,
        worldX: ((doorExit.x0 + doorExit.x1 + 1) / 2) * TILE,
        worldY: doorExit.y0 * TILE - 6,
      };
    }

    if (this.isTargetingMineElevator(tx, ty)) {
      return { hint: "E: Use Mine Elevator", worldX: wx, worldY: ty * TILE - 8 };
    }

    if (this.zoneId === "mine" && this.mineLadder && Math.abs(tx - this.mineLadder.tx) <= 1 && Math.abs(ty - this.mineLadder.ty) <= 1) {
      return {
        hint: `E: Descend to Mine B${this.mineFloor + 1}`,
        worldX: this.mineLadder.tx * TILE + 8,
        worldY: this.mineLadder.ty * TILE - 4,
      };
    }

    if (heldDef?.use?.stamina) {
      return { hint: `E: Eat ${heldDef.label} (+${heldDef.use.stamina} STA)`, worldX: null, worldY: null };
    }

    return null;
  }

  private getNpcLocations(ws: ReturnType<typeof weeklyState>): HudSnapshot["npcLocations"] {
    const legacy = getLegacyOptional();
    const chars = legacy?.CHARACTERS || [];
    const min = this.currentCosmeticMinute();
    const rawHour = Math.floor(min / 60) % 24;
    const schedHour = rawHour < 6 ? rawHour + 24 : rawHour;
    const key = `${schedHour}|${ws.weekday}|${this.heartsVersion}|${chars.length}|${Object.keys(this.zones).length}|${Object.keys(this.interiors).length}`;
    if (key === this.npcLocationsCacheKey) {
      return this.npcLocationsCache;
    }

    const list: HudSnapshot["npcLocations"] = chars.map((c) => {
      const slot = legacy?.scheduleSlot ? legacy.scheduleSlot(c, ws.weekday, schedHour) : c.schedule[0];
      const zoneId = slot?.zone || c.home;
      const zoneLabel = this.zones[zoneId]?.name || this.interiors[zoneId]?.name || zoneId;
      const bday = legacyBirthdayToSeasonal(c.birthday[0], c.birthday[1]);
      return {
        id: c.id,
        name: c.name,
        role: c.role,
        zoneId,
        zoneLabel,
        hearts: this.npcHearts(c.id),
        relationship: this.relationships[c.id] || "friend",
        birthdaySeason: bday.season,
        birthdayDay: bday.seasonDay,
        romanceable: Boolean(c.romanceable),
      };
    });
    this.npcLocationsCacheKey = key;
    this.npcLocationsCache = list;
    return list;
  }

  public getCalendarData(): {
    season: number;
    seasonDay: number;
    weekIndex: number;
    year: number;
    rainDays: number[];
    harvestMoonDay: number;
    festivalDay: number;
    villagers: Array<{
      id: string;
      name: string;
      role: string;
      birthdaySeason: number;
      birthdayDay: number;
      hearts: number;
      relationship: "friend" | "dating" | "married";
    }>;
  } {
    const ws = weeklyState(this.nowWorldMs());
    const wx = weeklyWeather(ws.weekIndex);
    const legacy = getLegacyOptional();
    const villagers = (legacy?.CHARACTERS || []).map((c) => {
      const bday = legacyBirthdayToSeasonal(c.birthday[0], c.birthday[1]);
      return {
        id: c.id,
        name: c.name,
        role: c.role,
        birthdaySeason: bday.season,
        birthdayDay: bday.seasonDay,
        hearts: this.npcHearts(c.id),
        relationship: this.relationships[c.id] || "friend",
      };
    });
    return {
      season: ws.season,
      seasonDay: ws.seasonDay,
      weekIndex: ws.weekIndex,
      year: ws.year,
      rainDays: wx.rainDays,
      harvestMoonDay: wx.harvestMoonDay,
      festivalDay: wx.festivalDay,
      villagers,
    };
  }

  private buildSnapshot(): HudSnapshot {
    const nowReal = this.nowWorldMs();
    const ws = weeklyState(nowReal);
    const evt = activeWeeklyEvent(nowReal);
    const min = this.currentCosmeticMinute();
    const hh = String(Math.floor(min / 60) % 24).padStart(2, "0");
    const mm = String(Math.floor(min % 60)).padStart(2, "0");
    const curZ = this.currentZone();
    const isInterior = this.zoneId.startsWith("int_");
    const rainy = isRainActive(nowReal);
    const weather = ws.season === 3 ? (rainy ? "Snowy" : "Crisp") : rainy ? "Rainy" : "Sunny";
    const legacy = getLegacyOptional();
    const todayBirthdays = (legacy?.CHARACTERS || [])
      .filter((c) => isSeasonalBirthday(c.birthday, ws))
      .map((c) => ({ id: c.id, name: c.name, role: c.role }));

    return {
      ready: this.ready,
      loadProgress: this.loadProgress,
      loadLabel: this.loadLabel,
      serverOnline: this.serverOnline,
      hasLocalSave: this.hasLocalSave,
      worldEntered: this.worldEntered,
      zoneId: this.zoneId,
      zoneName: curZ?.name || "Wickstead Hollow",
      isInterior,
      isIndoorPaused: isInterior,
      houseTier: this.houseTier,
      houseName: HOUSE_TIERS[this.houseTier - 1]?.name || "Modest Cabin",
      echoHarvestActive: this.houseTier >= HOUSE_GRAND_ESTATE_TIER,
      seasonIndex: ws.season,
      seasonName: ws.seasonName,
      seasonDay: ws.seasonDay,
      year: ws.year,
      weekdayName: WEEKDAYS[ws.weekday] || "Sun",
      seasonCountdown: formatCountdown(ws.msLeftInSeason),
      inGraceWindow: ws.inGraceWindow,
      weeklyEvent: {
        kind: evt.kind,
        label: evt.label,
        shortLabel: evt.shortLabel,
        description: evt.description,
      },
      todayBirthdays,
      npcLocations: this.getNpcLocations(ws),
      spouseId: this.getMarriedSpouseId(),
      weather,
      cosmeticMin: min,
      timeText: `${hh}:${mm}`,
      isNight: min >= 20 * 60 || min < 5 * 60,
      stamina: this.stamina,
      maxStamina: this.maxStamina,
      wellRested: this.houseTier >= HOUSE_WELL_RESTED_TIER,
      water: this.water,
      waterCap: WATER_CAP[this.tools.water || 0] || 10,
      gold: this.gold,
      hearthAvailable: this.hearthAvailable,
      wood: this.wood,
      stone: this.stone,
      fodder: this.fodder,
      feeders: { ...this.feeders },
      livestockSummary: summarizeLivestockHunger(this.farmAnimals),
      livestockList: this.farmAnimals.map((a) => ({
        id: a.id,
        name: a.name,
        kind: a.kind,
        zone: a.zone,
        affection: a.affection,
        brushed: Boolean(a.brushed),
        fedToday: a.fedToday,
        daysUnfed: a.daysUnfed,
        produceReady: a.produceReady,
      })),
      ridingHorse: this.ridingHorse,
      hasHorse: this.farmAnimals.some((a) => a.kind === "horse"),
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
      sfxVolume: this.sfxVolume,
      musicEnabled: this.musicEnabled,
      musicVolume: this.musicVolume,
      showTouchControls: this.showTouchControls,
      mobileRunning: this.mobileRunning,
      autoRun: this.autoRun,
      journalOpen: this.journalOpen,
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
      checklist: {
        dismissed: this.checklistDismissed,
        steps: [
          { id: "farmed", label: "Till, water, plant, or harvest a crop", done: this.checklistFlags.farmed },
          { id: "tendedAnimal", label: "Tend or feed a barn/coop animal", done: this.checklistFlags.tendedAnimal },
          { id: "visitedTown", label: "Walk east to Brindlewick Town", done: this.checklistFlags.visitedTown },
          { id: "usedGuide", label: "Open the World Map (N) or Calendar (C)", done: this.checklistFlags.usedGuide },
        ],
      },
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
