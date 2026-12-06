import type { GameStatus } from "@shared/game";
import { emptyWorld } from "@shared/world";
import { eq } from "drizzle-orm";
import { resolve } from "node:path";
import { setImmediate } from "node:timers/promises";
import { beforeEach, expect, test, vi } from "vitest";
import { getDb, openDatabase, setDb } from "./db";
import { games, turns } from "./db/schema";
import { makeItem, makeState, makeTrigger } from "./engine/test-state";
import { playTurn } from "./engine/turn";
import {
  beginStory,
  getGame,
  listGames,
  loadFromTurn,
  setViewedTurn,
  startGame,
  takeTurn,
} from "./games";
import { createWorld } from "./worlds";

// Worlds import Electron for their file dialogs, which these tests never open
vi.mock("electron", () => ({ BrowserWindow: {}, dialog: {} }));

// The model-calling step, stubbed so turns can be taken without a model
vi.mock("./engine/turn", () => ({
  playTurn: vi.fn(
    ({ state, turnNumber, action, guidance }: Parameters<typeof playTurn>[0]) =>
      Promise.resolve({
        state: {
          ...state,
          summary: `played ${String(turnNumber)} from ${state.summary}`,
        },
        turn: {
          turnNumber,
          playerAction: action,
          guidance,
          evaluation: "",
          whereWhen: "",
          outcome: `Replayed ${String(turnNumber)}`,
          secretInfo: "",
          scriptedText: "",
          options: [],
          trackedChanges: [],
          firedTriggers: [],
        },
      }),
  ),
}));

const migrationsFolder = resolve(import.meta.dirname, "../../drizzle");

beforeEach(() => {
  setDb(openDatabase(":memory:", migrationsFolder));
});

// Seeds a playthrough with one turn per status, numbered from 1
const seedPlaythrough = (
  statuses: GameStatus[] = [],
  viewedTurn: number | null = null,
) => {
  const db = getDb();

  db.insert(games)
    .values({
      id: "game-1",
      title: "Island",
      playerName: "Ada",
      status: statuses.at(-1) ?? "active",
      viewedTurn,
      initialState: makeState({ summary: "start" }),
    })
    .run();

  statuses.forEach((status, index) => {
    const turnNumber = index + 1;

    db.insert(turns)
      .values({
        id: `turn-${String(turnNumber)}`,
        gameId: "game-1",
        turnNumber,
        playerAction: `Action ${String(turnNumber)}`,
        outcome: `Outcome ${String(turnNumber)}`,
        options: [],
        trackedChanges: [],
        firedTriggers: [],
        stateAfter: makeState({
          summary: `after ${String(turnNumber)}`,
          status,
        }),
      })
      .run();
  });

  return "game-1";
};

test("an existing playthrough reads back with no viewed turn", () => {
  const id = seedPlaythrough(["active", "active"]);

  expect(getGame(id).viewedTurn).toBeNull();
});

test("the playthrough detail includes each turn's state snapshot", () => {
  const id = seedPlaythrough(["active", "active", "victory"]);

  expect(
    getGame(id).turns.map((turn) => [
      turn.stateAfter.summary,
      turn.stateAfter.status,
    ]),
  ).toEqual([
    ["after 1", "active"],
    ["after 2", "active"],
    ["after 3", "victory"],
  ]);
});

test("load from turn deletes exactly the later turns and makes that turn current", () => {
  const id = seedPlaythrough(["active", "active", "active", "active"]);

  const detail = loadFromTurn(id, 2);

  expect(detail.turnCount).toBe(2);
  expect(detail.turns.map((turn) => turn.playerAction)).toEqual([
    "Action 1",
    "Action 2",
  ]);
  expect(detail.state.summary).toBe("after 2");
  expect(getGame(id)).toEqual(detail);
});

test("load from turn takes the status from that turn's snapshot, reopening an ended playthrough", () => {
  const id = seedPlaythrough(["active", "active", "defeat"]);

  expect(getGame(id).status).toBe("defeat");

  const detail = loadFromTurn(id, 2);

  expect(detail.status).toBe("active");
  expect(detail.state.status).toBe("active");
  expect(getGame(id).status).toBe("active");
});

