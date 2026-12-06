# 02: Drop Characters that are also NPCs

**What to build:** If the model still lists someone as both a Character and an NPC, the generated world keeps them only as an NPC. A Character whose name matches an NPC's name, ignoring case and surrounding spaces, is dropped. If no Characters are left, generation fails with an error saying the generated world had no Characters to play as, and nothing is saved. See the spec: `.scratch/generated-characters/spec.md`.

**Blocked by:** 01 (The world generator knows who the Characters are)

**Status:** ready-for-agent

- [ ] A Character matching an NPC's name, in any case and with surrounding spaces ignored, is dropped from the saved world
- [ ] The NPC is kept
- [ ] If no Characters are left, generation throws a clear error and no world is saved
- [ ] Tests through the world generator against the mock model, as set up in ticket 01, cover all three
- [ ] Quality checks and the test suite pass
