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

export interface AuthSession {
  token: string;
  accountId: string;
  walletPubkey: string;
  displayName?: string;
  demoMode?: boolean;
  farmId?: string;
}

export function loadStoredSession(): AuthSession | null {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const walletPubkey = localStorage.getItem(WALLET_KEY);
    const accountId = localStorage.getItem(ACCOUNT_KEY) || "";
    const farmId = localStorage.getItem(FARM_KEY) || undefined;
    if (!token || !walletPubkey) return null;
    return { token, accountId, walletPubkey, farmId };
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
      return;
    }
    localStorage.setItem(TOKEN_KEY, session.token);
    localStorage.setItem(WALLET_KEY, session.walletPubkey);
    localStorage.setItem(ACCOUNT_KEY, session.accountId);
    if (session.farmId) localStorage.setItem(FARM_KEY, session.farmId);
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
  wood: number;
  stone: number;
  fodder: number;
}

export interface ServerFarmSnapshot {
  farm: ServerFarmRecord;
  tiles: Array<Record<string, unknown>>;
  sprinklers: Array<{ tx: number; ty: number; tier: number }>;
  inventory: Array<{ item_id: string; qty: number }>;
  balances: BalancesDTO;
  activeLease: LandLeaseDTO | null;
}

export interface BalanceResponse extends BalancesDTO {
  onchain?: {
    cluster: string;
    rpcConnected: boolean;
    solLamports?: number;
    hearthBaseUnits?: string;
  };
}

export interface OwnedLandRecord {
  mint_pubkey: string;
  biome_id: string;
  tier: number;
  owner_wallet: string;
  owner_account_id: string;
}

export const api = {
  getWorldClock(): Promise<WorldClockDTO> {
    return req<WorldClockDTO>("/v1/world/clock");
  },

  requestSiwsChallenge(walletPubkey: string): Promise<{
    nonce: string;
    message: string;
    expiresAtMs: number;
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
    rented: Array<ServerFarmRecord & { lease_id?: string }>;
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
    body: {
      action: string;
      gridX?: number;
      gridY?: number;
      cropId?: string;
      itemId?: string;
      qty?: number;
      floor?: number;
    }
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

  getBalances(token: string): Promise<BalanceResponse> {
    return req("/v1/ledger/balances", {}, token);
  },

  getOrderbook(itemId?: string): Promise<{ levels: MarketLevelDTO[] }> {
    const qs = itemId ? `?itemId=${encodeURIComponent(itemId)}` : "";
    return req(`/v1/market/orderbook${qs}`);
  },

  placeSellOrder(
    token: string,
    body: { itemId: string; qty: number; unitPriceHearth: string; quality?: number }
  ): Promise<Record<string, unknown>> {
    return req(
      "/v1/market/orders",
      { method: "POST", body: JSON.stringify(body) },
      token
    );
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
    return req(
      "/v1/market/buy",
      { method: "POST", body: JSON.stringify(body) },
      token
    );
  },

  cancelSellOrder(token: string, orderId: string): Promise<{ ok: boolean }> {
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
    return req(
      `/v1/lands/${encodeURIComponent(mintPubkey)}/leases`,
      { method: "POST", body: JSON.stringify(body) },
      token
    );
  },

  acceptLease(token: string, leaseIdOrInviteCode: string): Promise<LandLeaseDTO> {
    return req(
      `/v1/rentals/leases/${encodeURIComponent(leaseIdOrInviteCode)}/accept`,
      { method: "POST", body: JSON.stringify({}) },
      token
    );
  },

  reclaimLease(
    token: string,
    leaseId: string,
    mode: ReclaimMode
  ): Promise<{
    status?: string;
    cooldownHours?: number;
    escrowReport?: Record<string, unknown>;
    windDownEndsUtc?: string;
  }> {
    return req(
      `/v1/rentals/leases/${encodeURIComponent(leaseId)}/reclaim`,
      { method: "POST", body: JSON.stringify({ mode }) },
      token
    );
  },

  issueWithdrawVoucher(
    token: string,
    amountBaseUnits: string,
    recipientPubkey?: string
  ): Promise<{
    nonce: number;
    recipientPubkey: string;
    amountBaseUnits: string;
    expiryUnix: number;
    refundEligibleAfterUnix: number;
    signerPubkey: string;
    accountIdHashHex: string;
    messageHex: string;
    ed25519SignatureHex: string;
  }> {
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
    return req(
      `/v1/bridge/vouchers/${encodeURIComponent(String(nonce))}/refund`,
      { method: "POST", body: JSON.stringify({}) },
      token
    );
  },

  connectStream(onEvent: (evt: Record<string, unknown>) => void): WebSocket | null {
    try {
      const proto = location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${proto}//${location.host}/v1/stream`);
      ws.addEventListener("message", (msg) => {
        try {
          onEvent(JSON.parse(String(msg.data)) as Record<string, unknown>);
        } catch {
          // Ignore malformed ping frames
        }
      });
      return ws;
    } catch {
      return null;
    }
  },
};
