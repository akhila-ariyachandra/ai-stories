import type { GameDetail, GameState, TurnProgress } from "@shared/game";
import { emptyTrackedItem, emptyWorld } from "@shared/world";
import { screen, waitFor } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import { mockApi, renderWithApp } from "../test/render";
import { GamePage, PlayView } from "./game";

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

/** The same playthrough with a third turn, so turn 2 sits in the middle */
const threeTurns: GameDetail = {
  ...game,
  turnCount: 3,
  turns: [
    ...game.turns,
    {
      id: "turn-3",
      gameId: "game-1",
      turnNumber: 3,
      playerAction: "Climb the cliff",
      guidance: "",
      evaluation: "SUCCESS",
      whereWhen: "Cliff",
      outcome: "The wind howls.",
      secretInfo: "",
      scriptedText: "",
      options: ["Shout", "Jump", "Climb down"],
      trackedChanges: [],
      firedTriggers: [],
      createdAt: 0,
    },
  ],
};

const control = (label: string) =>
  agent.snapshot().find((entry) => entry.label === label && !entry.offPage);

const pressed = async (label: string) => {
  const result = await agent.act({ steps: [{ ref: label, action: "press" }] });

  expect(result.ok, result.error?.message).toBe(true);
};

test("one turn shows at a time, and an agent can step through the turns", async () => {
  const world = { ...state.world, background: "An island at dawn." };

  mockApi();
  renderWithApp(
    <PlayView game={{ ...threeTurns, state: { ...state, world } }} />,
  );

  expect(screen.getByText("Turn 3 of 3")).toBeTruthy();
  expect(screen.getByText("The wind howls.")).toBeTruthy();
  expect(screen.queryByText("Waves crash.")).toBeNull();
  expect(screen.queryByText("An island at dawn.")).toBeNull();
  expect(control("Previous turn")?.disabled).toBeFalsy();
  expect(control("Next turn")?.disabled).toBe(true);
  expect(control("Current turn")?.disabled).toBe(true);

  await pressed("Previous turn");
  await screen.findByText("Turn 2 of 3");
  expect(screen.getByText("Waves crash.")).toBeTruthy();
  expect(screen.queryByText("The wind howls.")).toBeNull();
  expect(control("Next turn")?.disabled).toBeFalsy();
  expect(control("Current turn")?.disabled).toBeFalsy();

  await pressed("Previous turn");
  await screen.findByText("Turn 1 of 3");
  expect(screen.getByText("An island at dawn.")).toBeTruthy();
  expect(screen.getByText("Sand everywhere.")).toBeTruthy();
  expect(control("Previous turn")?.disabled).toBe(true);

  await pressed("Next turn");
  await screen.findByText("Turn 2 of 3");

  await pressed("Current turn");
  await screen.findByText("Turn 3 of 3");
  expect(screen.getByText("The wind howls.")).toBeTruthy();
});

