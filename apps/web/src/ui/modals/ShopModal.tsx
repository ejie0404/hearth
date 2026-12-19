import {
  BAG_TIERS,
  CROPS,
  HOUSE_ECHO_HARVEST_CHANCE,
  HOUSE_GRAND_ESTATE_TIER,
  HOUSE_TIERS,
  ITEMS,
  LIVESTOCK_CAPS,
  ROD_BONUS,
  SEASON_NAMES,
  SEED_ORDER,
  SHOP_STOCK_BY_MODE,
  SMELT,
  TIER_NAMES,
  TOOL_AOE_LABELS,
  TOOL_POWER,
  UPGRADABLE_TOOLS,
  UPGRADE_COST,
  WATER_CAP,
  isItemSellableAtShop,
  sickleFodderYield,
} from "@hearthroot/shared";
import { FEEDER_META, penForAnimalKind, type FeederPenId } from "../../engine/animalFeeding.js";
import { gameRuntime, type HudSnapshot } from "../../engine/gameRuntime.js";
import { SpriteIcon } from "../SpriteIcon.js";

const ANIMAL_SHOP_STOCK: ReadonlyArray<{
  kind: "chicken" | "cow" | "pig" | "horse";
  sheet: string;
  icon: string;
  name: string;
  desc: string;
  price: number;
}> = [
  {
    kind: "chicken",
    sheet: "chicken_white",
    icon: "🐔",
    name: "White Laying Hen",
    desc: "Lays daily Farm Eggs inside your Coop.",
    price: 400,
  },
  {
    kind: "chicken",
    sheet: "chicken_brown",
    icon: "🐔",
    name: "Brown Laying Hen",
    desc: "Hardy brown hen laying daily Farm Eggs inside your Coop.",
    price: 450,
  },
  {
    kind: "cow",
    sheet: "cow_white",
    icon: "🐄",
    name: "White Dairy Cow",
    desc: "Produces Fresh Milk & Gold Milk when loved inside your Barn.",
    price: 1200,
  },
  {
    kind: "cow",
    sheet: "cow_brown",
    icon: "🐄",
    name: "Brown Dairy Cow",
    desc: "Rich-coated dairy cow producing Fresh Milk & Gold Milk inside your Barn.",
    price: 1250,
  },
  {
    kind: "pig",
    sheet: "animals_exp",
    icon: "🐖",
    name: "Pink Truffle Pig",
    desc: "Roots up high-value Forest Truffles daily!",
    price: 900,
  },
  {
    kind: "horse",
    sheet: "animals_exp",
    icon: "🐴",
    name: "Chestnut Ranch Horse",
    desc: "Loyal paddock companion inside your Stable.",
    price: 1800,
  },
];

function slotCount(snap: HudSnapshot, itemId: string): number {
  return snap.bagSlots.reduce((n, s) => n + (s.id === itemId ? s.qty : 0), 0);
}

function toolPerkLabel(tool: string, tier: number): string {
  if (tool === "water") return `${WATER_CAP[tier] ?? 10} water cap`;
  if (tool === "rod") return `+${Math.round((ROD_BONUS[tier] ?? 0) * 100)}% rare catch`;
  if (tool === "sickle") return `${sickleFodderYield(tier)} fodder/cut`;
  return `Power ${TOOL_POWER[tier] ?? 1}`;
}

