# Networking (stub)

Private instanced farms, visit/invite, and co-op permissions live here **later**.

Phase 0+1 rules:

- No Netcode for GameObjects, Mirror, or custom socket layer.
- The farm is a local single-player instance.
- Other players must never be able to destroy crops, empty storage, or edit terrain.

When networking exists, the owner remains authoritative over their farm. Visitors use explicit permission tiers (visitor, helper, co-owner). Do not put netcode in `Player`, `Farming`, or `Inventory` folders.
