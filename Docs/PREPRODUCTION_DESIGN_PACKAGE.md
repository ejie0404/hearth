# Hearthroot — Pre-Production Design Package

**Status:** Locked for Phase 0 + Phase 1 implementation  
**Engine:** Unity 2022.3 LTS · PC-first · URP · Linear color  
**Primary currency:** Coins (off-chain)  
**Web3:** Isolated, optional, not in this milestone

This package is the implementation brief for the first playable slice. Numbers are concrete so economy, data IDs, and systems can be authored without waiting on later decisions.

---

## 1. Game Identity

### Locked title

**Hearthroot** — *Wake the soil. Grow a home.*

The player inherits Wickstead Hollow, a neglected homestead in the Vale of Brindlewick. The soil remembers every seed. The farm is private, instanced, and visibly owned. Web3 never blocks play.

### Name shortlist

| # | Name | Tagline |
| --- | --- | --- |
| 1 | **Hearthroot** (locked) | Wake the soil. Grow a home. |
| 2 | Lumenacre | Fields that remember the light. |
| 3 | Mossbound | Tame the green. Keep the wild. |
| 4 | Dewspire | Rise with the morning dew. |
| 5 | Emberfield | Warm the land back to life. |
| 6 | Willowwake | A sleeping valley, waiting. |
| 7 | Sundapple | Chase light across your fields. |
| 8 | Fernhold | Claim a wild green hold. |
| 9 | Briarhearth | Tame the briars, build a home. |
| 10 | Goldenspore | Cultivate wonders from wild spores. |

Hearthroot is locked because it is original, pronounceable, farm-coded without copying existing titles, and leaves room for the Soil Memory identity (roots + hearth / home).

### Theme

A cozy life-sim about restoring a living valley. The land is not a blank grid; it is an organism that records crop history, weather, and care. Progression is visible: weeds become rows, stumps become orchards, a leaking cottage becomes a hearth.

Tone: warm, slightly magical, never grimdark, never ironic. Humor is gentle (a cow that refuses rain, a shopkeeper who prices by mood).

### Visual identity

- Stylized 3D, not photoreal
- Soft forms, clean silhouettes, readable props at farming camera distance
- Slightly exaggerated tools, produce, and animals
- Palette: warm earth (umber, clay, straw) + vivid crop accents (carrot orange, tomato red, strawberry pink)
- Lighting bias: golden hour even at noon, cooler dusk, lantern-warm night
- UI: wooden panels, rounded corners, large type, no skeuomorphic clutter

### Target audience

PC players 16–35 who want a relaxing daily farming loop with long-term homestead ownership. Secondary: older cozy-game players on Steam. Web3-curious players are optional; they must never be required to understand wallets to finish the tutorial.

---

## 2. Core Gameplay

Master loop: **Explore → Gather → Prepare → Plant → Maintain → Harvest → Process → Sell → Upgrade → Expand → Repeat**

### 30-second loop

Aim at a tile → till / water / harvest → hear a hit, see a pop, feel a camera nudge → item appears in hotbar.

### 5-minute loop

Clear two rocks and a sapling. Till a 3×3. Plant carrot seeds. Water. Chop a tree for wood. Drop extras in the shipping crate. Check stamina. Walk the pond path.

### Daily loop

06:00 wake → check moisture and maturity → water / harvest → clear one new patch → sell yesterday’s crate → buy seeds in the farmhouse ledger (prototype: a crate “shop”) → plant → feed future animals → sleep by 02:00. Time is accelerated; a full day is minutes of real time.

### Seasonal loop

28-day seasons. Spring is forgiving greens. Summer is heat and regrow fruit. Autumn is value crops and hardwood. Winter is sparse outdoor growth, indoor planning, forestry, mining, and relationships. Soil Memory carries last season’s residues into the next.

### Long-term progression

Tools → first expansion (Field Area 2) → coop → barn → greenhouse → town quests → processing machines → skill-gated recipes → optional cosmetics / later on-chain collectibles. The farm should look unrecognizable by the end of Year 1.

---

## 3. Originality

Ten identity candidates. Scores are 1–10.

