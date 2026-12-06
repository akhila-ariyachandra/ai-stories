# 02: Saved turns show without storyteller sections

**What to build:** A turn that was saved before ticket 01 can still have a section such as "Secret notes:" in its narration. The play screen now shows a saved turn's narration through the shared helper from ticket 01, so that section is hidden. The saved text isn't changed, and its hidden part isn't moved into Secret notes. See the spec: `.scratch/hidden-sections/spec.md`.

**Blocked by:** 01 (New turns keep storyteller sections out of the narration)

**Status:** ready-for-agent

- [x] The play screen shows a saved turn's narration without any section, using the shared helper
- [x] Narration with no section shows exactly as before
- [x] A play screen component test, like the existing ones, shows a saved turn with a "Secret notes:" section rendered without it
- [x] Quality checks and the test suite pass
