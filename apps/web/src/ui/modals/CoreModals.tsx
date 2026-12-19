import { useEffect, useRef, useState } from "react";
import {
  BAG_TIERS,
  COOKING_RECIPES,
  CRAFTS,
  CROPS,
  ITEMS,
  LIVESTOCK_CAPS,
  MINE_ELEVATOR_FLOORS,
  MINE_MAX_FLOOR,
  SEASON_NAMES,
  SEED_ORDER,
  WEEKDAYS,
  bagCount,
  craftReady,
  legacyBirthdayToSeasonal,
  mineDepthInfo,
  mineNextCheckpoint,
  mineRockHp,
} from "@hearthroot/shared";
import {
  FEEDER_META,
  getAnimalHungerStage,
  penForAnimalKind,
  type FeederPenId,
} from "../../engine/animalFeeding.js";
import {
  categorizeBagItem,
  describeBagItem,
  type BagCategory,
} from "../../engine/bagHelpers.js";
import { gameRuntime, portraitOutfitIdx, type HudSnapshot } from "../../engine/gameRuntime.js";
import { getLegacy, type LegacyCharacter } from "../../legacy/globals.js";
import { SpriteIcon } from "../SpriteIcon.js";

const OUTFIT_SHEET_KEYS = ["hearthroot", "autumn", "mineral_town"] as const;

function FarmerSpritePreview({
  gender,
  outfitIdx,
  ready,
  scale = 3,
}: {
  gender: "female" | "male";
  outfitIdx: number;
  ready: boolean;
  scale?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext("2d");
    if (!g) return;
    let cancelled = false;

    const drawSheet = (img: HTMLImageElement) => {
      if (cancelled) return;
      g.clearRect(0, 0, c.width, c.height);
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, 24, 32, 0, 0, 24 * scale, 32 * scale);
    };

    const cached = gameRuntime.getFarmerPreviewSheet(gender, outfitIdx);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      drawSheet(cached);
      return;
    }

    const theme = OUTFIT_SHEET_KEYS[((outfitIdx % 3) + 3) % 3];
    const src = `/assets/farmer-${gender === "male" ? "" : "f-"}spritesheet-${theme}.png`;
    const fallbackImg = new Image();
    fallbackImg.onload = () => drawSheet(fallbackImg);
    fallbackImg.src = src;

    return () => {
      cancelled = true;
    };
  }, [gender, outfitIdx, ready, scale]);

  return (
    <canvas
      ref={ref}
      width={24 * scale}
      height={32 * scale}
      style={{ imageRendering: "pixelated", flexShrink: 0, display: "block", margin: "0 auto" }}
    />
  );
}

function VillagerSpritePreview({
  char,
  ready,
  scale = 2,
}: {
  char: LegacyCharacter;
  ready: boolean;
  scale?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext("2d");
    const data = gameRuntime.getVillagerPreviewData(char);
    if (!g || !data) return;
    const { sheet, frame } = data;
    g.clearRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(sheet, frame.x, frame.y, frame.w, frame.h, 0, 0, 24 * scale, 32 * scale);
  }, [char, ready, scale]);

  return (
    <canvas
      ref={ref}
      width={24 * scale}
      height={32 * scale}
      style={{ imageRendering: "pixelated", flexShrink: 0 }}
    />
  );
}

function PortraitPreviewCanvas({
  gender,
  outfitIdx,
  ready,
}: {
  gender: "female" | "male";
  outfitIdx: number;
  ready: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const legacy = getLegacy();
    if (legacy.renderCharacterPortrait && legacy.farmerPortraitSpec) {
      const portraitIdx = portraitOutfitIdx(outfitIdx);
      const spec = {
        ...legacy.farmerPortraitSpec(gender, portraitIdx),
        portraitKey: `farmer_${gender}_${portraitIdx}`,
      };
      legacy.renderCharacterPortrait(c, spec, "neutral");
    }
  }, [gender, outfitIdx, ready]);

  return <canvas ref={ref} width={256} height={256} style={{ width: 92, height: 92, objectFit: "contain" }} />;
}

