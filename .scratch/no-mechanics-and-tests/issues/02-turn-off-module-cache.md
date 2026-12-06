# 02: Turn off Vitest's on-disk module cache

**What to build:** Test runs no longer use Vitest's on-disk module cache. On Windows, writing that shared cache can fail when two Vitest processes run at once, which makes a random test file fail to load. With the cache off, a red run means a real problem. See the spec: `.scratch/no-mechanics-and-tests/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] The test configuration turns the on-disk module cache off for every test project, with a one-line comment giving the reason
- [x] The whole suite passes at least ten runs in a row with no file failing to load. Record the count under `## Comments`
- [x] Quality checks pass

## Comments

- `fsModuleCache: false` is set on the root `test` config. Vitest 5.1.2's resolved config reports `false` for the root and for both projects (`unit`, `components`), and a run no longer creates `node_modules/.vitest-cache`.
- Before the change, the first run in a fresh worktree reported 1 test file failed with 0 failing tests (243/248 tests ran), the same symptom as the flake. The next run passed.
- After the change: `pnpm -s test` 10 runs in a row, 10/10 passed (14 files, 248 tests each), no file failed to load. Duration 8.25s to 9.32s per run (about 8.5s typical), the same as with the cache on (8.4s to 8.7s).
