# Backend (stub)

Future server authority, accounts, and authoritative inventory/economy live here.

Phase 0+1 rules:

- No live server, no login gate, no cloud save requirement.
- Persistence uses the local `ISaveService` implementation in `Hearthroot.Saving`.

`ISaveService` is the seam: a file-backed writer now, a backend-backed writer later, same gameplay call sites. Do not scatter `File.WriteAllText` through feature systems.