| Mechanic | Fun | Orig. | Complexity | Replay | MP | Monetization |
| --- | --- | --- | --- | --- | --- | --- |
| **Soil Memory** — tiles store last 3 crops; rotation bonuses, monoculture fatigue, rare “echo” variants | 9 | 8 | 6 | 9 | 6 | 5 |
| **Living Buildings** — barns / coops grow from kits over days, like crops | 8 | 8 | 7 | 7 | 5 | 6 |
| **Ancestral Tools** — tools gain memory traits from *how* they were used | 8 | 9 | 7 | 8 | 4 | 7 |
| Twilight Windows — some harvests only at dawn/dusk | 6 | 6 | 3 | 6 | 3 | 3 |
| Root Network — adjacent crops share water / buffs via underground links | 8 | 7 | 8 | 8 | 5 | 4 |
| Weather Weaving — limited microclimate charms, not full control | 7 | 7 | 7 | 7 | 6 | 5 |
| Hearth Spirit — a farm familiar that evolves with care, never a combat pet | 7 | 6 | 5 | 6 | 7 | 8 |
| Culinary Terroir — dishes remember the *plot* ingredients came from | 7 | 8 | 6 | 7 | 5 | 5 |
| Festival Echoes — seasonal events leave permanent farm traces | 6 | 6 | 5 | 6 | 8 | 6 |
| Living Fences — hedges grow, flower, and fail if neglected | 6 | 6 | 4 | 5 | 4 | 3 |

### Recommended trio (identity, not MVP scope)

1. **Soil Memory** — everyday farming becomes a planning game without combat. Cheap to prototype (tile history ints). High replay. Compatible with later “rare echo” cosmetics.
2. **Ancestral Tools** — long-term attachment to *your* hoe/axe. Supports cosmetic skins later (on-chain optional) without pay-to-win if traits are earned by use.
3. **Living Buildings** — makes construction feel like farming, not a menu checkout. Natural money sink and visible homestead identity.

Do **not** implement these in Phase 0–1. Soil Memory is the first post-MVP candidate (Phase 2 can store `LastCropIds[3]` on `FarmTileState` with no UI).

---

## 4. Farm Design

### Dimensions

- Logical grid: **48 × 48** tiles (1 tile = 1 Unity unit)
- Immediately tillable after clearing: **~32 tiles** (a 4×8 patch plus a few scattered)
- Rest of the yard is weeds, saplings, rocks, broken fence, wild fiber

### Zones (starting)

| Zone | Contents |
| --- | --- |
| Cottage yard | Farmhouse (southwest), sleep cot, starter chest, shipping crate |
| Home field | 4×8 tillable after light clearing |
| Pond | Small pond on the east, decorative rushes |
| Woodlot | Softwood trees, 2–3 stumps, fiber weeds |
| Rock scatter | Stone nodes along the north fence |
| Locked expansion | East gate: Field Area 2 (sign + fence) |
| Town path | Dirt path exits north toward Thatchmere |

### ASCII layout (N up, ~tile sketch)

```
              [ path to Thatchmere ]
                     ||||
    #################||||#################
    #  R R    R      ||||     T T T     #   R = rock
    # R              ||||      T  T     #   T = tree
    #        ~~~~~~~~||||               #   ~ = pond
    #       ~~~~~~~~~~                  #
    #                        WWWWWWWW   #   W = weeds
    #   ####FIELD####        W  W  W    #
    #   # till 4x8  #                   #
    #   ############      [LOCKED GATE] #
    #                                   #
    #  [HOUSE]  [BED]  [CHEST]  [BIN]   #
    #####################################
         Wickstead Hollow  48 x 48
```

House sits on a 6×5 footprint (not tillable). Shipping bin is 2 tiles east of the door. One locked expansion on the east fence.

---

## 5. MVP Economy

Starting coins: **500**. Day length: configurable; default **0.7 real seconds per game minute** (~16.8 real minutes per 24h if unpaused; sleep skips to 06:00).

### Prototype crops

