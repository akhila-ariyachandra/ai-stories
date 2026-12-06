import type { GameDetail, GameState } from "@shared/game";
import { emptyTrackedItem, emptyWorld } from "@shared/world";
import { screen, waitFor } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import { mockApi, renderWithApp } from "../test/render";
import { PlayView } from "./game";

const agent = createAgent();

const state: GameState = {
  world: {
    ...emptyWorld(),
    trackedItems: [
      { ...emptyTrackedItem(), id: "hp", name: "Health", varName: "hp" },
    ],
  },
  player: { characterId: "ann", name: "Ann", description: "", skills: [] },
  npcs: [],
  tracked: { hp: "10" },
  firedTriggers: {},
  activeKeywordBlocks: {},
  summary: "",
  summarizedThrough: 0,
  pendingGuidance: [],
  secretNotes: [],
  status: "active",
};

const game: GameDetail = {
  id: "game-1",
  worldId: "world-1",
  title: "Island",
  playerName: "Ann",
  status: "active",
  turnCount: 2,
  createdAt: 0,
  updatedAt: 0,
  viewedTurn: null,
  state,
  turns: [
    {
      id: "turn-1",
      gameId: "game-1",
      turnNumber: 1,
      playerAction: "Wake up",
      guidance: "",
      evaluation: "SUCCESS",
      whereWhen: "Beach",
      outcome: "Sand everywhere.",
      secretInfo: "",
      scriptedText: "",
      options: ["Stand up", "Go back to sleep", "Call for help"],
      trackedChanges: [],
      firedTriggers: [],
      createdAt: 0,
    },
    {
      id: "turn-2",
      gameId: "game-1",
      turnNumber: 2,
      playerAction: "Look around",
      guidance: "A gull cries",
      evaluation: "SUCCESS",
      whereWhen: "Beach",
      outcome: "Waves crash.",
      secretInfo: "",
      scriptedText: "",
      options: ["Swim out to sea", "Climb the cliff", "Wait for a ship"],
      trackedChanges: [],
      firedTriggers: [],
      createdAt: 0,
    },
  ],
};

/** The same playthrough with only its first turn */
const firstTurnOnly: GameDetail = {
  ...game,
  turnCount: 1,
  turns: game.turns.slice(0, 1),
};

test("an agent can act, follow a suggestion, direct the story, retry and undo", async () => {
  const turn = vi.fn(() => Promise.resolve(game));
  const loadFromTurn = vi.fn(() => Promise.resolve(game));
  const setTracked = vi.fn(() => Promise.resolve(game));

  mockApi({ games: { turn, loadFromTurn, setTracked } });
  renderWithApp(<PlayView game={game} />);

  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more");

  for (const entry of components) {
    expect(
      entry.label,
      `${entry.component} ${entry.ref} has no name`,
    ).toBeTruthy();
  }

  const labels = components.map((entry) => entry.label);

  for (const label of [
    "Storyteller mode",
    "Retry last turn",
    "Undo last turn",
    "Swim out to sea",
    "Your action",
    "Act",
  ]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label);
  }

  const typed = await agent.act({
    steps: [
      { ref: "Your action", action: "setValue", args: ["Build a raft"] },
      { ref: "Act", action: "press" },
    ],
  });

  expect(typed.ok, typed.error?.message).toBe(true);
  await waitFor(() => {
    expect(turn).toHaveBeenLastCalledWith({
      gameId: "game-1",
      action: "Build a raft",
      guidance: "",
    });
  });

  const suggested = await agent.act({
    steps: [{ ref: "Swim out to sea", action: "press" }],
  });

  expect(suggested.ok, suggested.error?.message).toBe(true);
  await waitFor(() => {
    expect(turn).toHaveBeenLastCalledWith({
      gameId: "game-1",
      action: "Swim out to sea",
      guidance: "",
    });
  });

  const directed = await agent.act({
    steps: [{ ref: "Storyteller mode", action: "setChecked", args: [true] }],
  });

  expect(directed.ok, directed.error?.message).toBe(true);
  await screen.findByRole("textbox", { name: "Storyteller direction" });

  const guided = await agent.act({
    steps: [
      {
        ref: "Storyteller direction",
        action: "setValue",
        args: ["A storm hits"],
      },
      { ref: "Health", action: "setValue", args: ["7"] },
      { ref: "Save Health", action: "press" },
      { ref: "Your action", action: "setValue", args: ["Hold on"] },
      { ref: "Act", action: "press" },
    ],
  });

  expect(guided.ok, guided.error?.message).toBe(true);
  await waitFor(() => {
    expect(setTracked).toHaveBeenCalledWith("game-1", "hp", "7");
    expect(turn).toHaveBeenLastCalledWith({
      gameId: "game-1",
      action: "Hold on",
      guidance: "A storm hits",
    });
  });

  const retried = await agent.act({
    steps: [{ ref: "Retry last turn", action: "press" }],
  });

  expect(retried.ok, retried.error?.message).toBe(true);
  await waitFor(() => {
    expect(turn).toHaveBeenLastCalledWith({
      gameId: "game-1",
      action: "Look around",
      guidance: "A gull cries",
      loadFromTurn: 1,
    });
  });

  const undone = await agent.act({
    steps: [{ ref: "Undo last turn", action: "press" }],
  });

  expect(undone.ok, undone.error?.message).toBe(true);
  await waitFor(() => {
    expect(loadFromTurn).toHaveBeenCalledWith("game-1", 1);
  });
});

test("on turn 1, retry plays turn 1 again from the start and undo is unavailable", async () => {
  const turn = vi.fn(() => Promise.resolve(firstTurnOnly));

  mockApi({ games: { turn } });
  renderWithApp(<PlayView game={firstTurnOnly} />);

  expect(
    agent.snapshot().find((entry) => entry.label === "Undo last turn")
      ?.disabled,
  ).toBe(true);

  const retried = await agent.act({
    steps: [{ ref: "Retry last turn", action: "press" }],
  });

  expect(retried.ok, retried.error?.message).toBe(true);
  await waitFor(() => {
    expect(turn).toHaveBeenLastCalledWith({
      gameId: "game-1",
      action: "Wake up",
      guidance: "",
      loadFromTurn: 0,
    });
  });
});

test("while retrying, the turn being replaced is hidden, and a failed retry reloads the playthrough", async () => {
  let fail: (error: Error) => void = () => undefined;
  const turn = vi.fn(
    () =>
      new Promise<GameDetail>((_, reject) => {
        fail = reject;
      }),
  );
  const get = vi.fn(() => Promise.resolve(game));

  mockApi({ games: { turn, get } });
  renderWithApp(<PlayView game={game} />);

  expect(screen.getByText("Waves crash.")).toBeTruthy();

  // The press settles once the turn does
  const retrying = agent.act({
    steps: [{ ref: "Retry last turn", action: "press" }],
  });

  await waitFor(() => {
    expect(screen.queryByText("Waves crash.")).toBeNull();
  });
  expect(screen.getByText("Sand everywhere.")).toBeTruthy();

  fail(new Error("The model is offline"));

  const retried = await retrying;

  expect(retried.ok, retried.error?.message).toBe(true);

  await screen.findByText("The model is offline");
  await waitFor(() => {
    expect(get).toHaveBeenCalledWith("game-1");
  });
});
