# 02: The opening turn starts on its own

**What to build:** Pressing Start playthrough creates the playthrough, opens the play screen at once, and begins the opening turn without the player pressing anything. The player watches the opening turn's progress there. If they leave and come back while it's still being written, the screen says "Writing the opening turn…" and shows turn 1 as soon as it's done. Only Start playthrough begins the opening turn automatically. Opening an older playthrough with no turns still waits for Begin story. Spec: `.scratch/opening-turn/spec.md`.

**Blocked by:** 01 (Begin story writes the opening turn)

**Status:** ready-for-agent

- [ ] Start playthrough returns before turn 1 exists, and the opening turn is written in the background in the main process, carrying on if the player leaves the play screen.
- [ ] A playthrough's summary and detail say whether a turn is being written for it right now.
- [ ] While a playthrough with no turns is having its opening turn written, the play screen shows the streamed progress, or "Writing the opening turn…" if there's no progress to show, instead of Begin story.
- [ ] The play screen refetches the playthrough while a turn is being written, so turn 1 appears when it's done, even after the player has left and come back.
- [ ] If the opening turn started by Start playthrough fails, the play screen shows the error with Begin story, as in ticket 01.
- [ ] Opening a playthrough with no turns that isn't being written doesn't start the opening turn.
- [ ] Store and screen tests cover the above.
