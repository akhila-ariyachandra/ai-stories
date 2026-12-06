# 01: Begin story writes the opening turn

**What to build:** A playthrough with no turns opens on a Begin story button instead of the world's Background and an action box filled with the First action. Pressing Begin story has the storyteller write the opening turn (turn 1) from the Background and the First action, sent on the player's behalf with its placeholders filled in. Turn 1 then shows that action like any other turn. If the opening turn fails, the playthrough keeps no turns, and the play screen shows the error beside Begin story so the player can try again. In the Library, a playthrough with no turns reads "Not started". This works for every playthrough with no turns, including ones started before this change. Spec: `.scratch/opening-turn/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A playthrough with no turns shows Begin story, and no turn navigation, action box, suggestions, Regenerate turn or Load from this turn. Its tracked values are read-only.
- [ ] The play screen never shows the Background, and never fills the action box with the First action.
- [ ] Begin story writes turn 1 with the First action as its action, with placeholders filled in for turn 1 and no guidance. Turn 1 then shows as the current turn, with its action and three suggested actions.
- [ ] Begin story refuses a playthrough that already has turns, and one that already has a turn being written.
- [ ] A world with a blank First action still gets an opening turn. The storyteller is told to begin the story from the Background instead of being given an empty action, and turn 1 shows no action.
- [ ] If Begin story fails, the playthrough is kept with no turns, and the play screen shows the error next to Begin story. The error is kept in memory only and is cleared when the next attempt starts.
- [ ] Begin story is a plain named button that an agent can press without the person's approval.
- [ ] The Library's Continue card reads "Not started" for a playthrough with no turns.
- [ ] Regenerate turn and Load from this turn on turn 1 keep working, with Regenerate replaying the saved First action.
- [ ] Store, prompt and screen tests cover the above, and existing tests that expected the Background or the pre-filled First action are updated.
