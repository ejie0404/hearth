import { useEffect, useState } from "react";
import { ITEMS, SEASON_NAMES, type LandLeaseDTO, type LeaseType, type MarketLevelDTO } from "@hearthroot/shared";
import { ENTRY_CONFIG, WALLET_INSTALL_META } from "../../config/entryConfig.js";

const REFERENCE_PRICES_HEARTH: Record<string, number> = {
  diamond: 25,
  "sprinkler-gold": 60,
  "sprinkler-silver": 20,
  "sprinkler-bronze": 8,
  "bar-platinum": 18,
  "bar-gold": 10,
  "bar-silver": 5,
  "bar-bronze": 2.5,
  pumpkin: 4,
  melon: 3.5,
  turnip: 1,
};

function defaultSellPriceHearth(itemId: string): string {
  if (REFERENCE_PRICES_HEARTH[itemId] !== undefined) {
    return String(REFERENCE_PRICES_HEARTH[itemId]);
  }
  const goldPrice = ITEMS[itemId]?.price ?? 50;
  const suggested = Math.min(18, Math.max(0.5, Math.round((goldPrice / 40) * 2) / 2));
  return String(suggested);
}
import { gameRuntime, type HudSnapshot } from "../../engine/gameRuntime.js";
import {
  api,
  type BridgeConfigDTO,
  type OwnedLandRecord,
  type SeasonSummaryDTO,
  type UserOrderDTO,
  type VoucherDTO,
} from "../../net/apiClient.js";
import {
  detectWallets,
  shortWallet,
  signInWithWallet,
  submitOnchainVaultClaim,
  submitOnchainVaultDeposit,
  type WalletKind,
} from "../../solana/walletClient.js";
import { WalletIcon } from "../WalletIcon.js";

function toHearthUi(baseUnits: string): string {
  const n = Number(baseUnits || "0") / 1_000_000;
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
}

function toBaseUnits(uiAmount: string): string {
  const n = Math.max(0, Number(uiAmount || "0"));
  return String(Math.round(n * 1_000_000));
}

