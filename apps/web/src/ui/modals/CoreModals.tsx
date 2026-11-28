import { useEffect, useRef } from "react";
import { BAG_TIERS, CRAFTS, CROPS, ITEMS, SEED_ORDER } from "@hearthroot/shared";
import { gameRuntime, portraitOutfitIdx, type HudSnapshot } from "../../engine/gameRuntime.js";
import { getLegacy, type LegacyCharacter } from "../../legacy/globals.js";

function FarmerSpritePreview({
  gender,
  outfitIdx,
  scale = 3,
}: {
  gender: "female" | "male";
  outfitIdx: number;
  scale?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext("2d");
    const img = gameRuntime.getFarmerPreviewSheet(gender, outfitIdx);
    if (!g || !img) return;
    g.clearRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0, 24, 32, 0, 0, 24 * scale, 32 * scale);
  }, [gender, outfitIdx, scale]);

  return (
    <canvas
      ref={ref}
      width={24 * scale}
      height={32 * scale}
      style={{ imageRendering: "pixelated", flexShrink: 0 }}
    />
  );
}

function VillagerSpritePreview({
  char,
  scale = 2,
}: {
  char: LegacyCharacter;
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
  }, [char, scale]);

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
}: {
  gender: "female" | "male";
  outfitIdx: number;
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
  }, [gender, outfitIdx]);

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
              </span>
              <button className="hud-btn web3" onClick={() => gameRuntime.setModal("wallet")}>
                Open Wallet / Deposit / Withdraw
              </button>
            </div>
          </div>

          <div className="item-card">
            <strong>Controls &amp; Town Guide</strong>
            <div style={{ fontSize: 12.5, lineHeight: 1.5 }}>
              <b>Move:</b> WASD or Arrow Keys &nbsp;|&nbsp; <b>Interact / Use Tool / Talk / Pick Up:</b> Space or E
              <br />
              <b>Tools:</b> Keys <b>1–7</b> (Hoe, Water, Sickle, Axe, Pick, Rod, Seeds) &nbsp;|&nbsp;{" "}
              <b>Shortcuts:</b> <b>B</b> Bag, <b>F</b> Friends, <b>M</b> P2P Market, <b>R</b> Rentals
              <br />
              <b>World Map:</b> North = Mountain Foothills &amp; Old Mine (stumps, wild foxes/rabbits, mushrooms) · South = Sunny Beach (waves, seashells, driftwood, crabs &amp; seagulls) · East = Brindlewick Town (Rose Plaza, Oden&apos;s Carpenter Shop to upgrade your Farmhouse up to Tier 4 Valley Manor!).
              <br />
              <b>Indoor Time Pause:</b> Time-of-Day clock pauses (⏸) inside your Farmhouse and every building interior while real-time crops and the Sunday 00:00 UTC Season countdown continue.
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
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
            <button className="hud-btn primary" onClick={() => gameRuntime.setModal(null)}>
              Back to Game
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function BagModal({ snap }: { snap: HudSnapshot }) {
  if (snap.activeModal !== "bag") return null;

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>
            🎒 Rucksack ({snap.bagSlots.length}/{snap.bagCap} slots) — {BAG_TIERS[snap.bagTier]?.name}
          </span>
          <button className="close-btn" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 13, fontWeight: 800 }}>
            <span>🪵 Wood: {snap.wood}</span>
            <span>🪨 Stone: {snap.stone}</span>
            <span>🌾 Fodder: {snap.fodder}</span>
            <span>🏠 House: Tier {snap.houseTier} ({snap.houseName})</span>
          </div>

          {snap.bagSlots.length === 0 ? (
            <div className="item-card">Your bag is empty. Forage on the South Beach / Mountain Foothills or buy seeds in Town!</div>
          ) : (
            <div className="card-grid">
              {snap.bagSlots.map((slot) => {
                const isSeed = slot.id.startsWith("seed:");
                const seedKey = isSeed ? slot.id.replace("seed:", "") : null;
                const item = ITEMS[slot.id];
                const displayName = seedKey ? `${CROPS[seedKey]?.name || seedKey} Seeds` : item?.label || slot.id;
                return (
                  <div key={slot.id} className="item-card">
                    <div>
                      <strong>
                        {displayName} ×{slot.qty}
                      </strong>
                      {item?.price && !isSeed && (
                        <div style={{ fontSize: 11.5, color: "#6a4e39", marginTop: 2 }}>Value: {item.price} G</div>
                      )}
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {seedKey && SEED_ORDER.includes(seedKey) && (
                        <button
                          className="hud-btn primary"
                          onClick={() => {
                            gameRuntime.selectSeed(seedKey);
                            gameRuntime.setModal(null);
                          }}
                        >
                          Equip Seed
                        </button>
                      )}
                      {item?.use?.stamina && (
                        <button className="hud-btn" onClick={() => gameRuntime.eatBagItem(slot.id)}>
                          Eat (+{item.use.stamina} Stam)
                        </button>
                      )}
                      {item?.price && !isSeed && (
                        <button className="hud-btn" onClick={() => gameRuntime.sellBagItem(slot.id, 1)}>
                          Ship 1 ({item.price} G)
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div>
            <strong>🔨 Quick Workbench Crafting</strong>
            <div className="card-grid" style={{ marginTop: 6 }}>
              {CRAFTS.slice(0, 6).map((c) => (
                <div key={c.out} className="item-card">
                  <strong>{c.label || ITEMS[c.out]?.label || c.out}</strong>
                  <span style={{ fontSize: 11.5, color: "#6a4e39" }}>{c.desc}</span>
                  <button className="hud-btn primary" onClick={() => gameRuntime.craftRecipe(c.out)}>
                    Craft ({c.res.wood || 0}W / {c.res.stone || 0}S)
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FriendsModal({ snap }: { snap: HudSnapshot }) {
  if (snap.activeModal !== "friends") return null;
  const legacy = getLegacy();

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>💛 Brindlewick Villagers ({legacy.CHARACTERS.length})</span>
          <button className="close-btn" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <div className="card-grid">
            {legacy.CHARACTERS.map((c: LegacyCharacter) => {
              const pts = snap.hearts[c.id] || 0;
              const hearts = legacy.heartsOf ? legacy.heartsOf(pts) : Math.floor(pts / 100);
              return (
                <div key={c.id} className="item-card" style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <VillagerSpritePreview char={c} scale={2} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 4 }}>
                      <strong>{c.name}</strong>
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
  if (snap.activeModal !== "charcreator" && !snap.needsCharCreator) return null;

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
            <PortraitPreviewCanvas gender={snap.gender} outfitIdx={snap.outfitIdx} />
            <div style={{ textAlign: "center" }}>
              <FarmerSpritePreview gender={snap.gender} outfitIdx={snap.outfitIdx} scale={3} />
              <div style={{ fontSize: 11, fontWeight: 800, color: "#6a4e39" }}>In-Game Sprite</div>
            </div>
          </div>

          <label style={{ fontWeight: 800, fontSize: 13 }}>
            Farmer Name
            <input
              className="field-input"
              style={{ marginTop: 4 }}
              value={snap.playerName}
              maxLength={20}
              onChange={(e) => gameRuntime.setAppearance(e.target.value, snap.gender, snap.outfitIdx, false)}
            />
          </label>

          <div>
            <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>Style</div>
            <div className="tab-row">
              {(["female", "male"] as const).map((g) => (
                <button
                  key={g}
                  className={`tab-btn ${snap.gender === g ? "active" : ""}`}
                  onClick={() => gameRuntime.setAppearance(snap.playerName, g, snap.outfitIdx, false)}
                >
                  {g === "female" ? "Female Farmer" : "Male Farmer"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>Outfit Palette</div>
            <div className="tab-row">
              {["Hearthroot Classic", "Autumn Flannel", "Mineral Town"].map((label, idx) => (
                <button
                  key={label}
                  className={`tab-btn ${snap.outfitIdx === idx ? "active" : ""}`}
                  onClick={() => gameRuntime.setAppearance(snap.playerName, snap.gender, idx, false)}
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
              gameRuntime.setAppearance(snap.playerName, snap.gender, snap.outfitIdx, true);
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
            Because Hearthroot runs on a live global Sunday 00:00 UTC calendar, resting restores your Stamina without skipping anyone else&apos;s season clock. Indoor time stays paused (⏸) while you&apos;re inside!
          </p>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button className="hud-btn" onClick={() => gameRuntime.setModal(null)}>
              Cancel
            </button>
            <button className="hud-btn primary" onClick={() => gameRuntime.restAtHome("nap")}>
              Rest &amp; Restore Stamina
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
