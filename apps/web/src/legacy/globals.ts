export interface LegacyFurniture {
  kind: string;
  type?: string;
  tx: number;
  ty: number;
  w?: number;
  h?: number;
  solid?: boolean;
  color?: string;
  bed?: boolean;
  sleep?: boolean;
  sleepSpot?: boolean;
  mirror?: boolean;
  toolUpgrade?: boolean;
  shop?: string;
  ledger?: boolean;
  bookIdx?: number;
  inspect?: string;
  label?: string;
  read?: { title: string; lines: string[] };
  [k: string]: unknown;
}

export interface LegacyInteriorZone {
  id: string;
  name: string;
  isInterior: true;
  isBasement?: boolean;
  noWindows?: boolean;
  hasBottomDoor?: boolean;
  residents?: string;
  width: number;
  height: number;
  floorStyle: string;
  wallStyle: string;
  mx?: number;
  vx?: number[];
  stone?: unknown[];
  bridges: unknown[];
  fieldBounds: null;
  objects: Array<{ x: number; y: number; sortY: number; [k: string]: unknown }>;
  npcs: Array<Record<string, unknown>>;
  animals: Array<Record<string, unknown>>;
  exits: Array<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    to: string;
    spawnX: number;
    spawnY: number;
    dir: string;
  }>;
  defaultSpawn: { x: number; y: number; dir: string };
  furniture: LegacyFurniture[];
}

export interface LegacyPortraitSpec {
  skin?: string;
  hairStyle?: string;
  hairColor?: string;
  hairShade?: string;
  eyeColor?: string;
  outfitStyle?: string;
  outfitMain?: string;
  outfitAccent?: string;
  accessory?: string;
}

export interface LegacyChatOption {
  label: string;
  playerExpr?: string;
  reply: string;
  expr?: string;
  pts?: number;
}

export interface LegacyChatTopic {
  prompt: string;
  expr?: string;
  options: LegacyChatOption[];
}

export interface LegacyRomanceDateOption {
  label: string;
  playerExpr?: string;
  reply: string;
  expr?: string;
  pts?: number;
}

export interface LegacyRomanceSpec {
  flirt?: string[];
  datePrompt?: string;
  dateOptions?: LegacyRomanceDateOption[];
  confess?: string;
  propose?: string;
  confessLine?: string;
  proposeLine?: string;
  partnerLines?: string[];
}

export interface LegacyRewardGive {
  gold?: number;
  wood?: number;
  stone?: number;
  stamina?: number;
  fodder?: number;
  seeds?: Record<string, number>;
}

export interface LegacyCharacter {
  id: string;
  name: string;
  ageGroup: string;
  gender?: string;
  voicePitch?: number;
  romanceable?: boolean;
  romance?: LegacyRomanceSpec;
  home: string;
  household: string;
  role: string;
  shopMode?: string;
  sheet: string;
  prefix: string;
  recolor?: Record<string, string>;
  portrait?: LegacyPortraitSpec;
  birthday: [number, number];
  hint: string;
  hours?: { open: number; close: number; closedDay?: number };
  loves: string[];
  likes: string[];
  dislikes: string[];
  reward?: {
    at: number;
    text: string;
    give?: LegacyRewardGive;
  };
  schedule: Array<{
    zone: string;
    x: number;
    y: number;
    from: number;
    to: number;
    days?: number[];
    shop?: boolean;
    patrol?: [number, number];
  }>;
  intro: string;
  lines: string[][];
}

export interface LegacyBridge {
  INTERIOR_ZONES: Record<string, LegacyInteriorZone>;
  LIBRARY_BOOKS: Array<{ title: string; author?: string; pages?: string[]; lines?: string[] }>;
  buildInteriorZone: ((spec: Record<string, unknown>) => LegacyInteriorZone) | null;
  drawInteriorBackground:
    | ((ctx: CanvasRenderingContext2D, z: LegacyInteriorZone, now: number, isNight: boolean, tile: number) => void)
    | null;
  drawInteriorFurniture:
    | ((ctx: CanvasRenderingContext2D, f: LegacyFurniture, now: number, isNight: boolean, tile: number) => void)
    | null;
  CHARACTERS: LegacyCharacter[];
  HEART_TIERS: Array<{ min: number; label: string; color?: string; hex?: string; border?: string }>;
  heartTierOf: ((pts: number) => { tier: number; label: string; color?: string; hex?: string; border?: string }) | null;
  // Matches MineralTown2D/characters.js: scheduleSlot(c, weekday, hour)
  scheduleSlot: ((c: LegacyCharacter, weekday: number, hour: number) => LegacyCharacter["schedule"][number] | null) | null;
  heartsOf: ((pts: number) => number) | null;
  giftReaction: ((c: LegacyCharacter, itemId: string) => "love" | "like" | "neutral" | "dislike") | null;
  // Matches MineralTown2D/characters.js: giftPoints(reaction, isBirthday)
  giftPoints: ((reaction: "love" | "like" | "neutral" | "dislike", isBirthday?: boolean) => number) | null;
  getChatTopics: ((c: LegacyCharacter) => LegacyChatTopic[]) | null;
  TALK_PTS: number;
  PTS_PER_HEART: number;
  renderCharacterPortrait:
    | ((canvas: HTMLCanvasElement, charOrSpec: unknown, expression?: string, opts?: Record<string, unknown>) => void)
    | null;
  renderBondBloom: ((canvas: HTMLCanvasElement, hex: string, borderHex?: string, isPartner?: boolean) => void) | null;
  portraitDataURL: ((charOrSpec: unknown, expression?: string) => string) | null;
  farmerPortraitSpec: ((gender: "female" | "male", outfitKeyOrIdx?: string | number) => Record<string, unknown>) | null;
}

export function getLegacy(): LegacyBridge {
  const w = window as unknown as { __HEARTH_LEGACY__?: LegacyBridge };
  if (!w.__HEARTH_LEGACY__) {
    throw new Error("Legacy game scripts did not initialize before React app.");
  }
  return w.__HEARTH_LEGACY__;
}
