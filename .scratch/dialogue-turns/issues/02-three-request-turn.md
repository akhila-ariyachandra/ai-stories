# 02: Three-request turn with plain-text narration

**What to build:** A turn is written in three requests to the model, as described in the spec (`.scratch/dialogue-turns/spec.md`) and the ADR (`docs/adr/0001-three-request-turn.md`):

1. **Judge:** a structured reply with the evaluation and where/when.
2. **Narrate:** plain text, no structured output, given the judgement.
3. **Wrap up:** a structured reply with secret notes, suggested actions, tracked updates, triggered events and victory or defeat, given the narration.

The narration streams in paragraph by paragraph and is saved as now, with paragraphs joined by a blank line. Speech is never cut off and never loses an opening quote. The turn engine's public interface is unchanged. If any request fails, the turn fails and nothing is saved. The paragraph count is asked for in the Narration rules but no longer enforced.

**Blocked by:** 01 (Narration rules for full exchanges)

**Status:** ready-for-agent

- [x] The prompt module builds a judge schema (evaluation and where/when only) and a wrap-up schema with today's world-dependent rules and no narration
- [x] A helper turns plain text into narration. It splits at line breaks, trims each paragraph, drops empty ones, removes a leading "Narration:" label and joins with blank lines. Streaming progress and the saved turn both use it
- [x] Each structured request's instructions describe only its own reply format, and the narrate request is told to write only the story, with no headings or labels
- [x] All three requests share the same instructions and history and use the temperature setting
- [x] The list-of-paragraphs narration field and its join helper are gone
- [x] New turn engine tests against the AI SDK's mock language model cover:
  - the three requests, made in order
  - the narrate request gets the evaluation, and the wrap-up request gets the narration
  - only the narrate request is plain text
  - progress reports the evaluation and where/when, then the narration
  - the returned turn's narration, suggested actions, tracked changes, events, and victory or defeat
  - narration containing quotes comes through whole
  - a failure in any request makes the turn fail
- [x] Prompt tests cover the two schemas and the plain-text helper
- [x] Quality checks and the test suite pass