test("load from turn clears the viewed turn", () => {
  const id = seedPlaythrough(["active", "active", "active", "active"], 2);

  expect(getGame(id).viewedTurn).toBe(2);
  expect(loadFromTurn(id, 3).viewedTurn).toBeNull();
  expect(loadFromTurn(id, 1).viewedTurn).toBeNull();
});

test("load from the current turn, or past it, changes nothing", () => {
  const id = seedPlaythrough(["active", "active", "victory"], 1);
  const before = getGame(id);

  expect(loadFromTurn(id, 3)).toEqual(before);
  expect(loadFromTurn(id, 7)).toEqual(before);
  expect(getGame(id)).toEqual(before);
});

test("load from turn rejects turn numbers below 1 and deletes nothing", () => {
  const id = seedPlaythrough(["active", "active"]);

  expect(() => loadFromTurn(id, 0)).toThrow("Turn numbers start at 1");
  expect(() => loadFromTurn(id, -1)).toThrow("Turn numbers start at 1");
  expect(getGame(id).turnCount).toBe(2);
});

test("taking a turn can first load from turn 0, so turn 1 can be regenerated", async () => {
  const id = seedPlaythrough(["defeat"]);

  const detail = await takeTurn(
    { gameId: id, action: "Action 1", guidance: "", loadFromTurn: 0 },
    () => undefined,
  );

  expect(detail.turns.map((turn) => turn.outcome)).toEqual(["Replayed 1"]);
  expect(detail.state.summary).toBe("played 1 from start");
  expect(detail.status).toBe("active");
});

test("taking a turn can first load from an earlier turn, so the current turn can be regenerated", async () => {
  const id = seedPlaythrough(["active", "active", "active"]);

  const detail = await takeTurn(
    { gameId: id, action: "Action 3", guidance: "", loadFromTurn: 2 },
    () => undefined,
  );

  expect(detail.turns.map((turn) => turn.outcome)).toEqual([
    "Outcome 1",
    "Outcome 2",
    "Replayed 3",
  ]);
  expect(detail.state.summary).toBe("played 3 from after 2");
});

test("a failed regenerate leaves the playthrough untouched", async () => {
  const id = seedPlaythrough(["active", "active", "active"], 1);
  const before = getGame(id);

  vi.mocked(playTurn).mockRejectedValueOnce(new Error("The model is offline"));

  await expect(
    takeTurn(
      { gameId: id, action: "Action 3", guidance: "", loadFromTurn: 1 },
      () => undefined,
    ),
  ).rejects.toThrow("The model is offline");
  expect(getGame(id)).toEqual(before);
});

test("regenerating plays from the snapshot of the turn it loads from, with only the turns up to it", async () => {
  const id = seedPlaythrough(["active", "active", "active"]);

  await takeTurn(
    { gameId: id, action: "Action 2", guidance: "", loadFromTurn: 1 },
    () => undefined,
  );

  const played = vi.mocked(playTurn).mock.lastCall?.[0];

  expect(played?.turnNumber).toBe(2);
  expect(played?.state.summary).toBe("after 1");
  expect(played?.recentTurns.map((turn) => turn.turnNumber)).toEqual([1]);
});

test("set viewed turn saves the turn being read", () => {
  const id = seedPlaythrough(["active", "active", "active"]);

  expect(setViewedTurn(id, 2).viewedTurn).toBe(2);
  expect(getGame(id).viewedTurn).toBe(2);
  expect(setViewedTurn(id, null).viewedTurn).toBeNull();
  expect(getGame(id).viewedTurn).toBeNull();
});

test("set viewed turn on the current turn, or past it, follows the current turn", () => {
  const id = seedPlaythrough(["active", "active", "active"], 1);

  expect(setViewedTurn(id, 3).viewedTurn).toBeNull();
  expect(getGame(id).viewedTurn).toBeNull();
  expect(setViewedTurn(id, 9).viewedTurn).toBeNull();
});

test("set viewed turn rejects turn numbers below 1", () => {
  const id = seedPlaythrough(["active", "active"], 1);

  expect(() => setViewedTurn(id, 0)).toThrow("Turn numbers start at 1");
  expect(() => setViewedTurn(id, 1.5)).toThrow("Turn numbers start at 1");
  expect(getGame(id).viewedTurn).toBe(1);
});

