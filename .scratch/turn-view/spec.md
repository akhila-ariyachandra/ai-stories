# Turn view: read one turn at a time, and load from an earlier turn

Status: ready-for-agent

## Problem Statement

The play screen shows a playthrough as one long scrolling log. As a story grows, it's hard to find a particular turn, re-read a moment, or tell which part of the page you can still act on. The three suggested actions sit under the whole log, cut off from the turn they came from.

The only way back is "Undo last turn", one turn at a time. Returning to a turn ten turns ago means ten undos and ten waits, with no way to read a turn before committing to it. "Retry last turn" is named and placed as if it belonged to the log rather than to the current turn.

The player also loses their place: reopening a playthrough always lands at the bottom of the log, even if they were reading back through earlier turns.

Players coming from Infinite Worlds expect its model instead: one turn on screen, step back through the story, and load from an earlier turn to carry on from there.

## Solution

The play screen shows one turn at a time, the viewed turn.

- A navigation bar lets the player step to the previous or next turn, jump to the current turn, or go to any turn by number. It always shows where they are, for example "Turn 4 of 9".
- **On the current turn**, the player sees the story, the three suggested actions, the action box, and Regenerate turn.
- **On an earlier turn**, the player sees that turn's action and story, and a note that the story continues to the current turn. A **Load from this turn** button replaces the actions. After a confirmation that says how many turns will be lost, it permanently deletes every later turn, and that turn becomes the current turn.
- The sidebar shows the playthrough as it stood after the viewed turn, so the player can see their health, tracked items and known characters at that point.
- The viewed turn is remembered per playthrough. Closing the app on turn 4 of 9 and reopening the playthrough brings the player back to turn 4, and the Library's Continue card says "Reading turn 4 of 9".
- Taking a turn always brings the new current turn into view.

## User Stories

1. As a player, I want to see one turn at a time, so that I can focus on what just happened without a wall of earlier text.
2. As a player, I want the world's opening text above turn 1, so that the story starts with its setting.
3. As a player starting a playthrough, I want the opening text and the action box on screen before any turn exists, so that I can take my first action.
4. As a player, I want a Previous turn button, so that I can re-read the turn before the one I'm viewing.
5. As a player, I want a Next turn button, so that I can step forward again after reading back.
6. As a player, I want a Current turn button, so that I can jump straight back to where the story is now.
7. As a player, I want to go to any turn by number, so that I can reach a turn far back without stepping through every one.
8. As a player, I want to see "Turn X of N", so that I always know where I am in the story.
9. As a player, I want Previous turn disabled on turn 1, so that I can tell I've reached the start.
10. As a player, I want Next turn and Current turn disabled on the current turn, so that I can tell I'm at the end.
11. As a player, I want going to a turn number outside the story to be refused, so that I never land on a turn that doesn't exist.
12. As a player, I want the three suggested actions only on the current turn, so that I'm never offered actions I can't take.
13. As a player, I want the action box only on the current turn, so that I can't accidentally act from an earlier turn.
14. As a player reading an earlier turn, I want a note saying which turn I'm reading and where the story continues to, so that I don't mistake it for the current turn.
15. As a player reading an earlier turn, I want a Load from this turn button, so that I can carry the story on from there.
16. As a player, I want a confirmation before loading from a turn that says how many turns will be deleted, so that I don't lose my story by accident.
17. As a player, I want to cancel that confirmation and stay where I am, so that I can change my mind.
18. As a player who confirms, I want every later turn permanently deleted and that turn to become the current turn, so that the story continues from there.
19. As a player who has loaded from a turn, I want that turn's suggested actions and the action box to appear, so that I can act straight away.
20. As a player who has loaded from a turn, I want the next turn to remember only the story up to that turn, so that the deleted turns don't leak back in.
21. As a player whose playthrough ended in victory or defeat, I want to browse every turn, so that I can re-read how it went.
22. As a player whose playthrough ended, I want Load from this turn on an earlier turn to reopen the story, so that I can try a different path.
23. As a player, I want the viewed turn remembered when I leave the play screen, so that I come back to the turn I was reading.
24. As a player, I want the viewed turn remembered when I restart the app, so that my place survives closing it.
25. As a player, I want each playthrough to remember its own viewed turn, so that switching between playthroughs doesn't lose my place in either.
26. As a player, I want the Library's Continue card to say "Reading turn 4 of 9" when I stopped on an earlier turn, so that I know where Continue will take me.
27. As a player on the current turn, I want the Continue card to show just the turn number, so that it stays simple when I'm at the end.
28. As a player, I want taking a turn to bring the new current turn into view, so that I see the result of my action.
29. As a player, I want the new turn's story to stream in on its own page while it's written, so that I can start reading before it finishes.
30. As a player, I want turn navigation and Load from this turn locked while a turn is being written, so that I can't change the story mid-turn.
31. As a player, I want Regenerate turn on the current turn, so that I can get a fresh version of a turn I didn't like.
32. As a player, I want Regenerate turn hidden on earlier turns, so that the only action offered there is Load from this turn.
33. As a player, I want the sidebar to show the playthrough as it stood after the viewed turn, so that I can see what my character had at that point.
34. As a player using storyteller mode, I want tracked values editable only on the current turn, so that I never change an earlier snapshot by mistake.
35. As a player using storyteller mode, I want the evaluation, secret information and fired triggers of any viewed turn, so that I can study how an earlier turn was decided.
36. As a player, I want a new viewed turn to start at the top, so that I read it from the beginning.
37. As a player, I want the interface to call each run through a world a "playthrough", so that it isn't confused with the world or the app.
38. As a player, I want the old Undo last turn button gone, so that there is one clear way back: Previous turn, then Load from this turn.
39. As an agent driving the app, I want every navigation control, the turn-number field and Load from this turn to have unique accessible names, so that I can operate the play screen reliably.
40. As an agent driving the app, I want Load from this turn to need the person's approval before confirming, so that I can't delete turns on my own.

