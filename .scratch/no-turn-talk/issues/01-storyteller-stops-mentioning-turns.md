# 01: The storyteller stops seeing and mentioning turns

**What to build:** The storyteller no longer sees turn numbers, and is told the story has no turns and never ends by asking the player what they do. The changes:

- Recent turns are headed `### Earlier`, with the most recent `### Just before`, each followed by its where and when in brackets.
- The story summary is built without turn numbers, and the summariser is told not to mention turns.
- The Narration rules gain:
  - the story has no turns
  - no closing questions or prompts to the player

  The "end on the player's move" rule becomes: end at a moment in the story that calls for the player's response, without asking them directly.

- The Suggested actions never mention turns.

See the spec: `.scratch/no-turn-talk/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] Recent turns in the storyteller's prompt carry no turn numbers. They're headed `Earlier`, or `Just before` for the most recent, with where and when when present, oldest first
- [x] The summary request's transcript has no turn numbers, and its instruction says not to mention turns or turn numbers
- [x] The Narration rules include the no-turns rule and the no-closing-prompt rule, and the reworded ending rule. A character's question in quotes is still allowed
- [x] The Suggested actions' description says they never mention turns
- [x] Prompt tests cover the history headings, the new rules and the Suggested actions' description
- [x] A test through the mock model checks the summary request
- [x] Quality checks and the test suite pass
