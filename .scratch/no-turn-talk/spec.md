# No turn numbers or closing prompts in the story

Status: ready-for-agent

## Problem Statement

The story sometimes talks about itself as a game. There are two problems:

- **Turn numbers.** The narration refers to turns, as in "from Turn 2", or to "the previous turn". The storyteller reads the recent turns under headings like `### Turn 2 (The Salt Cup, evening)`. The story summary is also built from turns labelled `Turn 2`. So the storyteller picks up the numbering and repeats it.
- **Closing prompts.** The narration often ends by asking the player "What do you do now?". The Narration rules say the turn should end where it's clearly the player's move, and the model's easiest way to show that is to ask outright.

Both break the feeling of being inside the story.

## Solution

The storyteller no longer sees turn numbers. Recent turns are headed by place and time, such as `### Earlier (The Salt Cup, evening)`, with the most recent one headed `### Just before (…)`. The story summary is built from text without turn numbers.

The Narration rules gain two rules:

- **The story has no turns.** The storyteller never mentions turns, turn numbers, or earlier turns as such, like "last turn" or "as before". It refers to past events only as things that happened in the story.
- **No closing prompts.** The narration never ends with a question or prompt to the player, such as "What do you do?". The rule about ending on the player's move becomes: end at a moment in the story that calls for the player's response, such as a character's question, a threat or a choice in the scene, without asking the player directly. A character's question in quotes is fine.

The no-turns rule covers the narration, the Suggested actions and the summary. Secret notes and the evaluation are the storyteller's private workings and aren't affected.

As a safety net, the app drops a final paragraph that is only a stock prompt to the player, outside quotes:

- It's held back while the narration streams, so it never flashes up.
- It isn't kept anywhere.
- Saved turns show without such an ending, and their saved text isn't changed.

## User Stories

1. As a player, I want the narration never to mention turns or turn numbers, so that I feel I'm inside a story, not a game log.
2. As a player, I want past events referred to as things that happened in the story, so that the story stays in its own world.
3. As a player, I want the Suggested actions never to mention turns, so that they read as things my character could do.
4. As a player, I want the story summary written without turn numbers, so that the storyteller doesn't learn the habit from it.
5. As a player, I want the narration never to end by asking me "What do you do now?", so that the story doesn't break the fourth wall.
6. As a player, I want each turn to end at a moment that calls for my response, such as a question, a threat or a choice, so that I still know it's my move.
7. As a player, I want characters still free to ask me questions in their own words, so that conversations end naturally on their question.
8. As a player, I want a stock prompt the model writes anyway dropped from the end of the narration, so that I never see it.
9. As a player, I want a stock prompt never to flash up while the narration streams in, so that it doesn't appear and then vanish.
10. As a player, I want a question in quotes at the end of the narration kept, so that a character's line is never cut.
11. As a player, I want a stock prompt in the middle of the narration left alone, so that the app never cuts story text by mistake.
12. As a player, I want turns I've already saved shown without a closing stock prompt, so that old turns read cleanly too.
13. As a player, I want my saved turns' text left unchanged, so that nothing is rewritten under me.
14. As a player in storyteller mode, I want Secret notes and the evaluation to keep whatever the storyteller wrote, so that its private workings aren't constrained.
15. As a world designer, I want these rules to apply to every world, so that I don't have to write them into each one.
16. As a world designer, I want these rules to hold even when my Author style or instructions say otherwise, so that every playthrough reads the same way.
17. As a player, I want the storyteller to still know the order of recent events, so that the story stays consistent without numbers.
18. As a player, I want summaries that already mention turn numbers left as they are, so that nothing is rewritten under me, knowing they'll be rewritten as the story goes on.

## Implementation Decisions

- **Recent turns for the storyteller** are headed without turn numbers. Each turn in the history is headed `### Earlier`, the most recent `### Just before`, each followed by its where and when in brackets when it has one. Their order is unchanged, oldest first.
- **The story summary request** builds its transcript of turns without turn numbers, separating turns the same way. Its instruction also says not to mention turns or turn numbers.
- **The Narration rules** gain:
  - the story has no turns: never mention turns, turn numbers or earlier turns as such, and refer to past events only as things that happened in the story
  - never end with a question or prompt to the player, such as "What do you do?", "What will you do next?" or "How do you respond?"

  The existing rule about ending on the player's move is reworded: end at a moment in the story that calls for the player's response, such as a character's question, a threat or a choice in the scene, without asking the player directly. The rules stay ahead of the world's Author style and instructions, and those can't override them.

- **The Suggested actions'** description says they never mention turns.
- **The shared narration helper** (the one that splits off storyteller sections) also drops a final paragraph that is only a stock prompt to the player:
  - **What counts:** a short question addressed to "you" that asks what the player does next, outside quotes. Examples are "What do you do?", "What do you do now?", "What will you do?", "What will you do next?", "What's your next move?" and "How do you respond?". Matching ignores case and a trailing ellipsis or bold markers.
  - **Streaming:** a last paragraph that starts like one of these, such as "What do you" or "How do you", is held back until the narration continues past it or ends.
  - **Not kept:** the dropped prompt isn't added to Secret notes.

  The turn engine and the play screen already use this helper, so new turns, streaming and saved turns all get this without further changes.

- **No changes** to the database, saved turns, existing summaries, Secret notes or the evaluation.

## Testing Decisions

- A good test checks what the storyteller is told and what the player sees, through public builders and the shared helper, not how text is matched.
- **Seam 1: the prompt builders**, with unit tests next to the existing prompt tests. They cover:
  - recent turns headed `Earlier` and `Just before`, with where and when, and no turn numbers
  - the new Narration rules: no turns, no closing prompts, and the reworded ending rule
  - the Suggested actions' description

  Through the mock model, as in the turn engine's tests, they also check that the summary request has no turn numbers and tells the summariser not to mention them.

- **Seam 2: the shared narration helper**, with unit tests next to its existing ones. They cover:
  - each stock prompt at the end, dropped
  - the same prompt in bold or with an ellipsis, dropped
  - a question in quotes at the end, kept
  - a stock prompt in the middle, kept
  - a partial "What do you" held back while streaming, and shown once more story follows
  - a stock prompt after a storyteller section, which is part of the section
- **Prior art:** the existing prompt tests, the turn engine's tests against the mock model, and the narration helper's tests.

## Out of Scope

- Rewriting saved turns or existing summaries.
- Turn numbers in Secret notes or the evaluation.
- Removing questions to the player anywhere except a final stock prompt.
- Changing the turn bar or anything else in the app that shows turn numbers.

## Further Notes

- Glossary terms in use: Turn, Narration, Suggested action, Secret notes, Playthrough. No new terms.
- This rewords the "end on the player's move" rule from the dialogue-turns spec (`.scratch/dialogue-turns/`).
