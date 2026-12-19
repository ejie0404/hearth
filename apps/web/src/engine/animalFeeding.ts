import { LIVESTOCK_CAPS } from "@hearthroot/shared";

export type FeederPenId = "barn" | "coop" | "pigpen" | "ranch";

export type FeederStocks = Record<FeederPenId, number>;

export type AnimalKind = "cow" | "chicken" | "pig" | "horse";

export type AnimalHungerStage = "fed" | "hungry" | "sick" | "starving" | "dead";

export const FEEDER_MAX_STOCK = 12;
export const HUNGER_DAYS_WEAK = 3;
export const HUNGER_DAYS_CRITICAL = 4;
export const HUNGER_DAYS_DEATH = 5;

export const FEEDER_META: Record<FeederPenId, { label: string; buildingName: string; animalsLabel: string }> = {
  barn: { label: "Barn Feed Trough", buildingName: "Livestock Barn", animalsLabel: "cows" },
  coop: { label: "Coop Feed Trough", buildingName: "Chicken Coop", animalsLabel: "hens" },
  pigpen: { label: "Pigsty Feed Trough", buildingName: "Pigsty Barn", animalsLabel: "pigs" },
  ranch: { label: "Stable Hay Manger", buildingName: "Horse Ranch Stable", animalsLabel: "horses" },
};

