# Hearthroot C# Coding Standards

Applies to all gameplay and tooling C# under `Assets/_Game/Scripts/`. Unity 2022.3 LTS, C# 9 as supported by the editor.

## Namespaces

Use `Hearthroot` plus the feature area. Match the folder when practical.

```
Hearthroot.Core
Hearthroot.Player
Hearthroot.Camera
Hearthroot.Interaction
Hearthroot.Farming
Hearthroot.Crops
Hearthroot.Animals
Hearthroot.Inventory
Hearthroot.Items
Hearthroot.Crafting
Hearthroot.Buildings
Hearthroot.Economy
Hearthroot.Resources
Hearthroot.World
Hearthroot.NPC
Hearthroot.Quests
Hearthroot.Skills
Hearthroot.Saving
Hearthroot.Networking
Hearthroot.Backend
Hearthroot.Web3
Hearthroot.Debug
```

Do not put gameplay types in the global namespace. Do not use `Hearthroot.Managers` as a dumping ground.

## Composition, not a god object

There is **no** `GameManager` that owns time, player, farm, UI, save, and economy.

- `GameBootstrap` exists to construct the play session, register services, and start the first scene or runtime prototype.
- `GameServices` is allowed only as a **thin registry** populated by `GameBootstrap`. It stores references that were constructed elsewhere. It is not allowed to contain gameplay rules, tick loops, or feature logic.
- Prefer constructor / `Initialize(...)` injection into systems that need collaborators. Do not hide a web of hidden static lookups behind `GameServices.Get<T>()` when a direct reference is cheaper and clearer.
- Feature systems (`FarmGrid`, `Inventory`, `PlayerInteractor`, save writers) own their own data and expose small public APIs.

## ScriptableObjects are definitions only

ScriptableObjects under `Assets/_Game/ScriptableObjects/` describe **authoring data**:

- item / crop / animal / tool / recipe / building / resource / quest / NPC definitions
- tuning, icons, prefab refs, display names

They must **not** hold per-save or per-instance runtime state (growth timers, stack counts, friendship, farm layout). Runtime state is a serializable POCO (plain C# class or struct) that references a definition by id.

```
ItemDefinition : ScriptableObject     // id, name, maxStack, icon
ItemStack                           // itemId, count
CropDefinition : ScriptableObject     // stages, seasons, yield
CropInstanceState                   // definitionId, plantedDay, water, quality
```

Lookup tables (`ItemDatabase`, etc.) resolve ids → definitions. They do not mutate instances.

## Runtime state is serializable POCO

- Save-facing types are `[Serializable]` classes/structs with stable field names.
- Prefer explicit ids (`string` or `int`) over Unity object references in save data.
- Do not serialize `MonoBehaviour` instances, scene handles, or ScriptableObject asset refs into the save blob.
- Keep save DTOs free of UnityEngine types except where a dedicated mapper converts them.

## Interfaces for seams

Use interfaces at system boundaries, especially:

- `ISaveService` / `ISaveable` — persist and restore. Local file in Phase 1; a future backend can implement the same contract.
- `IInteractable` — world objects the player can use with E.
- Optional later: `IInventory`, `IFarmAuthority`, wallet / commerce ports.

Gameplay talks to the interface. Concrete implementations live next to their feature, not inside UI or bootstrap.

## Events over tight coupling

- Systems announce facts (`CropHarvested`, `InventoryChanged`, `TimeOfDayChanged`).
- UI, audio, and quests subscribe. Producers must not reach into canvas objects or other feature MonoBehaviours to “update the HUD.”
- Prefer C# events, a small typed event bus, or UnityEvents on a specific component. Do not broadcast untyped strings as the primary API.
- Unsubscribe on disable/destroy.

## Services and statics

Allowed:

- `const` / `static readonly` for ids and tuning that is not instance state.
- Extension methods.
- `GameServices` as a bootstrap-filled registry (see above).

Not allowed:

- Static service locators that construct hidden singletons on first access (`Something.Instance` that `new`s itself).
- Static mutable gameplay state (`public static int Gold`).
- `DontDestroyOnLoad` managers that accumulate every system “just in case.”

## Web3 isolation

All wallet, Solana, and on-chain code lives under `Assets/_Game/Scripts/Web3/` in `Hearthroot.Web3`.

- Gameplay, inventory, crops, economy, and save **must compile and run** with that folder empty of implementations.
- Do not reference Web3 types from `Hearthroot.Farming`, `Hearthroot.Inventory`, or other core namespaces.
- If a future cosmetic or deed needs an ownership check, add a narrow optional interface in Core/Backend and implement it in Web3.

## Cheats and debug

Debug commands, god mode, give-item, skip-day, and similar tools live in `Hearthroot.Debug` and must be compiled only in editor or development builds:

```csharp
#if UNITY_EDITOR || DEVELOPMENT_BUILD
// cheat implementation
#endif
```

Shipping player builds must not include cheat menus or hotkeys.

## General C# / Unity style

- One public type per file; file name matches the type.
- Fields: `[SerializeField] private` for inspector data. No public fields except serializable DTO members.
- Methods: `PascalCase`. Private fields: `_camelCase` or `camelCase`, pick one per file and stay consistent (`_camelCase` preferred).
- Avoid LINQ in `Update` / per-tile hot paths. Fine in editor, boot, and infrequent UI.
- No empty `Update` methods. Cache `GetComponent` results.
- Use TextMeshPro for UI text. Use the Input System for Phase 1 player input (project Active Input Handling is **Both** so the editor still opens if that wiring is incomplete).
- Comments explain non-obvious constraints, not what the next line does.

## Networking and backend (future)

No netcode or server authority in Phase 0+1. When those folders grow:

- Private instanced farms; the owner is authoritative over their tiles and inventory.
- `ISaveService` remains the client seam; a backend implementation can replace the local file writer without rewriting farming code.
