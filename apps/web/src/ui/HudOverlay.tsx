import { CROPS } from "@hearthroot/shared";
import { gameRuntime, type HudSnapshot, type ToolKey } from "../engine/gameRuntime.js";
import { shortWallet } from "../solana/walletClient.js";

const TOOLS: Array<{ key: ToolKey; num: string; icon: string; label: string }> = [
  { key: "hoe", num: "1", icon: "⛏️", label: "Hoe" },
  { key: "water", num: "2", icon: "💧", label: "Water" },
  { key: "sickle", num: "3", icon: "🌾", label: "Sickle" },
  { key: "axe", num: "4", icon: "🪓", label: "Axe" },
  { key: "pick", num: "5", icon: "⚒️", label: "Pick" },
  { key: "rod", num: "6", icon: "🎣", label: "Rod" },
  { key: "seed", num: "7", icon: "🌱", label: "Seed" },
];

function formatHearth(base: string): string {
  const n = Number(base || "0") / 1_000_000;
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function HudOverlay({ snap }: { snap: HudSnapshot }) {
  const staminaPct = Math.max(0, Math.min(100, (snap.stamina / snap.maxStamina) * 100));
  const waterPct = Math.max(0, Math.min(100, (snap.water / snap.waterCap) * 100));
  const ownedSeeds = snap.bagSlots.filter((b) => b.id.startsWith("seed:"));

  return (
    <>
      <div className="hud-top-left">
        <div className="hud-card">
          <div className="hud-zone-row">
            <span>{snap.zoneName}</span>
            <span
              className={`clock-pill ${snap.isIndoorPaused ? "paused" : ""}`}
              title={
                snap.isIndoorPaused
                  ? "Time of day is paused while indoors (crops & Sunday UTC countdown still run)"
                  : "Town time of day"
              }
            >
              {snap.isIndoorPaused ? "⏸ " : snap.isNight ? "🌙 " : "☀️ "}
              {snap.timeText}
            </span>
          </div>
          <div className="hud-meta-row">
            <span>
              {snap.seasonName} Y{snap.year} · {snap.weekdayName.slice(0, 3)}
            </span>
            <span>· {snap.weather}</span>
            <span>· Next Sun: {snap.seasonCountdown}</span>
          </div>
          <div className="bars-stack">
            <div className="bar-line">
              <span style={{ width: 52 }}>Stamina</span>
              <div className="bar-track">
                <div className="bar-fill-stamina" style={{ width: `${staminaPct}%` }} />
              </div>
              <span style={{ width: 42, textAlign: "right" }}>
                {Math.round(snap.stamina)}/{snap.maxStamina}
              </span>
            </div>
            <div className="bar-line">
              <span style={{ width: 52 }}>Water</span>
              <div className="bar-track">
                <div className="bar-fill-water" style={{ width: `${waterPct}%` }} />
              </div>
              <span style={{ width: 42, textAlign: "right" }}>
                {snap.water}/{snap.waterCap}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="hud-top-right">
        <div className="currency-pill" title="Gold Coins & $HEARTH Token Ledger">
          <span className="gold">🪙 {snap.gold.toLocaleString()} G</span>
          <span style={{ opacity: 0.45 }}>|</span>
          <span className="hearth">🌿 {formatHearth(snap.hearthAvailable)} HEARTH</span>
        </div>

        <button
          className="hud-btn web3"
          onClick={() => gameRuntime.setModal("wallet")}
          title="Solana Wallet & Deposit/Withdraw Bridge"
        >
          {snap.session ? `🔗 ${shortWallet(snap.session.walletPubkey)}` : "🔗 Connect Wallet"}
        </button>

        <button className="hud-btn" onClick={() => gameRuntime.setModal("market")}>
          🏪 Market
        </button>
        <button className="hud-btn" onClick={() => gameRuntime.setModal("rentals")}>
          🌾 Rentals
        </button>
        <button className="hud-btn" onClick={() => gameRuntime.setModal("friends")}>
          💛 Friends
        </button>
        <button className="hud-btn" onClick={() => gameRuntime.setModal("bag")}>
          🎒 Bag ({snap.bagSlots.length}/{snap.bagCap})
        </button>
        <button
          className="hud-btn gear"
          aria-label="Settings"
          title="Settings, Outfit, Guide & Controls"
          onClick={() => gameRuntime.setModal("settings")}
        >
          ⚙
        </button>
      </div>

      {snap.toasts.length > 0 && (
        <div className="toast-stack">
          {snap.toasts.map((t) => (
            <div key={t.id} className={`toast-pill ${t.kind}`}>
              {t.text}
            </div>
          ))}
        </div>
      )}

      <div className="hud-bottom">
        {snap.interactHint && <div className="interact-hint">{snap.interactHint}</div>}

        {snap.activeTool === "seed" && ownedSeeds.length > 0 && (
          <div className="seed-chip-bar">
            {ownedSeeds.map((s) => {
              const cropId = s.id.replace("seed:", "");
              const active = snap.selectedSeed === cropId;
              return (
                <button
                  key={s.id}
                  className={`seed-chip ${active ? "active" : ""}`}
                  onClick={() => gameRuntime.selectSeed(cropId)}
                >
                  {CROPS[cropId]?.name || cropId} ×{s.qty}
                </button>
              );
            })}
          </div>
        )}

        <div className="hotbar-dock">
          {TOOLS.map((t) => {
            const active = snap.activeTool === t.key;
            return (
              <button
                key={t.key}
                className={`hotbar-slot ${active ? "active" : ""}`}
                onClick={() => gameRuntime.setTool(t.key)}
                title={`${t.label} [${t.num}]`}
              >
                <span className="keycap">{t.num}</span>
                <span className="emoji">{t.icon}</span>
                <span>{t.key === "seed" ? snap.selectedSeed : t.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
