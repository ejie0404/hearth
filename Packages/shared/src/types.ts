export type LeaseVisibility = "direct_p2p" | "public";
export type LeaseType = "profit_share" | "fixed_rent";
export type LeaseStatus =
  | "open"
  | "active"
  | "recalling"
  | "completed"
  | "terminated_afk"
  | "terminated_early"
  | "cancelled";

export type ReclaimMode = "afk_instant" | "wind_down" | "force_instant";

export interface WorldClockDTO {
  serverNowUtcMs: number;
  worldEpochUtcMs: number;
  weekIndex: number;
  season: number;
  seasonName: string;
  year: number;
  seasonDay: number;
  msLeftInSeason: number;
  inGraceWindow: boolean;
  graceEndsMs: number;
  cosmeticMinute: number;
  weather: {
    rainDays: number[];
    rainActive: boolean;
    harvestMoonDay: number;
    festivalDay: number;
  };
}

export interface BalancesDTO {
  coins: number;
  hearthAvailable: string;
  hearthLocked: string;
}

export interface MarketLevelDTO {
  itemId: string;
  quality: number;
  unitPriceHearth: string;
  totalQty: number;
  orderCount: number;
}

export interface LandLeaseDTO {
  id: string;
  farmId: string;
  landNftMint: string;
  biomeId: string;
  tier: number;
  ownerAccountId: string;
  ownerWallet: string;
  renterAccountId: string | null;
  renterWallet: string | null;
  visibility: LeaseVisibility;
  inviteCode: string | null;
  leaseType: LeaseType;
  renterShareBps: number;
  fixedRentHearth: string;
  rentEscrowRemainingHearth: string;
  durationHours: number | null;
  minRenterActivityPct: number;
  afkThresholdHours: number;
  lastRenterActionUtc: string | null;
  windDownEndsUtc: string | null;
  status: LeaseStatus;
  startsAtUtc: string | null;
  endsAtUtc: string | null;
  ownerCompletedLeases?: number;
  ownerEarlyRecalls?: number;
  renterActivity7dPct?: number;
}