function SellGoodsSection({
  snap,
  npcName,
  shopMode,
}: {
  snap: HudSnapshot;
  npcName: string;
  shopMode: string;
}) {
  const totals = new Map<string, number>();
  for (const s of snap.bagSlots) {
    if (!s.id || s.qty <= 0 || !isItemSellableAtShop(s.id, shopMode)) continue;
    totals.set(s.id, (totals.get(s.id) || 0) + s.qty);
  }
  const entries = Array.from(totals.entries());

  return (
    <div>
      <strong>💰 Sell Goods to {npcName}</strong>
      {entries.length === 0 ? (
        <div style={{ fontSize: 12, color: "#6a4e39", marginTop: 4 }}>
          No matching goods in your rucksack right now.
        </div>
      ) : (
        <div className="card-grid" style={{ marginTop: 6 }}>
          {entries.map(([itemId, qty]) => {
            const label = ITEMS[itemId]?.label || CROPS[itemId]?.name || itemId;
            const unitPrice = ITEMS[itemId]?.price ?? CROPS[itemId]?.sellPrice ?? 0;
            const totalPrice = unitPrice * qty;
            return (
              <div key={itemId} className="item-card">
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <SpriteIcon itemId={itemId} size={26} ready={snap.ready} />
                  <div>
                    <strong>
                      {label} (×{qty})
                    </strong>
                    <div style={{ fontSize: 11.5, color: "#6a4e39" }}>{unitPrice.toLocaleString()} G each</div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    className="hud-btn"
                    style={{ flex: 1 }}
                    onClick={() => void gameRuntime.sellItemToShop(itemId, 1, "shop")}
                  >
                    Sell 1 (+{unitPrice}G)
                  </button>
                  <button
                    className="hud-btn primary"
                    style={{ flex: 1 }}
                    onClick={() => void gameRuntime.sellItemToShop(itemId, qty, "shop")}
                  >
                    Sell All (+{totalPrice.toLocaleString()}G)
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ShopModal({ snap }: { snap: HudSnapshot }) {
  if (snap.activeModal !== "shop" || !snap.shopContext) return null;
  const { npcName, shopMode } = snap.shopContext;
  const nextHouseTier = snap.houseTier + 1;
  const nextHouse = HOUSE_TIERS[nextHouseTier - 1];
  const nextBag = BAG_TIERS[snap.bagTier + 1];

  return (
    <div className="modal-backdrop" onClick={() => gameRuntime.setModal(null)}>
      <div className="modal-panel" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>
            🛍 {npcName} — {shopMode.toUpperCase()} ({snap.gold.toLocaleString()} G)
          </span>
          <button className="close-btn" aria-label="Close" onClick={() => gameRuntime.setModal(null)}>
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
                  const canUpgradeHouse =
                    snap.gold >= spec.gold &&
                    snap.wood >= spec.wood &&
                    snap.stone >= spec.stone &&
                    extraNeeds.every(([id, qty]) => slotCount(snap, id) >= qty);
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
                        {spec.tier === HOUSE_GRAND_ESTATE_TIER && (
                          <div className="house-perk-highlight">
                            ✨ +{Math.round(HOUSE_ECHO_HARVEST_CHANCE * 100)}% Echo Harvest bonus crop + Trophy Alcove
                          </div>
                        )}
                        {spec.tier > 1 && (
                          <div style={{ fontSize: 11.5, color: "#6a4e39", marginTop: 6 }}>
                            Cost: <b>{spec.gold.toLocaleString()} G</b> · {spec.wood} Wood · {spec.stone} Stone
                            {extraNeeds.map(([id, qty]) => ` · ${qty}x ${ITEMS[id]?.label || id}`)}
                          </div>
                        )}
                      </div>
                      {isNext && (
                        <button
                          className="hud-btn primary"
                          disabled={!canUpgradeHouse}
                          onClick={() => void gameRuntime.upgradeHouse()}
                        >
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
                    <button
                      className="hud-btn primary"
                      disabled={snap.gold < 80}
                      onClick={() => void gameRuntime.buyItem("wood_bundle")}
                    >
                      Buy (80 G)
                    </button>
                  </div>
                  <div className="item-card">
                    <strong>Quarried Stone (×10)</strong>
                    <span style={{ fontSize: 11.5, color: "#6a4e39" }}>+10 Stone for Sprinklers &amp; house upgrades.</span>
                    <button
                      className="hud-btn primary"
                      disabled={snap.gold < 90}
                      onClick={() => void gameRuntime.buyItem("stone_bundle")}
                    >
                      Buy (90 G)
                    </button>
                  </div>
                  <div className="item-card">
                    <strong>Aged Soil Compost</strong>
                    <span style={{ fontSize: 11.5, color: "#6a4e39" }}>Hold &amp; press E on tilled soil (+33% crop speed).</span>
                    <button
                      className="hud-btn primary"
                      disabled={snap.gold < ITEMS.compost.price}
                      onClick={() => void gameRuntime.buyItem("compost")}
                    >
                      Buy ({ITEMS.compost.price} G)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {shopMode === "seeds" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {nextBag && (
                <div className="item-card" style={{ background: "#fff6df" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <div>
                      <strong>🎒 Upgrade to {nextBag.name}</strong>
                      <div style={{ fontSize: 12, color: "#6a4e39" }}>Expands bag to {nextBag.slots} slots</div>
                    </div>
                    <button
                      className="hud-btn primary"
                      disabled={snap.gold < nextBag.price}
                      onClick={() => void gameRuntime.buyBagUpgrade()}
                    >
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
                      <button
                        className="hud-btn primary"
                        disabled={snap.gold < c.seedPrice}
                        onClick={() => void gameRuntime.buySeed(k)}
                      >
                        Buy Seed ({c.seedPrice} G)
                      </button>
                    </div>
                  );
                })}
              </div>

              <SellGoodsSection snap={snap} npcName={npcName} shopMode={shopMode} />
            </div>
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
                    const hasAoe = tool === "hoe" || tool === "water";
                    const curAoe = TOOL_AOE_LABELS[tier] ?? TOOL_AOE_LABELS[0];
                    const nextAoe = next ? (TOOL_AOE_LABELS[tier + 1] ?? TOOL_AOE_LABELS[TOOL_AOE_LABELS.length - 1]) : null;
                    const canUpgradeTool =
                      Boolean(next) &&
                      snap.gold >= next!.gold &&
                      snap.wood >= next!.wood &&
                      Object.entries(next!.needs).every(([id, q]) => slotCount(snap, id) >= q);
                    return (
                      <div key={tool} className="item-card">
                        <div>
                          <strong style={{ textTransform: "capitalize" }}>
                            {tool} ({TIER_NAMES[tier] || `Tier ${tier + 1}`})
                          </strong>
                          <div style={{ fontSize: 11.5, color: "#4e3623", marginTop: 2 }}>
                            Current: <b>{toolPerkLabel(tool, tier)}</b>
                            {hasAoe && (
                              <>
                                {" "}
                                · Area: <b>{curAoe}</b>
                              </>
                            )}
                          </div>
                          {next ? (
                            <div style={{ fontSize: 11.5, color: "#6a4e39", marginTop: 4 }}>
                              Next: <b>{TIER_NAMES[tier + 1]}</b> ({toolPerkLabel(tool, tier + 1)}
                              {hasAoe && nextAoe ? ` · Area: ${curAoe} → ${nextAoe}` : ""})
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
                          <button
                            className="hud-btn primary"
                            disabled={!canUpgradeTool}
                            onClick={() => void gameRuntime.upgradeTool(tool)}
                          >
                            Forge Upgrade
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <SellGoodsSection snap={snap} npcName={npcName} shopMode={shopMode} />
            </div>
          )}

          {shopMode === "poultry" && (() => {
            const penCounts: Record<FeederPenId, number> = { barn: 0, coop: 0, pigpen: 0, ranch: 0 };
            for (const a of snap.livestockList) {
              penCounts[penForAnimalKind(a.kind)] += 1;
            }
            return (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div className="card-grid">
                  <div className="item-card" style={{ background: "#fff7e0" }}>
                    <strong>🌾 Animal Fodder Pack (×3)</strong>
                    <span style={{ fontSize: 12, color: "#6a4e39" }}>
                      Owned: {snap.fodder}. Put Fodder into pen/barn feeders (or cut grass with Sickle 3) — unfed animals fall weak at Day 3 and starve after Day 5!
                    </span>
                    <button
                      className="hud-btn primary"
                      disabled={snap.gold < 40}
                      onClick={() => void gameRuntime.buyItem("fodder")}
                    >
                      Buy (40 G)
                    </button>
                  </div>
                  {ANIMAL_SHOP_STOCK.map((animal) => {
                    const pen = penForAnimalKind(animal.kind);
                    const owned = penCounts[pen];
                    const cap = LIVESTOCK_CAPS[pen];
                    const isFull = owned >= cap;
                    return (
                      <div key={animal.name} className="item-card">
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                            <strong>
                              {animal.icon} {animal.name}
                            </strong>
                            <span className={`shop-cap-pill ${isFull ? "full" : ""}`}>
                              {FEEDER_META[pen].buildingName.split(" ")[0]}: {owned}/{cap}
                            </span>
                          </div>
                          <div style={{ fontSize: 12, color: "#6a4e39", marginTop: 4 }}>{animal.desc}</div>
                        </div>
                        <button
                          className="hud-btn primary"
                          disabled={isFull || snap.gold < animal.price}
                          onClick={() => gameRuntime.buyAnimal(animal.kind, animal.sheet, animal.name, animal.price)}
                        >
                          {isFull ? `Building Full (${owned}/${cap})` : `Buy (${animal.price.toLocaleString()} G)`}
                        </button>
                      </div>
                    );
                  })}
                </div>

                <SellGoodsSection snap={snap} npcName={npcName} shopMode={shopMode} />
              </div>
            );
          })()}

          {["inn", "bakery", "clinic", "winery"].includes(shopMode) && (
            <div className="card-grid">
              {(SHOP_STOCK_BY_MODE[shopMode] || []).map((id) => {
                const it = ITEMS[id];
                if (!it) return null;
                return (
                  <div key={id} className="item-card">
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <SpriteIcon itemId={id} size={26} ready={snap.ready} />
                      <div>
                        <strong>{it.label}</strong>
                        <div style={{ fontSize: 11.5, color: "#6a4e39" }}>
                          Packs into Bag{it.use?.stamina ? ` · Restores +${it.use.stamina} Stamina` : ""}
                          {id === "animal-medicine" ? " · Cures weak & starving livestock" : ""}
                        </div>
                      </div>
                    </div>
                    <button
                      className="hud-btn primary"
                      disabled={snap.gold < it.price}
                      onClick={() => void gameRuntime.buyItem(id)}
                    >
                      Buy ({it.price} G)
                    </button>
                  </div>
                );
              })}
              {shopMode === "inn" && (
                <div className="item-card" style={{ background: "#fff6df" }}>
                  <strong>🛏 Rent Rosewood Inn Room</strong>
                  <span style={{ fontSize: 11.5, color: "#6a4e39" }}>Restore 100% Stamina instantly.</span>
                  <button
                    className="hud-btn primary"
                    disabled={snap.gold < 40}
                    onClick={() => void gameRuntime.restAtHome("inn")}
                  >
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
