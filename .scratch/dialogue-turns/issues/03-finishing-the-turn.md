# 03: "Finishing the turn…" while the turn wraps up

**What to build:** While the wrap-up request runs, turn progress reports a finishing phase. The play screen shows "Finishing the turn…" where the suggested actions will appear. The narration written so far stays on screen. See the spec: `.scratch/dialogue-turns/spec.md`.

This ticket also includes the hand check against LM Studio for the whole spec.

**Blocked by:** 02 (Three-request turn with plain-text narration)

**Status:** ready-for-agent

- [ ] The progress type has a field for the finishing phase, and the turn engine sets it when the wrap-up request starts
- [ ] The play screen shows "Finishing the turn…" during that phase and drops it when the turn is saved
- [ ] A turn engine test checks the finishing phase comes after the narration
- [ ] A play screen component test checks "Finishing the turn…" is shown during the finishing phase
- [ ] Hand check against LM Studio: talk to an NPC over a few turns. Speech is in double quotes and never cut off, characters answer fully, the turn ends on the player's move, the paragraph counts mostly land in range, and turns take only a few seconds longer. Results recorded under the ticket's Comments
- [ ] Quality checks and the test suite pass
