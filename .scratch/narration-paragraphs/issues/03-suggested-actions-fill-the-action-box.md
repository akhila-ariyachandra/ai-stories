# 03: Suggested actions fill the action box

**What to build:** Clicking a suggested action puts it in the action box instead of taking the turn. It replaces whatever was there, and the action box gets focus with the cursor at the end of the text. The storyteller direction is left as it is. The player edits the action if they want, then presses Act or Enter to send it. Agents work the same way: pressing a suggested action fills the box, then pressing Act takes the turn. Spec: `.scratch/narration-paragraphs/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Pressing a suggested action fills the action box with it, replacing typed text, and doesn't take a turn.
- [ ] After pressing a suggested action, the action box has focus with the cursor at the end.
- [ ] Pressing Act or Enter then takes the turn with that action, and any storyteller direction is kept.
- [ ] Play screen tests cover the above, and existing tests that expected a suggested action to take a turn are updated.
