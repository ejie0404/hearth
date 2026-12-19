import type {
  BalancesDTO,
  LandLeaseDTO,
  LeaseType,
  LeaseVisibility,
  MarketLevelDTO,
  ReclaimMode,
  WorldClockDTO,
} from "@hearthroot/shared";

const TOKEN_KEY = "hearthroot_jwt_v2";
const WALLET_KEY = "hearthroot_wallet_v2";
const ACCOUNT_KEY = "hearthroot_account_v2";
const FARM_KEY = "hearthroot_farm_v2";
const DISPLAY_NAME_KEY = "hearthroot_display_name_v2";
const DEMO_MODE_KEY = "hearthroot_demo_mode_v2";
const WALLET_KIND_KEY = "hearthroot_wallet_kind_v2";

export interface AuthSession {
  token: string;
  accountId: string;
  walletPubkey: string;
  displayName?: string;
  demoMode?: boolean;
  farmId?: string;
  walletKind?: "phantom" | "solflare" | "backpack" | "injected" | "demo";
}

export function loadStoredSession(): AuthSession | null {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const walletPubkey = localStorage.getItem(WALLET_KEY);
    const accountId = localStorage.getItem(ACCOUNT_KEY) || "";
    const farmId = localStorage.getItem(FARM_KEY) || undefined;
    const displayName = localStorage.getItem(DISPLAY_NAME_KEY) || undefined;
    const demoRaw = localStorage.getItem(DEMO_MODE_KEY);
    const rawWalletKind = localStorage.getItem(WALLET_KIND_KEY);
    const walletKind =
      rawWalletKind === "phantom" ||
      rawWalletKind === "solflare" ||
      rawWalletKind === "backpack" ||
      rawWalletKind === "injected" ||
      rawWalletKind === "demo"
        ? rawWalletKind
        : undefined;
    const demoMode =
      demoRaw === "true" ? true : demoRaw === "false" ? false : walletKind === "demo" ? true : undefined;
    if (!token || !walletPubkey) return null;
    return {
      token,
      accountId,
      walletPubkey,
      ...(farmId ? { farmId } : {}),
      ...(displayName ? { displayName } : {}),
      ...(demoMode !== undefined ? { demoMode } : {}),
      ...(walletKind ? { walletKind } : {}),
    };
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(WALLET_KEY);
      localStorage.removeItem(ACCOUNT_KEY);
      localStorage.removeItem(FARM_KEY);
      localStorage.removeItem(DISPLAY_NAME_KEY);
      localStorage.removeItem(DEMO_MODE_KEY);
      localStorage.removeItem(WALLET_KIND_KEY);
      return;
    }
    localStorage.setItem(TOKEN_KEY, session.token);
    localStorage.setItem(WALLET_KEY, session.walletPubkey);
    localStorage.setItem(ACCOUNT_KEY, session.accountId);
    if (session.farmId) localStorage.setItem(FARM_KEY, session.farmId);
    else localStorage.removeItem(FARM_KEY);
    if (session.displayName) localStorage.setItem(DISPLAY_NAME_KEY, session.displayName);
    else localStorage.removeItem(DISPLAY_NAME_KEY);
    if (typeof session.demoMode === "boolean") localStorage.setItem(DEMO_MODE_KEY, String(session.demoMode));
    else if (session.walletKind === "demo") localStorage.setItem(DEMO_MODE_KEY, "true");
    else localStorage.removeItem(DEMO_MODE_KEY);
    if (session.walletKind) localStorage.setItem(WALLET_KIND_KEY, session.walletKind);
    else localStorage.removeItem(WALLET_KIND_KEY);
  } catch {
    // Ignore storage errors in private browsing
  }
}

async function req<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { message: text };
  }
  if (!res.ok) {
    const errObj = (json || {}) as { error?: string; message?: string };
    throw new Error(errObj.message || errObj.error || `HTTP ${res.status}`);
  }
  return json as T;
}

export interface ServerFarmRecord {
  id: string;
  owner_account_id: string;
  land_nft_mint: string | null;
  biome_id: string;
  tier: number;
  house_tier: number;
  stamina: number;
  max_stamina: number;
  water: number;
  water_cap: number;
  bag_tier?: number;
  tools?: Record<string, number>;
  has_lantern?: boolean;
  mine_deepest_floor?: number;
  season_points?: number;
  rested_utc_day?: number;
  tea_utc_day?: number;
  wood: number;
  stone: number;
  fodder: number;
  lease_id?: string;
  renter_share_bps?: number;
}

