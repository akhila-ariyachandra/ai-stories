# Agent Instructions

When a step doesn't need my input, keep going. Put status notes in the same message as your next action.
Stop and ask only when you can't continue without me, or before anything destructive: deleting data, force-pushing, or changing anything outside this repository.

## ui-sdk

Before using ui-sdk, follow the `ui-sdk` skill if it's installed, and read `node_modules/@ui-sdk/react/docs/llms.txt`. To build a new component, also search `node_modules/@ui-sdk/react/docs/core.md` by heading, and read `rendering.md` next to it.

## Quality Checks

Make sure to run the quality checks after doing any changes.

- `pnpm knip`
- `pnpm prettier:format`
- `pnpm typecheck`
- `pnpm lint`

## Session cleanup

Once all changes are done and verified:

- Delete temp files this session created (paths listed in the session's notes or under `.tmp/`). Do not delete files you didn't create.
- Stop only the processes this session started (dev servers, watchers, test runners), identified by PID or port. Leave any process that was already running.
- If something must stay running, say what and why in the final reply.

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels (needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
