# 02: Drop a closing stock prompt from the narration

**What to build:** When the narration ends with a paragraph that is only a stock prompt to the player, outside quotes, the player never sees it. Examples are "What do you do?", "What do you do now?", "What will you do?", "What will you do next?", "What's your next move?" and "How do you respond?".

- **New turns:** the prompt is dropped and not kept anywhere.
- **Streaming:** a last paragraph that starts like one is held back until more story follows or the narration ends.
- **Saved turns:** shown without it, with their saved text unchanged.

All of this comes from the shared narration helper, which the turn engine and play screen already use. See the spec: `.scratch/no-turn-talk/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A final stock prompt is dropped from the narration, ignoring case, a trailing ellipsis and bold markers. It isn't added to Secret notes
- [ ] A question in quotes at the end, and a stock prompt in the middle, are kept
- [ ] While streaming, a last paragraph that starts like a stock prompt (e.g. "What do you") is held back, and shown once more story follows
- [ ] A stock prompt after a storyteller section stays part of that section
- [ ] Narration helper unit tests cover all of the above
- [ ] Quality checks and the test suite pass
