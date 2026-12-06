# Narration in paragraphs, with no reply limit, and suggested actions that fill the action box

Status: ready-for-agent

## Problem Statement

Narration shows as one solid block. The play screen already gives each paragraph its own place wherever the narration has a line break, but the model doesn't write any. The storyteller is asked for a blank line between paragraphs and ignores it. The last three turns saved in the app each came back as a single block with no line breaks, the longest at 1,650 characters.

Narration is also held to a fixed length: 2–4 paragraphs, or 3–5 on the opening turn, with a cap on how long each reply can be. The player wants the storyteller free to write as much as a scene needs, up to 10 paragraphs, without a cap on the reply.

Clicking a suggested action sends it straight away as the player's action. The player can't adjust it first, and one stray click takes a whole turn.

## Solution

The storyteller now returns its narration as a list of paragraphs. The reply's structure is the one thing LM Studio makes the model follow, so every new turn comes back in paragraphs. The list has at least 2 paragraphs, at least 3 on the opening turn, and at most 10. The storyteller is told to write as many as the scene needs, up to 10. The paragraphs are saved and shown with a blank line between them, and each one appears separately while the turn is being written.

The app no longer limits how long a reply can be. The Max output tokens setting is removed, and any saved value is ignored. The only ceiling left is the model's context length, which is set in LM Studio.

Clicking a suggested action puts it in the action box, replacing what was there, with the cursor at the end of the text. It doesn't send it. The player edits it if they want, then presses Act or Enter.

## User Stories

1. As a player, I want narration shown as separate paragraphs, so that turns are easy to read.
2. As a player, I want every new turn to come back in paragraphs, so that I never get a solid block of text again.
3. As a player, I want the storyteller free to write as many paragraphs as a scene needs, so that big moments get the room they deserve.
4. As a player, I want a turn to have no more than 10 paragraphs, so that a single turn never becomes a chapter.
5. As a player, I want every turn to have at least 2 paragraphs, so that turns never feel thin.
6. As a player, I want the opening turn to have at least 3 paragraphs, so that the story sets its scene.
7. As a player, I want each paragraph to appear separately while the turn is being written, so that it reads as paragraphs from the start.
8. As a player, I want turns already saved as one block to stay as they are, so that nothing I've read changes under me.
9. As a player, I want to regenerate the current turn to get it in paragraphs, so that I can fix a turn that came back as a block.
10. As a player, I want no limit on how long a reply can be, so that long narration isn't cut off by the app.
11. As a player, I want the Max output tokens setting gone, so that Settings doesn't offer a control that no longer does anything.
12. As a player who saved a reply limit before, I want it ignored, so that an old setting can't cut my turns short.
13. As a player, I want clicking a suggested action to put it in the action box, so that I can adjust it before acting.
14. As a player, I want a suggested action to replace what I'd typed, so that I don't end up with two actions run together.
15. As a player, I want the cursor in the action box after picking a suggested action, so that I can edit or send it straight away.
16. As a player, I want picking a suggested action never to take a turn by itself, so that a stray click doesn't cost me a turn.
17. As a player, I want to send a picked suggested action with Act or Enter, as with anything I type.
18. As an agent operating the app, I want pressing a suggested action to fill the action box, so that I can take the turn by pressing Act.
19. As a player in storyteller mode, I want my storyteller direction kept when I pick a suggested action, so that I don't lose what I wrote there.
20. As a world designer, I want the paragraph limits to apply to every world, so that no world's instructions can push past 10 paragraphs or below the minimum.

## Implementation Decisions

- **The response format's narration field becomes a list of paragraph strings.** Its minimum is 3 on the opening turn and 2 on later turns, and its maximum is 10. LM Studio enforces the format's structure, so the counts hold. The field's description, which is also shown to the storyteller in its instructions, says each item is one paragraph in second person, present tense.
- **The storyteller's Narration rules** stop giving a fixed range. They tell the storyteller to write as many paragraphs as the scene needs, between the minimum and 10. They no longer ask for blank lines between paragraphs, because the list now separates them.
- **Saved narration stays a single text**, with the paragraphs joined by a blank line. That keeps the turn record, the history the storyteller reads, summaries and keyword matching unchanged. Empty or whitespace-only items are dropped before joining.
- **Streaming progress** sends the paragraphs written so far, joined the same way. The play screen's existing paragraph splitting then shows each one separately as it arrives. A small pure helper in the prompt module turns a full or partial paragraph list into narration text, so saving and streaming share one rule.
- **No reply limit is sent to the model.** The Max output tokens setting is removed from the settings type, its defaults and the Settings screen. A saved value is ignored rather than migrated.
- **Suggested actions** fill the action box, replacing its contents, and move focus to the action box with the cursor at the end. They don't submit, and they leave the storyteller direction as it is. The Act button and Enter send the action as before.
- **Turns already saved** aren't changed, and the play screen doesn't try to split a one-block narration.

## Testing Decisions

- A good test checks what the storyteller is asked for, what the player sees, and what a control does, through public builders and the rendered screen, not how it's put together.
- **The prompt module** has unit tests next to the existing prompt tests. They cover:
  - the narration field as a list with the right minimum on the opening turn and on later turns, and a maximum of 10
  - the Narration rules giving the "up to 10" wording with no fixed range
  - turning a paragraph list, or a partial one, into narration text with blank lines between paragraphs and empty items dropped
- **The play and Settings screens** have component tests with the app API stubbed, like the existing play screen and Settings tests. They cover:
  - pressing a suggested action fills the action box, replacing typed text, doesn't take a turn, and leaves the action box focused
  - pressing Act afterwards takes the turn with that action
  - Settings no longer shows Max output tokens
- Existing tests that expect a suggested action to take a turn, or that set Max output tokens, are updated.
- **Checked by hand against LM Studio:** start a playthrough and take a few turns. The narration should show as separate paragraphs, and nothing should be cut off.

## Out of Scope

- Splitting turns already saved as one block.
- Any reply limit, or a setting for the paragraph count.
- Showing or adjusting the model's context length from the app.
- Changing how many suggested actions there are, or what they say.

## Further Notes

- Glossary terms in use: Narration, Suggested action (added for this spec), Turn, Opening turn, Regenerate turn, Playthrough.
- This builds on the narration spec (`.scratch/narration/`) on the same branch, and replaces its fixed 2–4 / 3–5 paragraph ranges and its 4,096-token default.
