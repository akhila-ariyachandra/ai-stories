# Storyteller sections stay out of the narration

Status: ready-for-agent

## Problem Statement

The storyteller sometimes writes sections such as "Secret notes:" or "**Character thoughts:**" after the story, and they show up in the narration the player reads.

They come from the recent turns the storyteller reads before it writes. Each past turn is laid out with a "Narration:" line followed by a "Secret notes:" line. Since the narration became plain text, the storyteller sometimes carries on in the same pattern. It adds its own notes, or invents a heading such as "Character thoughts".

The player is fine with the storyteller writing these, but they should never appear in the narration.

## Solution

When the storyteller's narration includes one of these sections, everything from the section's label to the end is taken out of the narration. Instead, it's added to that turn's Secret notes, so:

- the player never sees it in the narration
- in storyteller mode it appears with the rest of the turn's Secret notes
- the storyteller reads it back in later turns

A section starts at either of these:

- a known storyteller label ending in a colon, on its own line, in bold or as a heading, such as `Secret notes:`, `**Character thoughts:**` or `## Notes:`
- a specific known storyteller label followed by text on the same line, such as `Secret notes: Marta is lying.`
- any other label ending in a colon only when it's formatted as one: alone on its line in bold, such as `**Plot threads:**`, or as a heading, such as `## Plans:`

A plain line ending in a colon, such as `She leans close and whispers:`, `The sign reads:` or `Marta:`, always stays in the story, and so does ordinary dialogue such as `Marta: "Not here."`.

While a turn is being written, the narration on screen stops at a section's label as soon as the label appears, so the section never flashes up.

Turns already saved with such a section show without it. Their saved text isn't changed.

The storyteller isn't given any new instructions.

## User Stories

1. As a player, I want the storyteller's notes kept out of the narration, so that I only read the story.
2. As a player, I want "Secret notes:" sections hidden from the narration, so that I don't learn what the storyteller is hiding from me.
3. As a player, I want sections with a heading the storyteller made up, such as "Character thoughts:", hidden from the narration, so that any notes it invents stay out of the story.
4. As a player, I want a section's label in bold or as a heading still recognised, so that formatting doesn't let a section through.
5. As a player, I want a known storyteller label with text after it on the same line still recognised, so that "Secret notes: Marta is lying." is hidden too.
6. As a player, I want ordinary dialogue such as `Marta: "Not here."` left in the narration, so that no story is lost.
7. As a player, I want a section never to flash up while the turn is being written, so that I'm never spoiled for a moment.
8. As a player in storyteller mode, I want the hidden sections shown with the turn's Secret notes, so that I can follow what the storyteller is planning.
9. As a player, I want the storyteller to read its hidden sections back in later turns, so that its plans and characters' thoughts carry on.
10. As a player, I want the turn's Secret notes from the wrap-up kept as well, so that nothing the storyteller noted is lost.
11. As a player, I want turns I've already saved with such sections shown without them, so that the turn I ran into is cleaned up.
12. As a player, I want my saved turns' text left unchanged, so that nothing is rewritten under me.
13. As a player, I want the story before a section kept whole, so that the narration doesn't lose its last paragraph.
14. As a player, I want a turn whose narration is only a section to fail like any turn with no narration, so that I never get a blank turn.
15. As a player, I want Regenerate turn and the opening turn handled the same way, so that every turn is clean.
16. As a world designer, I want my storyteller instructions unchanged, so that nothing new is added to every world.
17. As a player, I want a story line that ends in a colon, such as "She leans close and whispers:", kept in the narration, so that the words that follow it aren't lost.
18. As a player, I want a character's name alone on a line before their speech kept in the narration, so that dialogue written that way isn't hidden.
19. As a player, I want everyday words such as "Notes:" or "Thoughts:" followed by story text on the same line kept in the narration, so that prose using them isn't cut.
20. As a player, I want a label the storyteller made up and formatted as a heading or in bold, such as "**Plot threads:**", hidden, so that its own invented sections still stay out of the story.
21. As a player, I want a section that starts the narration with a heading hidden like any other, so that the very first line can't leak the storyteller's notes.
22. As a player, I want a label held back while it's still being written, so that I never see a half-typed "Secret no…".