test("set viewed turn does not move the playthrough in the Library", () => {
  const id = seedPlaythrough(["active", "active", "active"]);

  getDb()
    .insert(games)
    .values({
      id: "game-2",
      title: "Harbour",
      playerName: "Bo",
      initialState: makeState(),
      updatedAt: new Date("2026-03-02T10:00:00Z"),
    })
    .run();
  getDb()
    .update(games)
    .set({ updatedAt: new Date("2026-03-01T10:00:00Z") })
    .where(eq(games.id, id))
    .run();

  const before = listGames();

  setViewedTurn(id, 2);

  const after = listGames();

  expect(after.map((game) => game.id)).toEqual(["game-2", id]);
  expect(after.map((game) => game.updatedAt)).toEqual([
    Date.parse("2026-03-02T10:00:00Z"),
    Date.parse("2026-03-01T10:00:00Z"),
  ]);
  expect(after.map((game) => game.updatedAt)).toEqual(
    before.map((game) => game.updatedAt),
  );
});

test("the Library listing includes each playthrough's viewed turn", () => {
  const id = seedPlaythrough(["active", "active", "active"]);

  setViewedTurn(id, 2);
  expect(listGames()[0]?.viewedTurn).toBe(2);
  setViewedTurn(id, null);
  expect(listGames()[0]?.viewedTurn).toBeNull();
});

test("a saved viewed turn past the current turn reads back as following the current turn", () => {
  const id = seedPlaythrough(["active", "active"], 5);

  expect(getGame(id).viewedTurn).toBeNull();
  expect(listGames()[0]?.viewedTurn).toBeNull();
});

test("taking a turn clears the viewed turn, so the new current turn comes into view", async () => {
  const id = seedPlaythrough(["active", "active", "active"], 1);

  const detail = await takeTurn(
    { gameId: id, action: "Action 4", guidance: "" },
    () => undefined,
  );

  expect(detail.turnCount).toBe(4);
  expect(detail.viewedTurn).toBeNull();
  expect(getGame(id).viewedTurn).toBeNull();
});

// Starts a playthrough of a world whose start-of-playthrough trigger adds 1 gold and says the storm breaks
const startStormPlaythrough = (
  firstAction = "Look out to sea, <<player_name>>.",
) => {
  const base = emptyWorld();
  const world = createWorld({
    ...base,
    firstAction,
    trackedItems: [
      makeItem({ id: "gold", varName: "gold", initialValue: "0" }),
    ],
    triggers: [
      makeTrigger({
        id: "storm",
        triggerOnStartOfGame: true,
        effects: {
          scriptedText: "The storm breaks over <<player_name>>.",
          setTrackedItems: [{ itemId: "gold", action: "add", value: "1" }],
        },
      }),
    ],
  });
  const character = base.characters[0];

  return startGame(
    {
      worldId: world.id,
      characterId: character?.id ?? "",
      name: "Ada",
      description: "",
    },
    () => undefined,
  );
};

// Lets the opening turn written in the background finish. The stubbed model
// and the in-memory database never wait on a timer or I/O, so it is done once
// pending promises have run.
const settled = async (id: string) => {
  await setImmediate();

  const detail = getGame(id);

  expect(detail.writingTurn).toBe(false);

  return detail;
};

// A storm playthrough whose opening turn failed, so it has no turns
const startFailedPlaythrough = async () => {
  vi.mocked(playTurn).mockRejectedValueOnce(new Error("The model is offline"));

  return settled(startStormPlaythrough().id);
};

test("starting a playthrough writes the opening turn in the background, from the first action with its placeholders filled in", async () => {
  const started = startStormPlaythrough();

  expect(started.turnCount).toBe(0);
  expect(started.writingTurn).toBe(true);
  expect(listGames()[0]?.writingTurn).toBe(true);

  const detail = await settled(started.id);

  expect(
    detail.turns.map((turn) => [turn.turnNumber, turn.playerAction]),
  ).toEqual([[1, "Look out to sea, Ada."]]);
  expect(detail.turns[0]?.guidance).toBe("");
  expect(listGames()[0]?.writingTurn).toBe(false);
});

