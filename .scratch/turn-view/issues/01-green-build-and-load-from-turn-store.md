# 01: Green build and load from turn in the playthrough store

**What to build:** Make the build pass again and give the playthrough store a working **load from turn**, with Undo and Retry still working on top of it. The last commit left a half-built `rewind` and a viewed-turn column without a migration, so typecheck fails. This ticket is the prefactor the other tickets build on. See the spec's Implementation Decisions (Schema, Playthrough store interface, Store seam) and Further Notes in `.scratch/turn-view/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] A migration adds the nullable viewed-turn column. Existing playthroughs read back with no viewed turn.
- [x] The renderer API, preload bridge and IPC expose **load from turn** (renamed from `rewind`) and no undo. Set viewed turn may stay declared but unimplemented until ticket 04, as long as the build passes.
- [x] Load from turn deletes exactly the turns after the given turn in one transaction. It makes that turn current, takes the status from its snapshot (reopening an ended playthrough), clears the viewed turn, treats the current turn as a no-op, and rejects turn numbers below 1. Loading from turn 0 (every turn deleted) stays available internally, for Regenerate turn on turn 1.
- [x] The play screen's Undo last turn and Retry last turn behave as before, now going through load from turn.
- [x] The store's database connection can be replaced by tests with an in-memory database that has the real migrations applied. Production still opens the user-data file.
- [x] Store tests in the Node test project cover every load from turn criterion above, seeding turns directly with no model.
- [x] `pnpm knip`, `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm prettier:check` pass.

## Comments

Resolved on the `turn-view` integration branch by commit e043f56. Code-review fixes landed in 198d1f9.
