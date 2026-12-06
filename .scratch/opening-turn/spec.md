# Opening turn: the storyteller writes turn 1 as soon as a playthrough starts

Status: ready-for-agent

## Problem Statement

Starting a playthrough doesn't start the story. The play screen shows the world's Background, which is the storyteller's private setup, as if it were the story. The world's First action sits in the action box, waiting for the player to send it. Until they do, there's no turn 1. The player reads text that was never written for them, and has to press a button before anything happens.

Text from triggers that fire at the start of a playthrough is thrown away, so the world designer's scripted opening never reaches the player.

## Solution

When the player presses Start playthrough, the playthrough is created and the play screen opens at once. The storyteller immediately writes the **opening turn**, turn 1, from the world's Background and First action, sent on the player's behalf exactly as written with placeholders filled in. The player watches it being written, as with any other turn. Turn 1 shows the First action as its action and the start-of-playthrough trigger text at its top. The Background is never shown.

If the opening turn can't be written, for example because the model is offline, the playthrough is kept with no turns. The play screen shows the error and a Begin story button. Playthroughs started before this change have no turns, and look the same without an error. If the player leaves while the opening turn is being written and comes back, the screen says it's still being written. In the Library, a playthrough with no turns reads "Not started".

Otherwise, the opening turn is an ordinary turn. It can fire triggers, change tracked values, introduce NPCs, end the playthrough, and offer three suggested actions. It can be regenerated, and it's the earliest turn the player can load from.

## User Stories

1. As a player, I want the story to begin as soon as I press Start playthrough, so that I don't have to press another button before anything happens.
2. As a player, I want the play screen to open straight away after Start playthrough, so that I'm not left waiting on the start screen.
3. As a player, I want to see the opening turn's progress while it's written, so that I know the storyteller is working.
4. As a player, I want the opening turn written from the world's Background and First action, so that the story starts where the world designer meant it to.
5. As a player, I want the First action sent with its placeholders filled in, so that my character's name and the turn number appear correctly.
6. As a player, I want the opening turn to show the First action as its action, so that turn 1 reads like every other turn.
7. As a player, I want the Background kept off the screen, so that I read the story rather than the storyteller's notes.
8. As a player, I want the first thing on the play screen to be turn 1's story, so that the playthrough opens on prose written for me.
9. As a player, I want the opening turn to give three suggested actions, so that I have ideas for what to do next.
10. As a player, I want the action box to appear only once the opening turn exists, so that I can't type an action before the story has begun.
11. As a player, I want the turn navigation hidden until turn 1 exists, so that I'm not offered controls with nothing to move between.
12. As a player, I want the sidebar's tracked values read-only until turn 1 exists, so that I don't change anything while the opening turn is being written.
13. As a player, I want to see why the opening turn failed, so that I can fix the cause, such as starting LM Studio.
14. As a player, I want a Begin story button on a playthrough with no turns, so that I can try the opening turn again.
15. As a player, I want a playthrough I started before this change to offer Begin story, so that I can still play it.
16. As a player, I want opening a playthrough with no turns to wait for me to press Begin story, so that the model isn't called without my asking.
17. As a player, I want to leave the play screen while the opening turn is written and have it carry on, so that I can look at other things meanwhile.
18. As a player, I want to come back to a playthrough whose opening turn is still being written and see "Writing the opening turn…", so that I don't press Begin story and get a confusing error.
19. As a player, I want the play screen to show the opening turn when it finishes, even if I came back partway through, so that I don't have to reopen the playthrough.
20. As a player, I want a playthrough with no turns to read "Not started" in the Library, so that I can tell it apart from one in progress.
21. As a world designer, I want start-of-playthrough trigger text to appear at the top of turn 1, so that my scripted opening reaches the player.
22. As a world designer, I want start-of-playthrough triggers to fire once, when the playthrough is created, so that their changes to tracked values aren't applied twice.
23. As a world designer, I want a world with a blank First action to still get an opening turn written from the Background, so that First action stays optional.
24. As a world designer, I want the opening turn to fire ordinary triggers that can fire on turn 1, so that the opening behaves like any turn.
25. As a world designer, I want the opening turn to be able to change tracked values, introduce NPCs and end the playthrough, so that the opening turn isn't a special case for my world's rules.
26. As a player, I want to regenerate the opening turn from the same First action, so that I can get a different start to the story.
27. As a player, I want a regenerated opening turn to show the start-of-playthrough trigger text again, so that every version of turn 1 has the scripted opening.
28. As a player, I want regenerating the opening turn not to fire the start-of-playthrough triggers again, so that tracked values aren't changed twice.
29. As a player, I want Load from this turn on turn 1 to keep turn 1, so that the opening turn is the earliest point I can go back to.
30. As a player, I want the storyteller to treat the First action as my action, so that the opening turn answers what my character does first.
31. As a player using storyteller mode, I want the opening turn to be written without my guidance, so that the story starts as the world designer intended.
32. As a player, I want a failed opening turn to leave the playthrough in the Library, so that I don't lose my character and have to start again.
33. As a player, I want pressing Begin story twice not to write two opening turns, so that the story doesn't start twice.
34. As an agent operating the app, I want Begin story to be an ordinary named button, so that I can start the story without the person's approval, because it deletes nothing.