export interface IndoorHabitatBounds {
  zone: string;
  x: number;
  y: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface FeedableAnimalLike {
  id: string;
  name: string;
  kind: AnimalKind;
  petted: boolean;
  brushed: boolean;
  produceReady: boolean;
  affection: number;
  fedToday: boolean;
  daysUnfed: number;
}

export interface LivestockHungerSummary {
  total: number;
  fedCount: number;
  hungryCount: number;
  sickCount: number;
  starvingCount: number;
  worstStage: AnimalHungerStage;
  hungryByPen: Record<FeederPenId, number>;
}

/** Returns empty starting feeder stock counts for all four indoor animal buildings. */
export function defaultFeederStocks(): FeederStocks {
  return { barn: 0, coop: 0, pigpen: 0, ranch: 0 };
}

/** Maps an animal species to the indoor building feeder that supplies it. */
export function penForAnimalKind(kind: AnimalKind): FeederPenId {
  if (kind === "chicken") return "coop";
  if (kind === "pig") return "pigpen";
  if (kind === "horse") return "ranch";
  return "barn";
}

export interface PenCapacityCheck {
  ok: boolean;
  count: number;
  cap: number;
}

/** Checks whether another animal of `kind` fits inside its building's livestock cap. */
export function canAddAnimalToPen(
  animals: ReadonlyArray<{ kind: string }>,
  kind: AnimalKind,
  caps: Record<FeederPenId, number> = LIVESTOCK_CAPS
): PenCapacityCheck {
  const pen = penForAnimalKind(kind);
  const count = animals.filter((a) => {
    if (a.kind === "cow" || a.kind === "chicken" || a.kind === "pig" || a.kind === "horse") {
      return penForAnimalKind(a.kind) === pen;
    }
    return false;
  }).length;
  const cap = Math.max(0, Math.floor(caps[pen] ?? 0));
  return {
    ok: count < cap,
    count,
    cap,
  };
}

/** Maps a barn/coop/pigsty/stable interior zone ID to its feeder key. */
export function penForInteriorZone(zoneId: string): FeederPenId | null {
  if (zoneId === "int_barn") return "barn";
  if (zoneId === "int_coop") return "coop";
  if (zoneId === "int_pigpen") return "pigpen";
  if (zoneId === "int_stable") return "ranch";
  return null;
}

/**
 * Returns a walkable indoor home habitat inside the species' dedicated building
 * (`int_barn`, `int_coop`, `int_pigpen`, or West/East stalls of `int_stable`).
 */
export function indoorHabitatForAnimal(kind: AnimalKind, index = 0): IndoorHabitatBounds {
  const slot = Math.max(0, Math.floor(index));
  if (kind === "cow") {
    return {
      zone: "int_barn",
      x: 82 + (slot % 4) * 28,
      y: 92 + (Math.floor(slot / 4) % 2) * 34,
      minX: 74,
      maxX: 174,
      minY: 78,
      maxY: 138,
    };
  }
  if (kind === "chicken") {
    return {
      zone: "int_coop",
      x: 92 + (slot % 3) * 24,
      y: 78 + (Math.floor(slot / 3) % 3) * 18,
      minX: 90,
      maxX: 148,
      minY: 72,
      maxY: 132,
    };
  }
  if (kind === "pig") {
    return {
      zone: "int_pigpen",
      x: 68 + (slot % 4) * 26,
      y: 84 + (Math.floor(slot / 4) % 2) * 22,
      minX: 48,
      maxX: 176,
      minY: 72,
      maxY: 120,
    };
  }
  // Alternate horses neatly between the West and East box stalls of the 16x13 Horse Ranch Stable
  const eastStall = slot % 2 === 1;
  return eastStall
    ? {
        zone: "int_stable",
        x: 208,
        y: 78 + (Math.floor(slot / 2) % 2) * 14,
        minX: 194,
        maxX: 222,
        minY: 68,
        maxY: 94,
      }
    : {
        zone: "int_stable",
        x: 48,
        y: 78 + (Math.floor(slot / 2) % 2) * 14,
        minX: 34,
        maxX: 62,
        minY: 68,
        maxY: 94,
      };
}

/** Returns the current hunger/health stage for an animal based on `fedToday` and `daysUnfed`. */
export function getAnimalHungerStage(animal: { fedToday: boolean; daysUnfed: number }): AnimalHungerStage {
  if (animal.daysUnfed >= HUNGER_DAYS_DEATH) return "dead";
  if (animal.fedToday || animal.daysUnfed <= 0) return "fed";
  if (animal.daysUnfed >= HUNGER_DAYS_CRITICAL) return "starving";
  if (animal.daysUnfed >= HUNGER_DAYS_WEAK) return "sick";
  return "hungry";
}

/** Returns how many unfed days remain before an animal passes away (0 if already dead). */
export function daysUntilDeath(animal: { fedToday: boolean; daysUnfed: number }): number {
  const effectiveUnfed = animal.fedToday ? 0 : Math.max(0, animal.daysUnfed);
  return Math.max(0, HUNGER_DAYS_DEATH - effectiveUnfed);
}

/** Ensures legacy saved animals receive valid hunger defaults without endangering starter herds. */
export function normalizeFarmAnimal<T extends { fedToday?: boolean; daysUnfed?: number }>(
  animal: T
): T & { fedToday: boolean; daysUnfed: number } {
  const fedToday = typeof animal.fedToday === "boolean" ? animal.fedToday : false;
  const daysUnfed =
    typeof animal.daysUnfed === "number" && Number.isFinite(animal.daysUnfed)
      ? Math.max(0, Math.min(HUNGER_DAYS_DEATH - 1, Math.floor(animal.daysUnfed)))
      : fedToday
      ? 0
      : 1;
  return {
    ...animal,
    fedToday,
    daysUnfed: fedToday ? 0 : daysUnfed,
  };
}

/** Clamps and fills any missing building keys on restored feeder stock objects, migrating legacy `pasture` to `barn`. */
export function normalizeFeederStocks(raw: unknown): FeederStocks {
  const rec = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const clamp = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(FEEDER_MAX_STOCK, Math.floor(v))) : 0;
  const barnRaw = rec.barn !== undefined ? rec.barn : rec.pasture;
  return {
    barn: clamp(barnRaw),
    coop: clamp(rec.coop),
    pigpen: clamp(rec.pigpen),
    ranch: clamp(rec.ranch),
  };
}

export type DepositFodderResult<T extends FeedableAnimalLike> =
  | { ok: false; reason: "no_fodder" | "feeder_full" }
  | {
      ok: true;
      fodderSpent: 1;
      fedAnimal: T | null;
      feederStock: number;
      remainingHungryInPen: number;
    };

/**
 * Deposits 1 unit of Fodder into a building's feeder.
 * Any hungry animals currently in that building eat immediately (most urgent `daysUnfed` first);
 * once all animals in the building are fed for today, extra deposits stock the trough up to `FEEDER_MAX_STOCK`.
 */
