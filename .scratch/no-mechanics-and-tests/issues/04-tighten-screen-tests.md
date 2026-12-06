# 04: Tighten the screen tests

**What to build:** A tightening pass over the screen tests: the play screen, Library, Settings, start-playthrough and turn-page tests, and their setup. Only tests and test helpers change, never production code.

- Loose checks are made exact.
- Tests that check how something is built are rewritten to check what the player sees and does.
- Duplicate tests are merged.
- Anything that depends on timing or order is made deterministic.

If a stricter test exposes a real bug, mark it as expected to fail with a one-line reason and list the bug under `## Comments`. See the spec: `.scratch/no-mechanics-and-tests/spec.md`.

**Blocked by:** 02 (Turn off Vitest's on-disk module cache)

**Status:** ready-for-agent

- [ ] Every screen test file has been reviewed and tightened
- [ ] No behaviour that was covered before has lost coverage. Record the test counts before and after under `## Comments`
- [ ] No production code is changed
- [ ] Any bug found is marked as expected to fail and listed under `## Comments`
- [ ] Quality checks pass, and the suite passes ten runs in a row
