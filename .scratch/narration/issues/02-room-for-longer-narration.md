# 02: Room for longer narration

**What to build:** Longer narration isn't cut off mid-answer. The default space for each reply from the storyteller goes from 2,048 to 4,096 tokens. Anyone who has already saved their settings keeps their own value, and anyone who hasn't gets the new default. The world generator also stops describing the Background as text shown to the player. It now asks for the storyteller's private setup, still written in second person. Spec: `.scratch/narration/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The default space limit for each reply is 4,096 tokens, and Settings shows it for anyone who hasn't saved their own.
- [x] A saved space limit is kept as it is.
- [x] The world generator's description of the Background says it's the storyteller's private setup, never shown to the player, and written in second person.

## Comments

- Delivered in facccca on the narration branch.
