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
import {
  BagIcon,
  CoinIcon,
  FriendsIcon,
  HearthLeafIcon,
  HorseIcon,
  JournalIcon,
  LivestockIcon,
  MapIcon,
  MarketIcon,
  MusicIcon,
  RentalsIcon,
  SeasonIcon,
  SettingsIcon,
  WaterDropIcon,
  WeatherIcon,
} from "./HudIcons.js";

const TOOLS: Array<{ key: ToolKey; toolId?: string; num: string; label: string }> = [
  { key: "hoe", toolId: "hoe", num: "1", label: "Hoe" },
  { key: "water", toolId: "water", num: "2", label: "Watering Can" },
  { key: "sickle", toolId: "sickle", num: "3", label: "Sickle" },
  { key: "axe", toolId: "axe", num: "4", label: "Axe" },
  { key: "pick", toolId: "hammer", num: "5", label: "Hammer" },
  { key: "rod", toolId: "rod", num: "6", label: "Fishing Rod" },
  { key: "seed", num: "7", label: "Seeds" },
];

const QUICK_KEYS = ["8", "9", "0", "-"] as const;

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
  const quickItems = aggregateBagItems(snap.bagSlots, (id) => !id.startsWith("seed:")).slice(0, 4);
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
  const livestockAlert = urgentAnimals > 0 ? "urgent" : livestock.hungryCount > 0 ? "hungry" : "ok";
  const livestockTitle =
    livestock.total > 0
      ? `Livestock (${livestock.fedCount}/${livestock.total} Fed · Fodder: ${snap.fodder}) — Barn: ${snap.feeders.barn}, Coop: ${snap.feeders.coop}, Pigsty: ${snap.feeders.pigpen}, Stable: ${snap.feeders.ranch}`
      : `Livestock Manager (Fodder: ${snap.fodder})`;

  const checklistPending =
    snap.checklist && !snap.checklist.dismissed
      ? snap.checklist.steps.filter((s) => !s.done).length
      : 0;

  const staminaFillColor =
    staminaPct > 50 ? "#49c64f" : staminaPct > 24 ? "#e8b931" : "#e04a3a";

  const activeSelectionLabel = snap.heldItemId
    ? `${heldDef?.label || snap.heldItemId} ×${heldQty}`
    : snap.activeTool === "seed" && snap.selectedSeed
    ? `${CROPS[snap.selectedSeed]?.name || snap.selectedSeed} Seeds${selectedSeedQty > 0 ? ` ×${selectedSeedQty}` : ""}`
    : null;

  return (
    <>
      {/* TOP-LEFT: Clean & unobstructed (only Journal when opened, Mine depth when mining, or multi-farm switcher) */}
      <div className="sdv-top-left">
        {snap.accessibleFarms.length > 1 && (
          <div className="sdv-mini-card">
            <select
              className="field-select"
              style={{ padding: "3px 6px", fontSize: 11.5 }}
              value={snap.session?.farmId || ""}
              onChange={(e) => void gameRuntime.switchActiveFarm(e.target.value)}
              title="Switch Active Farm / Rented Land"
            >
              {snap.accessibleFarms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {mineDepth && (
          <div className="sdv-mine-card" title="Current cavern depth and rock durability">
            <div className="mine-depth-head">
              <span>
                Depth <b>B{mineDepth.floor}/{MINE_MAX_FLOOR}</b> (-{mineDepth.depthMeters}m)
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
                >
                  Elevator
                </button>
              )}
            </div>
          </div>
        )}

        {snap.journalOpen && snap.checklist && (
          <div className="sdv-journal-drawer" role="region" aria-label="Homestead Journal">
            <div className="sdv-journal-head">
              <span>Homestead Journal</span>
              <button
                type="button"
                className="checklist-close"
                aria-label="Close Journal"
                onClick={() => gameRuntime.toggleJournal()}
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

      {/* TOP-RIGHT: Iconic Stardew Valley Carved-Oak Day / Clock / Weather / Gold Plaque + Icon Dock */}
      <div className="sdv-top-right">
        <div className="sdv-clock-plaque">
          <button
            type="button"
            className="sdv-date-row"
            onClick={() => gameRuntime.setModal("calendar")}
            title={`${snap.seasonName} Year ${snap.year} · Next Sunday: ${snap.seasonCountdown} — Click for Calendar (L)`}
          >
            <span className="sdv-date-text">
              {snap.weekdayName.slice(0, 3)}. {snap.seasonDay}
            </span>
            <span className="sdv-date-icons">
              <SeasonIcon season={snap.seasonIndex} size={16} />
              <WeatherIcon weather={snap.weather} isNight={snap.isNight} size={16} />
            </span>
          </button>

          <div className="sdv-time-row" title={snap.isIndoorPaused ? "Time paused indoors" : snap.zoneName}>
            <span className={`sdv-time-val ${snap.isIndoorPaused ? "paused" : ""}`}>
              {snap.isIndoorPaused ? "⏸ " : ""}
              {snap.timeText}
            </span>
            <span className="sdv-zone-tag">{snap.zoneName}</span>
          </div>

          {(snap.weeklyEvent?.kind || (snap.todayBirthdays?.length ?? 0) > 0) && (
            <div className="sdv-event-strip">
              {snap.weeklyEvent?.kind && (
                <button
                  type="button"
                  className={`sdv-event-chip kind-${snap.weeklyEvent.kind}`}
                  onClick={() => gameRuntime.setModal("calendar")}
                  title={snap.weeklyEvent.description}
                >
                  {snap.weeklyEvent.label}
                </button>
              )}
              {snap.todayBirthdays && snap.todayBirthdays.length > 0 && (
                <button
                  type="button"
                  className="sdv-bday-chip"
                  onClick={() => gameRuntime.setModal("calendar")}
                  title="Today's Birthday — Open Calendar (L)"
                >
                  {snap.todayBirthdays.map((b) => b.name).join(", ")}
                </button>
              )}
            </div>
          )}

          <div className="sdv-gold-bar" title="Gold Coins">
            <CoinIcon size={15} />
            <span className="sdv-gold-digits">{snap.gold.toLocaleString()}</span>
          </div>

          <div className="sdv-web3-bar">
            <span className="sdv-hearth-val" title="$HEARTH Token Balance">
              <HearthLeafIcon size={13} />
              {formatHearth(snap.hearthAvailable)}
            </span>
            <button
              type="button"
              className="sdv-wallet-btn"
              onClick={() => gameRuntime.setModal("wallet")}
              title="Solana Wallet, Seasons & Bridge"
            >
              {snap.session ? shortWallet(snap.session.walletPubkey) : "Connect"}
            </button>
          </div>
        </div>

        {/* Single Tidy Carved-Wood Icon Dock */}
        <div className="sdv-icon-dock">
          <button
            type="button"
            className={`sdv-icon-btn ${snap.journalOpen ? "active" : ""}`}
            onClick={() => gameRuntime.toggleJournal()}
            title="Journal / Guide (J)"
            aria-label="Journal"
          >
            <JournalIcon size={16} />
            {checklistPending > 0 && <span className="sdv-dot amber" />}
          </button>

          <button
            type="button"
            className="sdv-icon-btn"
            onClick={() => gameRuntime.setModal("worldmap")}
            title="World Map & Villager Locator (M)"
            aria-label="World Map"
          >
            <MapIcon size={16} />
          </button>

          <button
            type="button"
            className="sdv-icon-btn"
            onClick={() => gameRuntime.setModal("friends")}
            title="Villagers & Hearts (F)"
            aria-label="Friends"
          >
            <FriendsIcon size={16} />
          </button>

          <button
            type="button"
            className={`sdv-icon-btn livestock-pill ${livestockAlert}`}
            onClick={() => gameRuntime.setModal("livestock")}
            title={livestockTitle}
            aria-label="Livestock Manager"
          >
            <LivestockIcon size={16} />
            {livestockAlert !== "ok" && (
              <span className={`sdv-dot ${livestockAlert === "urgent" ? "red" : "amber"}`} />
            )}
          </button>

          <button
            type="button"
            className="sdv-icon-btn"
            onClick={() => gameRuntime.setModal("market")}
            title="P2P Market (K)"
            aria-label="Market"
          >
            <MarketIcon size={16} />
          </button>

          <button
            type="button"
            className="sdv-icon-btn"
            onClick={() => gameRuntime.setModal("rentals")}
            title="Land Rentals & Mailbox (R)"
            aria-label="Rentals"
          >
            <RentalsIcon size={16} />
            {mailboxCount > 0 && <span className="sdv-count-badge">{mailboxCount}</span>}
          </button>

          {(snap.hasHorse || snap.ridingHorse) && (
            <button
              type="button"
              className={`sdv-icon-btn ${snap.ridingHorse ? "active" : ""}`}
              onClick={() => gameRuntime.toggleHorseMount()}
              title={snap.ridingHorse ? "Dismount Horse (H)" : "Mount Horse (H)"}
              aria-label="Horse Mount"
            >
              <HorseIcon size={16} />
            </button>
          )}

          <button
            type="button"
            className="sdv-icon-btn"
            onClick={() => gameRuntime.toggleMusic()}
            title={snap.musicEnabled ? "Mute Music" : "Play Music"}
            aria-label="Toggle Music"
          >
            <MusicIcon muted={!snap.musicEnabled} size={16} />
          </button>

          <button
            type="button"
            className="sdv-icon-btn"
            onClick={() => gameRuntime.setModal("settings")}
            title="Settings & Controls (Esc)"
            aria-label="Settings"
          >
            <SettingsIcon size={16} />
          </button>
        </div>
      </div>

      {/* TOASTS */}
      {snap.toasts.length > 0 && (
        <div className="toast-stack">
          {snap.toasts.map((t) => (
            <div key={t.id} className={`toast-pill ${t.kind}`}>
              {t.text}
            </div>
          ))}
        </div>
      )}

      {/* BOTTOM-RIGHT: Iconic Stardew Valley Vertical Energy (Stamina) & Water Gauges */}
      <div className={`sdv-meters ${snap.showTouchControls ? "above-touch" : ""}`}>
        <div
          className={`sdv-meter-col ${snap.wellRested || snap.echoHarvestActive ? "blessed" : ""}`}
          title={
            `Energy: ${Math.round(snap.stamina)}/${snap.maxStamina}` +
            (snap.wellRested ? ` · Well-Rested (Tier ${HOUSE_WELL_RESTED_TIER}+: ${HOUSE_WELL_RESTED_MAX_STAMINA} Max)` : "") +
            (snap.echoHarvestActive ? " · Echo Harvest (+25% bonus crop)" : "")
          }
        >
          <span className="sdv-meter-crest energy">E</span>
          <div className="sdv-meter-tube">
            <div
              className="sdv-meter-fill"
              style={{ height: `${staminaPct}%`, background: staminaFillColor }}
            />
          </div>
          <span className="sdv-meter-num">{Math.round(snap.stamina)}</span>
        </div>

        <div className="sdv-meter-col water" title={`Watering Can: ${snap.water}/${snap.waterCap}`}>
          <span className="sdv-meter-crest water">
            <WaterDropIcon size={12} />
          </span>
          <div className="sdv-meter-tube">
            <div
              className="sdv-meter-fill"
              style={{ height: `${waterPct}%`, background: "#3ba8f2" }}
            />
          </div>
          <span className="sdv-meter-num">{snap.water}</span>
        </div>
      </div>

      {/* BOTTOM-CENTER: Classic Stardew 12-Slot Carved-Oak Hotbar */}
      <div className="hud-bottom">
        {snap.heldItemId && (
          <div className="held-bar">
            <SpriteIcon itemId={snap.heldItemId} size={20} ready={snap.ready} />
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
              title="Put away [X]"
            >
              Put Away
            </button>
          </div>
        )}

        {snap.interactHint && (
          <button
            type="button"
            className="interact-hint"
            onClick={() => gameRuntime.triggerPrimaryAction(performance.now(), true)}
            title="Right-Click, E, or Space to interact"
          >
            <span className="interact-keys" aria-hidden="true">
              <kbd className="keycap">E</kbd>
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
                </button>
              );
            })}
          </div>
        )}

        {activeSelectionLabel && !snap.heldItemId && !snap.interactHint && (
          <div className="sdv-hotbar-caption">{activeSelectionLabel}</div>
        )}

        <div className="sdv-hotbar" role="toolbar" aria-label="Inventory Hotbar">
          {TOOLS.map((t) => {
            const active = snap.activeTool === t.key && !snap.heldItemId;
            const tier = t.toolId ? snap.tools[t.toolId] || 0 : 0;
            const iconId = t.key === "seed" && snap.selectedSeed ? `seed:${snap.selectedSeed}` : `tool:${t.key}`;
            const tipName =
              t.key === "seed"
                ? `${CROPS[snap.selectedSeed]?.name || snap.selectedSeed} Seeds`
                : `${tier > 0 ? `${TIER_NAMES[tier]} ` : ""}${t.label}`;
            return (
              <button
                key={t.key}
                type="button"
                className={`sdv-slot ${active ? "active" : ""}`}
                onClick={() => gameRuntime.setTool(t.key)}
                title={`${tipName} [${t.num}]`}
              >
                <span className="sdv-key">{t.num}</span>
                {tier > 0 && <span className="tier-gem" style={{ background: TIER_COLORS[tier] }} />}
                <SpriteIcon itemId={iconId} size={28} ready={snap.ready} />
                {t.key === "seed" && selectedSeedQty > 0 && <span className="sdv-qty">{selectedSeedQty}</span>}
                {t.key === "water" && (
                  <span className="sdv-slot-water">
                    <span className="sdv-slot-water-fill" style={{ width: `${waterPct}%` }} />
                  </span>
                )}
              </button>
            );
          })}

          {QUICK_KEYS.map((qk, idx) => {
            const slot = quickItems[idx];
            if (!slot) {
              return (
                <div key={qk} className="sdv-slot empty" aria-hidden="true">
                  <span className="sdv-key">{qk}</span>
                </div>
              );
            }
            const isHeld = snap.heldItemId === slot.id;
            const label = ITEMS[slot.id]?.label || slot.id;
            return (
              <button
                key={slot.id}
                type="button"
                className={`sdv-slot ${isHeld ? "active" : ""}`}
                onClick={() => gameRuntime.holdBagItem(isHeld ? null : slot.id)}
                title={`${label} ×${slot.qty} [${qk}]`}
              >
                <span className="sdv-key">{qk}</span>
                <SpriteIcon itemId={slot.id} size={28} ready={snap.ready} />
                <span className="sdv-qty">{slot.qty}</span>
              </button>
            );
          })}

          <button
            type="button"
            className="sdv-slot sdv-bag-slot"
            onClick={() => gameRuntime.setModal("bag")}
            title={`Inventory & Workbench (${snap.bagSlots.length}/${snap.bagCap}) [I / B]`}
          >
            <span className="sdv-key">B</span>
            <BagIcon size={24} />
            <span className="sdv-bag-count">
              {snap.bagSlots.length}/{snap.bagCap}
            </span>
          </button>
        </div>
      </div>
    </>
  );
});