test("actions show only on the current turn, and earlier turns say where the story continues", async () => {
  mockApi();
  renderWithApp(
    <PlayView
      game={{
        ...threeTurns,
        turns: threeTurns.turns.map((record) =>
          record.turnNumber === 2
            ? {
                ...record,
                secretInfo: "The gull is a spy",
                firedTriggers: ["Gull"],
              }
            : record,
        ),
      }}
    />,
  );

  const names = () =>
    agent
      .snapshot()
      .filter((entry) => !entry.offPage && entry.component !== "more")
      .map((entry) => entry.label);

  const onCurrent = names();

  expect(new Set(onCurrent).size, "names repeat").toBe(onCurrent.length);
  for (const label of [
    "Previous turn",
    "Next turn",
    "Current turn",
    "Go to turn",
    "Regenerate turn",
    "Shout",
    "Your action",
    "Act",
  ]) {
    expect(onCurrent).toContain(label);
  }
  expect(screen.queryByText(/You're reading turn/)).toBeNull();

  await pressed("Previous turn");
  await screen.findByText(
    "You're reading turn 2. The story continues to turn 3.",
  );

  const onEarlier = names();

  for (const label of [
    "Regenerate turn",
    "Shout",
    "Swim out to sea",
    "Your action",
    "Act",
  ]) {
    expect(onEarlier, `${label} shows on an earlier turn`).not.toContain(label);
  }

  const storyteller = await agent.act({
    steps: [{ ref: "Storyteller mode", action: "setChecked", args: [true] }],
  });

  expect(storyteller.ok, storyteller.error?.message).toBe(true);
  await screen.findByText("The gull is a spy");
  expect(screen.getByText("Gull")).toBeTruthy();
  expect(screen.getByText("SUCCESS")).toBeTruthy();
  expect(control("Storyteller direction")).toBeUndefined();
});

test("an ended playthrough can be browsed, and shows its ending on the current turn", async () => {
  mockApi();
  renderWithApp(
    <PlayView
      game={{
        ...threeTurns,
        status: "defeat",
        state: { ...state, status: "defeat" },
      }}
    />,
  );

  expect(screen.getByText(/The story has ended/)).toBeTruthy();
  expect(control("Your action")).toBeUndefined();

  await pressed("Previous turn");
  await screen.findByText("Turn 2 of 3");
  expect(screen.queryByText(/The story has ended/)).toBeNull();
  expect(screen.getByText("Waves crash.")).toBeTruthy();
});

test("before the first turn, the opening text and the action box show without navigation", () => {
  const world = {
    ...state.world,
    background: "An island at dawn.",
    firstAction: "Open your eyes",
  };

  mockApi();
  renderWithApp(
    <PlayView
      game={{
        ...game,
        turnCount: 0,
        turns: [],
        state: { ...state, world },
      }}
    />,
  );

  expect(screen.getByText("An island at dawn.")).toBeTruthy();
  expect(control("Your action")).toBeTruthy();
  expect(control("Previous turn")).toBeUndefined();
  expect(control("Regenerate turn")).toBeUndefined();
});

test("an agent can go to a turn by number, and turns outside the story are refused", async () => {
  mockApi();
  renderWithApp(<PlayView game={threeTurns} />);

  const went = await agent.act({
    steps: [{ ref: "Go to turn", action: "setValue", args: [1] }],
  });

  expect(went.ok, went.error?.message).toBe(true);
  await screen.findByText("Turn 1 of 3");
  expect(screen.getByText("Sand everywhere.")).toBeTruthy();

  for (const outside of [0, 4]) {
    const refused = await agent.act({
      steps: [{ ref: "Go to turn", action: "setValue", args: [outside] }],
    });

    expect(refused.ok).toBe(false);
    expect(screen.getByText("Turn 1 of 3")).toBeTruthy();
  }
});

test("an agent can act, follow a suggestion, direct the story, regenerate and undo", async () => {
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
    "Regenerate turn",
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
    steps: [{ ref: "Regenerate turn", action: "press" }],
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

test("on turn 1, regenerating plays turn 1 again from the start and undo is unavailable", async () => {
  const turn = vi.fn(() => Promise.resolve(firstTurnOnly));

  mockApi({ games: { turn } });
  renderWithApp(<PlayView game={firstTurnOnly} />);

  expect(
    agent.snapshot().find((entry) => entry.label === "Undo last turn")
      ?.disabled,
  ).toBe(true);

  const retried = await agent.act({
    steps: [{ ref: "Regenerate turn", action: "press" }],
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

test("while regenerating, the new turn's page replaces the old one with navigation locked, and a failure reloads the playthrough", async () => {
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
    steps: [{ ref: "Regenerate turn", action: "press" }],
  });

  await waitFor(() => {
    expect(screen.queryByText("Waves crash.")).toBeNull();
  });
  expect(screen.getByText("Turn 2 of 2")).toBeTruthy();
  expect(screen.getByText("Look around")).toBeTruthy();
  expect(screen.getByText("The storyteller is thinking…")).toBeTruthy();
  for (const label of [
    "Previous turn",
    "Next turn",
    "Current turn",
    "Go to turn",
  ]) {
    expect(control(label)?.disabled, `${label} is enabled`).toBe(true);
  }

  fail(new Error("The model is offline"));

  const retried = await retrying;

  expect(retried.ok, retried.error?.message).toBe(true);

  await screen.findByText("The model is offline");
  await waitFor(() => {
    expect(get).toHaveBeenCalledWith("game-1");
  });
});

test("taking a turn streams the story on the new turn's page, then shows it as the current turn", async () => {
  let finish: (detail: GameDetail) => void = () => undefined;
  let report: (progress: TurnProgress) => void = () => undefined;
  const turn = vi.fn(
    () =>
      new Promise<GameDetail>((resolve) => {
        finish = resolve;
      }),
  );
  const get = vi.fn(() => Promise.resolve(game));
  const onProgress = (listener: (progress: TurnProgress) => void) => {
    report = listener;

    return () => undefined;
  };

  mockApi({ games: { turn, get, onProgress } });
  renderWithApp(<GamePage gameId="game-1" />);

  await screen.findByText("Turn 2 of 2");

  const acting = agent.act({
    steps: [{ ref: "Climb the cliff", action: "press" }],
  });

  await screen.findByText("Turn 3 of 3");
  expect(screen.queryByText("Waves crash.")).toBeNull();
  expect(control("Previous turn")?.disabled).toBe(true);

  report({ gameId: "game-1", outcome: "The wind" });
  await screen.findByText("The wind");

  finish(threeTurns);

  const acted = await acting;

  expect(acted.ok, acted.error?.message).toBe(true);
  await screen.findByText("The wind howls.");
  expect(screen.getByText("Turn 3 of 3")).toBeTruthy();
  expect(control("Previous turn")?.disabled).toBeFalsy();
  expect(control("Shout")).toBeTruthy();
});

test("the play screen opens on the playthrough's saved viewed turn", async () => {
  const get = vi.fn(() => Promise.resolve({ ...threeTurns, viewedTurn: 2 }));

  mockApi({ games: { get } });
  renderWithApp(<GamePage gameId="game-1" />);

  await screen.findByText("Turn 2 of 3");
  expect(screen.getByText("Waves crash.")).toBeTruthy();
  expect(
    screen.getByText("You're reading turn 2. The story continues to turn 3."),
  ).toBeTruthy();
});

test("navigating shows the turn at once and saves the viewed turn in the background, with the current turn saved as null", async () => {
  // Saves never finish, so the screen can't be waiting on them
  const setViewedTurn = vi.fn(() => new Promise<GameDetail>(() => undefined));

  mockApi({ games: { setViewedTurn } });
  renderWithApp(<PlayView game={threeTurns} />);

  await pressed("Previous turn");
  await screen.findByText("Turn 2 of 3");
  expect(setViewedTurn).toHaveBeenLastCalledWith("game-1", 2);

  const went = await agent.act({
    steps: [{ ref: "Go to turn", action: "setValue", args: [1] }],
  });

  expect(went.ok, went.error?.message).toBe(true);
  await screen.findByText("Turn 1 of 3");
  expect(setViewedTurn).toHaveBeenLastCalledWith("game-1", 1);

  await pressed("Next turn");
  await screen.findByText("Turn 2 of 3");
  expect(setViewedTurn).toHaveBeenLastCalledWith("game-1", 2);

  await pressed("Next turn");
  await screen.findByText("Turn 3 of 3");
  expect(setViewedTurn).toHaveBeenLastCalledWith("game-1", null);

  await pressed("Previous turn");
  await pressed("Current turn");
  await screen.findByText("Turn 3 of 3");
  expect(setViewedTurn).toHaveBeenLastCalledWith("game-1", null);
  expect(setViewedTurn).toHaveBeenCalledTimes(6);
});