| Crop | Seed | Days | Yield | Sale /ea | Seed ROI (avg) | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Carrot | 10 | 4 | 1–2 (avg 1.4) | 20 | ~18 after seed | Fast tutorial crop |
| Potato | 20 | 6 | 1–3 (avg 2.0) | 18 | ~16 | Multi-yield, no regrow |
| Tomato | 40 | 8 + regrow 3 | 1–2 / pick, 3 picks | 28 | ~80 over life | First regrow lesson |
| Corn | 55 | 12 + regrow 4 | 1–2 / pick, 3 picks | 32 | ~90 | Long commitment |
| Strawberry | 80 | 9 + regrow 3 | 1–2 / pick, 4 picks | 40 | ~140 | Premium spring/summer |

Goldenspore / rare variants are **not** in MVP economy.

Worked example (matches the master prompt): 10 carrot seeds = 100. Harvest 10–15 carrots × 20 = 200–300. Reinvest.

### Tools

| Item | Buy | Upgrade 1 | Stamina / use |
| --- | --- | --- | --- |
| Hoe | 0 (starter) / 80 replace | 400 (wider till later) | 2 |
| Watering can | 0 / 80 | 350 | 1 |
| Axe | 0 / 80 | 450 | 3 |
| Pickaxe | 0 / 80 | 450 | 3 |

### Sinks

| Sink | Cost |
| --- | --- |
| Field Area 2 expansion | 2,500 Coins + 80 Wood + 40 Stone |
| Cottage repair (visual + 4 storage slots) | 800 |
| First backpack upgrade (+12 slots) | 1,200 |
| Sleep is free; fainting (02:00 ignore) later costs 50 and a happiness penalty |

A dedicated carrot-only player should need ~8–10 harvest cycles to afford expansion if they also buy seeds and a tool replace. No exponential loop in MVP.

---

## 6. Crop Database

IDs are stable. Display names may localize later.

| ID | Name | Season | Days | Regrow | Seed | Sale | Yield | Rarity | Special |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| crop.carrot | Carrot | Spring | 4 | no | 10 | 20 | 1.4 | Common | Tutorial crop |
| crop.potato | Potato | Spring | 6 | no | 20 | 18 | 2.0 | Common | Extra yield chance |
| crop.tomato | Tomato | Summer | 8 | 3 | 40 | 28 | 1.5 | Common | First regrow |
| crop.corn | Corn | Summer | 12 | 4 | 55 | 32 | 1.5 | Common | Tall; blocks adjacent view |
| crop.strawberry | Strawberry | Spring/Summer | 9 | 3 | 80 | 40 | 1.4 | Uncommon | High value |
| crop.lettuce | Buttercrisp | Spring | 3 | no | 8 | 14 | 1.0 | Common | Fastest leaf |
| crop.radish | Pepper Radish | Spring | 3 | no | 12 | 16 | 1.0 | Common | Tiny plot filler |
| crop.onion | Lantern Onion | Spring/Autumn | 5 | no | 18 | 22 | 1.2 | Common | Cooking staple |
| crop.bean | Climbing Bean | Spring/Summer | 7 | 2 | 30 | 18 | 1.3 | Common | Needs a stake later |
| crop.wheat | Brindle Wheat | Summer/Autumn | 6 | no | 15 | 12 | 2.0 | Common | Flour chain |
| crop.cabbage | Drum Cabbage | Autumn | 8 | no | 35 | 50 | 1.0 | Common | Single heavy head |
| crop.pumpkin | Hearth Gourd | Autumn | 13 | no | 90 | 140 | 1.0 | Uncommon | Festival crop |
| crop.grape | Lindel Grape | Autumn | 10 | 4 | 70 | 36 | 1.6 | Uncommon | Wine/jam later |
| crop.rice | Vale Rice | Summer | 9 | no | 45 | 24 | 2.2 | Common | Needs wet tile later |
| crop.chili | Ember Chili | Summer | 7 | 3 | 50 | 30 | 1.3 | Uncommon | Buff cooking |
| crop.blueberry | March Berry | Summer | 11 | 3 | 75 | 34 | 1.8 | Uncommon | Bush, not a row |
| crop.garlic | Wick Garlic | Autumn | 5 | no | 22 | 26 | 1.1 | Common | Gift / cooking |
| crop.tea | Softwood Tea | Spring | 14 | 5 | 120 | 48 | 1.2 | Rare | Perennial-like |
| crop.melon | Pond Melon | Summer | 12 | no | 100 | 160 | 1.0 | Uncommon | Heavy; 2-tile later |
| crop.snowroot | Snowroot | Winter | 10 | no | 60 | 70 | 1.2 | Rare | Only outdoor winter crop |

