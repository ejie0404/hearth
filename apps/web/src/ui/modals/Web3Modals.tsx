import { useEffect, useState } from "react";
import type { LandLeaseDTO, LeaseType, MarketLevelDTO } from "@hearthroot/shared";
import { ITEMS } from "@hearthroot/shared";
import { gameRuntime, type HudSnapshot } from "../../engine/gameRuntime.js";
import { api, type OwnedLandRecord } from "../../net/apiClient.js";
import { detectWallets, shortWallet, signInWithWallet } from "../../solana/walletClient.js";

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
  const [sellItem, setSellItem] = useState("diamond");
  const [sellQty, setSellQty] = useState("1");
  const [sellPriceHearth, setSellPriceHearth] = useState("25");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadBook = async () => {
    setLoading(true);
    try {
      const res = await api.getOrderbook();
      setLevels(res.levels || []);
    } catch (e) {
      setStatus((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (snap.activeModal === "market") void loadBook();
  }, [snap.activeModal]);

  if (snap.activeModal !== "market") return null;

  const handleBuy = async (lvl: MarketLevelDTO) => {
    if (!snap.session) {
      setStatus("Connect your Solana Wallet or Devnet Demo Wallet first to trade!");
      return;
    }
    setStatus(null);
    try {
      const res = await api.buyMarketItem(snap.session.token, {
        itemId: lvl.itemId,
        qty: 1,
        maxUnitPriceHearth: lvl.unitPriceHearth,
      });
      setStatus(`Bought 1x ${ITEMS[lvl.itemId]?.label || lvl.itemId}! Fee: ${toHearthUi(res.totalFeeHearth)} HEARTH (2% Burn / 2% Pool).`);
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
        itemId: sellItem,
        qty: Math.max(1, Number(sellQty || "1")),
        unitPriceHearth: toBaseUnits(sellPriceHearth),
      });
      setStatus(`Listed ${sellQty}x ${ITEMS[sellItem]?.label || sellItem} anonymously into FIFO book!`);
      void loadBook();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>🏪 Anonymous FIFO P2P Marketplace</span>
          <button className="close-btn" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <div style={{ fontSize: 12.5, color: "#5c4028" }}>
            Orders match strictly by lowest price then FIFO arrival with hidden trader identities (wash-trade proof) and a <b>4% fee</b> (2% burned, 2% weekly season reward pool).
          </div>

          {status && <div className="toast-pill">{status}</div>}

          <div className="item-card" style={{ background: "#fff7e2" }}>
            <strong>Post Anonymous Sell Listing</strong>
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1.2fr auto", gap: 8, alignItems: "center" }}>
              <select className="field-select" value={sellItem} onChange={(e) => setSellItem(e.target.value)}>
                {Object.entries(ITEMS).map(([id, it]) => (
                  <option key={id} value={id}>
                    {it.label}
                  </option>
                ))}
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
                min={1}
                value={sellPriceHearth}
                onChange={(e) => setSellPriceHearth(e.target.value)}
                placeholder="$HEARTH"
              />
              <button className="hud-btn primary" onClick={() => void handleSell()}>
                List FIFO
              </button>
            </div>
          </div>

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
              {levels.map((l, idx) => (
                <div key={`${l.itemId}-${l.unitPriceHearth}-${idx}`} className="item-card">
                  <div>
                    <strong>{ITEMS[l.itemId]?.label || l.itemId}</strong>
                    <div style={{ fontSize: 12, color: "#2f7537", fontWeight: 800 }}>
                      {toHearthUi(l.unitPriceHearth)} $HEARTH
                    </div>
                    <div style={{ fontSize: 11.5, color: "#6a4e39" }}>
                      Qty Available: {l.totalQty} ({l.orderCount} anonymous ask{l.orderCount > 1 ? "s" : ""})
                    </div>
                  </div>
                  <button className="hud-btn primary" onClick={() => void handleBuy(l)}>
                    Buy 1 FIFO
                  </button>
                </div>
              ))}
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
      const lease = await api.createLease(snap.session.token, selectedMint, {
        visibility,
        leaseType,
        renterShareBps: bps,
        fixedRentHearth: leaseType === "fixed_rent" ? toBaseUnits(fixedRentHearth) : "0",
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
      setStatus("Rental contract activated! You can now farm this Land NFT.");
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
          res.escrowReport ? "Zero-Theft Escrow returned sprinklers & seed value to Scholar." : ""
        }`
      );
      void loadAll();
      void gameRuntime.syncFromServer();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>🌾 Dual Land Rentals (Public Board &amp; P2P Manager-Scholar)</span>
          <button className="close-btn" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <div className="tab-row">
            <button className={`tab-btn ${tab === "public" ? "active" : ""}`} onClick={() => setTab("public")}>
              Public Rental Board
            </button>
            <button className={`tab-btn ${tab === "p2p" ? "active" : ""}`} onClick={() => setTab("p2p")}>
              Direct P2P Manager-Scholar
            </button>
            <button className={`tab-btn ${tab === "manager" ? "active" : ""}`} onClick={() => setTab("manager")}>
              Manager Dashboard ({myLeases.length})
            </button>
          </div>

          {status && <div className="toast-pill">{status}</div>}

          {tab === "public" && (
            <>
              <div style={{ fontSize: 12.5, color: "#5c4028" }}>
                Open Pegaxy-style Land Marketplace — inspect Manager &amp; Scholar trust history, harvest split %, or streamed fixed-rent escrow before renting.
              </div>
              {publicLeases.length === 0 ? (
                <div className="item-card">No public Land NFTs currently listed. Owners can list lands in the P2P / Manager tab!</div>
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
                            : `Fixed Rent: ${toHearthUi(l.fixedRentHearth)} $HEARTH`}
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
                    <input
                      className="field-input"
                      type="number"
                      min={1}
                      value={fixedRentHearth}
                      onChange={(e) => setFixedRentHearth(e.target.value)}
                      placeholder="Prepaid Rent ($HEARTH)"
                    />
                  )}
                </div>
                <button className="hud-btn primary" onClick={() => void createListing()}>
                  Publish Rental Contract
                </button>
              </div>
            </div>
          )}

          {tab === "manager" && (
            <div className="card-grid">
              {myLeases.length === 0 ? (
                <div className="item-card">No active or historical Manager/Scholar contracts yet.</div>
              ) : (
                myLeases.map((l) => (
                  <div key={l.id} className="item-card">
                    <div>
                      <strong>
                        {l.biomeId} · {l.status.toUpperCase()}
                      </strong>
                      {l.inviteCode && (
                        <div style={{ fontSize: 12, fontWeight: 800, color: "#1d5d8a" }}>Invite: {l.inviteCode}</div>
                      )}
                      <div style={{ fontSize: 11.5, color: "#6a4e39" }}>
                        Split: Scholar {(l.renterShareBps / 100).toFixed(0)}% · Scholar Activity: {l.renterActivity7dPct ?? 100}%
                      </div>
                    </div>
                    {l.status === "active" && (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button className="hud-btn" onClick={() => void reclaim(l.id, "afk_instant")}>
                          AFK Reclaim
                        </button>
                        <button className="hud-btn" onClick={() => void reclaim(l.id, "wind_down")}>
                          Sunday Wind-Down
                        </button>
                        <button
                          className="hud-btn"
                          style={{ borderColor: "#9e2d24", color: "#9e2d24" }}
                          onClick={() => void reclaim(l.id, "force_instant")}
                        >
                          Zero-Theft Recall
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function WalletBridgeModal({ snap }: { snap: HudSnapshot }) {
  const [withdrawAmt, setWithdrawAmt] = useState("25");
  const [voucher, setVoucher] = useState<{
    nonce: number;
    amountBaseUnits: string;
    messageHex: string;
    ed25519SignatureHex: string;
    expiryUnix: number;
  } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const wallets = detectWallets();

  if (snap.activeModal !== "wallet") return null;

  const connect = async (kind: "phantom" | "solflare" | "backpack" | "demo") => {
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
      setVoucher(res);
      setStatus(`Signed 152-byte Ed25519 claim voucher #${res.nonce} ready for Solana Devnet vault!`);
      void gameRuntime.syncFromServer();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>🔗 Solana Wallet &amp; $HEARTH Devnet Bridge</span>
          <button className="close-btn" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          {status && <div className="toast-pill">{status}</div>}

          <div className="item-card" style={{ background: "#fff7e2" }}>
            <strong>Sign-In With Solana (SIWS)</strong>
            <div style={{ fontSize: 12.5, color: "#5c4028" }}>
              Your account ID is bound to your primary Solana wallet pubkey. No extension needed in Devnet Demo mode!
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
              <button className="hud-btn primary" onClick={() => void connect("demo")}>
                ⚡ 1-Click Devnet Demo Wallet
              </button>
              {wallets.map((w) => (
                <button
                  key={w.kind}
                  className="hud-btn web3"
                  onClick={() => void connect(w.kind)}
                >
                  {w.label} {w.installed ? "✓" : "(Not Installed)"}
                </button>
              ))}
              {snap.session && (
                <button className="hud-btn" onClick={() => gameRuntime.setSession(null)}>
                  Disconnect
                </button>
              )}
            </div>
          </div>

          {snap.session && (
            <div className="item-card">
              <strong>Withdraw $HEARTH to Solana Vault (Ed25519 152-byte Voucher)</strong>
              <div style={{ fontSize: 12, color: "#6a4e39" }}>
                Connected: <b>{snap.session.walletPubkey}</b> · Available: <b>{toHearthUi(snap.hearthAvailable)} $HEARTH</b>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  className="field-input"
                  type="number"
                  min={1}
                  value={withdrawAmt}
                  onChange={(e) => setWithdrawAmt(e.target.value)}
                  placeholder="Amount $HEARTH"
                />
                <button className="hud-btn primary" onClick={() => void requestVoucher()}>
                  Sign Claim Voucher
                </button>
              </div>
              {voucher && (
                <div style={{ fontSize: 11, background: "#1e1a18", color: "#9ff5dc", padding: 8, borderRadius: 8, wordBreak: "break-all" }}>
                  Nonce #{voucher.nonce} · Expiry {voucher.expiryUnix}
                  <br />
                  Sig: {voucher.ed25519SignatureHex.slice(0, 64)}…
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
