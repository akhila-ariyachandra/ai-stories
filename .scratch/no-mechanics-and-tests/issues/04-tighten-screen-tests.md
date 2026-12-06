# 04: Tighten the screen tests

**What to build:** A tightening pass over the screen tests: the play screen, Library, Settings, start-playthrough and turn-page tests, and their setup. Only tests and test helpers change, never production code.

- Loose checks are made exact.
- Tests that check how something is built are rewritten to check what the player sees and does.
- Duplicate tests are merged.
- Anything that depends on timing or order is made deterministic.

If a stricter test exposes a real bug, mark it as expected to fail with a one-line reason and list the bug under `## Comments`. See the spec: `.scratch/no-mechanics-and-tests/spec.md`.

**Blocked by:** 02 (Turn off Vitest's on-disk module cache)

**Status:** ready-for-agent

- [x] Every screen test file has been reviewed and tightened
- [x] No behaviour that was covered before has lost coverage. Record the test counts before and after under `## Comments`
- [x] No production code is changed
- [x] Any bug found is marked as expected to fail and listed under `## Comments`
- [x] Quality checks pass, and the suite passes ten runs in a row

## Comments

**Test counts** (component tests, `src/renderer/**`):

| File                  | Before | After |
| --------------------- | -----: | ----: |
| `game.test.tsx`       |     27 |    26 |
| `home.test.tsx`       |      2 |     2 |
| `settings.test.tsx`   |      1 |     1 |
| `start-game.test.tsx` |      1 |     1 |
| `turn-page.test.ts`   |      5 |     5 |
| Total                 |     36 |    35 |

`world-editor.test.tsx` (2 tests) is outside this ticket and unchanged. The one fewer test is a merge: the streaming test and the "Finishing the turn…" test drove the same turn, so they are now one test that streams, shows Finishing the turn…, then shows the saved turn. The suggested-action steps of the agent act test were already covered, more strictly, by the suggested-action test, so they moved there.

**Notable changes:**

- The opening-turn test no longer waits on the play screen's real 500 ms poll (it used a 3 s `findBy` timeout). It fakes only `setInterval` and advances the poll by hand; without the advance the test fails.
- Every agent control list is now an exact, ordered list (play screen on the current and an earlier turn, before turn 1, while the opening turn is written, Settings, character select). This replaces "contains these names" plus "every name is truthy".
- Errors are checked as the alert's exact text, and a retry's error is shown to replace the earlier one. Agent refusals are checked by their exact message.
- Storyteller details are checked as the whole line the player reads ("Secret: The gull is a spy", "Triggers fired: Gull", "Evaluation: SUCCESS"), and endings as "Defeat. The story has ended." / "Victory. The story has ended."
- Enabled and disabled are checked on the real buttons (`disabled` is `true` or `false`), not through `toBeFalsy()` on the agent snapshot.
- Suggested actions while a turn is written: the test now checks that they are gone and that an agent's press is refused. Before, it accepted either "missing" or "disabled".
- The saved viewed turns are checked as the exact sequence of calls. A `loadFromTurn` check that ran before the load could have started now waits for the new turn to show first.
- `turn-page` tests compare the whole page, including the turn and the sidebar state, not a summary of it. The Library card text is checked in full, including the date. The character select checks the content warning screen and the picked description.
- The turn bar test no longer checks the `sr-only` class name.
- JSDoc comments on the fixtures are now line comments.

**Bugs found:** none.

**Ten runs:** `pnpm -s test` passed ten runs in a row (14 files, 252 tests each). Before that, the very first run after the edits reported one file as failed with no failing test (247 of 252 tests ran), which is the symptom from the spec. Its output wasn't captured, and it didn't come back in 20 more runs.
