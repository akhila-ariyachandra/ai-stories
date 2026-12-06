# 01: The storyteller writes 2–4 paragraphs to "you"

**What to build:** Every turn's narration reads as roleplay, and long enough to live in. The storyteller's built-in instructions, which every world gets, tell it to write narration in second person, present tense. "You" and "your" always mean the player's character. Other characters are named or called "he", "she" or "they". The player character's name appears only when someone says it aloud. The storyteller still never decides what the player character says or does beyond the player's action. Narration is 3–5 paragraphs on the opening turn and 2–4 on every later turn. These rules come before the world's Author style and instructions, and those can't override them. The response format's description of the narration says the same thing. Spec: `.scratch/narration/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The built-in instructions address the player character as "you", and include the second-person, present-tense narration rules described above.
- [x] The built-in instructions ask for 3–5 paragraphs on turn 1 and 2–4 paragraphs on later turns.
- [x] The narration rules appear before the world's Author style and instructions, and say that those can't change the point of view or length.
- [x] The response format's narration description gives the same paragraph count for the turn and asks for second person, present tense.
- [x] The suggested actions, the story summary and the secret notes are unchanged.
- [x] Prompt unit tests cover the opening turn and a later turn.
- [x] Checked by hand against LM Studio: a new playthrough's opening turn and a later turn come back in second person with several paragraphs.

## Comments

- The check by hand against LM Studio (cydonia-24b-v4.3) first failed: narration came back as a one-line verdict ("Success - Ada climbs…") and the suggested actions were notes to the storyteller. LM Studio enforces the response format's structure, but the model never sees its field descriptions, so the paragraph count and point of view never reached it. The fix explains every field, with its description, in the storyteller's instructions, renames the model-facing field from "outcome" to "narration", and asks for a blank line between paragraphs. After the fix, the opening turn came back as 4 paragraphs and turn 2 as 3, both in second person, present tense.
- Delivered in 6107bc8, with e7162e6 (response format explained to the storyteller) and 12ec53e (review fixes), on the narration branch.
