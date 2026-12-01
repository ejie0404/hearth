# Hearthroot

A farming RPG & life sim with a **live playable 2D Web + Fastify API + Solana Devnet monorepo** (`apps/web`, `apps/api`, `Packages/shared`, `Solana/`) alongside the legacy vanilla-JS prototype (`MineralTown2D/`) and Unity 3D Phase 0+1 scaffold (`Assets/`).

## Quick Start — Playable Web Monorepo (Recommended)

```bash
npm install
npm run dev          # Starts API (:8080) and React+Vite Web client (:5173)
# Or double-click Play-Hearthroot-Web.bat on Windows
```

### Verification Commands

```bash
npm run typecheck    # TypeScript checks across @hearthroot/shared, api, and web
npm test             # Shared, API integration & security, Web grid-movement, and MineralTown2D tests
npm run build        # Production builds for shared, api, and web
py EconomySim/simulate_economy.py
```

### Web Controls (Exact Square-by-Square GBA Movement)
- **WASD / Arrows:** Move 1 square at a time · **Shift:** Sprint
- **Space / E:** Use Tool / Interact / Talk / Place Held Item / Fishing Combo
- **1–7 / Mouse Wheel:** Select Tool (Hoe, Water, Sickle, Axe, Hammer, Rod, Seeds) · **Q:** Cycle Seed
- **B:** Bag & Workbench · **F:** Friends · **M:** P2P Market · **R:** Land Rentals & Mailbox · **G/O:** Gender/Outfit · **Esc:** Settings

---

## Unity 3D Scaffold (Phase 0 + Phase 1)

**Company:** Hearthroot  
**Product:** Hearthroot  
**Version:** 0.1.0  
**Unity:** 2022.3.50f1 LTS  
**Render pipeline:** Universal Render Pipeline (URP)  
**Color space:** Linear

---

## Open the project in Unity Hub

1. Install [Unity Hub](https://unity.com/download).
2. In Hub, install **Unity 2022.3.50f1 LTS** (or another **2022.3.x** LTS if 50f1 is unavailable).
3. Required modules:
   - **Windows Build Support (IL2CPP)** (and/or Mono)
   - Optional later: Mac Build Support, Android, etc. Do not optimize Phase 0+1 for those platforms.
4. In Hub, choose **Add** → **Add project from disk** → select this folder:
   - `D:\Farm Game V2`
5. Open the project. First import will resolve packages from `Packages/manifest.json` and generate `Library/`, `Temp/`, and `Packages/packages-lock.json`.

If Hub offers a newer 2022.3 patch, staying on **2022.3.x** is acceptable. Do not jump to Unity 6 / 2023 for this milestone.

---

## First-open setup (URP)

This scaffold does **not** ship a binary URP pipeline asset (those are fragile without the Editor). After the project opens:

1. Create folder `Assets/_Game/Settings/` if it does not exist.
2. **Assets → Create → Rendering → URP Asset (with Universal Renderer)**.
3. Name it `HearthrootURP` and save it under `Assets/_Game/Settings/`.
4. **Edit → Project Settings → Graphics** → assign `HearthrootURP` as the **Scriptable Render Pipeline Settings**.
5. **Edit → Project Settings → Quality** → assign the same URP asset on the active quality levels.
6. Confirm **Player → Other Settings → Color Space** is **Linear**.
7. Confirm **Player → Other Settings → Active Input Handling** is **Both**.  
   Phase 1 uses the Input System package; **Both** keeps the project open if that setup is incomplete.

Cinemachine is in the package manifest for a possible later camera pass. Phase 1 gameplay camera is a **custom** follow camera, not Cinemachine.

---

## What Phase 0 + Phase 1 includes

### Phase 0 — Project foundation

- Unity 2022.3 LTS project settings (PC, URP, Linear, Input System + Both)
- Package manifest (URP, Input System, TextMeshPro, uGUI, Cinemachine)
- `_Game` folder map and ScriptableObject / script seams
- Coding standards (`Docs/CODING_STANDARDS.md`)
- Isolated stubs for Networking, Backend, and Web3 (no implementation)

### Phase 1 — Local playable slice

Owned by the gameplay agent (C# / scenes). Expected systems:

- `GameBootstrap` + thin `GameServices` registry
- Third-person player move / sprint
- Custom third-person camera (mouse look + follow)
- Interaction (E)
- Inventory + 1–9 hotbar
- Pause (Esc)
- Core data: item / crop / tool ScriptableObject **definitions** + serializable runtime state
- `Assets/_Game/Scenes/Bootstrap.unity` — empty anchor scene. `GameBootstrap` still builds the farm at runtime if you press Play in any scene.

**Not in this milestone:** multiplayer, private farm instances, server authority, Solana / wallets, marketplace, festivals, or live ops.

---

## Controls (Phase 1)

| Input | Action |
| --- | --- |
| WASD | Move |
| Mouse | Camera look / orbit |
| Shift | Sprint |
| E | Interact |
| Tab | Inventory |
| 1–9 | Hotbar |
| Esc | Pause |
| LMB | Use tool (procedural swing) |
| F5 | Save (`slot0`) |
| F9 | Load (`slot0`) |
| F1–F4, F6 | Dev cheats (Editor / Development builds only) |

---

## Web3 / Solana

**Not in this milestone.** Wallet connect, on-chain assets, and Solana services must stay out of gameplay assemblies. Offline play must never require a wallet. See `Assets/_Game/Scripts/Web3/README.md`.

---

## Folder map

```
D:\Farm Game V2\
├── README.md
├── Docs\
│   └── CODING_STANDARDS.md
├── Packages\
│   └── manifest.json          # Unity regenerates packages-lock.json
├── ProjectSettings\
└── Assets\
    ├── Plugins\
    ├── ThirdParty\
    └── _Game\
        ├── Art\               # Characters, Environment, Crops, Animals, UI, VFX, Icons
        ├── Audio\             # Music, Ambience, SFX
        ├── Animations\
        ├── Materials\
        ├── Prefabs\           # Player, Farm, Items, World, UI
        ├── Scenes\            # Bootstrap.unity (Phase 1 agent)
        ├── ScriptableObjects\ # Items, Crops, Animals, Tools, Recipes, Buildings, Resources, Quests, NPCs
        ├── UI\
        ├── Data\
        └── Scripts\
            ├── Core\          # Bootstrap, GameServices, time, events
            ├── Player\
            ├── Camera\        # Custom gameplay camera
            ├── Interaction\
            ├── Farming\
            ├── Crops\
            ├── Animals\
            ├── Inventory\
            ├── Items\
            ├── Crafting\
            ├── Buildings\
            ├── Economy\
            ├── Resources\
            ├── World\
            ├── NPC\
            ├── Quests\
            ├── Skills\
            ├── Saving\        # ISaveService seam
            ├── Networking\    # stub only
            ├── Backend\       # stub only
            ├── Web3\          # stub only
            └── Debug\         # editor / dev-build cheats
```

Keep authored content under `Assets/_Game/`. Third-party plugins go in `Assets/ThirdParty/` or `Assets/Plugins/`. Do not dump gameplay scripts at the Assets root.

---

## Source control

Commit `Assets/`, `Packages/`, `ProjectSettings/`, and `Docs/`. Ignore `Library/`, `Temp/`, `Obj/`, `Logs/`, `UserSettings/`, generated IDE files. See `.gitignore`.