Prototype implements the first five. The rest are authored as definitions when Phase 2 crop content expands.

---

## 7. First Animals

Not in Phase 0–1. Spec locked so Phase 7 does not invent economy.

### Chicken — `animal.chicken`

| Field | Value |
| --- | --- |
| Purchase | 400 Coins (hatchling) |
| Housing | Coop, 4 birds at tier 1 |
| Food | 1× `item.feed.chicken` / day (8 Coins) or 1 wheat / 2 corn |
| Product | `animal_product.egg` every **1 day** if happiness ≥ 40 and fed |
| Fine egg | 20% if happiness ≥ 70 |
| Rare egg | 2% if happiness ≥ 90 for 5 consecutive days |
| Egg sale | 40 / Fine 60 / Rare 200 |
| Happiness | +8 pet, +10 feed, −15 unfed, −8 filthy coop |
| Break-even | ~12–14 days if well cared |

### Cow — `animal.cow`

| Field | Value |
| --- | --- |
| Purchase | 1,800 Coins |
| Housing | Barn, 2 cows at tier 1 |
| Food | 2× `item.feed.hay` / day (12 Coins each) |
| Product | `animal_product.milk` every **2 days** if adult (8 days to adult) |
| Fine / Premium | 25% / 5% at happiness ≥ 75 / 90 |
| Milk sale | 90 / Fine 130 / Premium 220 |
| Happiness | +6 brush, +8 feed, +5 outdoor spring/summer, −20 unfed |
| Break-even | ~20–24 days plus building cost |

No genetics, no breeding in first animal pass.

---

## 8. Technical Architecture

```
┌─────────────────────────────────────────────┐
│                 Unity Client                │
│  Player · Camera · Interaction · UI (view)  │
└─────────────────────┬───────────────────────┘
                      │ intentions / local sim
┌─────────────────────▼───────────────────────┐
│             Gameplay Systems                │
│  Inventory · FarmGrid · Crops · Time ·      │
│  Economy.Wallet · Skills (later)            │
│  Authoritative *rules* live here in proto.  │
└─────────────────────┬───────────────────────┘
                      │ ISaveable / GameSaveData
┌─────────────────────▼───────────────────────┐
│        Save / Backend Abstraction           │
│              ISaveService                   │
│     LocalSaveService (Phase 0–5)            │
│     ServerSaveService (Phase 11+)           │
└─────────────────────┬───────────────────────┘
                      │ HTTPS later
┌─────────────────────▼───────────────────────┐
│         Backend (not this milestone)        │
│  Auth · farm APIs · inventory APIs · logs   │
└─────────────────────┬───────────────────────┘
                      │
┌─────────────────────▼───────────────────────┐
│  Database: users, farms, tiles, inventories │
│  No row per grass blade                     │
└─────────────────────────────────────────────┘

Optional, isolated, Phase 14 only:

   Gameplay ─/─► Web3/ ─► Solana Service ─► Chain
   Wallet is a linked identity, never the account.
```

### Layer purpose

| Layer | Purpose |
| --- | --- |
| Unity Client | Presentation, input, feel. Never “give me 500 pumpkins.” |
| Gameplay Systems | Rules, validation, runtime state. Modular, no `GameManager` god. |
| ISaveService | Swap local JSON for cloud/server without rewriting systems. |
| Backend | Future authority for valuable actions (harvest, trade, sale). |
| Database | Persist farm/inventory/time only. |
| Solana Service | Verify ownership of rare cosmetics / deeds. Never crops, wood, stamina. |

Hybrid rule: tomatoes stay in the inventory table. A founder farmhouse skin may later live on-chain. Game account is the player; wallet is optional.

Private farms: visitors (Phase 12) cannot destroy, steal, or harvest valuables without permission.