test("the playthrough a written turn returns is no longer writing a turn", async () => {
  const id = seedPlaythrough(["active", "active"]);

  const taken = await takeTurn(
    { gameId: id, action: "Action 3", guidance: "" },
    () => undefined,
  );
  const regenerated = await takeTurn(
    { gameId: id, action: "Action 3", guidance: "", loadFromTurn: 2 },
    () => undefined,
  );
  const begun = await beginStory(
    (await startFailedPlaythrough()).id,
    () => undefined,
  );

  expect(taken.writingTurn).toBe(false);
  expect(regenerated.writingTurn).toBe(false);
  expect(begun.writingTurn).toBe(false);
});

test("a blank first action writes the opening turn with no action", async () => {
  const detail = await settled(startStormPlaythrough("").id);

  expect(detail.turns.map((turn) => turn.playerAction)).toEqual([""]);
});

test("start-of-playthrough trigger text opens turn 1, before turn 1's own scripted text", async () => {
  vi.mocked(playTurn).mockImplementationOnce(({ state, turnNumber, action }) =>
    Promise.resolve({
      state,
      turn: {
        turnNumber,
        playerAction: action,
        guidance: "",
        evaluation: "",
        whereWhen: "",
        outcome: "The sea churns",
        secretInfo: "",
        scriptedText: "A gull cries.",
        options: [],
        trackedChanges: [],
        firedTriggers: [],
      },
    }),
  );

  const detail = await settled(startStormPlaythrough().id);

  expect(detail.turns[0]?.scriptedText).toBe(
    "The storm breaks over Ada.\n\nA gull cries.",
  );
});

test("regenerating turn 1 shows the start-of-playthrough trigger text again, without firing the trigger twice", async () => {
  const { id } = await settled(startStormPlaythrough().id);
  const second = await takeTurn(
    { gameId: id, action: "Wait", guidance: "" },
    () => undefined,
  );

  expect(second.turns[1]?.scriptedText).toBe("");

  const regenerated = await takeTurn(
    { gameId: id, action: "Look", guidance: "", loadFromTurn: 0 },
    () => undefined,
  );

  expect(regenerated.turns.map((turn) => turn.scriptedText)).toEqual([
    "The storm breaks over Ada.",
  ]);
  expect(regenerated.state.tracked.gold).toBe("1");
});

test("a failed opening turn keeps the playthrough with no turns and remembers the error until the next attempt", async () => {
  const failed = await startFailedPlaythrough();

  expect(failed.turnCount).toBe(0);
  expect(failed.openingTurnError).toBe("The model is offline");

  const detail = await beginStory(failed.id, () => undefined);

  expect(detail.turnCount).toBe(1);
  expect(detail.openingTurnError).toBeNull();
});

test("begin story writes the opening turn of a playthrough with no turns", async () => {
  const { id } = await startFailedPlaythrough();

  const detail = await beginStory(id, () => undefined);

  expect(detail.turns.map((turn) => turn.playerAction)).toEqual([
    "Look out to sea, Ada.",
  ]);
  expect(detail.turns[0]?.scriptedText).toBe("The storm breaks over Ada.");
});

test("begin story refuses a playthrough that has already begun", async () => {
  const id = seedPlaythrough(["active"]);

  await expect(beginStory(id, () => undefined)).rejects.toThrow(
    "This story has already begun",
  );
  expect(getGame(id).turnCount).toBe(1);
});

test("begin story refuses while the opening turn is being written, without forgetting it", async () => {
  const { id } = startStormPlaythrough();

  await expect(beginStory(id, () => undefined)).rejects.toThrow(
    "A turn is already being generated",
  );

  const detail = await settled(id);

  expect(detail.turnCount).toBe(1);
  expect(detail.openingTurnError).toBeNull();
});

test("a playthrough ended by its start-of-playthrough triggers writes no opening turn", async () => {
  const base = emptyWorld();
  const world = createWorld({
    ...base,
    triggers: [
      makeTrigger({
        triggerOnStartOfGame: true,
        effects: { endsGame: "defeat" },
      }),
    ],
  });
  const started = startGame(
    {
      worldId: world.id,
      characterId: base.characters[0]?.id ?? "",
      name: "Ada",
      description: "",
    },
    () => undefined,
  );

  expect(started.writingTurn).toBe(false);
  expect(started.status).toBe("defeat");

  const detail = await settled(started.id);

  expect(detail.turnCount).toBe(0);
  expect(detail.openingTurnError).toBeNull();
});