## Implementation Decisions

- **Starting a playthrough** keeps creating the playthrough and running start-of-playthrough triggers as it does now. It then begins the opening turn in the main process without waiting for it, and returns at once. So the opening turn carries on if the player leaves the play screen.
- **Start-of-playthrough trigger text** is saved with the playthrough, next to its starting state, by a new migration. Whenever turn 1 is written, the first time or when regenerated, this text goes before the turn's own scripted text. Start-of-playthrough triggers never run again after the playthrough is created.
- **A new store operation, Begin story,** writes the opening turn of a playthrough with no turns. It takes the world's First action from the playthrough's starting state, fills in its placeholders against that state for turn 1, and plays turn 1 through the existing turn-taking path with no guidance.
  - It refuses a playthrough that already has turns.
  - It refuses a playthrough that already has a turn being written, using the same rule against writing two turns at once that turns already follow.
  - The same operation is what Start playthrough begins in the background, and what the Begin story button calls.
- **The API** gains a Begin story call. Start playthrough's contract changes so it returns before turn 1 exists.
- **A blank First action** is passed as an empty action. The prompt must tell the storyteller to begin the story from the Background, rather than show an empty "player's action" section. Turn 1 then shows no action.
- **A playthrough's summary and detail gain a flag** saying a turn is being written for it right now. It comes from the in-memory record that already rejects a second turn at the same time.
- **The playthrough detail also gains the opening turn's last error**, when the most recent Begin story attempt failed. It's kept only in memory and cleared when the next attempt starts. After a restart, a playthrough with no turns shows just Begin story.
- **The play screen** has a state for a playthrough with no turns:
  - It shows the opening turn's progress, streamed through the existing progress events, while a turn is being written.
  - It refetches the playthrough while the flag is set, so the opening turn appears when it's done, even after the player has left and come back.
  - Otherwise it shows the last error, if any, and the Begin story button.
  - It hides turn navigation, the action box, suggestions, Regenerate turn and Load from this turn, and keeps tracked values read-only.
- **The play screen stops showing the Background** above turn 1, and stops pre-filling the action box with the First action. Turn 1 shows its action like every other turn.
- **Regenerate turn on turn 1** keeps working as it does now, through the turn request's "load from turn" field with 0, replaying turn 1's saved action. That action is the First action with its placeholders filled in. Load from this turn on turn 1 is unchanged.
- **The Library's Continue card** reads "Not started" for a playthrough with no turns.
- **Code names** can stay "game" internally, as they did in the turn view, but anything the player sees uses the glossary: Opening turn, Background, First action, Playthrough.

## Testing Decisions

- Good tests here check behaviour a player or the turn-taking code can see, such as what's saved, what's on screen, and what a call accepts or refuses. They don't check how it's done inside. They read like the user stories above.
- **The playthrough store:** tested on the in-memory database with the model-calling step stubbed, like the existing playthrough store tests. They cover:
  - starting a playthrough begins the opening turn with the filled-in First action
  - start-of-playthrough trigger text goes before turn 1's scripted text, both the first time and when regenerated
  - start-of-playthrough triggers don't fire again
  - Begin story refuses a playthrough with turns, or one that's being written
  - the writing flag is set while the opening turn is written
  - a failure keeps the playthrough with no turns and records the error, and the next attempt clears it
  - a blank First action
- **The prompt:** a unit test, alongside the existing prompt tests, for how a blank action is presented to the storyteller.
- **The play and Library screens:** component tests with the app's API stubbed, like the existing play screen and Library tests. They cover:
  - the no-turns states: progress, "Writing the opening turn…", the error with Begin story, and Begin story with no error
  - no navigation or action box before turn 1
  - the Background not shown
  - turn 1 showing its action
  - Begin story is a plain named button, with no agent confirmation
  - "Not started" on the Library card
- Existing tests that expect the Background on screen and the First action in the action box are updated to the new behaviour.
- No new end-to-end test, because it would need a running model.

## Out of Scope

- Letting the player edit the First action before the opening turn is written.
- Showing the Background or Description anywhere on the play screen.
- Writing the opening turn automatically when a playthrough with no turns is opened.
- Remembering the opening turn's error after the app restarts.
- Changing how start-of-playthrough triggers decide whether to fire.
- Making First action required in the world editor.

## Further Notes

- Glossary terms in use: Playthrough, Turn, Opening turn, Current turn, Viewed turn, Load from turn, Regenerate turn, Background, Description, First action. Opening turn, Background, Description and First action were added for this spec.
- This follows Infinite Worlds, where the background stays behind the scenes and the story opens on the storyteller's first response to the world's first input.