export interface ServerAnimalDTO {
  id: string;
  name: string;
  kind: "cow" | "chicken" | "pig" | "horse";
  sheet?: string;
  zone?: string;
  affection: number;
  petted: boolean;
  brushed?: boolean;
  produceReady: boolean;
  fedToday: boolean;
  daysUnfed: number;
}

export interface ServerNpcBondDTO {
  npcId: string;
  heartsPts: number;
  relationship?: "friend" | "dating" | "married";
  talkedToday?: number;
  chattedToday?: number;
  giftedToday?: number;
  rewarded?: boolean;
}

export interface FarmActionPayload {
  action: "brush_animal" | "treat_animal" | (string & {});
  gridX?: number;
  gridY?: number;
  cropId?: string;
  itemId?: string;
  toolId?: string;
  qty?: number;
  floor?: number;
  variant?: "rock" | "dense" | "crystal";
  animalId?: string;
  kind?: "cow" | "chicken" | "pig" | "horse";
  sheet?: string;
  name?: string;
  zone?: string;
  penId?: string;
  pickupKey?: string;
  npcId?: string;
  relationship?: "dating" | "married";
  recipeId?: string;
  tileKey?: string;
  zoneId?: string;
}

export interface MailboxEntryDTO {
  id: string;
  reason: string;
  item_id: string | null;
  qty: number;
  coins_amount: number;
  created_at_utc: string;
}

export interface ServerFarmSnapshot {
  farm: ServerFarmRecord;
  tiles: Array<{
    gridX: number;
    gridY: number;
    tilled: boolean;
    fertile: boolean;
    sprinklerId: string | null;
    lastCropIds: Array<string | null>;
    crop: Record<string, unknown> | null;
    wateredUntilMs: number;
  }>;
  sprinklers: Array<{ tx: number; ty: number; id: string }>;
  inventory: Record<string, number>;
  balances: BalancesDTO;
  mailbox: MailboxEntryDTO[];
  activeLease: LandLeaseDTO | null;
  animals?: ServerAnimalDTO[];
  feeders?: Partial<Record<"barn" | "coop" | "pigpen" | "ranch", number>>;
  pickups?: { utcDay?: number; collected?: string[] | Record<string, boolean> } | string[];
  npcBonds?:
    | Record<
        string,
        {
          hearts?: number;
          points?: number;
          heartsPts?: number;
          relationship?: "friend" | "dating" | "married";
          talkedDay?: number;
          talkedToday?: number;
          giftedDay?: number;
          giftedToday?: number;
          rewarded?: boolean;
        }
      >
    | ServerNpcBondDTO[];
  seasonPoints?: number;
}

export interface BalanceResponse extends BalancesDTO {
  onchain?: {
    cluster: string;
    rpcConnected: boolean;
    solBalance?: number;
    hearthOnchainBase?: string;
  };
}

export interface OwnedLandRecord {
  mint_pubkey: string;
  biome_id: string;
  tier: number;
  owner_wallet: string;
  owner_account_id: string;
  attuned_until_ms?: number;
}

export interface UserOrderDTO {
  id: string;
  itemId: string;
  quality: number;
  qtyTotal: number;
  qtyRemaining: number;
  unitPriceHearth: string;
  status: string;
  createdAtMs: number;
}

export interface VoucherDTO {
  nonce: number;
  recipientPubkey: string;
  amountBaseUnits: string;
  expiryUnix: number;
  refundEligibleAfterUnix: number;
  signerPubkey?: string;
  accountIdHashHex?: string;
  messageHex: string;
  ed25519SignatureHex: string;
  status?: string;
  claimTxSignature?: string | null;
  createdAtUtc?: string;
}

export interface BridgeConfigDTO {
  cluster: string;
  rpcUrl: string;
  hearthMintPubkey: string;
  vaultProgramId: string;
  vaultConfigPubkey: string;
  vaultTokenAccount: string;
}

export interface SeasonSummaryDTO {
  weekIndex: number;
  seasonName: string;
  year: number;
  poolBudgetHearth: string;
  totalPoints: number;
  myPoints: {
    total: number;
    harvest: number;
    mining: number;
    quest: number;
    festival: number;
  };
  pastWeeks: Array<{
    weekIndex: number;
    seasonIndex: number;
    year: number;
    points: number;
    estimatedPayoutBaseUnits: string;
    claimedHearth: string;
  }>;
}

