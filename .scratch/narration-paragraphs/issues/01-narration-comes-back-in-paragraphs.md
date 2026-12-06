# 01: Narration comes back in paragraphs

**What to build:** Every new turn's narration shows as separate paragraphs. The storyteller returns its narration as a list of paragraphs, which LM Studio makes it follow. The list has at least 2 paragraphs, 3 on the opening turn, and at most 10. The storyteller is told to write as many as the scene needs, up to 10. The paragraphs are saved with a blank line between them, and each one appears separately while the turn is being written. Turns already saved as one block stay as they are. Spec: `.scratch/narration-paragraphs/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The response format's narration is a list of paragraphs, with a minimum of 3 on the opening turn and 2 on later turns, and a maximum of 10. Its description says each item is one paragraph in second person, present tense.
- [x] The storyteller's Narration rules ask for as many paragraphs as the scene needs, from the minimum up to 10, with no fixed range and no request for blank lines.
- [x] Saved narration is the paragraphs joined by a blank line, with empty items dropped. The history the storyteller reads, summaries and keyword matching keep working on that text.
- [x] Progress while a turn is written shows the paragraphs so far, joined the same way, so the play screen shows each one separately.
- [x] One pure helper in the prompt module turns a full or partial paragraph list into narration text, and both saving and streaming use it.
- [x] Prompt unit tests cover the list limits for the opening turn and later turns, the Narration rules wording, and the helper.
- [x] Checked by hand against LM Studio: a new playthrough's turns come back as separate paragraphs, nothing is cut off, and there are no more than 10 paragraphs.

## Comments

- Checked by hand against LM Studio (cydonia-24b-v4.3): the opening turn and turn 2 each came back as 4 separate paragraphs, and the streamed narration was split into paragraphs as it arrived.
- Delivered in e6fa23d, with review fixes in 3d1019b, on the narration branch.
