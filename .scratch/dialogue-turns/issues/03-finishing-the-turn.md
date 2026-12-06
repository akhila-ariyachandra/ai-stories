# 03: "Finishing the turn…" while the turn wraps up

**What to build:** While the wrap-up request runs, turn progress reports a finishing phase. The play screen shows "Finishing the turn…" where the suggested actions will appear. The narration written so far stays on screen. See the spec: `.scratch/dialogue-turns/spec.md`.

This ticket also includes the hand check against LM Studio for the whole spec.

**Blocked by:** 02 (Three-request turn with plain-text narration)

**Status:** ready-for-agent

- [x] The progress type has a field for the finishing phase, and the turn engine sets it when the wrap-up request starts
- [x] The play screen shows "Finishing the turn…" during that phase and drops it when the turn is saved
- [x] A turn engine test checks the finishing phase comes after the narration
- [x] A play screen component test checks "Finishing the turn…" is shown during the finishing phase
- [x] Hand check against LM Studio: talk to an NPC over a few turns. Speech is in double quotes and never cut off, characters answer fully, the turn ends on the player's move, the paragraph counts mostly land in range, and turns take only a few seconds longer. Results recorded under the ticket's Comments
- [x] Quality checks and the test suite pass

## Comments

**Hand check, 2026-12-06,** against cydonia-24b-v4.3 in LM Studio. Two runs of three turns each: Ada asks Marta, the tavern keeper, about her brother Tomas. Turns 2 and 3 continue the conversation with the earlier turns as recent turns. No guidance was given.

| Run | Turn | Paragraphs | Total | Wrap-up |
| --- | ---- | ---------- | ----- | ------- |
| 1   | 1    | 5          | 27.7s | 8.1s    |
| 1   | 2    | 6          | 34.0s | 8.7s    |
| 1   | 3    | 4          | 33.7s | 9.7s    |
| 2   | 1    | 5          | 24.6s | 7.2s    |
| 2   | 2    | 6          | 28.0s | 8.7s    |
| 2   | 3    | 9          | 37.8s | 10.6s   |

- **Quotes:** all speech is in straight double quotes, opened and closed. There are no curly or single quotes, and no speech is cut off.
- **Full answers:** Marta answers in full, reacts and follows up, usually by naming a price for more information. For example, from run 1, turn 2:

  > "He was waiting for someone. Kept watching the door. When that someone finally showed up—a rough-looking type I didn't recognize—your brother paid his tab and left with him. Didn't come back since."
  >
  > She leans back in her chair, arms crossed. "That's worth a silver piece right there. But I get the feeling you want to know where they went next, don't you?"

- **Ends on the player's move:** turns 2 and 3 end with Marta's offer or a quiet beat, and the player decides what to do next. The opening turns mostly do too, with two exceptions:
  - Run 1, turn 1: Marta greets Ada and guesses she's searching for someone, but Ada never asks about Tomas. Her action isn't carried out.
  - Run 2, turn 1: the storyteller writes Ada's question for her (`"My brother, Tomas. Have you seen him?"`). This carries out the action, but it's close to writing the player character's words.
- **Paragraph counts:** every turn has 4 to 9 paragraphs, all within range.
- **Timing:** turns take 25 to 38 seconds. The wrap-up alone takes 7 to 11 seconds. With the judge request too, that's more than "a few seconds" over a single request, though narration starts streaming after the judge request finishes.