## Implementation Decisions

- **Vocabulary.** This spec follows the glossary: Playthrough, Turn, Current turn, Viewed turn, Load from turn and Regenerate turn. The code keeps its existing names (the `games` table and the "game" types and pages). Only text the player sees changes to "playthrough".
- **Schema.** Each playthrough gets a nullable viewed-turn number. Null means "follow the current turn", so a new turn always comes into view without an extra write. A new migration adds the column, and existing playthroughs start as null.
- **Playthrough detail contract.**
  - The detail the renderer receives includes the saved viewed turn, or null.
  - It includes each turn's state snapshot, so the sidebar can show the playthrough as of the viewed turn.
  - The main process clamps a saved viewed turn that points past the current turn back to null.
- **Playthrough store interface.** These replace undo:
  - **Load from turn** (playthrough, turn number) deletes every turn after the given turn in one transaction. It sets the playthrough's status from that turn's snapshot, clears the viewed turn and returns the updated detail. A turn number at or past the current turn is a no-op. One below 1 is rejected.
  - **Set viewed turn** (playthrough, turn number or null) saves the turn being read. Saving the current turn's number stores null. It must not move the playthrough in the Library's "most recently played" order, so it does not bump the updated-at timestamp.
  - **Take turn** clears the viewed turn when it saves a new turn.
  - **Undo** is removed from the store, the IPC channels, the preload bridge and the renderer API.
- **Regenerate turn** keeps today's Retry behaviour: load from the turn before the current turn, then take a turn with the same action and storyteller direction. On turn 1 it deletes every turn and plays turn 1 again from the playthrough's starting state.
- **Store seam.** The playthrough store gets its database connection from a single place that tests can replace with an in-memory database that has the real migrations applied. Production keeps opening the user-data file.
- **Play screen.**
  - The renderer works out the viewed turn as the saved viewed turn, or the current turn when that is null.
  - Navigating updates the cached playthrough first, then saves the viewed turn in the background, so stepping through turns feels instant.
  - The page renders exactly one turn, with the opening text above turn 1, or alone before turn 1 exists.
  - Suggested actions, the action box, the storyteller direction field and Regenerate turn render only on the current turn.
  - Load from this turn and the "you're reading turn X" note render only on earlier turns.
  - While a turn is being written, the view shows the new turn's page with the streamed story, and every navigation control and Load from this turn is disabled.
- **Navigation bar.** It has Previous turn, Next turn and Current turn buttons, a "Turn X of N" status, and a Go to turn number field with bounds 1 to N. There are no keyboard shortcuts beyond the field's own.
- **Sidebar.** It reads from the viewed turn's snapshot, or from the playthrough's starting state before turn 1. On earlier turns, tracked values are read-only even in storyteller mode.
- **Confirmation.**
  - Load from this turn uses the app's existing confirmation dialog, generalised so the confirm button's label comes from the caller. Delete flows keep "Delete forever", and this flow uses "Load from turn N".
  - The description states the number of turns that will be deleted.
  - The confirm button keeps the agent-approval marker.
