# 03: Load from this turn

**What to build:** On an earlier turn, the player can **load from turn**. After a confirmation that says how many turns will be deleted, every later turn is permanently deleted and the viewed turn becomes the current turn. A finished playthrough reopens. Undo last turn goes away. See user stories 15–22, 38 and 40, and the Confirmation decision in `.scratch/turn-view/spec.md`.

**Blocked by:** 01 (Green build and load from turn in the playthrough store), 02 (One turn per view with navigation)

**Status:** ready-for-agent

- [ ] Earlier turns show a **Load from this turn** button. The current turn does not.
- [ ] The app's confirmation dialog takes the confirm button's label from the caller. Delete flows still say "Delete forever", and this flow says "Load from turn N". The description states how many turns will be deleted, and the confirm button keeps the agent-approval marker.
- [ ] Cancelling changes nothing. Confirming calls load from turn with the viewed turn, then shows that turn as the current turn with its suggested actions and action box.
- [ ] Loading from an earlier turn of a finished playthrough reopens it.
- [ ] Load from this turn is disabled while a turn is being written.
- [ ] The Undo last turn button is removed.
- [ ] The agent-driven play-screen test covers refusing (nothing called), approving (the right turn number), the deletion count in the confirmation text, and an ended playthrough. Existing delete-flow tests still pass.
- [ ] Quality checks pass.
