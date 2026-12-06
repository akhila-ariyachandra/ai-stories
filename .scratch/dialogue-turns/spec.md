# Dialogue turns: full exchanges, narration in plain text

Status: ready-for-agent

## Problem Statement

Turns feel short and incomplete, worst of all when other characters talk to the player character. Four things happen:

- the narration is cut off mid-sentence
- a character says one line and the turn stops
- characters answer in one-liners
- turns have too few paragraphs

Sometimes the turn ends before the player's action has even happened. In a test, the player asked Marta about their brother, and the turn ended while they were still walking to the bar.

There are two causes.

**Quotes.** The storyteller writes its narration inside a JSON reply, and LM Studio holds the model to that structure. In JSON a straight `"` ends a string, so when a character starts or stops speaking, the quote can end the paragraph. In real turns against the model:

- Marta's line was cut off at `"Well,`, and the turn ended there.
- Paragraphs began `So,' she says`, with the opening quote missing.

The model also avoids dialogue or switches to single quotes. Asking for double or curly quotes didn't fix it.

**The Narration rules don't ask for a full exchange.** They don't say the player's action must be carried out. They don't say characters should finish their side of a conversation, or where a turn should end.

## Solution

The storyteller writes each turn in three steps:

1. **Judge** the player's action: the evaluation and where/when.
2. **Narrate** the turn as ordinary text, with normal double quotes for speech and a blank line between paragraphs. It streams onto the screen as now.
3. **Wrap up** the turn: secret notes, suggested actions, tracked changes, events, and victory or defeat, based on the narration just written.

Dialogue is no longer cut off, because nothing in plain text can end the narration early.

The Narration rules also change:

- The player's action is always carried out.
- Other characters finish their side of the conversation: a full answer, a reaction and a follow-up.
- The turn ends where it's clearly the player's move.
- The storyteller never writes the player character's reply.
- All speech goes in double quotes, opened and closed.
- The storyteller is asked for 3–10 paragraphs, or 4–10 on the opening turn.

The paragraph count is asked for, not enforced. A turn outside the range is kept as written, and the player can use Regenerate turn.

While a turn is being written, the player sees:

- the evaluation (in storyteller mode) and where/when first
- then the narration, paragraph by paragraph
- then "Finishing the turn…" where the suggested actions will appear

The turn is saved only when all three steps are done. If any step fails, the whole turn fails, with the same error and retry as now.

## User Stories

1. As a player, I want characters' speech never cut off mid-sentence, so that I can read everything they say.
2. As a player, I want every line of speech to have both its opening and closing quotes, so that I can tell where speech starts and ends.
3. As a player, I want speech in double quotes, so that dialogue looks the way I expect in a story.
4. As a player, I want my action always carried out in the turn, so that a turn never ends before I've done what I asked.
5. As a player, I want a character I speak to to give me a full answer, so that conversations feel real.
6. As a player, I want characters to react and follow up, not just reply with one line, so that they feel like people with their own aims.
7. As a player, I want each turn to end where it's clearly my move, so that I know when to act.
8. As a player, I want the storyteller never to write my character's reply, so that I stay in control of what I say.
9. As a player, I want at least 3 paragraphs in a turn, so that turns never feel thin.
10. As a player, I want at least 4 paragraphs in the opening turn, so that the story sets its scene properly.
11. As a player, I want no more than about 10 paragraphs in a turn, so that a single turn never becomes a chapter.
12. As a player, I want a turn outside the paragraph range kept rather than cut or retried, so that I don't lose text or wait twice.
13. As a player, I want to regenerate a turn I'm unhappy with, so that I can get a fuller one when I want it.
14. As a player, I want the narration shown as separate paragraphs, so that turns stay easy to read.
15. As a player, I want the narration to stream onto the screen as it's written, so that I'm not staring at a blank page.
16. As a player in storyteller mode, I want to see the evaluation before the narration, so that I can follow the storyteller's judgement.
17. As a player, I want to see where and when the turn takes place before the narration, so that I'm oriented as I read.
18. As a player, I want a "Finishing the turn…" note while the suggested actions are being written, so that I know the turn isn't done yet.
19. As a player, I want the turn saved only once it's complete, so that I never end up with a turn missing its suggested actions or changes.
20. As a player, I want the whole turn to fail cleanly if any step fails, so that I can retry it as I do today.
21. As a player, I want the storyteller to judge my action before writing the narration, so that the story follows from whether my action works.
22. As a player, I want suggested actions that fit the narration I just read, so that they make sense where the story stopped.
23. As a player, I want tracked items, events, victory and defeat to follow what the narration says happened, so that the game state matches the story.
24. As a player in storyteller mode, I want secret notes that match the narration, so that the storyteller's private memory stays true to the story.
25. As a player, I want the opening turn written the same way, so that the story's start also has full dialogue.
26. As a player, I want regenerated turns written the same way, so that regenerating gets me the new behaviour.
27. As a player, I want no stray headings or "Narration:" labels in the narration, so that the story reads cleanly.
28. As a player, I want turns already saved left as they are, so that nothing I've read changes under me.
29. As a world designer, I want the new Narration rules to apply to every world, so that I don't have to write them into each world.
30. As a world designer, I want the Narration rules to hold even when my Author style or instructions say otherwise, so that every playthrough reads the same way.
31. As a world designer, I want my Author style to still shape tone and genre, so that my world keeps its voice.
32. As a player in storyteller mode, I want my storyteller direction followed within the Narration rules, so that I can steer without breaking the turn.
33. As a player, I want the temperature setting to apply to the whole turn, so that one setting controls how adventurous the storyteller is.

