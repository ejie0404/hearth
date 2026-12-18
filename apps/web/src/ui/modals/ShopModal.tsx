import {
  BAG_TIERS,
  CROPS,
  HOUSE_TIERS,
  ITEMS,
  SEED_ORDER,
  SEASON_NAMES,
  SMELT,
  TIER_NAMES,
  UPGRADABLE_TOOLS,
  UPGRADE_COST,
} from "@hearthroot/shared";
import { gameRuntime, type HudSnapshot } from "../../engine/gameRuntime.js";

function slotCount(snap: HudSnapshot, itemId: string): number {
  return snap.bagSlots.reduce((n, s) => n + (s.id === itemId ? s.qty : 0), 0);
}

export function ShopModal({ snap }: { snap: HudSnapshot }) {
  if (snap.activeModal !== "shop" || !snap.shopContext) return null;
  const { npcName, shopMode } = snap.shopContext;
  const nextHouseTier = snap.houseTier + 1;
  const nextHouse = HOUSE_TIERS[nextHouseTier - 1];
  const nextBag = BAG_TIERS[snap.bagTier + 1];

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>
            🛍 {npcName} — {shopMode.toUpperCase()} ({snap.gold.toLocaleString()} G)
          </span>
          <button className="close-btn" onClick={() => gameRuntime.setModal(null)}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          {shopMode === "carpenter" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className="item-card" style={{ borderColor: "#8f5600", background: "#fff7e0" }}>
                <strong>
                  🏠 Farmhouse Expansion — Currently Tier {snap.houseTier}: {snap.houseName}
                </strong>
                <div style={{ fontSize: 12.5, color: "#5c4028" }}>
                  Lumber: <b>{snap.wood} Wood</b> · <b>{snap.stone} Stone</b> · Gold:{" "}
                  <b>{snap.gold.toLocaleString()} G</b>
                </div>
              </div>

              <div className="card-grid">
                {HOUSE_TIERS.map((spec) => {
                  const owned = snap.houseTier >= spec.tier;
                  const isNext = nextHouseTier === spec.tier;
                  const extraNeeds = Object.entries(spec.needs);
                  return (
                    <div
                      key={spec.tier}
                      className="item-card"
                      style={{
                        borderColor: owned ? "#2f7537" : isNext ? "#d98a1c" : "#b58d5e",
                        opacity: owned || isNext ? 1 : 0.72,
                      }}
                    >
                      <div>
                        <strong>
                          Tier {spec.tier}: {spec.name} {owned ? "✓ Owned" : ""}
                        </strong>
                        <div style={{ fontSize: 12, color: "#4e3623", marginTop: 3 }}>{spec.unlocks}</div>
                        {spec.tier > 1 && (
                          <div style={{ fontSize: 11.5, color: "#6a4e39", marginTop: 6 }}>
                            Cost: <b>{spec.gold.toLocaleString()} G</b> · {spec.wood} Wood · {spec.stone} Stone
                            {extraNeeds.map(([id, qty]) => ` · ${qty}x ${ITEMS[id]?.label || id}`)}
                          </div>
                        )}
                      </div>
                      {isNext && (
                        <button className="hud-btn primary" onClick={() => void gameRuntime.upgradeHouse()}>
                          Upgrade to {spec.name}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {!nextHouse && (
                <div style={{ fontSize: 13, fontWeight: 800, color: "#2f7537" }}>
                  Your Homestead is at maximum Valley Manor splendor!
                </div>
              )}

              <div>
                <strong>🪵 Lumber, Stone &amp; Compost Supplies</strong>
                <div className="card-grid" style={{ marginTop: 6 }}>
                  <div className="item-card">
                    <strong>Seasoned Timber (×10)</strong>
                    <span style={{ fontSize: 11.5, color: "#6a4e39" }}>+10 Wood for forging &amp; crafting.</span>
                    <button className="hud-btn primary" onClick={() => void gameRuntime.buyItem("wood_bundle")}>
                      Buy (80 G)
                    </button>
                  </div>
                  <div className="item-card">
                    <strong>Quarried Stone (×10)</strong>
                    <span style={{ fontSize: 11.5, color: "#6a4e39" }}>+10 Stone for Sprinklers &amp; house upgrades.</span>
                    <button className="hud-btn primary" onClick={() => void gameRuntime.buyItem("stone_bundle")}>
                      Buy (90 G)
                    </button>
                  </div>
                  <div className="item-card">
                    <strong>Aged Soil Compost</strong>
                    <span style={{ fontSize: 11.5, color: "#6a4e39" }}>Hold &amp; press E on tilled soil (+33% crop speed).</span>
                    <button className="hud-btn primary" onClick={() => void gameRuntime.buyItem("compost")}>
                      Buy ({ITEMS.compost.price} G)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {shopMode === "seeds" && (
            <>
              {nextBag && (
                <div className="item-card" style={{ background: "#fff6df" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <div>
                      <strong>🎒 Upgrade to {nextBag.name}</strong>
                      <div style={{ fontSize: 12, color: "#6a4e39" }}>Expands bag to {nextBag.slots} slots</div>
                    </div>
                    <button className="hud-btn primary" onClick={() => void gameRuntime.buyBagUpgrade()}>
                      Buy ({nextBag.price.toLocaleString()} G)
                    </button>
                  </div>
                </div>
              )}

              <div className="card-grid">
                {SEED_ORDER.map((k) => {
                  const c = CROPS[k];
                  const inSeason = c.seasons.includes(snap.seasonIndex);
                  return (
                    <div key={k} className="item-card">
                      <div>
                        <strong>
                          {c.name} Seeds — {c.seedPrice} G
                        </strong>
                        <div style={{ fontSize: 11.5, color: inSeason ? "#2f7537" : "#9e2d24", fontWeight: 800 }}>
                          {c.seasons.map((s) => SEASON_NAMES[s]).join(", ")} {inSeason ? "(In Season!)" : "(Off-season)"}
                        </div>
                        <div style={{ fontSize: 11.5, color: "#6a4e39" }}>
                          {c.growthHours}h growth{c.regrowHours ? ` · Regrows ${c.regrowHours}h` : ""} · Sells {c.sellPrice} G
                        </div>
                      </div>
                      <button className="hud-btn primary" onClick={() => void gameRuntime.buySeed(k)}>
                        Buy Seed ({c.seedPrice} G)
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {shopMode === "smithy" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <strong>🔥 Blast Furnace — Smelt Mine Ore into Bars (Wood: {snap.wood})</strong>
                <div className="card-grid" style={{ marginTop: 6 }}>
                  {SMELT.map((r) => {
                    const [oreId, oreQty] = Object.entries(r.needs)[0];
                    const haveOre = slotCount(snap, oreId);
                    const haveBar = slotCount(snap, r.out);
                    return (
                      <div key={r.out} className="item-card" style={{ background: "#fff7e2" }}>
                        <div>
                          <strong>
                            {ITEMS[r.out]?.label || r.out} (Owned: {haveBar})
                          </strong>
                          <div style={{ fontSize: 11.5, color: "#6a4e39", marginTop: 2 }}>
                            Needs: {oreQty}x {ITEMS[oreId]?.label || oreId} ({haveOre}) + {r.wood} Wood
                          </div>
                        </div>
                        <button
                          className="hud-btn primary"
                          disabled={haveOre < oreQty || snap.wood < r.wood}
                          onClick={() => void gameRuntime.smeltOre(r.out)}
                        >
                          Smelt Bar
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <strong>⚒ Forge Tool Upgrades</strong>
                <div className="card-grid" style={{ marginTop: 6 }}>
                  {UPGRADABLE_TOOLS.map((tool) => {
                    const tier = snap.tools[tool] || 0;
                    const next = UPGRADE_COST[tier + 1];
                    return (
                      <div key={tool} className="item-card">
                        <div>
                          <strong style={{ textTransform: "capitalize" }}>
                            {tool} ({TIER_NAMES[tier] || `Tier ${tier + 1}`})
                          </strong>
                          {next ? (
                            <div style={{ fontSize: 11.5, color: "#6a4e39", marginTop: 4 }}>
                              Next: <b>{TIER_NAMES[tier + 1]}</b>
                              <br />
                              Need: {next.gold.toLocaleString()} G, {next.wood} Wood,{" "}
                              {Object.entries(next.needs)
                                .map(([id, q]) => `${q}x ${ITEMS[id]?.label || id} (${slotCount(snap, id)})`)
                                .join(", ")}
                            </div>
                          ) : (
                            <div style={{ fontSize: 12, color: "#2f7537", marginTop: 4 }}>Max Tier!</div>
                          )}
                        </div>
                        {next && (
                          <button className="hud-btn primary" onClick={() => void gameRuntime.upgradeTool(tool)}>
                            Forge Upgrade
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {shopMode === "poultry" && (
            <div className="card-grid">
              <div className="item-card" style={{ background: "#fff7e0" }}>
                <strong>🌾 Animal Fodder Pack (×3)</strong>
                <span style={{ fontSize: 12, color: "#6a4e39" }}>
                  Owned: {snap.fodder}. Put Fodder into pen/barn feeders (or cut grass with Sickle 3) — unfed animals fall weak at Day 3 and starve after Day 5!
                </span>
                <button className="hud-btn primary" onClick={() => void gameRuntime.buyItem("fodder")}>
                  Buy (40 G)
                </button>
              </div>
              <div className="item-card">
                <strong>🐔 White Laying Hen</strong>
                <span style={{ fontSize: 12, color: "#6a4e39" }}>Lays daily Farm Eggs in your pasture.</span>
                <button className="hud-btn primary" onClick={() => gameRuntime.buyAnimal("chicken", "chicken_white", "White Laying Hen", 400)}>
                  Buy (400 G)
                </button>
              </div>
              <div className="item-card">
                <strong>🐔 Brown Laying Hen</strong>
                <span style={{ fontSize: 12, color: "#6a4e39" }}>Hardy brown hen laying daily Farm Eggs.</span>
                <button className="hud-btn primary" onClick={() => gameRuntime.buyAnimal("chicken", "chicken_brown", "Brown Laying Hen", 450)}>
                  Buy (450 G)
                </button>
              </div>
              <div className="item-card">
                <strong>🐄 Dairy Cow</strong>
                <span style={{ fontSize: 12, color: "#6a4e39" }}>Produces Fresh Milk &amp; Gold Milk when loved.</span>
                <button className="hud-btn primary" onClick={() => gameRuntime.buyAnimal("cow", "cow_white", "Dairy Cow", 1200)}>
                  Buy (1,200 G)
                </button>
              </div>
              <div className="item-card">
                <strong>🐖 Pink Truffle Pig</strong>
                <span style={{ fontSize: 12, color: "#6a4e39" }}>Roots up high-value Forest Truffles (260 G) daily!</span>
                <button className="hud-btn primary" onClick={() => gameRuntime.buyAnimal("pig", "animals_exp", "Pink Truffle Pig", 900)}>
                  Buy (900 G)
                </button>
              </div>
              <div className="item-card">
                <strong>🐴 Chestnut Ranch Horse</strong>
                <span style={{ fontSize: 12, color: "#6a4e39" }}>Loyal paddock companion outside your farm stable.</span>
                <button className="hud-btn primary" onClick={() => gameRuntime.buyAnimal("horse", "animals_exp", "Chestnut Ranch Horse", 1800)}>
                  Buy (1,800 G)
                </button>
              </div>
            </div>
          )}

          {["inn", "bakery", "clinic", "winery"].includes(shopMode) && (
            <div className="card-grid">
              {Object.entries(ITEMS)
                .filter(([, it]) => Boolean(it.use?.stamina))
                .slice(0, 8)
                .map(([id, it]) => (
                  <div key={id} className="item-card">
                    <div>
                      <strong>{it.label}</strong>
                      <div style={{ fontSize: 11.5, color: "#6a4e39" }}>Restores +{it.use?.stamina} Stamina</div>
                    </div>
                    <button className="hud-btn primary" onClick={() => void gameRuntime.buyItem(id)}>
                      Buy ({it.price} G)
                    </button>
                  </div>
                ))}
              {shopMode === "inn" && (
                <div className="item-card" style={{ background: "#fff6df" }}>
                  <strong>🛏 Rent Rosewood Inn Room</strong>
                  <span style={{ fontSize: 11.5, color: "#6a4e39" }}>Restore 100% Stamina instantly.</span>
                  <button className="hud-btn primary" onClick={() => void gameRuntime.restAtHome("inn")}>
                    Stay Overnight (40 G)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