export function SettingsModal({ snap }: { snap: HudSnapshot }) {
  if (snap.activeModal !== "settings") return null;

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" role="dialog" aria-modal="true" aria-label="Settings and Field Guide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>⚙ Settings &amp; Field Guide</span>
          <button className="close-btn" aria-label="Close" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <div className="card-grid">
            <div className="item-card">
              <strong>Appearance &amp; Outfit</strong>
              <span style={{ fontSize: 12, color: "#6a4e39" }}>
                Playing as <b>{snap.playerName}</b> ({snap.gender === "male" ? "Male" : "Female"}, Outfit #{snap.outfitIdx + 1})
              </span>
              <button className="hud-btn primary" onClick={() => gameRuntime.setModal("charcreator")}>
                Change Name / Gender / Outfit
              </button>
            </div>

            <div className="item-card">
              <strong>Audio &amp; Touch Controls</strong>
              <button className="hud-btn" onClick={() => gameRuntime.toggleMute()}>
                Sound Effects: {snap.muted ? "🔇 Muted" : "🔊 On"}
              </button>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 700, color: "#4e3623" }}>
                <span>SFX Vol ({Math.round(snap.sfxVolume * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(snap.sfxVolume * 100)}
                  onChange={(e) => gameRuntime.setSfxVolume(Number(e.target.value) / 100)}
                  style={{ flex: 1 }}
                />
              </label>
              <button className="hud-btn" onClick={() => gameRuntime.toggleMusic()}>
                Background Music: {snap.musicEnabled ? "🎵 On" : "🔇 Off"}
              </button>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 700, color: "#4e3623" }}>
                <span>Music Vol ({Math.round(snap.musicVolume * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(snap.musicVolume * 100)}
                  onChange={(e) => gameRuntime.setMusicVolume(Number(e.target.value) / 100)}
                  style={{ flex: 1 }}
                />
              </label>
              <button
                className="hud-btn"
                onClick={() => gameRuntime.setAutoRun(!snap.autoRun)}
              >
                Auto-Run (Stardew): {snap.autoRun ? "On" : "Off"}
              </button>
              <button
                className="hud-btn"
                onClick={() => gameRuntime.setTouchControlsVisible(!snap.showTouchControls)}
              >
                Mobile D-Pad: {snap.showTouchControls ? "Visible" : "Hidden"}
              </button>
            </div>

            <div className="item-card">
              <strong>Homestead &amp; Solana Bridge</strong>
              <span style={{ fontSize: 12, color: "#6a4e39" }}>
                House: Tier {snap.houseTier} — {snap.houseName}
                <br />
                Active Estate: {snap.activeFarmLabel}
              </span>
              <button className="hud-btn web3" onClick={() => gameRuntime.setModal("wallet")}>
                Open Wallet / Seasons / Bridge
              </button>
            </div>
          </div>

          <div className="item-card">
            <strong>Controls &amp; Town Guide</strong>
            <div style={{ fontSize: 12.5, lineHeight: 1.55 }}>
              <b>Move:</b> WASD / Arrow Keys · <b>Shift:</b> Toggle Walk / Run (Auto-Run enabled by default)
              <br />
              <b>Use Tool / Swing:</b> Left-Click, Space, or C · <b>Interact / Talk / Harvest:</b> Right-Click, E, or X
              <br />
              <b>Hotbar:</b> 1–7 Tools, 8/9/0/- Quick Bag Items, Mouse Wheel, <b>Q</b> Cycle Seed
              <br />
              <b>Menus:</b> <b>I / B</b> Inventory, <b>M</b> World Map, <b>J</b> Journal, <b>L</b> Calendar, <b>F</b> Friends, <b>K</b> Market, <b>R</b> Rentals, <b>H</b> Horse, <b>Esc</b> Settings
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                className="hud-btn"
                onClick={() => gameRuntime.setWorldEntered(false)}
              >
                🏡 Title Screen
              </button>
              <button
                className="hud-btn"
                style={{ borderColor: "#8f2720", color: "#8f2720" }}
                onClick={() => {
                  if (confirm("Reset your local farm save back to Starter Tier 1 Cabin?")) {
                    gameRuntime.resetLocalSave();
                  }
                }}
              >
                Reset Local Save
              </button>
            </div>
            <button className="hud-btn primary" onClick={() => gameRuntime.setModal(null)}>
              Back to Game
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const BAG_TABS: Array<{ id: BagCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "seeds", label: "Seeds" },
  { id: "crops_food", label: "Crops & Food" },
  { id: "ores_gems", label: "Ores & Gems" },
  { id: "crafted_forage", label: "Crafted & Forage" },
];

export function BagModal({ snap }: { snap: HudSnapshot }) {
  const [tab, setTab] = useState<"bag" | "workbench">("bag");
  const [category, setCategory] = useState<BagCategory>("all");
  const [selectedSlotIdx, setSelectedSlotIdx] = useState(0);

  useEffect(() => {
    if (snap.activeModal === "workbench") setTab("workbench");
    else if (snap.activeModal === "bag") setTab("bag");
  }, [snap.activeModal]);

  if (snap.activeModal !== "bag" && snap.activeModal !== "workbench") return null;

  const bagState = { tier: snap.bagTier, slots: snap.bagSlots };
  const counters = { wood: snap.wood, stone: snap.stone, fodder: snap.fodder };
  const readyCount = CRAFTS.filter((c) => !(c.key && snap.hasLantern) && craftReady(bagState, counters, c)).length;

  const indexedSlots = snap.bagSlots.map((slot, idx) => ({ slot, idx }));
  const visibleSlots =
    category === "all" ? indexedSlots : indexedSlots.filter(({ slot }) => categorizeBagItem(slot.id) === category);

  const selectedEntry = visibleSlots.find((e) => e.idx === selectedSlotIdx) || visibleSlots[0] || null;
  const activeSlot = selectedEntry?.slot || null;
  const activeIdx = selectedEntry?.idx ?? -1;
  const activeDesc = activeSlot ? describeBagItem(activeSlot.id) : null;
  const activeIsSeed = Boolean(activeSlot?.id.startsWith("seed:"));
  const activeSeedKey = activeIsSeed && activeSlot ? activeSlot.id.slice(5) : null;
  const activeItem = activeSlot && !activeIsSeed ? ITEMS[activeSlot.id] : null;
  const activeIsHeld = Boolean(activeSlot && snap.heldItemId === activeSlot.id);
  const emptyCount = category === "all" ? Math.max(0, snap.bagCap - snap.bagSlots.length) : 0;

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" role="dialog" aria-modal="true" aria-label="Rucksack and Workbench" style={{ width: "min(820px, 95vw)" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>
            🎒 Rucksack ({snap.bagSlots.length}/{snap.bagCap}) — {BAG_TIERS[snap.bagTier]?.name}
          </span>
          <button className="close-btn" aria-label="Close" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div className="bag-top-strip">
            <div className="tab-row">
              <button className={`tab-btn ${tab === "bag" ? "active" : ""}`} onClick={() => setTab("bag")}>
                🎒 Rucksack ({snap.bagSlots.length}/{snap.bagCap})
              </button>
              <button className={`tab-btn ${tab === "workbench" ? "active" : ""}`} onClick={() => setTab("workbench")}>
                🔨 Workbench {readyCount > 0 ? `(${readyCount} Ready)` : `(${CRAFTS.length})`}
              </button>
            </div>

            <div className="bag-resource-row">
              <span className="res-pill" title="Wood Lumber">
                <SpriteIcon itemId="wood" size={16} ready={snap.ready} /> {snap.wood} Wood
              </span>
              <span className="res-pill" title="Stone">
                <SpriteIcon itemId="stone" size={16} ready={snap.ready} /> {snap.stone} Stone
              </span>
              <span className="res-pill" title="Animal Fodder">
                <SpriteIcon itemId="fodder" size={16} ready={snap.ready} /> {snap.fodder} Fodder
              </span>
              {snap.hasLantern && <span className="res-pill lantern">🏮 Miner&apos;s Lantern</span>}
            </div>
          </div>

          {tab === "bag" ? (
            <>
              <div className="bag-filter-bar">
                <div className="tab-row">
                  {BAG_TABS.map((t) => (
                    <button
                      key={t.id}
                      className={`seed-chip ${category === t.id ? "active" : ""}`}
                      onClick={() => setCategory(t.id)}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <button className="hud-btn" style={{ padding: "4px 10px", fontSize: 12 }} onClick={() => gameRuntime.sortBag()}>
                  ⇅ Sort &amp; Merge
                </button>
              </div>

              <div className="bag-layout">
                <div className="bag-slot-grid">
                  {visibleSlots.map(({ slot, idx }) => {
                    const isSelected = idx === activeIdx;
                    const isHeld = snap.heldItemId === slot.id;
                    const title = describeBagItem(slot.id).name;
                    return (
                      <button
                        key={`${slot.id}-${idx}`}
                        type="button"
                        className={`bag-slot-cell ${isSelected ? "selected" : ""} ${isHeld ? "held" : ""}`}
                        onClick={() => setSelectedSlotIdx(idx)}
                        title={`${title} ×${slot.qty}`}
                      >
                        <SpriteIcon itemId={slot.id} size={30} ready={snap.ready} />
                        <span className="bag-slot-qty">×{slot.qty}</span>
                        {isHeld && <span className="bag-slot-held">✋</span>}
                      </button>
                    );
                  })}

                  {Array.from({ length: emptyCount }).map((_, i) => (
                    <div key={`empty-${i}`} className="bag-slot-cell empty" aria-hidden="true" />
                  ))}

                  {visibleSlots.length === 0 && emptyCount === 0 && (
                    <div style={{ gridColumn: "1 / -1", fontSize: 12.5, color: "#6a4e39", padding: 10 }}>
                      No items in this category yet.
                    </div>
                  )}
                </div>

                <div className="bag-inspector">
                  {activeSlot && activeDesc ? (
                    <>
                      <div className="bag-inspector-head">
                        <div className="bag-inspector-icon">
                          <SpriteIcon itemId={activeSlot.id} size={42} ready={snap.ready} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="bag-inspector-cat">{activeDesc.categoryLabel}</div>
                          <strong style={{ fontSize: 15.5, color: "#3d2412" }}>{activeDesc.name}</strong>
                          <div style={{ fontSize: 12, color: "#6a4e39", fontWeight: 700, marginTop: 2 }}>
                            Stack: ×{activeSlot.qty}
                            {activeItem?.price ? ` · ${activeItem.price} G each (${activeItem.price * activeSlot.qty} G stack)` : ""}
                          </div>
                        </div>
                      </div>

                      <p className="bag-inspector-desc">{activeDesc.summary}</p>
                      <div className="bag-inspector-hint">{activeDesc.usageHint}</div>

                      <div className="bag-inspector-actions">
                        {activeSeedKey && SEED_ORDER.includes(activeSeedKey) && (
                          <button
                            className="hud-btn primary"
                            onClick={() => {
                              gameRuntime.selectSeed(activeSeedKey);
                              gameRuntime.setModal(null);
                            }}
                          >
                            Equip &amp; Plant
                          </button>
                        )}
                        {!activeIsSeed && (
                          <button
                            className="hud-btn primary"
                            onClick={() => {
                              gameRuntime.holdBagItem(activeIsHeld ? null : activeSlot.id);
                              if (!activeIsHeld) gameRuntime.setModal(null);
                            }}
                          >
                            {activeIsHeld ? "Put Away" : activeItem?.place ? "Hold & Place" : "Hold in Hand"}
                          </button>
                        )}
                        {activeItem?.use?.stamina && (
                          <button className="hud-btn" onClick={() => void gameRuntime.eatBagItem(activeSlot.id)}>
                            Eat (+{activeItem.use.stamina} STA)
                          </button>
                        )}
                        {!snap.session?.farmId && (
                          <button
                            className="hud-btn"
                            style={{ borderColor: "#9c4338", color: "#8f2720" }}
                            onClick={() => gameRuntime.discardBagItem(activeSlot.id, 1)}
                          >
                            Discard 1
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: 13, color: "#6a4e39", lineHeight: 1.5 }}>
                      <b>Your rucksack is empty.</b>
                      <br />
                      Forage on the South Beach or Mountain Foothills, mine in the Old Mine, or buy seasonal seeds in Town!
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="card-grid">
              {CRAFTS.map((c) => {
                const ownedKey = Boolean(c.key && snap.hasLantern);
                const canCraft = !ownedKey && craftReady(bagState, counters, c);
                return (
                  <div key={c.out} className={`item-card ${canCraft ? "craft-ready" : ""}`}>
                    <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                      <div className="bag-inspector-icon" style={{ width: 42, height: 42 }}>
                        <SpriteIcon itemId={c.out} size={28} ready={snap.ready} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong>
                          {c.label || ITEMS[c.out]?.label || c.out} {ownedKey ? "✓ Owned" : ""}
                        </strong>
                        <div style={{ fontSize: 11.5, color: "#6a4e39", marginTop: 2 }}>{c.desc}</div>
                      </div>
                    </div>

                    <div className="recipe-ings">
                      {Object.entries(c.needs).map(([id, need]) => {
                        const have = bagCount(bagState, id);
                        const ok = have >= need;
                        return (
                          <span key={id} className={`ing-chip ${ok ? "ok" : "miss"}`}>
                            {ITEMS[id]?.label || id}: {have}/{need}
                          </span>
                        );
                      })}
                      {Object.entries(c.res).map(([k, need]) => {
                        const have = counters[k as keyof typeof counters] || 0;
                        const ok = have >= need;
                        return (
                          <span key={k} className={`ing-chip ${ok ? "ok" : "miss"}`}>
                            {k[0].toUpperCase() + k.slice(1)}: {have}/{need}
                          </span>
                        );
                      })}
                    </div>

                    <button
                      className="hud-btn primary"
                      disabled={ownedKey || !canCraft}
                      onClick={() => void gameRuntime.craftRecipe(c.out)}
                    >
                      {ownedKey ? "Crafted ✓" : canCraft ? "Craft Now" : "Missing Materials"}
                    </button>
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

export function FriendsModal({ snap }: { snap: HudSnapshot }) {
  const [filter, setFilter] = useState<"all" | "love" | "town">("all");
  if (snap.activeModal !== "friends") return null;
  const legacy = getLegacy();

  const locById = new Map((snap.npcLocations ?? []).map((n) => [n.id, n]));

  const list = legacy.CHARACTERS.filter((c) => {
    if (filter === "love") return Boolean(c.romanceable);
    if (filter === "town") return !c.romanceable;
    return true;
  });

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" role="dialog" aria-modal="true" aria-label="Brindlewick Villagers" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>💛 Brindlewick Villagers ({list.length})</span>
          <button className="close-btn" aria-label="Close" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <div className="tab-row">
            <button className={`tab-btn ${filter === "all" ? "active" : ""}`} onClick={() => setFilter("all")}>
              All ({legacy.CHARACTERS.length})
            </button>
            <button className={`tab-btn ${filter === "love" ? "active" : ""}`} onClick={() => setFilter("love")}>
              Special Bonds ✦
            </button>
            <button className={`tab-btn ${filter === "town" ? "active" : ""}`} onClick={() => setFilter("town")}>
              Neighbors
            </button>
          </div>
          <div className="card-grid">
            {list.map((c: LegacyCharacter) => {
              const pts = snap.hearts[c.id] || 0;
              const hearts = legacy.heartsOf ? legacy.heartsOf(pts) : Math.floor(pts / 100);
              const rel = snap.relationships[c.id];
              const loc = locById.get(c.id);
              const bday = loc
                ? { season: loc.birthdaySeason, seasonDay: loc.birthdayDay }
                : legacyBirthdayToSeasonal(c.birthday[0], c.birthday[1]);
              const isSpouse = rel === "married" || snap.spouseId === c.id;
              const isTodayBday = bday.season === snap.seasonIndex && bday.seasonDay === snap.seasonDay;
              return (
                <div key={c.id} className="item-card" style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <VillagerSpritePreview char={c} ready={snap.ready} scale={2} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
                      <strong>
                        {c.name}
                        {isSpouse ? " 💍" : rel === "dating" ? " ✦" : c.romanceable ? " ♡" : ""}
                      </strong>
                      <span style={{ color: "#c93b4b", fontWeight: 800, fontSize: 12 }}>♥ {hearts}/10</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", marginTop: 1 }}>
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: "#6a4e39" }}>{c.role}</span>
                      {isSpouse && <span className="friend-spouse-badge">💍 Spouse</span>}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", marginTop: 4 }}>
                      <span className={`friend-bday-pill ${isTodayBday ? "today" : ""}`}>
                        🎂 {SEASON_NAMES[bday.season]} Day {bday.seasonDay}
                        {isTodayBday ? " · Today!" : ""}
                      </span>
                      {loc && (
                        <button
                          type="button"
                          className="friend-loc-pill"
                          onClick={() => gameRuntime.setModal("worldmap")}
                          title={`Currently in ${loc.zoneLabel} — click to open World Map`}
                        >
                          📍 {loc.zoneLabel}
                        </button>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: "#523a29", marginTop: 3 }}>{c.hint}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CharCreatorModal({ snap }: { snap: HudSnapshot }) {
  const isOpen = snap.activeModal === "charcreator" || snap.needsCharCreator;
  // FIXED UX BUG: local draft state lets players clear input or type spaces freely!
  const [draftName, setDraftName] = useState(snap.playerName);

  useEffect(() => {
    if (isOpen) setDraftName(snap.playerName);
  }, [isOpen, snap.playerName]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal-panel" role="dialog" aria-modal="true" aria-label="Farmer Appearance and Name" style={{ width: "min(500px, 94vw)" }}>
        <div className="modal-header">
          <span>🌾 Welcome to Wickstead Hollow</span>
          {!snap.needsCharCreator && (
            <button className="close-btn" aria-label="Close" onClick={() => gameRuntime.setModal(null)}>
              ✕
            </button>
          )}
        </div>
        <div className="modal-body">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 20,
              background: "rgba(255,250,238,0.85)",
              border: "2px solid #b58d5e",
              borderRadius: 12,
              padding: "10px 14px",
            }}
          >
            <PortraitPreviewCanvas gender={snap.gender} outfitIdx={snap.outfitIdx} ready={snap.ready} />
            <div
              style={{
                textAlign: "center",
                padding: "6px 12px",
                borderRadius: 10,
                background: "rgba(235, 214, 174, 0.45)",
                border: "1.5px solid rgba(140, 99, 59, 0.35)",
              }}
            >
              <FarmerSpritePreview gender={snap.gender} outfitIdx={snap.outfitIdx} ready={snap.ready} scale={3} />
              <div style={{ fontSize: 11, fontWeight: 800, color: "#6a4e39", marginTop: 4 }}>In-Game Sprite</div>
            </div>
          </div>

          <label style={{ fontWeight: 800, fontSize: 13 }}>
            Farmer Name
            <input
              className="field-input"
              style={{ marginTop: 4 }}
              value={draftName}
              maxLength={20}
              placeholder="Enter farmer name"
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={() => gameRuntime.setAppearance(draftName, snap.gender, snap.outfitIdx, false)}
            />
          </label>

          <div>
            <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>Style</div>
            <div className="tab-row">
              {(["female", "male"] as const).map((g) => (
                <button
                  key={g}
                  className={`tab-btn ${snap.gender === g ? "active" : ""}`}
                  onClick={() => gameRuntime.setAppearance(draftName, g, snap.outfitIdx, false)}
                >
                  {g === "female" ? "Female Farmer" : "Male Farmer"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>Outfit Palette</div>
            <div className="tab-row">
              {["Hearthcroft Classic", "Autumn Flannel", "Classic Meadow"].map((label, idx) => (
                <button
                  key={label}
                  className={`tab-btn ${snap.outfitIdx === idx ? "active" : ""}`}
                  onClick={() => gameRuntime.setAppearance(draftName, snap.gender, idx, false)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ fontSize: 12.5, color: "#6a4e39" }}>
            You begin in a modest <b>Tier 1 Starter Cabin</b>. Visit <b>Oden&apos;s Carpenter Shop</b> east in Brindlewick to expand it through 4 tiers into a Valley Manor!
          </div>

          <button
            className="hud-btn primary"
            style={{ padding: "10px 14px", fontSize: 15 }}
            onClick={() => {
              gameRuntime.setAppearance(draftName, snap.gender, snap.outfitIdx, true);
              gameRuntime.setModal(null);
            }}
          >
            Enter Wickstead Hollow →
          </button>
        </div>
      </div>
    </div>
  );
}

export function SleepModal({ snap }: { snap: HudSnapshot }) {
  if (snap.activeModal !== "sleep") return null;

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" role="dialog" aria-modal="true" aria-label="Rest in Your Bed" style={{ width: "min(400px, 92vw)" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>🛏 Rest in Your Bed</span>
          <button className="close-btn" aria-label="Close" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <p style={{ margin: 0, fontSize: 13.5 }}>
            Because Hearthcroft runs on a live global Sunday 00:00 UTC calendar, resting restores your Stamina without skipping anyone else&apos;s season clock. Indoor time stays paused (⏸) while you&apos;re inside!
          </p>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button className="hud-btn" onClick={() => gameRuntime.setModal(null)}>
              Cancel
            </button>
            <button className="hud-btn primary" onClick={() => void gameRuntime.restAtHome("nap")}>
              Rest &amp; Restore Stamina
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MineElevatorModal({ snap }: { snap: HudSnapshot }) {
  if (snap.activeModal !== "elevator") return null;
  const nextCheckpoint = mineNextCheckpoint(snap.mineDeepestFloor);

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" role="dialog" aria-modal="true" aria-label="Old Mine Elevator" style={{ width: "min(520px, 94vw)" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>🛗 Old Mine Elevator</span>
          <button className="close-btn" aria-label="Close" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13 }}>
            <span>
              Current Floor: <b>B{snap.mineFloor}</b> · Deepest Reached: <b>B{snap.mineDeepestFloor}/{MINE_MAX_FLOOR}</b>
            </span>
            <span style={{ color: "#6a4e39", fontWeight: 700 }}>
              {nextCheckpoint ? `Next Lift Unlock: B${nextCheckpoint}` : "All Checkpoints Unlocked!"}
            </span>
          </div>

          <div className="elevator-grid">
            {MINE_ELEVATOR_FLOORS.map((floor) => {
              const unlocked = floor <= snap.mineDeepestFloor;
              const isCurrent = floor === snap.mineFloor;
              const info = mineDepthInfo(floor);
              return (
                <button
                  key={floor}
                  className={`elevator-stop ${isCurrent ? "current" : ""} ${unlocked ? "unlocked" : "locked"}`}
                  disabled={!unlocked}
                  onClick={() => void gameRuntime.rideMineElevator(floor)}
                >
                  <div className="elevator-stop-top">
                    <span>
                      {unlocked ? "🛗" : "🔒"} Floor B{floor}
                    </span>
                    <span className="elevator-stop-tag">
                      {isCurrent ? "Here" : unlocked ? `-${info.depthMeters}m` : "Locked"}
                    </span>
                  </div>
                  <div className="elevator-stop-sub">
                    {info.label} · Rock HP {mineRockHp(floor)}
                  </div>
                </button>
              );
            })}
          </div>

          <div style={{ fontSize: 12, color: "#6a4e39" }}>
            Reach deeper floors via cave ladders to permanently unlock elevator checkpoints every 5 floors (B5, B10, B15, B20, B25).
          </div>
        </div>
      </div>
    </div>
  );
}

const ANIMAL_KIND_META: Record<
  "cow" | "chicken" | "pig" | "horse",
  { icon: string; label: string; produceLabel: string }
> = {
  cow: { icon: "🐄", label: "Dairy Cow", produceLabel: "Milk Ready" },
  chicken: { icon: "🐔", label: "Laying Hen", produceLabel: "Egg Ready" },
  pig: { icon: "🐖", label: "Truffle Pig", produceLabel: "Truffle Ready" },
  horse: { icon: "🐴", label: "Ranch Horse", produceLabel: "Mount Ready" },
};

const LIVESTOCK_PEN_ORDER: readonly FeederPenId[] = ["barn", "coop", "pigpen", "ranch"];

export function CookingModal({ snap }: { snap: HudSnapshot }) {
  if (snap.activeModal !== "cooking") return null;

  const bagState = { tier: snap.bagTier, slots: snap.bagSlots };
  const teaReady =
    "kitchenTeaReady" in snap
      ? Boolean((snap as HudSnapshot & { kitchenTeaReady?: boolean }).kitchenTeaReady)
      : true;

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Farmhouse Kitchen"
        style={{ width: "min(760px, 95vw)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span>🍳 Farmhouse Kitchen</span>
          <button className="close-btn" aria-label="Close" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div className="cooking-tea-banner">
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong>🍵 Daily Homestead Herbal Tea (+20 STA)</strong>
              <div style={{ fontSize: 12, color: "#5c4028", marginTop: 2 }}>
                Simmer a warm kettle of meadow tea once per UTC day without using bag ingredients.
              </div>
            </div>
            <button
              type="button"
              className="hud-btn primary"
              disabled={!teaReady}
              onClick={() => gameRuntime.drinkCottageTea()}
            >
              {teaReady ? "Brew Cottage Tea (+20 STA)" : "Brewed Today ✓"}
            </button>
          </div>

          <div className="card-grid">
            {COOKING_RECIPES.map((recipe) => {
              const label = ITEMS[recipe.out]?.label || recipe.out;
              const owned = bagCount(bagState, recipe.out);
              const canCook = Object.entries(recipe.needs).every(
                ([id, need]) => bagCount(bagState, id) >= need
              );
              return (
                <div key={recipe.out} className={`item-card cooking-card ${canCook ? "craft-ready" : ""}`}>
                  <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                    <div className="bag-inspector-icon" style={{ width: 42, height: 42 }}>
                      <SpriteIcon itemId={recipe.out} size={28} ready={snap.ready} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                        <strong>{label}</strong>
                        <span className="stamina-pill">+{recipe.stamina} STA</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: "#6a4e39", marginTop: 2 }}>{recipe.desc}</div>
                      {owned > 0 && (
                        <div style={{ fontSize: 11, fontWeight: 800, color: "#4e3623", marginTop: 2 }}>
                          In Bag: ×{owned}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="recipe-ings">
                    {Object.entries(recipe.needs).map(([id, need]) => {
                      const have = bagCount(bagState, id);
                      const ok = have >= need;
                      const ingLabel = ITEMS[id]?.label || CROPS[id]?.name || id;
                      return (
                        <span key={id} className={`ing-chip ${ok ? "ok" : "miss"}`}>
                          <SpriteIcon itemId={id} size={13} ready={snap.ready} />
                          <span>
                            {ingLabel}: {have}/{need}
                          </span>
                        </span>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    className="hud-btn primary"
                    disabled={!canCook}
                    onClick={() => void gameRuntime.cookRecipe(recipe.out)}
                  >
                    {canCook ? "Cook" : "Missing Ingredients"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LivestockModal({ snap }: { snap: HudSnapshot }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [confirmRehomeId, setConfirmRehomeId] = useState<string | null>(null);

  useEffect(() => {
    if (snap.activeModal !== "livestock") {
      setEditingId(null);
      setConfirmRehomeId(null);
    }
  }, [snap.activeModal]);

  if (snap.activeModal !== "livestock") return null;

  const countsByPen: Record<FeederPenId, number> = { barn: 0, coop: 0, pigpen: 0, ranch: 0 };
  for (const a of snap.livestockList) {
    countsByPen[penForAnimalKind(a.kind)] += 1;
  }
  const medicineCount = snap.bagSlots.reduce(
    (n, s) => n + (s.id === "animal-medicine" ? s.qty : 0),
    0
  );

  const submitRename = (animalId: string) => {
    const trimmed = draftName.trim();
    if (trimmed) {
      gameRuntime.renameAnimal(animalId, trimmed);
    }
    setEditingId(null);
  };

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Homestead Livestock"
        style={{ width: "min(780px, 95vw)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span>🐾 Homestead Livestock ({snap.livestockList.length})</span>
          <button className="close-btn" aria-label="Close" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div className="livestock-caps-row">
            {LIVESTOCK_PEN_ORDER.map((pen) => {
              const count = countsByPen[pen];
              const cap = LIVESTOCK_CAPS[pen];
              const full = count >= cap;
              return (
                <span key={pen} className={`livestock-cap-pill ${full ? "full" : ""}`}>
                  <span>{FEEDER_META[pen].buildingName}:</span>
                  <b>
                    {count}/{cap}
                  </b>
                  <span style={{ opacity: 0.78 }}>· Trough {snap.feeders[pen]}/12</span>
                </span>
              );
            })}
          </div>

          {snap.livestockList.length === 0 ? (
            <div className="item-card" style={{ textAlign: "center", padding: 18 }}>
              <strong>No animals on your homestead yet.</strong>
              <span style={{ fontSize: 12.5, color: "#6a4e39" }}>
                Visit Maple&apos;s Poultry &amp; Livestock Shop in Brindlewick to adopt hens, cows, pigs, or a ranch horse.
              </span>
            </div>
          ) : (
            <div className="livestock-list">
              {snap.livestockList.map((a) => {
                const pen = penForAnimalKind(a.kind);
                const meta = ANIMAL_KIND_META[a.kind];
                const stage = getAnimalHungerStage(a);
                const hearts = Math.max(0, Math.min(10, Math.round(a.affection)));
                const isEditing = editingId === a.id;
                const isConfirmingRehome = confirmRehomeId === a.id;
                const needsCare = !a.fedToday || a.daysUnfed > 0;

                const fedBadgeText =
                  stage === "fed"
                    ? "Fed Today ✓"
                    : stage === "starving"
                    ? `Starving (${a.daysUnfed}d unfed)`
                    : stage === "sick"
                    ? `Weak (${a.daysUnfed}d unfed)`
                    : `Hungry (${a.daysUnfed}d unfed)`;

                return (
                  <div key={a.id} className={`livestock-row stage-${stage}`}>
                    <div className="livestock-row-main">
                      <div className="livestock-kind-badge" aria-hidden="true">
                        {meta.icon}
                      </div>

                      <div className="livestock-row-info">
                        {isEditing ? (
                          <div className="livestock-rename-form">
                            <input
                              className="field-input"
                              style={{ maxWidth: 190, padding: "4px 8px", fontSize: 12.5 }}
                              value={draftName}
                              maxLength={18}
                              autoFocus
                              aria-label={`New name for ${a.name}`}
                              onChange={(e) => setDraftName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") submitRename(a.id);
                                if (e.key === "Escape") setEditingId(null);
                              }}
                            />
                            <button type="button" className="hud-btn primary" onClick={() => submitRename(a.id)}>
                              Save
                            </button>
                            <button type="button" className="hud-btn" onClick={() => setEditingId(null)}>
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="livestock-name-line">
                            <strong>{a.name}</strong>
                            <span className="livestock-species-tag">{meta.label}</span>
                            <span className="livestock-zone-tag">{FEEDER_META[pen].buildingName}</span>
                          </div>
                        )}

                        <div className="livestock-stats-line">
                          <span className="livestock-hearts" title={`Affection: ${hearts}/10`}>
                            {"♥".repeat(hearts)}
                            <span className="hearts-dim">{"♡".repeat(10 - hearts)}</span>
                            <span className="livestock-hearts-num"> {hearts}/10</span>
                          </span>

                          <span className={`livestock-status-badge ${stage}`}>{fedBadgeText}</span>

                          {a.kind !== "horse" && (
                            <span className={`livestock-produce-badge ${a.produceReady ? "ready" : "done"}`}>
                              {a.produceReady ? `✨ ${meta.produceLabel}` : "Collected Today"}
                            </span>
                          )}

                          {a.brushed && (
                            <span className="livestock-brushed-badge" title="Brushed today (+affection)">
                              ✨ Brushed
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="livestock-row-actions">
                      {!a.brushed && (
                        <button
                          type="button"
                          className="hud-btn livestock-care-btn brush"
                          onClick={() => gameRuntime.brushAnimal(a.id)}
                          title="Brush animal to boost affection today"
                        >
                          🪥 Brush
                        </button>
                      )}

                      {needsCare && (
                        <button
                          type="button"
                          className="hud-btn livestock-care-btn cure"
                          disabled={medicineCount === 0}
                          onClick={() => gameRuntime.treatAnimal(a.id)}
                          title={
                            medicineCount === 0
                              ? "Buy Animal Tonic (150 G) at Brindlewick Clinic"
                              : `Give Animal Tonic to restore ${a.name}'s health`
                          }
                        >
                          💊 Cure / Tonic (×{medicineCount})
                        </button>
                      )}

                      {!isEditing && (
                        <button
                          type="button"
                          className="hud-btn"
                          onClick={() => {
                            setConfirmRehomeId(null);
                            setEditingId(a.id);
                            setDraftName(a.name);
                          }}
                        >
                          Rename
                        </button>
                      )}

                      {isConfirmingRehome ? (
                        <div className="livestock-rehome-confirm">
                          <span style={{ fontSize: 11.5, fontWeight: 800, color: "#8f2720" }}>Rehome {a.name}?</span>
                          <button
                            type="button"
                            className="hud-btn danger"
                            onClick={() => {
                              gameRuntime.rehomeAnimal(a.id);
                              setConfirmRehomeId(null);
                            }}
                          >
                            Confirm
                          </button>
                          <button type="button" className="hud-btn" onClick={() => setConfirmRehomeId(null)}>
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="hud-btn danger-outline"
                          onClick={() => {
                            setEditingId(null);
                            setConfirmRehomeId(a.id);
                          }}
                        >
                          Rehome
                        </button>
                      )}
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

type WorldRegionId = "farm" | "town" | "forest" | "mountain" | "harbor" | "mine";

interface WorldRegionMeta {
  id: WorldRegionId;
  label: string;
  icon: string;
  subtitle: string;
}

const WORLD_REGIONS: readonly WorldRegionMeta[] = [
  { id: "forest", label: "Pinewood Forest", icon: "🌲", subtitle: "Lumber Woods & Stargazer" },
  { id: "mountain", label: "Summit Ridge", icon: "⛰️", subtitle: "Hot Spring & Alpine Pass" },
  { id: "mine", label: "Brindlewick Mine", icon: "⛏️", subtitle: "25-Floor Cavern & Ore" },
  { id: "farm", label: "Wickstead Farm", icon: "🌾", subtitle: "Homestead, Barn & Fields" },
  { id: "town", label: "Brindlewick Plaza", icon: "🏘️", subtitle: "Shops, Forge, Inn & Hall" },
  { id: "harbor", label: "Anchor's Cove Harbor", icon: "⚓", subtitle: "Pier, Boathouse & Sea" },
];

function regionOfZone(zoneId: string): WorldRegionId {
  if (
    zoneId === "farm" ||
    zoneId === "farmhouse_basement" ||
    zoneId.startsWith("int_farm") ||
    zoneId === "int_barn" ||
    zoneId === "int_coop" ||
    zoneId === "int_pigpen" ||
    zoneId === "int_stable" ||
    zoneId === "int_ranch"
  ) {
    return "farm";
  }
  if (zoneId === "forest" || zoneId === "int_stargazer") return "forest";
  if (zoneId === "mountain") return "mountain";
  if (zoneId === "mine") return "mine";
  if (zoneId === "harbor" || zoneId === "int_boathouse" || zoneId === "int_garrick") return "harbor";
  return "town";
}

export function WorldMapModal({ snap }: { snap: HudSnapshot }) {
  const [selectedRegion, setSelectedRegion] = useState<WorldRegionId | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (snap.activeModal !== "worldmap") {
      setSelectedRegion("all");
      setSearchQuery("");
    }
  }, [snap.activeModal]);

  if (snap.activeModal !== "worldmap") return null;

  const npcs = snap.npcLocations ?? [];
  const playerRegion = regionOfZone(snap.zoneId);
  const countsByRegion: Record<WorldRegionId, number> = {
    farm: 0,
    town: 0,
    forest: 0,
    mountain: 0,
    harbor: 0,
    mine: 0,
  };
  for (const npc of npcs) {
    countsByRegion[regionOfZone(npc.zoneId)] += 1;
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredNpcs = npcs.filter((npc) => {
    if (selectedRegion !== "all" && regionOfZone(npc.zoneId) !== selectedRegion) return false;
    if (!normalizedQuery) return true;
    return (
      npc.name.toLowerCase().includes(normalizedQuery) ||
      npc.role.toLowerCase().includes(normalizedQuery) ||
      npc.zoneLabel.toLowerCase().includes(normalizedQuery) ||
      npc.zoneId.toLowerCase().includes(normalizedQuery)
    );
  });

  const activeRegionLabel =
    selectedRegion === "all"
      ? "All Regions"
      : WORLD_REGIONS.find((r) => r.id === selectedRegion)?.label ?? selectedRegion;

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Wickstead Hollow World Map"
        style={{ width: "min(820px, 95vw)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span>🗺️ Wickstead Hollow — World Map &amp; Villager Locator</span>
          <button className="close-btn" aria-label="Close" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div className="worldmap-location-banner">
            <span>
              📍 Current Position: <b>{snap.zoneName}</b>
              {snap.isInterior ? ` (${WORLD_REGIONS.find((r) => r.id === playerRegion)?.label ?? playerRegion})` : ""}
            </span>
            <span style={{ fontSize: 12, color: "#6a4e39" }}>
              Click any region below to filter the Villager Locator
            </span>
          </div>

          <div className="worldmap-grid">
            {WORLD_REGIONS.map((region) => {
              const isCurrent = region.id === playerRegion;
              const isSelected = selectedRegion === region.id;
              const npcCount = countsByRegion[region.id];
              return (
                <button
                  key={region.id}
                  type="button"
                  className={`worldmap-node region-${region.id} ${isCurrent ? "current" : ""} ${isSelected ? "selected" : ""}`}
                  onClick={() => setSelectedRegion((prev) => (prev === region.id ? "all" : region.id))}
                >
                  <div className="worldmap-node-top">
                    <span className="worldmap-node-title">
                      {region.icon} {region.label}
                    </span>
                    <span className="worldmap-npc-count" title={`${npcCount} villager(s) currently here`}>
                      👥 {npcCount}
                    </span>
                  </div>
                  <div className="worldmap-node-sub">{region.subtitle}</div>
                  {isCurrent && <span className="worldmap-here-badge">🧭 You are here</span>}
                </button>
              );
            })}
          </div>

          <div className="npc-locator-controls">
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <button
                type="button"
                className={`tab-btn ${selectedRegion === "all" ? "active" : ""}`}
                onClick={() => setSelectedRegion("all")}
              >
                All Regions ({npcs.length})
              </button>
              {selectedRegion !== "all" && (
                <span className="worldmap-filter-tag">
                  Showing: <b>{activeRegionLabel}</b> ({filteredNpcs.length})
                </span>
              )}
            </div>
            <input
              type="search"
              className="field-input worldmap-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search villager by name, role, or zone…"
              aria-label="Search villagers by name, role, or zone"
            />
          </div>

          <div className="npc-locator-list">
            {filteredNpcs.length === 0 ? (
              <div className="item-card" style={{ textAlign: "center", padding: 14 }}>
                <strong>No villagers found in {activeRegionLabel}.</strong>
                <span style={{ fontSize: 12, color: "#6a4e39" }}>
                  Try selecting &quot;All Regions&quot; or clearing your search filter.
                </span>
              </div>
            ) : (
              filteredNpcs.map((npc) => {
                const inPlayerRegion = regionOfZone(npc.zoneId) === playerRegion;
                const isTodayBday =
                  npc.birthdaySeason === snap.seasonIndex && npc.birthdayDay === snap.seasonDay;
                return (
                  <div key={npc.id} className={`npc-locator-row ${inPlayerRegion ? "nearby" : ""}`}>
                    <div className="npc-locator-main">
                      <div className="npc-locator-name-line">
                        <strong>{npc.name}</strong>
                        <span className="npc-locator-role">{npc.role}</span>
                        {npc.relationship === "married" && (
                          <span className="npc-rel-badge married">💍 Married</span>
                        )}
                        {npc.relationship === "dating" && (
                          <span className="npc-rel-badge dating">♥ Dating</span>
                        )}
                      </div>
                      <div className="npc-locator-meta">
                        <span className={`npc-zone-chip ${inPlayerRegion ? "nearby" : ""}`}>
                          📍 {npc.zoneLabel}
                        </span>
                        <span className={`npc-bday-chip ${isTodayBday ? "today" : ""}`}>
                          🎂 {SEASON_NAMES[npc.birthdaySeason]} Day {npc.birthdayDay}
                          {isTodayBday ? " · Today!" : ""}
                        </span>
                      </div>
                    </div>
                    <div className="npc-locator-hearts" title={`Friendship: ${npc.hearts}/10 hearts`}>
                      ♥ {npc.hearts}/10
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const SEASON_ICONS = ["🌱", "☀️", "🍂", "❄️"] as const;

export function CalendarModal({ snap }: { snap: HudSnapshot }) {
  const isOpen = snap.activeModal === "calendar";
  const cal = isOpen ? gameRuntime.getCalendarData() : null;
  const [tabSeason, setTabSeason] = useState<number>(snap.seasonIndex);

  useEffect(() => {
    if (isOpen && cal) {
      setTabSeason(cal.season);
    }
  }, [isOpen, cal?.season]);

  if (!isOpen || !cal) return null;

  const isCurrentSeasonTab = tabSeason === cal.season;
  const seasonBirthdaysCount = cal.villagers.filter((v) => v.birthdaySeason === tabSeason).length;

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Season Calendar and Almanac"
        style={{ width: "min(860px, 96vw)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span>
            📅 Wickstead Hollow Almanac — Year {cal.year} · {SEASON_NAMES[cal.season]} Day {cal.seasonDay}/7
          </span>
          <button className="close-btn" aria-label="Close" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div className="calendar-tabs">
            {SEASON_NAMES.map((sName, idx) => {
              const active = tabSeason === idx;
              const isNow = cal.season === idx;
              return (
                <button
                  key={sName}
                  type="button"
                  className={`tab-btn ${active ? "active" : ""}`}
                  onClick={() => setTabSeason(idx)}
                >
                  {SEASON_ICONS[idx]} {sName}
                  {isNow ? " (Now)" : ""}
                </button>
              );
            })}
          </div>

          <div className="calendar-almanac-bar">
            <span>
              <b>{SEASON_NAMES[tabSeason]}</b> · {seasonBirthdaysCount} Villager Birthday
              {seasonBirthdaysCount === 1 ? "" : "s"}
            </span>
            <span>
              {isCurrentSeasonTab
                ? `Next Season in ${snap.seasonCountdown} (Sun 00:00 UTC)`
                : "Global weekly cycle: Sun (Day 1) → Sat (Day 7)"}
            </span>
          </div>

          <div className="calendar-week-grid">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const weekday = WEEKDAYS[day - 1] ?? `D${day}`;
              const isToday = isCurrentSeasonTab && day === cal.seasonDay;
              const isRain = isCurrentSeasonTab && cal.rainDays.includes(day);
              const weatherBadge = isCurrentSeasonTab
                ? isRain
                  ? tabSeason === 3
                    ? "❄️ Snow"
                    : "🌧️ Rain"
                  : "☀️ Clear"
                : null;
              const dayBirthdays = cal.villagers.filter(
                (v) => v.birthdaySeason === tabSeason && v.birthdayDay === day
              );

              return (
                <div key={day} className={`calendar-day-cell ${isToday ? "cal-today" : ""}`}>
                  <div className="calendar-day-head">
                    <span className="calendar-day-num">
                      {weekday} · D{day}
                    </span>
                    {isToday && <span className="cal-today-badge">TODAY</span>}
                  </div>

                  {weatherBadge && <div className="cal-weather-line">{weatherBadge}</div>}

                  <div className="cal-day-events">
                    {day === 1 && (
                      <div
                        className="cal-event-tag grace"
                        title="Monday/Sunday 24h Frost Grace Window — finish harvesting last season's crops"
                      >
                        🌱 Grace Day
                      </div>
                    )}
                    {day === cal.harvestMoonDay && (
                      <div className="cal-event-tag moon" title="+25% Crop Growth · Rare Fish">
                        <span>🌕 Harvest Moon</span>
                        <span className="cal-event-sub">+25% Crop Growth · Rare Fish</span>
                      </div>
                    )}
                    {day === cal.festivalDay && (
                      <div className="cal-event-tag festival" title="+25% Friendship · +5 SP">
                        <span>🎉 Harvest Festival</span>
                        <span className="cal-event-sub">+25% Friendship · +5 SP</span>
                      </div>
                    )}
                  </div>

                  <div className="cal-day-bdays">
                    {dayBirthdays.map((v) => (
                      <div
                        key={v.id}
                        className="cal-bday-chip"
                        title={`${v.name} (${v.role}) — ♥ ${v.hearts}/10`}
                      >
                        <span className="cal-bday-name">
                          🎂 {v.name}
                          {v.relationship === "married" ? " 💍" : v.relationship === "dating" ? " ♥" : ""}
                        </span>
                        <span className="cal-bday-hearts">♥ {v.hearts}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
