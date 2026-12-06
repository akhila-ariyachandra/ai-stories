# 02: Turn off Vitest's on-disk module cache

**What to build:** Test runs no longer use Vitest's on-disk module cache. On Windows, writing that shared cache can fail when two Vitest processes run at once, which makes a random test file fail to load. With the cache off, a red run means a real problem. See the spec: `.scratch/no-mechanics-and-tests/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The test configuration turns the on-disk module cache off for every test project, with a one-line comment giving the reason
- [ ] The whole suite passes at least ten runs in a row with no file failing to load. Record the count under `## Comments`
- [ ] Quality checks pass