---

## 9. Unity Folder Structure

```
Assets/
├── _Game/
│   ├── Art/{Characters,Environment,Crops,Animals,UI,VFX,Icons}/
│   ├── Audio/{Music,Ambience,SFX}/
│   ├── Animations/
│   ├── Materials/
│   ├── Prefabs/{Player,Farm,Items,World,UI}/
│   ├── Scenes/                      # Bootstrap.unity
│   ├── ScriptableObjects/{Items,Crops,Animals,Tools,Recipes,Buildings,Resources,Quests,NPCs}/
│   ├── UI/
│   ├── Data/
│   └── Scripts/
│       ├── Core/          # Bootstrap, GameServices, time, events
│       ├── Player/
│       ├── Camera/
│       ├── Interaction/
│       ├── Farming/
│       ├── Crops/
│       ├── Animals/
│       ├── Inventory/
│       ├── Items/
│       ├── Crafting/
│       ├── Buildings/
│       ├── Economy/
│       ├── Resources/
│       ├── World/
│       ├── NPC/
│       ├── Quests/
│       ├── Skills/
│       ├── Saving/
│       ├── Networking/    # stub
│       ├── Backend/       # stub
│       ├── Web3/          # stub
│       ├── Debug/
│       └── Editor/
├── Plugins/
└── ThirdParty/
```

---

## 10. C# Architecture

Namespaces: `Hearthroot.*`. ScriptableObjects = static definitions. Runtime state = `[Serializable]` POCOs.

| Type | Responsibility |
| --- | --- |
| `GameBootstrap` | Builds prototype world, registers services, owns Play-mode entry. Not a rules dump. |
| `GameServices` | Thin `Register/Get` registry. No tick, no economy math. |
| `GameTimeService` + `GameTimeDriver` | Clock, seasons, day events. |
| `PlayerController` | Orchestrates motor / input / interact. |
| `PlayerMotor` | CharacterController move / sprint / gravity. |
| `PlayerInteractor` | Facing query, tile highlight, E. |
| `IInteractable` | World objects. Player does not special-case NPCs. |
| `ThirdPersonCamera` | Orbit, zoom, collision. No Cinemachine required. |
| `Inventory` / `InventorySlot` / `Hotbar` | Logic only. UI is a view. |
| `ItemDefinition` / `ItemDatabase` / `ItemStack` | Catalog + stacks. IDs are dotted strings. |
| `Wallet` | Coins. Persistable. |
| `FarmGrid` / `FarmTileState` | Grid data. Till/plant gameplay is Phase 2. |
| `CropDefinition` / `CropRuntimeState` | Crop catalog + instance state. |
| `ToolController` (Phase 2) | Validates hoe/can/axe/pick. Phase 1 only stubs swing. |
| `ISaveService` / `LocalSaveService` | Atomic JSON slots. |
| `GameSaveData` | Versioned DTO: player, inventory, time, empty farm lists. |
| `DevCheats` | Editor / Development-build only. |

No `GameManager.cs` that owns farming + inventory + weather + multiplayer.

---

## 11. Development Roadmap

| Milestone | Phases | Exit criteria |
| --- | --- | --- |
| Empty Unity project | 0 | Folders, packages, coding standards, item/save architecture |
| Walk Wickstead Hollow | 1 | Move, camera, interact, HUD, F5/F9 save |
| **Playable farming prototype** | 2 | Till, plant 5 crops, water, grow, harvest |
| Economy closed loop | 3 | Shop seeds, shipping bin, coins |
| World resources | 4 | Trees, rocks, axe, pickaxe |
| Persistence complete | 5 | Farm + resources + player + time survive reload |
| **Full MVP** | 6 | Feel (audio, juice). Loop is fun. |
| Animals | 7 | Chicken, cow, products |
| Town | 8 | Thatchmere, shops, NPC schedules, 3 quests |
| Craft / cook / machines | 9 | |
| Progression | 10 | Skills, expansions, collections |
| Backend authority | 11 | Accounts, APIs, logs |
| Private multiplayer | 12 | Visits + permissions |
| Off-chain marketplace | 13 | |
| Solana | 14 | Wallet link, verify rare assets only |