export function MarketModal({ snap }: { snap: HudSnapshot }) {
  const [levels, setLevels] = useState<MarketLevelDTO[]>([]);
  const [myOrders, setMyOrders] = useState<UserOrderDTO[]>([]);
  const [sellItem, setSellItem] = useState("");
  const [sellQty, setSellQty] = useState("1");
  const [sellPriceHearth, setSellPriceHearth] = useState(() => defaultSellPriceHearth("diamond"));
  const [buyQtys, setBuyQtys] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const ownedSellables = (() => {
    const totals = new Map<string, number>();
    for (const s of snap.bagSlots) {
      if (!s.id || s.qty <= 0 || s.id.startsWith("seed:") || !ITEMS[s.id]) continue;
      totals.set(s.id, (totals.get(s.id) || 0) + s.qty);
    }
    return Array.from(totals.entries()).map(([id, qty]) => ({ id, qty }));
  })();

  const activeSellId =
    sellItem && ownedSellables.some((s) => s.id === sellItem)
      ? sellItem
      : ownedSellables[0]?.id || "diamond";

  const loadBook = async () => {
    setLoading(true);
    try {
      const res = await api.getOrderbook();
      setLevels(res.levels || []);
      if (snap.session) {
        const mine = await api.getMyMarketOrders(snap.session.token);
        setMyOrders(mine.orders || []);
      } else {
        setMyOrders([]);
      }
    } catch (e) {
      setStatus((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (snap.activeModal === "market") {
      void loadBook();
      if (!sellItem && ownedSellables[0]) setSellItem(ownedSellables[0].id);
    }
  }, [snap.activeModal, snap.session?.token]);

  useEffect(() => {
    setSellPriceHearth(defaultSellPriceHearth(activeSellId));
  }, [activeSellId]);

  if (snap.activeModal !== "market") return null;

  const handleBuy = async (lvl: MarketLevelDTO, rowKey: string) => {
    if (!snap.session) {
      setStatus("Connect your Solana Wallet or Devnet Demo Wallet first to trade!");
      return;
    }
    const qty = Math.max(1, Math.min(lvl.totalQty, Math.floor(Number(buyQtys[rowKey] || "1"))));
    setStatus(null);
    try {
      const res = await api.buyMarketItem(snap.session.token, {
        itemId: lvl.itemId,
        qty,
        maxUnitPriceHearth: lvl.unitPriceHearth,
      });
      setStatus(
        `Bought ${res.boughtQty}x ${ITEMS[lvl.itemId]?.label || lvl.itemId}! Fee: ${toHearthUi(res.totalFeeHearth)} HEARTH (2% Pool / 1% Burn / 1% Treasury).`
      );
      void loadBook();
      void gameRuntime.syncFromServer();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  const handleSell = async () => {
    if (!snap.session) {
      setStatus("Connect your Wallet or Devnet Demo Wallet first to post a sell listing!");
      return;
    }
    setStatus(null);
    try {
      await api.placeSellOrder(snap.session.token, {
        itemId: activeSellId,
        qty: Math.max(1, Math.floor(Number(sellQty || "1"))),
        unitPriceHearth: toBaseUnits(sellPriceHearth),
      });
      setStatus(`Listed ${sellQty}x ${ITEMS[activeSellId]?.label || activeSellId} anonymously into FIFO book!`);
      void loadBook();
      void gameRuntime.syncFromServer();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    if (!snap.session) return;
    setStatus(null);
    try {
      const res = await api.cancelSellOrder(snap.session.token, orderId);
      setStatus(`Cancelled sell order — returned ${res.returnedQty} item(s) to your inventory.`);
      void loadBook();
      void gameRuntime.syncFromServer();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>🏪 Anonymous FIFO P2P Marketplace</span>
          <button className="close-btn" aria-label="Close" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <div style={{ fontSize: 12.5, color: "#5c4028" }}>
            Orders match strictly by lowest price then FIFO arrival with hidden trader identities (wash-trade proof) and a <b>4% fee</b> (2% weekly season reward pool, 1% burned, 1% treasury).
          </div>

          {!snap.session && (
            <div className="guest-gate-banner">
              <div>
                <strong>🌱 Guest Mode — Read-Only Preview</strong>
                <div className="guest-gate-sub">
                  Connect a Solana wallet (Phantom, Solflare, or Backpack) to buy, sell, and earn weekly $HEARTH.
                </div>
              </div>
              <button className="hud-btn primary" onClick={() => gameRuntime.setModal("wallet")}>
                🔗 Connect Solana Wallet
              </button>
            </div>
          )}

          {status && <div className="toast-pill">{status}</div>}

          <div className="item-card" style={{ background: "#fff7e2" }}>
            <strong>Post Anonymous Sell Listing</strong>
            <div style={{ display: "grid", gridTemplateColumns: "2fr 0.8fr 1.1fr auto", gap: 8, alignItems: "center" }}>
              <select className="field-select" value={activeSellId} onChange={(e) => setSellItem(e.target.value)}>
                {ownedSellables.length > 0 ? (
                  ownedSellables.map((s) => (
                    <option key={s.id} value={s.id}>
                      {ITEMS[s.id]?.label || s.id} (Owned: {s.qty})
                    </option>
                  ))
                ) : (
                  <option value="diamond">No tradeable items in bag</option>
                )}
              </select>
              <input
                className="field-input"
                type="number"
                min={1}
                value={sellQty}
                onChange={(e) => setSellQty(e.target.value)}
                placeholder="Qty"
              />
              <input
                className="field-input"
                type="number"
                min={0.5}
                step="0.5"
                value={sellPriceHearth}
                onChange={(e) => setSellPriceHearth(e.target.value)}
                placeholder="$HEARTH"
              />
              <button className="hud-btn primary" disabled={ownedSellables.length === 0} onClick={() => void handleSell()}>
                List FIFO
              </button>
            </div>
          </div>

          {myOrders.length > 0 && (
            <div>
              <strong>My Open Sell Orders ({myOrders.length})</strong>
              <div className="card-grid" style={{ marginTop: 6 }}>
                {myOrders.map((o) => (
                  <div key={o.id} className="item-card">
                    <div>
                      <strong>
                        {ITEMS[o.itemId]?.label || o.itemId} ({o.qtyRemaining}/{o.qtyTotal})
                      </strong>
                      <div style={{ fontSize: 12, color: "#2f7537", fontWeight: 800 }}>
                        {toHearthUi(o.unitPriceHearth)} $HEARTH each
                      </div>
                    </div>
                    <button className="hud-btn" onClick={() => void handleCancelOrder(o.id)}>
                      Cancel &amp; Return
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <strong>Live Orderbook ({levels.length} price levels)</strong>
            <button className="hud-btn" onClick={() => void loadBook()}>
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {levels.length === 0 ? (
            <div className="item-card">No open ask levels yet. Connect with Devnet Demo Wallet and list an item to test FIFO matching!</div>
          ) : (
            <div className="card-grid">
              {levels.map((l, idx) => {
                const rowKey = `${l.itemId}-${l.unitPriceHearth}-${idx}`;
                return (
                  <div key={rowKey} className="item-card">
                    <div>
                      <strong>{ITEMS[l.itemId]?.label || l.itemId}</strong>
                      <div style={{ fontSize: 12, color: "#2f7537", fontWeight: 800 }}>
                        {toHearthUi(l.unitPriceHearth)} $HEARTH
                      </div>
                      <div style={{ fontSize: 11.5, color: "#6a4e39" }}>
                        Qty Available: {l.totalQty} ({l.orderCount} anonymous ask{l.orderCount > 1 ? "s" : ""})
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <input
                        className="field-input"
                        type="number"
                        min={1}
                        max={l.totalQty}
                        style={{ width: 64 }}
                        value={buyQtys[rowKey] || "1"}
                        onChange={(e) => setBuyQtys((prev) => ({ ...prev, [rowKey]: e.target.value }))}
                      />
                      <button className="hud-btn primary" style={{ flex: 1 }} onClick={() => void handleBuy(l, rowKey)}>
                        Buy FIFO
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function RentalsModal({ snap }: { snap: HudSnapshot }) {
  const [tab, setTab] = useState<"public" | "p2p" | "manager">("public");
  const [publicLeases, setPublicLeases] = useState<LandLeaseDTO[]>([]);
  const [myLeases, setMyLeases] = useState<LandLeaseDTO[]>([]);
  const [ownedLands, setOwnedLands] = useState<OwnedLandRecord[]>([]);
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [selectedMint, setSelectedMint] = useState("");
  const [visibility, setVisibility] = useState<"public" | "direct_p2p">("direct_p2p");
  const [leaseType, setLeaseType] = useState<LeaseType>("profit_share");
  const [renterPct, setRenterPct] = useState("40");
  const [fixedRentHearth, setFixedRentHearth] = useState("50");
  const [durationHours, setDurationHours] = useState("168");
  const [status, setStatus] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const pub = await api.getPublicRentals();
      setPublicLeases(pub.leases || []);
      if (snap.session) {
        const dash = await api.getManagerDashboard(snap.session.token);
        setMyLeases(dash.leases || []);
        setOwnedLands(dash.ownedLands || []);
        if (!selectedMint && dash.ownedLands?.[0]) {
          setSelectedMint(dash.ownedLands[0].mint_pubkey);
        }
      }
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  useEffect(() => {
    if (snap.activeModal === "rentals") void loadAll();
  }, [snap.activeModal, snap.session?.token]);

  if (snap.activeModal !== "rentals") return null;

  const createListing = async () => {
    if (!snap.session || !selectedMint) {
      setStatus("Connect your Solana Wallet (or Demo Wallet) with a Land NFT first.");
      return;
    }
    setStatus(null);
    try {
      const bps = Math.max(0, Math.min(10000, Math.round(Number(renterPct || "0") * 100)));
      const dur = leaseType === "fixed_rent" ? Math.max(24, Math.floor(Number(durationHours || "168"))) : null;
      const lease = await api.createLease(snap.session.token, selectedMint, {
        visibility,
        leaseType,
        renterShareBps: bps,
        fixedRentHearth: leaseType === "fixed_rent" ? toBaseUnits(fixedRentHearth) : "0",
        durationHours: dur,
        afkThresholdHours: 24,
      });
      setStatus(
        lease.inviteCode
          ? `Created Private Manager-Scholar Contract! Share Invite Code: ${lease.inviteCode}`
          : "Published Land NFT onto the Public Rental Board!"
      );
      void loadAll();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  const acceptLease = async (idOrCode: string) => {
    if (!snap.session) {
      setStatus("Connect your Wallet or Devnet Demo Wallet first to accept a lease!");
      return;
    }
    setStatus(null);
    try {
      await api.acceptLease(snap.session.token, idOrCode.trim());
      setStatus("Rental contract activated! Switch to this estate via the HUD selector or Manager Dashboard.");
      void loadAll();
      void gameRuntime.syncFromServer();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  const reclaim = async (leaseId: string, mode: "afk_instant" | "wind_down" | "force_instant") => {
    if (!snap.session) return;
    setStatus(null);
    try {
      const res = await api.reclaimLease(snap.session.token, leaseId, mode);
      setStatus(
        `Reclaim (${mode}) completed! ${
          res.escrowReport ? "Zero-Theft Escrow returned sprinklers & seed value to Scholar's Mailbox." : ""
        }`
      );
      void loadAll();
      void gameRuntime.syncFromServer();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  const handleUpgradeLand = async (mint: string) => {
    if (!snap.session) return;
    setStatus(null);
    try {
      const res = await api.upgradeLandTier(snap.session.token, mint);
      setStatus(`Upgraded Land NFT to Tier ${String(res.tier)} (70% Burn / 30% Reward Pool)!`);
      void loadAll();
      void gameRuntime.syncFromServer();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  const handleAttuneLand = async (mint: string) => {
    if (!snap.session) return;
    setStatus(null);
    try {
      await api.attuneLand(snap.session.token, mint, 1);
      setStatus("Attuned Land NFT Soil for +1 Week (50% Burn / 50% Reward Pool)!");
      void loadAll();
      void gameRuntime.syncFromServer();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>🌾 Land NFTs, Dual Rentals &amp; Escrow Mailbox</span>
          <button className="close-btn" aria-label="Close" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <div className="tab-row">
            <button className={`tab-btn ${tab === "public" ? "active" : ""}`} onClick={() => setTab("public")}>
              Public Rental Board
            </button>
            <button className={`tab-btn ${tab === "p2p" ? "active" : ""}`} onClick={() => setTab("p2p")}>
              Direct P2P &amp; Create
            </button>
            <button className={`tab-btn ${tab === "manager" ? "active" : ""}`} onClick={() => setTab("manager")}>
              My Lands &amp; Contracts ({myLeases.length})
            </button>
          </div>

          {!snap.session && (
            <div className="guest-gate-banner">
              <div>
                <strong>🌱 Guest Mode — Browsing Public Rentals</strong>
                <div className="guest-gate-sub">
                  Connect a Solana wallet to rent Land NFTs, list your own estates, or claim Escrow Mailbox rewards.
                </div>
              </div>
              <button className="hud-btn primary" onClick={() => gameRuntime.setModal("wallet")}>
                🔗 Connect Solana Wallet
              </button>
            </div>
          )}

          {status && <div className="toast-pill">{status}</div>}

          {snap.mailbox.length > 0 && (
            <div className="item-card" style={{ background: "#e9f9ee", borderColor: "#2f7537" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <div>
                  <strong>📬 Escrow &amp; Season Mailbox ({snap.mailbox.length} unclaimed)</strong>
                  <div style={{ fontSize: 12, color: "#2f5e35" }}>
                    Returned sprinklers, seed refunds, or auto-shipped rollover produce waiting to be claimed.
                  </div>
                </div>
                <button className="hud-btn primary" onClick={() => void gameRuntime.claimMailbox()}>
                  Claim All
                </button>
              </div>
            </div>
          )}

          {tab === "public" && (
            <>
              <div style={{ fontSize: 12.5, color: "#5c4028" }}>
                Open Pegaxy-style Land Marketplace — inspect Manager &amp; Scholar trust history, harvest split %, or streamed fixed-rent escrow before renting.
              </div>
              {publicLeases.length === 0 ? (
                <div className="item-card">No public Land NFTs currently listed. Owners can list lands in the Direct P2P &amp; Create tab!</div>
              ) : (
                <div className="card-grid">
                  {publicLeases.map((l) => (
                    <div key={l.id} className="item-card">
                      <div>
                        <strong>
                          {l.biomeId} Land (Tier {l.tier})
                        </strong>
                        <div style={{ fontSize: 12, color: "#2f7537", fontWeight: 800 }}>
                          {l.leaseType === "profit_share"
                            ? `Scholar ${(l.renterShareBps / 100).toFixed(0)}% / Manager ${((10000 - l.renterShareBps) / 100).toFixed(0)}%`
                            : `Fixed Rent: ${toHearthUi(l.fixedRentHearth)} $HEARTH (${l.durationHours || 168}h)`}
                        </div>
                        <div style={{ fontSize: 11.5, color: "#6a4e39" }}>
                          Owner: {shortWallet(l.ownerWallet)} · Completed: {l.ownerCompletedLeases || 0} · Early Recalls:{" "}
                          {l.ownerEarlyRecalls || 0}
                        </div>
                      </div>
                      <button className="hud-btn primary" onClick={() => void acceptLease(l.id)}>
                        Rent Land Now
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === "p2p" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="item-card" style={{ background: "#fff7e2" }}>
                <strong>Accept a Private Manager Invite Code</strong>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    className="field-input"
                    value={inviteCodeInput}
                    onChange={(e) => setInviteCodeInput(e.target.value)}
                    placeholder="Enter HR-XXXXXX invite code"
                  />
                  <button className="hud-btn primary" onClick={() => void acceptLease(inviteCodeInput)}>
                    Accept Invite
                  </button>
                </div>
              </div>

              <div className="item-card">
                <strong>Create Manager Rental Contract (0–100% Flexible Split)</strong>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <select className="field-select" value={selectedMint} onChange={(e) => setSelectedMint(e.target.value)}>
                    {ownedLands.length === 0 && <option value="">Connect wallet to view owned Land NFTs</option>}
                    {ownedLands.map((land) => (
                      <option key={land.mint_pubkey} value={land.mint_pubkey}>
                        {land.biome_id} T{land.tier} ({shortWallet(land.mint_pubkey)})
                      </option>
                    ))}
                  </select>
                  <select
                    className="field-select"
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as "public" | "direct_p2p")}
                  >
                    <option value="direct_p2p">Private P2P Invite (Manager-Scholar)</option>
                    <option value="public">Public Open Rental Board</option>
                  </select>
                  <select
                    className="field-select"
                    value={leaseType}
                    onChange={(e) => setLeaseType(e.target.value as LeaseType)}
                  >
                    <option value="profit_share">Revenue Share (Harvest Split %)</option>
                    <option value="fixed_rent">Fixed Prepaid Rent (Streamed Escrow)</option>
                  </select>
                  {leaseType === "profit_share" ? (
                    <input
                      className="field-input"
                      type="number"
                      min={0}
                      max={100}
                      value={renterPct}
                      onChange={(e) => setRenterPct(e.target.value)}
                      placeholder="Scholar Share % (0-100)"
                    />
                  ) : (
                    <>
                      <input
                        className="field-input"
                        type="number"
                        min={1}
                        value={fixedRentHearth}
                        onChange={(e) => setFixedRentHearth(e.target.value)}
                        placeholder="Prepaid Rent ($HEARTH)"
                      />
                      <input
                        className="field-input"
                        type="number"
                        min={24}
                        step={24}
                        value={durationHours}
                        onChange={(e) => setDurationHours(e.target.value)}
                        placeholder="Duration (hours, e.g. 168)"
                      />
                    </>
                  )}
                </div>
                <button className="hud-btn primary" onClick={() => void createListing()}>
                  Publish Rental Contract
                </button>
              </div>
            </div>
          )}

          {tab === "manager" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {ownedLands.length > 0 && (
                <div>
                  <strong>Owned Land NFT Estates ({ownedLands.length})</strong>
                  <div className="card-grid" style={{ marginTop: 6 }}>
                    {ownedLands.map((land) => (
                      <div key={land.mint_pubkey} className="item-card" style={{ background: "#fff7e2" }}>
                        <div>
                          <strong>
                            {land.biome_id} · Tier {land.tier}
                          </strong>
                          <div style={{ fontSize: 11, color: "#6a4e39" }}>{shortWallet(land.mint_pubkey)}</div>
                        </div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {land.tier < 5 && (
                            <button className="hud-btn primary" onClick={() => void handleUpgradeLand(land.mint_pubkey)}>
                              Upgrade Tier
                            </button>
                          )}
                          <button className="hud-btn" onClick={() => void handleAttuneLand(land.mint_pubkey)}>
                            Attune (+1wk)
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="card-grid">
                {myLeases.length === 0 ? (
                  <div className="item-card">No active or historical Manager/Scholar contracts yet.</div>
                ) : (
                  myLeases.map((l) => {
                    const isOwner = l.ownerAccountId === snap.session?.accountId;
                    return (
                      <div key={l.id} className="item-card">
                        <div>
                          <strong>
                            {l.biomeId} · {l.status.toUpperCase()} ({isOwner ? "Manager" : "Scholar"})
                          </strong>
                          {l.inviteCode && (
                            <div style={{ fontSize: 12, fontWeight: 800, color: "#1d5d8a" }}>Invite: {l.inviteCode}</div>
                          )}
                          <div style={{ fontSize: 11.5, color: "#6a4e39" }}>
                            Split: Scholar {(l.renterShareBps / 100).toFixed(0)}% · Activity: {l.renterActivity7dPct ?? 100}%
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {(l.status === "active" || l.status === "recalling") && (
                            <button
                              className="hud-btn primary"
                              onClick={() => {
                                void gameRuntime.switchActiveFarm(l.farmId);
                                gameRuntime.setModal(null);
                              }}
                            >
                              Farm This Land
                            </button>
                          )}
                          {isOwner && l.status === "active" && (
                            <>
                              <button className="hud-btn" onClick={() => void reclaim(l.id, "afk_instant")}>
                                AFK Reclaim
                              </button>
                              <button className="hud-btn" onClick={() => void reclaim(l.id, "wind_down")}>
                                24h Wind-Down
                              </button>
                              <button
                                className="hud-btn"
                                style={{ borderColor: "#9e2d24", color: "#9e2d24" }}
                                onClick={() => void reclaim(l.id, "force_instant")}
                              >
                                Zero-Theft Recall
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function WalletBridgeModal({ snap }: { snap: HudSnapshot }) {
  const [withdrawAmt, setWithdrawAmt] = useState("25");
  const [depositAmt, setDepositAmt] = useState("25");
  const [bridgeCfg, setBridgeCfg] = useState<BridgeConfigDTO | null>(null);
  const [vouchers, setVouchers] = useState<VoucherDTO[]>([]);
  const [season, setSeason] = useState<SeasonSummaryDTO | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const wallets = detectWallets();

  const loadBridgeData = async () => {
    try {
      const cfg = await api.getBridgeConfig();
      setBridgeCfg(cfg);
      if (snap.session) {
        const [vRes, sRes] = await Promise.all([
          api.listVouchers(snap.session.token),
          api.getSeasonSummary(snap.session.token),
        ]);
        setVouchers(vRes.vouchers || []);
        setSeason(sRes);
      } else {
        setVouchers([]);
        setSeason(null);
      }
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  useEffect(() => {
    if (snap.activeModal === "wallet") void loadBridgeData();
  }, [snap.activeModal, snap.session?.token]);

  if (snap.activeModal !== "wallet") return null;

  const connect = async (kind: WalletKind) => {
    setStatus(null);
    try {
      const s = await signInWithWallet(kind, snap.playerName);
      gameRuntime.setSession(s);
      setStatus(`Signed in via ${kind === "demo" ? "Devnet Demo Wallet" : kind} (${shortWallet(s.walletPubkey)})!`);
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  const requestVoucher = async () => {
    if (!snap.session) return;
    setStatus(null);
    try {
      const res = await api.issueWithdrawVoucher(snap.session.token, toBaseUnits(withdrawAmt));
      setStatus(`Signed 152-byte Ed25519 claim voucher #${res.nonce} ready for Solana Devnet vault!`);
      void loadBridgeData();
      void gameRuntime.syncFromServer();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  const submitClaim = async (v: VoucherDTO) => {
    if (!snap.session || !bridgeCfg) return;
    setStatus(null);
    try {
      const sig = await submitOnchainVaultClaim({ session: snap.session, bridge: bridgeCfg, voucher: v });
      setStatus(`Submitted Solana claim tx: ${sig.slice(0, 16)}…`);
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  const submitDeposit = async () => {
    if (!snap.session || !bridgeCfg) return;
    setStatus(null);
    try {
      const sig = await submitOnchainVaultDeposit({
        session: snap.session,
        bridge: bridgeCfg,
        amountBaseUnits: BigInt(toBaseUnits(depositAmt)),
      });
      setStatus(`Submitted Solana deposit tx: ${sig.slice(0, 16)}… (credits on finalized confirmation)`);
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  const refundVoucher = async (nonce: number) => {
    if (!snap.session) return;
    setStatus(null);
    try {
      await api.refundExpiredVoucher(snap.session.token, nonce);
      setStatus(`Refunded expired voucher #${nonce} back into your available $HEARTH balance!`);
      void loadBridgeData();
      void gameRuntime.syncFromServer();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  const claimSeason = async (weekIndex: number) => {
    if (!snap.session) return;
    setStatus(null);
    try {
      const res = await api.claimSeasonReward(snap.session.token, weekIndex);
      setStatus(`Claimed +${toHearthUi(res.payoutBaseUnits)} $HEARTH from Season Week #${weekIndex}!`);
      void loadBridgeData();
      void gameRuntime.syncFromServer();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>🔗 Solana Wallet, Seasons &amp; $HEARTH Bridge</span>
          <button className="close-btn" aria-label="Close" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          {status && <div className="toast-pill">{status}</div>}

          <div className="item-card" style={{ background: "#fff7e2" }}>
            <strong>Sign-In With Solana (SIWS)</strong>
            <div style={{ fontSize: 12.5, color: "#5c4028" }}>
              Your account ID is bound to your primary Solana wallet pubkey (free signature, no gas fee).
              {ENTRY_CONFIG.allowDemoWallet ? " No extension needed in Devnet Demo mode!" : ""}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
              {ENTRY_CONFIG.allowDemoWallet && (
                <button className="hud-btn primary" onClick={() => void connect("demo")}>
                  ⚡ 1-Click Devnet Demo Wallet
                </button>
              )}
              {wallets.map((w) => {
                const meta = w.kind !== "injected" ? WALLET_INSTALL_META[w.kind] : null;
                if (w.installed) {
                  return (
                    <button
                      key={w.kind}
                      className="hud-btn web3"
                      onClick={() => void connect(w.kind)}
                      style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                    >
                      <WalletIcon kind={w.kind} size={16} />
                      <span>{meta?.label || w.label} ✓</span>
                    </button>
                  );
                }
                return (
                  <a
                    key={w.kind}
                    className="hud-btn"
                    href={meta?.installUrl || "#"}
                    target="_blank"
                    rel="noreferrer"
                    style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 }}
                  >
                    <WalletIcon kind={w.kind} size={16} />
                    {meta?.label || w.label} — Install ↗
                  </a>
                );
              })}
              {snap.session && (
                <button className="hud-btn" onClick={() => gameRuntime.setSession(null)}>
                  Disconnect
                </button>
              )}
            </div>
          </div>

          {snap.session && season && (
            <div className="item-card">
              <strong>
                🏆 Season Rewards — {season.seasonName} Year {season.year} (Week #{season.weekIndex})
              </strong>
              <div style={{ fontSize: 12, color: "#5c4028" }}>
                Your Points: <b>{season.myPoints.total}</b> (Harvest {season.myPoints.harvest} · Mining {season.myPoints.mining}) / World Total: <b>{season.totalPoints}</b> · Pool Budget: <b>{toHearthUi(season.poolBudgetHearth)} $HEARTH</b>
              </div>
              {season.pastWeeks.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 6 }}>
                  {season.pastWeeks.map((pw) => {
                    const claimed = BigInt(pw.claimedHearth || "0") > 0n;
                    return (
                      <div key={pw.weekIndex} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12 }}>
                        <span>
                          Week #{pw.weekIndex} ({SEASON_NAMES[pw.seasonIndex]} Y{pw.year}) — {pw.points} pts (~{toHearthUi(pw.estimatedPayoutBaseUnits)} $HEARTH)
                        </span>
                        <button className="hud-btn primary" disabled={claimed} onClick={() => void claimSeason(pw.weekIndex)}>
                          {claimed ? "Claimed ✓" : "Claim $HEARTH"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {snap.session && (
            <div className="card-grid">
              <div className="item-card">
                <strong>Deposit $HEARTH (Solana → Game)</strong>
                <div style={{ fontSize: 12, color: "#6a4e39" }}>
                  Cluster: <b>{bridgeCfg?.cluster || "devnet"}</b>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    className="field-input"
                    type="number"
                    min={1}
                    value={depositAmt}
                    onChange={(e) => setDepositAmt(e.target.value)}
                    placeholder="Amount $HEARTH"
                  />
                  <button className="hud-btn web3" onClick={() => void submitDeposit()}>
                    Deposit
                  </button>
                </div>
              </div>

              <div className="item-card">
                <strong>Withdraw $HEARTH (Game → Solana)</strong>
                <div style={{ fontSize: 12, color: "#6a4e39" }}>
                  Available: <b>{toHearthUi(snap.hearthAvailable)} $HEARTH</b>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    className="field-input"
                    type="number"
                    min={1}
                    value={withdrawAmt}
                    onChange={(e) => setWithdrawAmt(e.target.value)}
                    placeholder="Amount $HEARTH"
                  />
                  <button className="hud-btn primary" onClick={() => void requestVoucher()}>
                    Sign Voucher
                  </button>
                </div>
              </div>
            </div>
          )}

          {snap.session && vouchers.length > 0 && (
            <div>
              <strong>My Withdrawal Vouchers ({vouchers.length})</strong>
              <div className="card-grid" style={{ marginTop: 6 }}>
                {vouchers.slice(0, 6).map((v) => (
                  <div key={v.nonce} className="item-card">
                    <div>
                      <strong>
                        Nonce #{v.nonce} — {toHearthUi(v.amountBaseUnits)} $HEARTH
                      </strong>
                      <div style={{ fontSize: 11.5, color: "#6a4e39" }}>
                        Status: <b>{v.status || "issued"}</b> · Exp: {new Date(v.expiryUnix * 1000).toLocaleTimeString()}
                      </div>
                    </div>
                    {v.status === "issued" && (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button className="hud-btn web3" onClick={() => void submitClaim(v)}>
                          Submit On-Chain Claim
                        </button>
                        <button className="hud-btn" onClick={() => void refundVoucher(v.nonce)}>
                          Refund if Expired
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