export function buildStreamWsUrl(loc: { protocol: string; host: string } = location): string {
  const proto = loc.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${loc.host}/v1/stream`;
}

export interface StreamHandle {
  close: () => void;
  updateSubscription: (opts: { token?: string; accountId?: string; farmId?: string }) => void;
}

export const api = {
  getWorldClock(): Promise<WorldClockDTO> {
    return req<WorldClockDTO>("/v1/world/clock");
  },

  getBridgeConfig(): Promise<BridgeConfigDTO> {
    return req<BridgeConfigDTO>("/v1/bridge/config");
  },

  requestSiwsChallenge(walletPubkey: string): Promise<{
    nonce: string;
    message: string;
    issuedAtIso: string;
  }> {
    return req("/v1/auth/challenge", {
      method: "POST",
      body: JSON.stringify({ walletPubkey }),
    });
  },

  verifySiws(body: {
    walletPubkey: string;
    nonce: string;
    signature: string;
    displayName?: string;
  }): Promise<{
    token: string;
    account: { id: string; walletPubkey: string; displayName: string };
    balances: BalancesDTO;
  }> {
    return req("/v1/auth/verify", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  loginDemo(label?: string): Promise<{
    token: string;
    demoMode: boolean;
    account: { id: string; walletPubkey: string; displayName: string };
    balances: BalancesDTO;
  }> {
    return req("/v1/auth/demo", {
      method: "POST",
      body: JSON.stringify({ label: label || "farmer" }),
    });
  },

  listFarms(token: string): Promise<{
    owned: ServerFarmRecord[];
    rented: ServerFarmRecord[];
    landNfts: OwnedLandRecord[];
  }> {
    return req("/v1/farms", {}, token);
  },

  getFarm(token: string, farmId: string): Promise<ServerFarmSnapshot> {
    return req(`/v1/farms/${encodeURIComponent(farmId)}`, {}, token);
  },

  farmAction(
    token: string,
    farmId: string,
    body: FarmActionPayload
  ): Promise<Record<string, unknown>> {
    return req(
      `/v1/farms/${encodeURIComponent(farmId)}/actions`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
      token
    );
  },

  claimMailbox(token: string): Promise<{
    claimedCount: number;
    claimedItems: number;
    claimedCoins: number;
    inventory: Record<string, number>;
    balances: BalancesDTO;
  }> {
    return req("/v1/mailbox/claim", { method: "POST", body: JSON.stringify({}) }, token);
  },

  upgradeLandTier(token: string, mintPubkey: string): Promise<Record<string, unknown>> {
    return req(`/v1/lands/${encodeURIComponent(mintPubkey)}/upgrade`, { method: "POST", body: JSON.stringify({}) }, token);
  },

  attuneLand(token: string, mintPubkey: string, weeks = 1): Promise<Record<string, unknown>> {
    return req(`/v1/lands/${encodeURIComponent(mintPubkey)}/attune`, { method: "POST", body: JSON.stringify({ weeks }) }, token);
  },

  getBalances(token: string): Promise<BalanceResponse> {
    return req("/v1/ledger/balances", {}, token);
  },

  getSeasonSummary(token: string): Promise<SeasonSummaryDTO> {
    return req("/v1/seasons/current", {}, token);
  },

  claimSeasonReward(token: string, weekIndex: number): Promise<{ claimed: boolean; payoutBaseUnits: string; balances: BalancesDTO }> {
    return req(`/v1/seasons/${encodeURIComponent(String(weekIndex))}/claim`, { method: "POST", body: JSON.stringify({}) }, token);
  },

  getOrderbook(itemId?: string): Promise<{ levels: MarketLevelDTO[] }> {
    const qs = itemId ? `?itemId=${encodeURIComponent(itemId)}` : "";
    return req(`/v1/market/orderbook${qs}`);
  },

  getMyMarketOrders(token: string): Promise<{ orders: UserOrderDTO[] }> {
    return req("/v1/market/my-orders", {}, token);
  },

  placeSellOrder(
    token: string,
    body: { itemId: string; qty: number; unitPriceHearth: string; quality?: number }
  ): Promise<Record<string, unknown>> {
    return req("/v1/market/orders", { method: "POST", body: JSON.stringify(body) }, token);
  },

  buyMarketItem(
    token: string,
    body: { itemId: string; qty: number; maxUnitPriceHearth: string }
  ): Promise<{
    boughtQty: number;
    totalGrossHearth: string;
    totalFeeHearth: string;
    balances?: BalancesDTO;
  }> {
    return req("/v1/market/buy", { method: "POST", body: JSON.stringify(body) }, token);
  },

  cancelSellOrder(token: string, orderId: string): Promise<{ cancelled: boolean; returnedQty: number }> {
    return req(`/v1/market/orders/${encodeURIComponent(orderId)}`, { method: "DELETE" }, token);
  },

  getPublicRentals(): Promise<{ leases: LandLeaseDTO[] }> {
    return req("/v1/rentals/public");
  },

  getManagerDashboard(token: string): Promise<{
    ownedLands: OwnedLandRecord[];
    leases: LandLeaseDTO[];
  }> {
    return req("/v1/rentals/manager-dashboard", {}, token);
  },

  createLease(
    token: string,
    mintPubkey: string,
    body: {
      visibility: LeaseVisibility;
      leaseType: LeaseType;
      renterShareBps: number;
      fixedRentHearth?: string;
      durationHours?: number | null;
      minRenterActivityPct?: number;
      afkThresholdHours?: number;
      invitedWalletOrAccount?: string;
    }
  ): Promise<LandLeaseDTO> {
    return req(`/v1/lands/${encodeURIComponent(mintPubkey)}/leases`, { method: "POST", body: JSON.stringify(body) }, token);
  },

  acceptLease(token: string, leaseIdOrInviteCode: string): Promise<LandLeaseDTO> {
    return req(`/v1/rentals/leases/${encodeURIComponent(leaseIdOrInviteCode)}/accept`, { method: "POST", body: JSON.stringify({}) }, token);
  },

  reclaimLease(
    token: string,
    leaseId: string,
    mode: ReclaimMode
  ): Promise<{
    status?: string;
    cooldownHours?: number;
    escrowReport?: Record<string, unknown>;
    windDownEndsMs?: number;
  }> {
    return req(`/v1/rentals/leases/${encodeURIComponent(leaseId)}/reclaim`, { method: "POST", body: JSON.stringify({ mode }) }, token);
  },

  listVouchers(token: string): Promise<{ vouchers: VoucherDTO[] }> {
    return req("/v1/bridge/vouchers", {}, token);
  },

  issueWithdrawVoucher(
    token: string,
    amountBaseUnits: string,
    recipientPubkey?: string
  ): Promise<VoucherDTO> {
    return req(
      "/v1/bridge/withdraw-voucher",
      {
        method: "POST",
        body: JSON.stringify({ amountBaseUnits, recipientPubkey }),
      },
      token
    );
  },

  refundExpiredVoucher(token: string, nonce: number): Promise<Record<string, unknown>> {
    return req(`/v1/bridge/vouchers/${encodeURIComponent(String(nonce))}/refund`, { method: "POST", body: JSON.stringify({}) }, token);
  },

  connectStream(
    onEvent: (evt: Record<string, unknown>) => void,
    initialOpts: { token?: string; accountId?: string; farmId?: string } = {}
  ): StreamHandle {
    let closed = false;
    let retryMs = 1500;
    let ws: WebSocket | null = null;
    let timer: number | null = null;
    let subOpts = { ...initialOpts };

    const sendSubs = (sock: WebSocket) => {
      if (sock.readyState !== WebSocket.OPEN) return;
      if (subOpts.token) {
        sock.send(JSON.stringify({ op: "auth", token: subOpts.token }));
      }
      sock.send(JSON.stringify({ op: "subscribe", channel: "market:global" }));
      sock.send(JSON.stringify({ op: "subscribe", channel: "world:clock" }));
      if (subOpts.accountId) {
        sock.send(JSON.stringify({ op: "subscribe", channel: `account:${subOpts.accountId}` }));
      }
      if (subOpts.farmId) {
        sock.send(JSON.stringify({ op: "subscribe", channel: `farm:${subOpts.farmId}` }));
      }
    };

    const connect = () => {
      if (closed || typeof WebSocket === "undefined") return;
      try {
        const sock = new WebSocket(buildStreamWsUrl());
        ws = sock;
        sock.addEventListener("open", () => {
          retryMs = 1500;
          sendSubs(sock);
        });
        sock.addEventListener("message", (msg) => {
          try {
            const parsed = JSON.parse(String(msg.data)) as Record<string, unknown>;
            if (parsed.channel) onEvent(parsed);
          } catch {}
        });
        sock.addEventListener("close", () => {
          if (closed) return;
          timer = window.setTimeout(() => {
            retryMs = Math.min(20_000, Math.round(retryMs * 1.6));
            connect();
          }, retryMs);
        });
      } catch {}
    };

    connect();

    return {
      close: () => {
        closed = true;
        if (timer !== null) window.clearTimeout(timer);
        ws?.close();
      },
      updateSubscription: (nextOpts) => {
        subOpts = { ...nextOpts };
        if (ws && ws.readyState === WebSocket.OPEN) {
          sendSubs(ws);
        }
      },
    };
  },
};
