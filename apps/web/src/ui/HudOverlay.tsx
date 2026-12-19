import { memo } from "react";
import {
  CROPS,
  HOUSE_WELL_RESTED_MAX_STAMINA,
  HOUSE_WELL_RESTED_TIER,
  ITEMS,
  MINE_MAX_FLOOR,
  TIER_COLORS,
  TIER_NAMES,
  isMineElevatorFloor,
  mineDepthInfo,
  mineNextCheckpoint,
  mineRockHp,
} from "@hearthroot/shared";
import { gameRuntime, type HudSnapshot, type ToolKey } from "../engine/gameRuntime.js";
import { shortWallet } from "../solana/walletClient.js";
import { SpriteIcon } from "./SpriteIcon.js";

const TOOLS: Array<{ key: ToolKey; toolId?: string; num: string; label: string }> = [
  { key: "hoe", toolId: "hoe", num: "1", label: "Hoe" },
  { key: "water", toolId: "water", num: "2", label: "Water" },
  { key: "sickle", toolId: "sickle", num: "3", label: "Sickle" },
  { key: "axe", toolId: "axe", num: "4", label: "Axe" },
  { key: "pick", toolId: "hammer", num: "5", label: "Hammer" },
  { key: "rod", toolId: "rod", num: "6", label: "Rod" },
  { key: "seed", num: "7", label: "Seed" },
];