- **Library card.** The Continue card shows "Reading turn X of N" when the saved viewed turn is set, and "turn N" otherwise. The library listing therefore includes each playthrough's viewed turn.
- **Scrolling.** Changing the viewed turn scrolls the story area to the top. While a turn streams, the story area follows the end of the text.

## Testing Decisions

- **What a good test is here.** Tests drive the feature only through what a player or agent can see and do, or through the playthrough store's public interface. They assert on visible text, accessible names, enabled and disabled state, and the store's returned details. They never assert on component state, query-cache internals or SQL.
- **Seam 1: play screen** (existing prior art, the agent test for the play screen).
  - The play screen renders against a mocked renderer API with a multi-turn playthrough, and a ui-sdk agent drives it by accessible name.
  - Navigation: Previous, Next, Current and Go to turn move the viewed turn and update "Turn X of N". Out-of-range turn numbers are refused. The buttons disable correctly at each end.
  - Suggested actions, the action box and Regenerate turn appear only on the current turn. Load from this turn appears only on earlier turns.
  - Load from this turn needs approval. Refusing calls nothing, and the confirmation text gives the right deletion count. Approving calls load from turn with the viewed turn number.
  - Navigating saves the viewed turn, and moving onto the current turn saves null.
  - The sidebar shows tracked values from the viewed turn's snapshot, read-only on earlier turns in storyteller mode.
  - An ended playthrough can be browsed and loaded from.
  - All controls have unique, non-empty accessible names in the agent snapshot.
- **Seam 2: playthrough store** (new seam).
  - Exercises the real store and real SQL against an in-memory database with the real migrations applied. Turns are seeded directly, so no model is needed.
  - Load from turn deletes exactly the later turns, makes the chosen turn current, and restores status from its snapshot, which reopens an ended playthrough. It also clears the viewed turn, rejects turn numbers below 1, and treats the current turn as a no-op.
  - Set viewed turn persists, stores null for the current turn, and does not change the Library ordering.
  - A saved viewed turn past the current turn reads back as null.
  - Taking a turn clears the viewed turn. This needs the model-calling step stubbed at the module boundary, or the save path tested on its own if that's simpler.
- **Prior art.**
  - The agent-driven component tests for the play screen, the start screen and the world editor, including the world editor's approve-or-refuse confirmation flow.
  - The engine unit tests for trigger evaluation and prompt helpers, which run in the Node test project.
  - The store tests belong in the Node project. The play-screen tests stay in the jsdom project.
- The end-to-end Electron test is not extended for this feature, because taking a turn needs a model.

## Out of Scope

- Keeping deleted turns as branches or alternate timelines, and switching between them.
- Starting a playthrough over from before turn 1. Players start a new playthrough from the Library instead.
- Editing the action or storyteller direction before regenerating a turn.
- Infinite Worlds' turn editor, for editing a turn's text by hand.
- Save slots.
- Arrow-key or other keyboard shortcuts for turn navigation.
- Renaming code, tables or types from "game" to "playthrough".
- An end-to-end test that takes real turns through a fake model server.

## Further Notes

- The behaviour follows Infinite Worlds as described on its community wiki: Previous turn, stepping back to any turn number, and loading from an earlier turn, where "all progress from the loaded turn onwards will be completely lost". It departs from it in two places, both agreed:
  - The viewed turn is remembered. Infinite Worlds always returns players to the most recent turn.
  - There are Next turn and Current turn controls, which the wiki doesn't document.
- Sources: <https://infiniteworlds.mywikis.wiki/wiki/Game_interface> and <https://infiniteworlds.mywikis.wiki/wiki/How_Infinite_Worlds_works> (community-maintained, last edited November 2025).
- The working tree already has a partial start on this feature: a nullable viewed-turn column in the schema, the viewed turn on the playthrough detail type, and renderer API entries named `rewind` and `setViewedTurn`, with undo removed from the API and preload. `rewind` should be renamed to load from turn to match the glossary. The store, IPC handlers, migration and play screen are not done, so typecheck fails until this is built.
- Each turn's state snapshot holds the whole world copy. Sending every snapshot to the renderer is fine at current playthrough lengths, but if long playthroughs make the detail slow to load, the snapshots can be fetched per viewed turn instead.