export function depositFodderIntoFeeder<T extends FeedableAnimalLike>(
  penId: FeederPenId,
  feeders: FeederStocks,
  animals: T[],
  availableFodder: number
): DepositFodderResult<T> {
  if (availableFodder <= 0) {
    return { ok: false, reason: "no_fodder" };
  }

  const hungryInPen = animals
    .filter((a) => penForAnimalKind(a.kind) === penId && !a.fedToday)
    .sort((a, b) => b.daysUnfed - a.daysUnfed);

  if (hungryInPen.length > 0) {
    const target = hungryInPen[0]!;
    target.fedToday = true;
    target.daysUnfed = 0;
    return {
      ok: true,
      fodderSpent: 1,
      fedAnimal: target,
      feederStock: feeders[penId],
      remainingHungryInPen: hungryInPen.length - 1,
    };
  }

  if (feeders[penId] >= FEEDER_MAX_STOCK) {
    return { ok: false, reason: "feeder_full" };
  }

  feeders[penId] += 1;
  return {
    ok: true,
    fodderSpent: 1,
    fedAnimal: null,
    feederStock: feeders[penId],
    remainingHungryInPen: 0,
  };
}

export interface AnimalRolloverOutcome<T extends FeedableAnimalLike> {
  survivors: T[];
  diedAnimals: T[];
  feeders: FeederStocks;
  effectiveDays: number;
  graceApplied: boolean;
}

/**
 * Advances livestock feeding, produce generation, hunger progression, and starvation across elapsed UTC days.
 * Multi-day offline gaps receive a 1-day grace buffer so brief absences are forgiving.
 */
export function advanceAnimalDayRollover<T extends FeedableAnimalLike>(
  animals: readonly T[],
  feeders: FeederStocks,
  rawDaysElapsed: number
): AnimalRolloverOutcome<T> {
  const nextFeeders: FeederStocks = normalizeFeederStocks(feeders);
  if (rawDaysElapsed <= 0) {
    return {
      survivors: animals.map((a) => ({ ...a })),
      diedAnimals: [],
      feeders: nextFeeders,
      effectiveDays: 0,
      graceApplied: false,
    };
  }

  const graceApplied = rawDaysElapsed > 1;
  const effectiveDays = rawDaysElapsed === 1 ? 1 : Math.min(14, rawDaysElapsed - 1);

  let current: T[] = animals.map((a) => ({ ...a }));
  const diedAnimals: T[] = [];

  for (let day = 0; day < effectiveDays; day++) {
    const survivorsToday: T[] = [];

    for (const a of current) {
      const wasFedYesterday = a.fedToday;
      a.petted = false;
      a.brushed = false;

      if (wasFedYesterday) {
        a.produceReady = a.kind !== "horse";
        a.affection = Math.min(10, a.affection + 1);
      } else {
        a.produceReady = false;
      }

      a.fedToday = false;
      const pen = penForAnimalKind(a.kind);

      if (nextFeeders[pen] > 0) {
        nextFeeders[pen] -= 1;
        a.fedToday = true;
        a.daysUnfed = 0;
      } else {
        a.daysUnfed += 1;
        if (a.daysUnfed >= HUNGER_DAYS_WEAK) {
          a.affection = Math.max(0, a.affection - 1);
        }
      }

      if (a.daysUnfed >= HUNGER_DAYS_DEATH) {
        diedAnimals.push(a);
      } else {
        survivorsToday.push(a);
      }
    }

    current = survivorsToday;
  }

  return {
    survivors: current,
    diedAnimals,
    feeders: nextFeeders,
    effectiveDays,
    graceApplied,
  };
}

/** Computes herd-wide and per-building hunger counts for HUD pills and feeder badges. */
export function summarizeLivestockHunger(
  animals: ReadonlyArray<{ kind: AnimalKind; fedToday: boolean; daysUnfed: number }>
): LivestockHungerSummary {
  const hungryByPen: Record<FeederPenId, number> = { barn: 0, coop: 0, pigpen: 0, ranch: 0 };
  let fedCount = 0;
  let hungryCount = 0;
  let sickCount = 0;
  let starvingCount = 0;
  let worstStage: AnimalHungerStage = "fed";

  const rank: Record<AnimalHungerStage, number> = {
    fed: 0,
    hungry: 1,
    sick: 2,
    starving: 3,
    dead: 4,
  };

  for (const a of animals) {
    const stage = getAnimalHungerStage(a);
    if (rank[stage] > rank[worstStage]) worstStage = stage;

    if (stage === "fed") {
      fedCount += 1;
    } else {
      hungryCount += 1;
      hungryByPen[penForAnimalKind(a.kind)] += 1;
      if (stage === "sick") sickCount += 1;
      if (stage === "starving") starvingCount += 1;
    }
  }

  return {
    total: animals.length,
    fedCount,
    hungryCount,
    sickCount,
    starvingCount,
    worstStage,
    hungryByPen,
  };
}
