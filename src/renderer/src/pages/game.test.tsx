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
  turnCount: 1,
  createdAt: 0,
  updatedAt: 0,
  state,
  turns: [
    {
      id: "turn-1",
      gameId: "game-1",
      turnNumber: 1,
      playerAction: "Look around",
      guidance: "",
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

test("an agent can act, follow a suggestion, direct the story and undo", async () => {
  const turn = vi.fn(() => Promise.resolve(game));
  const undo = vi.fn(() => Promise.resolve(game));
  const setTracked = vi.fn(() => Promise.resolve(game));

  mockApi({ games: { turn, undo, setTracked } });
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

  const undone = await agent.act({
    steps: [{ ref: "Undo last turn", action: "press" }],
  });

  expect(undone.ok, undone.error?.message).toBe(true);
  await waitFor(() => {
    expect(undo).toHaveBeenCalledWith("game-1");
  });
});