## Implementation Decisions

- **A shared helper** splits narration text into the story and the hidden sections. It's shared because both the turn engine and the play screen use it. It takes any narration text, finished or partial, and returns:
  - the story, formatted as narration is today, with paragraphs joined by a blank line
  - the hidden text, from the first section's label to the end, or nothing
- **What starts a section:**
  - a line that is only a known label and a colon, plain, bold or as a heading. The known labels are secret notes, character thoughts, thoughts, notes, OOC, author's note, evaluation, where and when, suggested actions
  - a line that starts with a specific known label, a colon and text: secret notes, character thoughts, OOC, author's note, evaluation, where and when, suggested actions. "Notes" and "thoughts" count only alone on their line, because they're common in prose
  - a line that is only an unknown label and a colon, but only in bold or as a heading

  Matching ignores case. A plain line ending in a colon, or a name followed by speech, is story. This was tightened after review: a rule that took any short colon-ending line as a label cut real story such as `She leans close and whispers:`.

- **Streaming:** while the narration is still arriving, an unfinished last line that could be the start of a section label (the beginning of a known label, or bold or heading markers) is held back until it's complete, so a label never flashes up.
- **A heading label on the first line** is a section like any other. It isn't stripped as a stray heading first.

- **The turn engine** runs the helper on the narration it receives:
  - Streaming progress shows only the story part.
  - The saved narration is the story part.
  - The hidden text is added to the turn's Secret notes after the wrap-up's own notes, separated by a blank line.
  - The wrap-up request is given only the story part as the narration.
  - Keyword matching and how NPCs are marked as introduced use only the story part.
  - If the story part is empty, the turn fails as it does today for empty narration.
- **The play screen** shows a saved turn's narration through the same helper, so sections in turns already saved are hidden. The saved text isn't changed, and their hidden parts aren't moved into Secret notes.
- **No changes** to:
  - the storyteller's instructions or the history the storyteller reads
  - the database
  - the summary

## Testing Decisions

- A good test checks what the player sees and what a turn saves, through public interfaces, not how sections are matched.
- **Seam 1: the shared helper**, with unit tests covering:
  - a known label alone on its line, in bold and as a heading
  - a specific known label with text after it
  - an unknown label in bold or as a heading, and the same label plain left as story
  - left as story: dialogue with a name and a colon, a name alone on a line before speech, a story line ending in a colon, and "Notes:" with story text after it
  - several paragraphs before a section kept whole
  - no section at all
  - only a section, including a heading label on the first line
  - partial text that ends in the middle of a label line, held back, while ordinary partial story text isn't
- **Seam 2: the turn engine against the AI SDK's mock model**, next to the existing turn tests. They cover:
  - a narration with a section saves the story part as the narration
  - the hidden part is added to the turn's Secret notes after the wrap-up's notes
  - streaming progress never contains the section
  - the wrap-up request is given only the story part
  - a narration that is only a section fails the turn
- **Seam 3: the play screen**, with a component test like the existing play screen tests: a saved turn whose narration has a "Secret notes:" section shows without it.
- **Prior art:** the existing tests for turning plain text into narration, the turn engine's tests against the mock model, and the play screen component tests.

## Out of Scope

- Changing how past turns are laid out for the storyteller.
- New instructions telling the storyteller not to write these sections.
- Rewriting saved turns, or moving their hidden parts into Secret notes.
- Hiding sections anywhere other than the narration.

## Further Notes

- Glossary terms in use: Narration, Secret notes (added for this spec), Turn, Regenerate turn, Opening turn.
- This follows the three-request turn (ADR 0001): the narration is plain text, so nothing structural stops the storyteller adding sections of its own.