**Current implementation milestone: Phase 0 + Phase 1 only.**

Do not add blockchain to fix a boring farm loop.

---

## 12. Risk Analysis

| Risk | Rating | Mitigation |
| --- | --- | --- |
| Scope | **Critical** | MVP list is a hard cut. Phases are sequential. No town/animals/Web3 until the daily loop is fun. |
| Multiplayer | High | Instanced private farms first. Permissions before shared simulation. |
| Economy | High | Concrete sinks. Offline production caps. No token. |
| Farming repetition | High | Soil Memory + juice + expansions after MVP, not more crop *types* first. |
| Art production | High | Primitives + SO-driven swaps. Stylized bar is readable, not AAA. |
| Backend | Medium | `ISaveService` seam now; authority later. |
| Security | High (later) | Never trust client inventory; no keys in client. |
| Web3 | **Critical** if early | Isolated folder. Optional. No gameplay token. |
| Bots | High (online) | Rate limits, server harvest, captcha only if needed. |
| Marketplace | High | Off-chain items server-validated; chain only for tokenized cosmetics. |
| Legal / regulatory | High | No investment language. Cosmetics, not securities. Region-aware later. |
| Player acquisition | Medium | Steam-first cozy pitch. Web3 marketing never leads. |

---

## Key Decisions

1. **Hearthroot** is the title; Wickstead Hollow / Brindlewick / Thatchmere are locked place names.
2. **PC Unity prototype first.** Mobile / Steam / Web come after the loop works.
3. **Private instanced farms.** No shared world simulation in v1.
4. **Coins, not a token.** Token policy questions must all be answered before any token exists.
5. **ScriptableObjects = definitions; runtime = POCOs.**
6. **`ISaveService` is the persistence seam.** Local JSON now.
7. **Game account is identity.** Wallet is optional and linked.
8. **Soil Memory + Ancestral Tools + Living Buildings** are the identity trio; not MVP.
9. **Phase 0+1 only this milestone:** architecture + walk/interact/save.
10. **Web3 code lives in `Scripts/Web3/` and cannot be a gameplay dependency.**

---

## Open Questions

These are product choices, not blockers for Phase 0–1:

1. Should Soil Memory be visible to the player in Phase 2 (tile tint) or hidden until a “soil almanac” item?
2. Is the first shop a farmhouse ledger (stay on farm) or a walk to Thatchmere in Phase 3?
3. Permadeath of crops on season change vs. a wither grace day?

---

## PR Plan

### PR 0 — Project scaffold
- **Files:** `Packages/`, `ProjectSettings/`, folder tree, `README.md`, `Docs/CODING_STANDARDS.md`, Web3/Networking/Backend stubs
- **Deps:** none
- **Description:** Unity 2022.3 Hub-openable project.

### PR 1 — Phase 0 core data
- **Files:** `Scripts/Core`, `Items`, `Inventory`, `Economy`, `Saving`, `Crops` (defs), `Farming` (data), `Resources` (defs)
- **Deps:** PR 0
- **Description:** IDs, inventory logic, wallet, time, local save DTO + `LocalSaveService`.

### PR 2 — Phase 1 player slice
- **Files:** `Scripts/Player`, `Camera`, `Interaction`, `Debug`, `GameBootstrap`, `PrototypeWorldBuilder`
- **Deps:** PR 1
- **Description:** Walk Wickstead Hollow, E-interact, HUD, F5/F9.

### PR 3 — Phase 2 farming
- **Files:** `Farming` gameplay, crop controller, tools
- **Deps:** PR 2

### PR 4 — Phase 3 economy
- **Files:** shop, shipping bin
- **Deps:** PR 3

### PR 5 — Phase 4 resources
- **Files:** resource nodes, axe/pick
- **Deps:** PR 3

### PR 6 — Phase 5–6 feel + full persist
- **Deps:** PR 3–5

Later PRs follow Phases 7–14. No Solana PR before Phase 11 backend exists.

---

*End of pre-production package. Implementation stops at Phase 0 + Phase 1 until the walk/interact/save slice is solid.*
