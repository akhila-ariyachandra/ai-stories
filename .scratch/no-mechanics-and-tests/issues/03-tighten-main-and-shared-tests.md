# 03: Tighten the main-process and shared tests

**What to build:** A tightening pass over the main-process and shared unit tests: the prompt, summary, trigger, turn engine, games, settings, worlds and narration helper tests, and their test helpers. Only tests and test helpers change, never production code.

- Loose checks are made exact, so a change in behaviour fails them.
- Tests that check how something is built are rewritten to check behaviour.
- Duplicate tests are merged.
- Anything that depends on timing, real clocks or order is made deterministic.

If a stricter test exposes a real bug, mark it as expected to fail with a one-line reason and list the bug under `## Comments`. See the spec: `.scratch/no-mechanics-and-tests/spec.md`.

**Blocked by:** 01 (No game mechanics in the story), 02 (Turn off Vitest's on-disk module cache)

**Status:** ready-for-agent

- [x] Every main-process and shared test file has been reviewed and tightened
- [x] No behaviour that was covered before has lost coverage. Record the test counts before and after under `## Comments`
- [x] No production code is changed
- [x] Any bug found is marked as expected to fail and listed under `## Comments`
- [x] Quality checks pass, and the suite passes ten runs in a row

## Comments

**Test counts (unit project), before → after: 215 → 222.**

| File                    | Before | After |
| ----------------------- | -----: | ----: |
| engine/prompt.test.ts   |     48 |    49 |
| engine/summary.test.ts  |      3 |     5 |
| engine/triggers.test.ts |     28 |    32 |
| engine/turn.test.ts     |     20 |    19 |
| games.test.ts           |     28 |    28 |
| settings.test.ts        |      4 |     4 |
| worlds.test.ts          |      5 |     6 |
| narration.test.ts       |     79 |    79 |

Where a count dropped, tests were merged and the merged test checks everything the old ones did.

**Notable changes:**

- Timing: the turn tests' mock stream used `simulateReadableStream`'s default delays, a real `setTimeout` per chunk. They now stream with no delay (about 100ms → 2ms a test). The games tests no longer poll with `vi.waitFor`. They let the stubbed background opening turn finish with one `setImmediate`, then check it isn't still being written. The Library order test uses fixed dates, not `Date.now()`.
- Environment: the games and worlds tests now mock `electron`. The worlds module imports it for its file dialogs, so loading those test files read Electron's install. During the baseline run, `games.test.ts` once failed to load with "Electron failed to install correctly" while `node_modules/electron` was being rewritten.
- Prompts: the turn prompt is checked whole. System prompt sections are checked exactly (headings in order, player character, other characters, relevant lore, tracked values, secret notes, game end). Each Narration rule must match exactly one rule line. `describeResponseFormat` is checked exactly against a schema covering every list shape.
- Behaviour that had no test: what `summarize` returns (the new summary, how far it summarises, merged and new characters, the player and blank names skipped, no request when there are no turns). Trigger rewrites of instructions and Author style, changes to a deleted tracked item, and the failing sides of several conditions. The watched-event filters (minimum turn, characters, prerequisites, blockers, start of playthrough) are checked in both directions. The rest of a generated world is saved, with tracked variable names in snake case.
- Loose checks made exact: `toThrow()` checks give their messages, and settings are compared whole. `toMatchObject` and `arrayContaining` became `toEqual` where the full value is stable. Narration "kept as story" cases check the whole result.
- Merged: the duplicate narration label, finished-text and no-section tests, the turn-speech test (now part of the returned-turn test), the summary heading tests, and the Narration "you" test (now rows of the rules table).

**Bugs found:** none. No test is marked as expected to fail.
