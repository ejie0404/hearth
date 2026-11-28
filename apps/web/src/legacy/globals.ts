export interface LegacyFurniture {
  kind: string;
  type?: string;
  tx: number;
  ty: number;
  w?: number;
  h?: number;
  color?: string;
  bed?: boolean;
  sleep?: boolean;
  sleepSpot?: boolean;
  mirror?: boolean;
  toolUpgrade?: boolean;
  label?: string;
  read?: { title: string; lines: string[] };
  [k: string]: unknown;
}

export interface LegacyInteriorZone {
  id: string;
  name: string;
  isInterior: true;
  isBasement?: boolean;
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

export interface LegacyCharacter {
  id: string;
  name: string;
  ageGroup: string;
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
  reward?: { at: number; text: string; give?: Record<string, unknown> };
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
  LIBRARY_BOOKS: Array<{ title: string; author?: string; lines: string[] }>;
  buildInteriorZone: ((spec: Record<string, unknown>) => LegacyInteriorZone) | null;
  drawInteriorBackground:
    | ((ctx: CanvasRenderingContext2D, z: LegacyInteriorZone, now: number, isNight: boolean, tile: number) => void)
    | null;
  drawInteriorFurniture:
    | ((ctx: CanvasRenderingContext2D, f: LegacyFurniture, now: number, isNight: boolean, tile: number) => void)
    | null;
  CHARACTERS: LegacyCharacter[];
  HEART_TIERS: Array<{ min: number; label: string; color?: string }>;
  heartTierOf: ((pts: number) => { tier: number; label: string; color?: string }) | null;
  scheduleSlot: ((c: LegacyCharacter, hour: number, day: number) => LegacyCharacter["schedule"][number] | null) | null;
  heartsOf: ((pts: number) => number) | null;
  giftReaction: ((c: LegacyCharacter, itemId: string) => "love" | "like" | "neutral" | "dislike") | null;
  giftPoints: ((c: LegacyCharacter, itemId: string) => number) | null;
  getChatTopics: ((c: LegacyCharacter, pts: number, seasonIdx: number, weather: string) => Array<Record<string, unknown>>) | null;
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