## Implementation Decisions

- **The turn engine makes three model requests in order**, with the same instructions and history as the one request it makes now, so LM Studio can reuse the shared start of the prompt:
  1. **Judge:** a structured reply with `evaluation` and `whereWhen`.
  2. **Narrate:** a plain-text reply with no structured output. It's given the judge's evaluation and where/when as the plan to follow.
  3. **Wrap up:** a structured reply with secret notes, suggested actions, tracked updates, triggered events, and victory and defeat, as allowed for that turn. It's given the narration just written.
- **The turn engine's public interface is unchanged.** It takes the same input and returns the same turn record and game state. Callers, saving and the IPC layer don't change.
- **The single turn schema splits into a judge schema and a wrap-up schema**, built by the prompt module. The wrap-up schema keeps today's rules for the fields that depend on the world:
  - tracked updates only for items the storyteller may update
  - event codes only for the event triggers it can watch
  - victory and defeat only when the world has them
- **Narration is no longer in any schema.** The narration field, its paragraph minimum and maximum, and the list-joining helper are replaced by a helper that turns plain text into narration. It:
  - splits at line breaks
  - trims each paragraph
  - drops empty paragraphs
  - removes a leading "Narration:" label
  - joins the paragraphs with a blank line

  Streaming progress and the saved turn both use it on the text received so far.

- **Each structured request's instructions describe only that request's reply format.** The narrate request's instructions tell the storyteller to write only the story, with no headings or labels.
- **The Narration rules in the built-in instructions** keep everything they say now. The paragraph range changes to 3–10, or 4–10 on the opening turn. They gain:
  - the player's action is always carried out
  - other characters finish their side of a conversation: a full answer, a reaction and a follow-up
  - the turn ends where it's clearly the player's move
  - the storyteller never writes the player character's words or reply
  - all speech goes in double quotes, opened and closed

  They stay ahead of the world's Author style and instructions, and those can't override them.

- **Streaming progress** reports the evaluation and where/when once the judge request is done, then the narration as it streams, then a phase saying the turn is being finished while the wrap-up request runs. The progress type gains a field for that phase.
- **The play screen** shows "Finishing the turn…" where the suggested actions go during the wrap-up phase.
- **Failure:** if any of the three requests fails, the turn engine throws, nothing is saved, and the player sees the existing error and retry. This covers the opening turn and Regenerate turn.
- **Temperature:** all three requests use the temperature setting.
- **No changes** to:
  - the database
  - turns already saved
  - the story summary and its third person
  - the history the storyteller reads ("Narration:" labels on past turns)
  - keyword matching
  - how NPCs are marked as introduced
- **An ADR** records why a turn is three requests with plain-text narration: `docs/adr/0001-three-request-turn.md`.

## Testing Decisions

- A good test checks what the storyteller is asked for and what a turn produces, through public interfaces, not how the requests are built. Exact wording isn't pinned beyond the decisive phrases.
- **Seam 1: the prompt module's public builders**, with unit tests next to the existing prompt tests. They cover:
  - the judge schema has only the evaluation and where/when
  - the wrap-up schema has today's world-dependent rules and no narration
  - the Narration rules carry the new paragraph ranges, the full-exchange and end-on-the-player's-move rules, and double quotes
  - the plain-text helper splits at line breaks, trims, drops empty paragraphs, removes a leading "Narration:" label and joins with blank lines
- **Seam 2: the turn engine against the AI SDK's mock language model**, a new test file. The model module is replaced with one that returns a mock model answering each request in turn. The tests cover:
  - three requests made in the order judge, narrate, wrap up
  - the narrate request gets the evaluation, and the wrap-up request gets the narration
  - only the narrate request is plain text
  - progress reports the evaluation and where/when, then the narration in paragraphs, then the finishing phase
  - the returned turn has the narration with paragraphs joined, the suggested actions, tracked changes, events, and victory or defeat
  - narration with quotes in it comes through whole
  - a failure in any request makes the turn fail
- **The play screen** gets a component test with the app API stubbed, like the existing play screen tests: the finishing phase shows "Finishing the turn…".
- **Prior art:** the existing prompt tests, the games tests (which replace the turn engine), and the play screen component tests.
- **Checked by hand against LM Studio:** start a playthrough with an NPC and talk to them over a few turns. The checks:
  - speech is in double quotes and never cut off
  - characters answer fully and the turn ends on the player's move
  - the paragraph counts mostly land in range
  - a turn takes only a few seconds longer than before

## Out of Scope

- Enforcing the paragraph count, or retrying turns outside it.
- Fixing quotes in turns already saved.
- A setting for the paragraph count or the quote style.
- Changing the story summary, or how it's written.
- Running any of the three requests in parallel.

## Further Notes

- Glossary terms in use: Narration, Turn, Opening turn, Regenerate turn, Suggested action, Playthrough. No new terms.
- This replaces the narration-paragraphs spec's list-of-paragraphs reply (`.scratch/narration-paragraphs/`) and its enforced 2–10 / 3–10 counts.
- Found with real turns against cydonia-24b-v4.3 in LM Studio: double quotes cut speech off, and asking for curly quotes got single quotes with missing opening quotes.
