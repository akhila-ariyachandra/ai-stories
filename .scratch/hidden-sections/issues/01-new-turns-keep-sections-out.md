# 01: New turns keep storyteller sections out of the narration

**What to build:** When the storyteller writes a section such as "Secret notes:" or "**Character thoughts:**" into a new turn's narration, everything from that label to the end is cut from the narration. The cut part is added to the turn's Secret notes instead. The player never sees it in the narration, even while the turn streams in. In storyteller mode it appears with the turn's Secret notes, and the storyteller reads it back in later turns. See the spec: `.scratch/hidden-sections/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] A shared helper splits narration text, finished or partial, into the story, formatted as narration is today, and the hidden text from the first section's label onward
- [x] A section starts at either:
  - a line that is only a label ending in a colon (plain, bold or a heading)
  - a line starting with a known storyteller label and a colon (secret notes, notes, character thoughts, thoughts, OOC, author's note, evaluation, where and when, suggested actions), ignoring case

  Dialogue such as `Marta: "Not here."` stays as story

- [x] Streaming progress shows only the story part
- [x] The saved narration is the story part
- [x] The hidden text is added to the turn's Secret notes after the wrap-up's notes, separated by a blank line
- [x] The wrap-up request, keyword matching and NPC detection use only the story part
- [x] A narration that is only a section fails the turn like empty narration
- [x] Unit tests for the helper cover the cases listed in the spec's Testing Decisions
- [x] Turn engine tests against the mock model cover the turn behaviour above
- [x] Quality checks and the test suite pass
