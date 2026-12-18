import { useEffect, useRef, useState } from "react";
import {
  BAG_TIERS,
  CRAFTS,
  CROPS,
  ITEMS,
  MINE_ELEVATOR_FLOORS,
  MINE_MAX_FLOOR,
  SEED_ORDER,
  bagCount,
  craftReady,
  mineDepthInfo,
  mineNextCheckpoint,
  mineRockHp,
} from "@hearthroot/shared";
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
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>⚙ Settings &amp; Field Guide</span>
          <button className="close-btn" onClick={() => gameRuntime.setModal(null)}>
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
            <div style={{ fontSize: 12.5, lineHeight: 1.5 }}>
              <b>Tile Movement:</b> WASD or Arrow Keys (exact square-by-square movement) · <b>Hold Shift:</b> Sprint
              <br />
              <b>Action / Use Tool / Talk / Pick Up:</b> Space or E · <b>Mouse Wheel / 1–7:</b> Select Tool · <b>Q:</b> Cycle Seed
              <br />
              <b>Shortcuts:</b> <b>B</b> Bag &amp; Workbench, <b>F</b> Friends, <b>M</b> P2P Market, <b>R</b> Rentals, <b>G</b> Gender, <b>O</b> Outfit
              <br />
              <b>Progression:</b> Mine ore in Pinewood Forest’s Old Mine → smelt bars &amp; forge tool upgrades at <b>Bram’s Forge</b> → craft Sprinklers, Compost &amp; Miner’s Lantern at your Workbench (<b>Hold</b> them from Bag, press <b>E</b> on soil) → upgrade your Farmhouse at <b>Oden’s Carpenter Shop</b>!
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

  if (snap.activeModal !== "bag") return null;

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
      <div className="modal-panel" style={{ width: "min(820px, 95vw)" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>
            🎒 Rucksack ({snap.bagSlots.length}/{snap.bagCap}) — {BAG_TIERS[snap.bagTier]?.name}
          </span>
          <button className="close-btn" onClick={() => gameRuntime.setModal(null)}>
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

  const list = legacy.CHARACTERS.filter((c) => {
    if (filter === "love") return Boolean(c.romanceable);
    if (filter === "town") return !c.romanceable;
    return true;
  });

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>💛 Brindlewick Villagers ({list.length})</span>
          <button className="close-btn" onClick={() => gameRuntime.setModal(null)}>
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
              return (
                <div key={c.id} className="item-card" style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <VillagerSpritePreview char={c} ready={snap.ready} scale={2} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 4 }}>
                      <strong>
                        {c.name}
                        {rel === "married" ? " 💍" : rel === "dating" ? " ✦" : c.romanceable ? " ♡" : ""}
                      </strong>
                      <span style={{ color: "#c93b4b", fontWeight: 800, fontSize: 12 }}>♥ {hearts}/10</span>
                    </div>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: "#6a4e39" }}>{c.role}</div>
                    <div style={{ fontSize: 11, color: "#523a29", marginTop: 2 }}>{c.hint}</div>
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
      <div className="modal-panel" style={{ width: "min(500px, 94vw)" }}>
        <div className="modal-header">
          <span>🌾 Welcome to Wickstead Hollow</span>
          {!snap.needsCharCreator && (
            <button className="close-btn" onClick={() => gameRuntime.setModal(null)}>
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
              {["Hearthcroft Classic", "Autumn Flannel", "Mineral Town"].map((label, idx) => (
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
      <div className="modal-panel" style={{ width: "min(400px, 92vw)" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>🛏 Rest in Your Bed</span>
          <button className="close-btn" onClick={() => gameRuntime.setModal(null)}>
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
      <div className="modal-panel" style={{ width: "min(520px, 94vw)" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>🛗 Old Mine Elevator</span>
          <button className="close-btn" onClick={() => gameRuntime.setModal(null)}>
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