function formatHearth(base: string): string {
  const n = Number(base || "0") / 1_000_000;
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function aggregateBagItems(
  slots: HudSnapshot["bagSlots"],
  predicate: (id: string) => boolean
): Array<{ id: string; qty: number }> {
  const totals = new Map<string, number>();
  for (const slot of slots) {
    if (!slot.id || slot.qty <= 0 || !predicate(slot.id)) continue;
    totals.set(slot.id, (totals.get(slot.id) ?? 0) + slot.qty);
  }
  return Array.from(totals, ([id, qty]) => ({ id, qty }));
}

export const HudOverlay = memo(function HudOverlay({ snap }: { snap: HudSnapshot }) {
  const staminaPct = Math.max(0, Math.min(100, (snap.stamina / snap.maxStamina) * 100));
  const waterPct = Math.max(0, Math.min(100, (snap.water / snap.waterCap) * 100));
  const ownedSeeds = aggregateBagItems(snap.bagSlots, (id) => id.startsWith("seed:"));
  const quickItems = aggregateBagItems(snap.bagSlots, (id) => !id.startsWith("seed:")).slice(0, 3);
  const selectedSeedQty = ownedSeeds.reduce((n, b) => (b.id === `seed:${snap.selectedSeed}` ? n + b.qty : n), 0);
  const heldDef = snap.heldItemId ? ITEMS[snap.heldItemId] : null;
  const heldQty = snap.heldItemId
    ? snap.bagSlots.reduce((n, b) => (b.id === snap.heldItemId ? n + b.qty : n), 0)
    : 0;
  const mailboxCount = snap.mailbox.length;
  const mineDepth = snap.zoneId === "mine" ? mineDepthInfo(snap.mineFloor) : null;
  const minePct = mineDepth ? Math.max(3, Math.min(100, (mineDepth.floor / MINE_MAX_FLOOR) * 100)) : 0;
  const nextCheckpoint = mineDepth ? mineNextCheckpoint(snap.mineDeepestFloor) : null;
  const canOpenElevator = mineDepth ? isMineElevatorFloor(snap.mineFloor) : false;
  const livestock = snap.livestockSummary;
  const urgentAnimals = livestock.sickCount + livestock.starvingCount;
  const livestockClass =
    urgentAnimals > 0 ? "urgent" : livestock.hungryCount > 0 ? "hungry" : "ok";
  const livestockText =
    urgentAnimals > 0
      ? `⚠️ ${urgentAnimals} Starving!`
      : livestock.hungryCount > 0
      ? `🐄 ${livestock.hungryCount} Hungry`
      : `🐄 ${livestock.fedCount}/${livestock.total} Fed`;
  const livestockTitle = `Barn: ${snap.feeders.barn} · Coop: ${snap.feeders.coop} · Pigsty: ${snap.feeders.pigpen} · Stable: ${snap.feeders.ranch}. Cut grass with Sickle (3) or buy Fodder in Brindlewick, then press E on a building's Feed Trough! Animals pass away after 5 unfed days.`;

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
            <button
              type="button"
              className="calendar-pill"
              onClick={() => gameRuntime.setModal("calendar")}
              title="Open Season Calendar (C)"
            >
              📅 {snap.seasonName} D{snap.seasonDay}/7 Y{snap.year} · {snap.weekdayName.slice(0, 3)}
            </button>
            <span>· {snap.weather}</span>
            <span>· Next Sun: {snap.seasonCountdown}</span>
          </div>
          {(snap.weeklyEvent?.kind || (snap.todayBirthdays?.length ?? 0) > 0) && (
            <div className="hud-events-row">
              {snap.weeklyEvent?.kind && (
                <span
                  className={`event-badge kind-${snap.weeklyEvent.kind}`}
                  title={snap.weeklyEvent.description}
                >
                  {snap.weeklyEvent.shortLabel}
                </span>
              )}
              {snap.todayBirthdays && snap.todayBirthdays.length > 0 && (
                <button
                  type="button"
                  className="bday-pill"
                  onClick={() => gameRuntime.setModal("calendar")}
                  title="Today's Villager Birthday — Open Season Calendar (C)"
                >
                  🎂 {snap.todayBirthdays.map((b) => b.name).join(", ")}
                </button>
              )}
            </div>
          )}
          {snap.accessibleFarms.length > 1 && (
            <div style={{ marginTop: 5 }}>
              <select
                className="field-select"
                style={{ padding: "3px 6px", fontSize: 11.5 }}
                value={snap.session?.farmId || ""}
                onChange={(e) => void gameRuntime.switchActiveFarm(e.target.value)}
                title="Switch Active Farm / Rented Land NFT"
              >
                {snap.accessibleFarms.map((f) => (
                  <option key={f.id} value={f.id}>
                    🏡 {f.label}
                  </option>
                ))}
              </select>
            </div>
          )}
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
            {(snap.wellRested || snap.echoHarvestActive) && (
              <div className="well-rested-row">
                {snap.wellRested && (
                  <span
                    className="well-rested-badge"
                    title={`Hearth Comfort (Tier ${HOUSE_WELL_RESTED_TIER}+ Homestead): Max Stamina boosted to ${HOUSE_WELL_RESTED_MAX_STAMINA}`}
                  >
                    🔥 Well-Rested · {HOUSE_WELL_RESTED_MAX_STAMINA} Max STA
                  </span>
                )}
                {snap.echoHarvestActive && (
                  <span
                    className="echo-badge"
                    title="Grand Estate (Tier 4): +25% Echo Harvest bonus crop chance & Trophy Alcove unlocked"
                  >
                    ✨ Echo Harvest
                  </span>
                )}
              </div>
            )}
            <div className="bar-line">
              <span style={{ width: 52 }}>Water</span>
              <div className="bar-track">
                <div className="bar-fill-water" style={{ width: `${waterPct}%` }} />
              </div>
              <span style={{ width: 42, textAlign: "right" }}>
                {snap.water}/{snap.waterCap}
              </span>
            </div>
            {livestock.total > 0 && (
              <div className="livestock-hud-row" title={livestockTitle}>
                <span className="livestock-fodder-tag">🌾 Fodder: {snap.fodder}</span>
                <button
                  type="button"
                  className={`livestock-pill ${livestockClass}`}
                  onClick={() => gameRuntime.setModal("livestock")}
                  aria-label="Open Homestead Livestock Manager"
                  title={`${livestockTitle} — Click to manage livestock`}
                >
                  {livestockText}
                </button>
              </div>
            )}
            {mineDepth && (
              <div className="mine-depth-box" title="Current cavern depth and rock durability">
                <div className="mine-depth-head">
                  <span>
                    ⛏️ Depth: <b>B{mineDepth.floor}/{MINE_MAX_FLOOR}</b> (-{mineDepth.depthMeters}m)
                  </span>
                  <span className="mine-depth-tier">
                    {mineDepth.label} · HP {mineRockHp(mineDepth.floor)}
                  </span>
                </div>
                <div className="bar-track" style={{ height: 7 }}>
                  <div className={`bar-fill-depth tier-${mineDepth.tier}`} style={{ width: `${minePct}%` }} />
                </div>
                <div className="mine-depth-foot">
                  <span>{nextCheckpoint ? `Next Lift: B${nextCheckpoint}` : "All Lifts Unlocked"}</span>
                  {canOpenElevator && (
                    <button
                      type="button"
                      className="mine-elev-btn"
                      onClick={() => gameRuntime.setModal("elevator")}
                      title="Open Mine Elevator Checkpoints"
                    >
                      🛗 Elevator
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        {!snap.needsCharCreator &&
          snap.checklist &&
          !snap.checklist.dismissed &&
          snap.checklist.steps.some((s) => !s.done) && (
            <div className="checklist-card" role="region" aria-label="Homestead Guide">
              <div className="checklist-head">
                <span>📋 Homestead Guide</span>
                <button
                  type="button"
                  className="checklist-close"
                  aria-label="Dismiss Homestead Guide"
                  title="Dismiss Homestead Guide"
                  onClick={() => gameRuntime.dismissChecklist()}
                >
                  ✕
                </button>
              </div>
              <div className="checklist-steps">
                {snap.checklist.steps.map((step) => (
                  <div key={step.id} className={`checklist-row ${step.done ? "done" : ""}`}>
                    <span className="checklist-mark" aria-hidden="true">
                      {step.done ? "✓" : "○"}
                    </span>
                    <span>{step.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
      </div>

      <div className="hud-top-right">
        <div className="currency-pill" title="Gold Coins & $HEARTH Token Ledger">
          <span className="gold">🪙 {snap.gold.toLocaleString()} G</span>
          <span style={{ opacity: 0.45 }}>|</span>
          <span className="hearth">🌿 {formatHearth(snap.hearthAvailable)} HEARTH</span>
        </div>

        <button
          className={`hud-btn ${snap.session ? "web3" : "guest-wallet-nudge"}`}
          onClick={() => gameRuntime.setModal("wallet")}
          title={
            snap.session
              ? "Solana Wallet, Seasons & Deposit/Withdraw Bridge"
              : "Playing in local Guest trial — connect Phantom, Solflare, or Backpack for cloud save, P2P Market, Rentals & $HEARTH"
          }
        >
          {snap.session ? `🔗 ${shortWallet(snap.session.walletPubkey)}` : "🌱 Guest · Connect Wallet"}
        </button>

        <button className="hud-btn" onClick={() => gameRuntime.setModal("market")}>
          🏪 Market
        </button>
        <button className="hud-btn" onClick={() => gameRuntime.setModal("rentals")}>
          🌾 Rentals{mailboxCount > 0 ? ` (${mailboxCount})` : ""}
        </button>
        <button className="hud-btn" onClick={() => gameRuntime.setModal("friends")}>
          💛 Friends
        </button>
        <button
          type="button"
          className="hud-btn"
          onClick={() => gameRuntime.setModal("worldmap")}
          title="Open Wickstead Hollow Map & Villager Locator (N)"
        >
          🗺️ Map (N)
        </button>
        {(snap.hasHorse || snap.ridingHorse) && (
          <button
            type="button"
            className={`hud-btn horse-btn ${snap.ridingHorse ? "active" : ""}`}
            onClick={() => gameRuntime.toggleHorseMount()}
            title={snap.ridingHorse ? "Dismount horse [H]" : "Mount your ranch horse [H]"}
          >
            {snap.ridingHorse ? "🐴 Dismount (H)" : "🐴 Ride (H)"}
          </button>
        )}

        <button className="hud-btn" onClick={() => gameRuntime.setModal("bag")}>
          🎒 Bag ({snap.bagSlots.length}/{snap.bagCap})
        </button>
        <button
          className="hud-btn gear"
          aria-label={snap.musicEnabled ? "Mute Background Music" : "Play Background Music"}
          title={snap.musicEnabled ? "Background Music: On (click to mute)" : "Background Music: Off (click to play)"}
          onClick={() => gameRuntime.toggleMusic()}
        >
          {snap.musicEnabled ? "🎵" : "🔇"}
        </button>
        <button
          className="hud-btn gear"
          aria-label="Settings"
          title="Settings, Audio, Outfit & Controls"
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
        {snap.heldItemId && (
          <div className="held-bar">
            <SpriteIcon itemId={snap.heldItemId} size={22} ready={snap.ready} />
            <span className="held-bar-title">
              <b>{heldDef?.label || snap.heldItemId}</b>
              <span className="held-bar-qty">×{heldQty}</span>
            </span>
            {heldDef?.use?.stamina && (
              <button className="seed-chip action" onClick={() => void gameRuntime.eatBagItem(snap.heldItemId!)}>
                Eat +{heldDef.use.stamina}
              </button>
            )}
            <button
              className="seed-chip"
              onClick={() => gameRuntime.holdBagItem(null)}
              title="Put away held item [X]"
            >
              Put Away [X]
            </button>
          </div>
        )}

        {snap.interactHint && (
          <button
            type="button"
            className="interact-hint"
            onClick={() => gameRuntime.triggerPrimaryAction(performance.now(), true)}
            title="Press E or Space to interact"
          >
            <span className="interact-keys" aria-hidden="true">
              <kbd className="keycap">E</kbd>
              <span className="keycap-sep">/</span>
              <kbd className="keycap keycap-space" title="Spacebar">
                <svg width="20" height="9" viewBox="0 0 20 9" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path
                    d="M2 2.5V6.5H18V2.5"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </kbd>
            </span>
            <span className="interact-label">{snap.interactHint.replace(/^E:\s*/i, "")}</span>
          </button>
        )}

        {snap.activeTool === "seed" && ownedSeeds.length > 0 && (
          <div className="seed-chip-bar">
            {ownedSeeds.map((s) => {
              const cropId = s.id.replace("seed:", "");
              const crop = CROPS[cropId];
              const active = snap.selectedSeed === cropId;
              const inSeason = !crop || crop.seasons.includes(snap.seasonIndex);
              return (
                <button
                  key={s.id}
                  className={`seed-chip ${active ? "active" : ""} ${!inSeason ? "offseason" : ""}`}
                  onClick={() => gameRuntime.selectSeed(cropId)}
                  title={inSeason ? `${crop?.name || cropId} Seeds` : `${crop?.name || cropId} Seeds (Off-season)`}
                >
                  <SpriteIcon itemId={s.id} size={16} ready={snap.ready} />
                  <span>
                    {crop?.name || cropId} ×{s.qty}
                  </span>
                  {!inSeason && <span className="offseason-tag">Off-season</span>}
                </button>
              );
            })}
          </div>
        )}

        <div className="hotbar-dock">
          {TOOLS.map((t) => {
            const active = snap.activeTool === t.key && !snap.heldItemId;
            const tier = t.toolId ? snap.tools[t.toolId] || 0 : 0;
            const iconId = t.key === "seed" && snap.selectedSeed ? `seed:${snap.selectedSeed}` : `tool:${t.key}`;
            const label = t.key === "seed" ? (CROPS[snap.selectedSeed]?.name || snap.selectedSeed) : t.label;
            return (
              <button
                key={t.key}
                className={`hotbar-slot ${active ? "active" : ""}`}
                onClick={() => gameRuntime.setTool(t.key)}
                title={`${tier > 0 ? `${TIER_NAMES[tier]} ` : ""}${t.label} [${t.num}]`}
              >
                <span className="keycap">{t.num}</span>
                {tier > 0 && <span className="tier-gem" style={{ background: TIER_COLORS[tier] }} />}
                {t.key === "seed" && selectedSeedQty > 0 && <span className="slot-qty">×{selectedSeedQty}</span>}
                <SpriteIcon itemId={iconId} size={22} ready={snap.ready} />
                <span className="slot-label">{label}</span>
                {t.key === "water" && (
                  <span className="slot-meter">
                    <span className="slot-meter-fill" style={{ width: `${waterPct}%` }} />
                  </span>
                )}
              </button>
            );
          })}

          <span className="hotbar-sep" aria-hidden="true" />

          {quickItems.map((slot) => {
            const isHeld = snap.heldItemId === slot.id;
            const label = ITEMS[slot.id]?.label || slot.id;
            return (
              <button
                key={slot.id}
                className={`hotbar-slot quick ${isHeld ? "held" : ""}`}
                onClick={() => gameRuntime.holdBagItem(isHeld ? null : slot.id)}
                title={isHeld ? `Put away ${label}` : `Hold ${label}`}
              >
                <span className="slot-qty">×{slot.qty}</span>
                <SpriteIcon itemId={slot.id} size={22} ready={snap.ready} />
                <span className="slot-label">{label}</span>
              </button>
            );
          })}

          <button
            className="hotbar-slot bag-trigger"
            onClick={() => gameRuntime.setModal("bag")}
            title="Open Rucksack & Workbench [B]"
          >
            <span className="keycap">B</span>
            <span style={{ fontSize: 16, lineHeight: 1.1 }}>🎒</span>
            <span className="slot-label">
              {snap.bagSlots.length}/{snap.bagCap}
            </span>
          </button>
        </div>
      </div>
    </>
  );
});
