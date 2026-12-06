# 03: Tighten the main-process and shared tests

**What to build:** A tightening pass over the main-process and shared unit tests: the prompt, summary, trigger, turn engine, games, settings, worlds and narration helper tests, and their test helpers. Only tests and test helpers change, never production code.

- Loose checks are made exact, so a change in behaviour fails them.
- Tests that check how something is built are rewritten to check behaviour.
- Duplicate tests are merged.
- Anything that depends on timing, real clocks or order is made deterministic.

If a stricter test exposes a real bug, mark it as expected to fail with a one-line reason and list the bug under `## Comments`. See the spec: `.scratch/no-mechanics-and-tests/spec.md`.

**Blocked by:** 01 (No game mechanics in the story), 02 (Turn off Vitest's on-disk module cache)

**Status:** ready-for-agent

- [ ] Every main-process and shared test file has been reviewed and tightened
- [ ] No behaviour that was covered before has lost coverage. Record the test counts before and after under `## Comments`
- [ ] No production code is changed
- [ ] Any bug found is marked as expected to fail and listed under `## Comments`
- [ ] Quality checks pass, and the suite passes ten runs in a row
