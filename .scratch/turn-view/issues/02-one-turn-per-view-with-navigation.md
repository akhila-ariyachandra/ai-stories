# 02: One turn per view with navigation

**What to build:** The play screen shows one turn at a time, the **viewed turn**, with a navigation bar to move between turns. Suggested actions and the action box live only on the **current turn**. The viewed turn is held only in the screen for now; ticket 04 saves it. See the spec's Solution, user stories 1–14, 28–32 and 36, and the Play screen and Navigation bar decisions in `.scratch/turn-view/spec.md`.

**Blocked by:** 01 (Green build and load from turn in the playthrough store)

**Status:** resolved

- [x] The page renders exactly one turn. The world's opening text sits above turn 1, or on its own with the action box before any turn exists.
- [x] A navigation bar has Previous turn, Next turn and Current turn buttons, a "Turn X of N" status, and a Go to turn number field limited to 1–N. Buttons are disabled at the ends, and out-of-range numbers are refused.
- [x] The three suggested actions, the action box, the storyteller direction field and **Regenerate turn** (renamed from Retry last turn, same behaviour) appear only on the current turn.
- [x] Earlier turns show a note that says which turn is being read and where the story continues to.
- [x] Taking a turn shows the new turn's page with the streamed story. Navigation is disabled until it finishes.
- [x] Changing the viewed turn scrolls the story to the top, and a streaming turn follows the end of the text.
- [x] Storyteller details (evaluation, secret information, fired triggers) still show for any viewed turn in storyteller mode.
- [x] Every new control has a unique accessible name. The agent-driven play-screen test covers navigation, the end states and what appears only on the current turn.
- [x] Quality checks pass.

## Comments

Resolved on the `turn-view` integration branch by commit be2010b. Code-review fixes landed in 198d1f9.
