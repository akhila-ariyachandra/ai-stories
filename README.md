# AI Stories

A desktop app for AI-driven interactive fiction, inspired by
[Infinite Worlds](https://infiniteworlds.app/). It runs entirely on your
machine: stories come from a local model in [LM Studio](https://lmstudio.ai/),
and worlds and playthroughs are saved to a local SQLite file.

## Requirements

- Node.js and pnpm
- LM Studio with its local server running (Developer tab)

## Getting started

```sh
pnpm install
pnpm dev
```

1. Open **Settings**, check the server URL (default `http://localhost:1235/v1`),
   pick a story model and save.
2. In the **Library**, create a world, import one from JSON, or describe an
   idea and let the model generate it.
3. Press **Play**, choose a character and start typing actions.

Turn on **Storyteller mode** while playing to see the AI's reasoning and
secrets, edit tracked values, and direct the next turn.

## Scripts

| Script                 | What it does                                 |
| ---------------------- | -------------------------------------------- |
| `pnpm dev`             | Run the app with hot reload                  |
| `pnpm build`           | Build the app                                |
| `pnpm dist`            | Build installers with electron-builder       |
| `pnpm test`            | Run the unit and component tests             |
| `pnpm test:e2e`        | Build the app and run the end-to-end tests   |
| `pnpm lint`            | Lint with ESLint                             |
| `pnpm typecheck`       | Typecheck with TypeScript                    |
| `pnpm knip`            | Find unused files, exports and dependencies  |
| `pnpm prettier:format` | Format the code                              |
| `pnpm db:generate`     | Generate a database migration after a change |

## Built with

Electron, React with the React Compiler, ui-sdk,
Tailwind CSS, Drizzle ORM with SQLite, and the AI SDK.
