import type { GameDetail, GameState, TurnProgress } from "@shared/game";
import { emptyTrackedItem, emptyWorld } from "@shared/world";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import { mockApi, renderWithApp } from "../test/render";
import { GamePage, PlayView } from "./game";

let approve = false;
const agent = createAgent({ allow: (step) => !step.confirm || approve });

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

/** Turn 3's snapshot, after a fall on the cliff */
const cliffState: GameState = { ...state, tracked: { hp: "6" } };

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
  writingTurn: false,
  openingTurnError: null,
  initialState: { ...state, tracked: { hp: "15" } },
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
      stateAfter: { ...state, tracked: { hp: "12" } },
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
      stateAfter: state,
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
  state: cliffState,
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
      stateAfter: cliffState,
      createdAt: 0,
    },
  ],
};

beforeEach(() => {
  approve = false;
});

const control = (label: string) =>
  agent.snapshot().find((entry) => entry.label === label && !entry.offPage);

const pressed = async (label: string) => {
  const result = await agent.act({ steps: [{ ref: label, action: "press" }] });

  expect(result.ok, result.error?.message).toBe(true);
};

test("one turn shows at a time, and an agent can move to the previous, next and current turn", async () => {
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
  expect(screen.queryByText("An island at dawn.")).toBeNull();
  expect(screen.getByText("Sand everywhere.")).toBeTruthy();
  expect(control("Previous turn")?.disabled).toBe(true);

  await pressed("Next turn");
  await screen.findByText("Turn 2 of 3");

  await pressed("Current turn");
  await screen.findByText("Turn 3 of 3");
  expect(screen.getByText("The wind howls.")).toBeTruthy();
});

test("a saved turn's narration shows without a Secret notes section the storyteller wrote after it", () => {
  mockApi();
  renderWithApp(
    <PlayView
      game={{
        ...game,
        turns: game.turns.map((record) =>
          record.turnNumber === 2
            ? {
                ...record,
                outcome:
                  "Waves crash.\n\nA gull circles overhead.\n\nSecret notes:\nThe gull is a spy.",
              }
            : record,
        ),
      }}
    />,
  );

  expect(screen.getByText("Waves crash.")).toBeTruthy();
  expect(screen.getByText("A gull circles overhead.")).toBeTruthy();
  expect(screen.queryByText(/Secret notes/)).toBeNull();
  expect(screen.queryByText(/The gull is a spy/)).toBeNull();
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

test("the sidebar shows the playthrough as of the viewed turn, editable only on the current turn", async () => {
  mockApi();
  renderWithApp(<PlayView game={threeTurns} />);

  const sheet = () =>
    screen.getByRole("complementary", { name: "Character sheet" });
  const health = () => screen.queryByRole("textbox", { name: "Health" });

  expect(within(sheet()).getByText("6")).toBeTruthy();

  await pressed("Previous turn");
  await screen.findByText("Turn 2 of 3");
  expect(within(sheet()).getByText("10")).toBeTruthy();

  await pressed("Previous turn");
  await screen.findByText("Turn 1 of 3");
  expect(within(sheet()).getByText("12")).toBeTruthy();

  const storyteller = await agent.act({
    steps: [{ ref: "Storyteller mode", action: "setChecked", args: [true] }],
  });

  expect(storyteller.ok, storyteller.error?.message).toBe(true);
  expect(within(sheet()).getByText("12")).toBeTruthy();
  expect(health()).toBeNull();
  expect(control("Health")).toBeUndefined();

  await pressed("Current turn");
  await screen.findByText("Turn 3 of 3");
  await waitFor(() => {
    expect((health() as HTMLInputElement | null)?.value).toBe("6");
  });
  expect(control("Health")?.disabled).toBeFalsy();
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

/** The playthrough before its opening turn, in a world with a background and a first action */
const notStarted: GameDetail = {
  ...game,
  turnCount: 0,
  turns: [],
  state: {
    ...state,
    world: {
      ...state.world,
      background: "An island at dawn.",
      firstAction: "Open your eyes",
    },
  },
};

test("a playthrough with no turns offers Begin story, without the background, navigation, action box or editable values", async () => {
  mockApi();
  renderWithApp(<PlayView game={notStarted} />);

  expect(control("Begin story")).toBeTruthy();
  expect(screen.queryByText("An island at dawn.")).toBeNull();
  expect(screen.queryByText("Open your eyes")).toBeNull();
  expect(control("Your action")).toBeUndefined();
  expect(control("Act")).toBeUndefined();
  expect(control("Previous turn")).toBeUndefined();
  expect(control("Regenerate turn")).toBeUndefined();
  expect(control("Load from this turn")).toBeUndefined();

  const storyteller = await agent.act({
    steps: [{ ref: "Storyteller mode", action: "setChecked", args: [true] }],
  });

  expect(storyteller.ok, storyteller.error?.message).toBe(true);
  expect(control("Health")).toBeUndefined();
});

test("an agent can begin the story without approval, and the opening turn shows as the current turn with its action", async () => {
  const beginStory = vi.fn(() => Promise.resolve(firstTurnOnly));

  mockApi({
    games: {
      get: () => Promise.resolve(notStarted),
      beginStory,
      list: () => Promise.resolve([]),
    },
  });
  renderWithApp(<GamePage gameId="game-1" />);

  await screen.findByRole("button", { name: "Begin story" });
  await pressed("Begin story");

  expect(beginStory).toHaveBeenCalledWith("game-1");
  expect(await screen.findByText("Sand everywhere.")).toBeTruthy();
  expect(screen.getByText("Wake up")).toBeTruthy();
  expect(screen.getByText("Turn 1 of 1")).toBeTruthy();
  expect(control("Stand up")).toBeTruthy();
  expect(control("Your action")).toBeTruthy();
  expect(control("Begin story")).toBeUndefined();
});

test("a failed opening turn shows its error beside Begin story", async () => {
  const beginStory = vi.fn(() =>
    Promise.reject(new Error("LM Studio is not running")),
  );

  mockApi({ games: { beginStory } });
  renderWithApp(
    <PlayView
      game={{ ...notStarted, openingTurnError: "The model is offline" }}
    />,
  );

  expect(screen.getByText(/The model is offline/)).toBeTruthy();

  await pressed("Begin story");

  expect(await screen.findByText(/LM Studio is not running/)).toBeTruthy();
  expect(control("Begin story")).toBeTruthy();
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

test("a turn number typed outside the story is refused, and the field resets to the viewed turn", async () => {
  const setViewedTurn = vi.fn(() => new Promise<GameDetail>(() => undefined));

  mockApi({ games: { setViewedTurn } });
  renderWithApp(<PlayView game={{ ...threeTurns, viewedTurn: 2 }} />);

  const field = screen.getByRole("textbox", { name: "Go to turn" });

  for (const outside of ["9", "0"]) {
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: outside } });
    fireEvent.keyDown(field, { key: "Enter" });

    await waitFor(() => {
      expect((field as HTMLInputElement).value).toBe("2");
    });
    expect(screen.getByText("Turn 2 of 3")).toBeTruthy();
    expect(screen.getByText("Waves crash.")).toBeTruthy();
  }
  expect(setViewedTurn).not.toHaveBeenCalled();

  fireEvent.change(field, { target: { value: "1" } });
  fireEvent.keyDown(field, { key: "Enter" });
  await screen.findByText("Turn 1 of 3");
});

const loadFrom = async (title: string) => {
  const opened = await agent.act({
    steps: [{ ref: "Load from this turn", action: "press" }],
  });

  expect(opened.ok, opened.error?.message).toBe(true);
  await screen.findByRole("alertdialog", { name: title });

  return agent.act({
    steps: [
      {
        ref: title,
        action: "press",
        args: [title.replace(/\?$/, "")],
      },
    ],
  });
};

test("an agent can load from an earlier turn only with the person's approval", async () => {
  const loadFromTurn = vi.fn(() => Promise.resolve(firstTurnOnly));
  const get = vi.fn(() => Promise.resolve(threeTurns));

  mockApi({ games: { get, loadFromTurn } });
  renderWithApp(<GamePage gameId="game-1" />);

  await screen.findByText("Turn 3 of 3");
  expect(control("Load from this turn")).toBeUndefined();

  await pressed("Previous turn");
  await pressed("Previous turn");
  await screen.findByText("Turn 1 of 3");

  const refused = await loadFrom("Load from turn 1?");

  expect(refused.ok).toBe(false);
  expect(refused.error?.message).toContain("The person said no");
  expect(
    screen.getByText(
      "2 later turns will be permanently deleted, and turn 1 becomes the current turn.",
    ),
  ).toBeTruthy();

  const cancelled = await agent.act({
    steps: [{ ref: "Load from turn 1?", action: "press", args: ["Cancel"] }],
  });

  expect(cancelled.ok, cancelled.error?.message).toBe(true);
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
  expect(loadFromTurn).not.toHaveBeenCalled();
  expect(screen.getByText("Turn 1 of 3")).toBeTruthy();

  approve = true;

  const loaded = await loadFrom("Load from turn 1?");

  expect(loaded.ok, loaded.error?.message).toBe(true);
  await waitFor(() => {
    expect(loadFromTurn).toHaveBeenCalledExactlyOnceWith("game-1", 1);
  });
  await screen.findByText("Turn 1 of 1");
  expect(control("Stand up")).toBeTruthy();
  expect(control("Your action")).toBeTruthy();
  expect(control("Load from this turn")).toBeUndefined();
  expect(screen.queryByText(/You're reading turn/)).toBeNull();
});

test("loading from an earlier turn of an ended playthrough reopens it", async () => {
  const loadFromTurn = vi.fn(() => Promise.resolve(game));
  const get = vi.fn(() =>
    Promise.resolve({
      ...threeTurns,
      status: "victory" as const,
      state: { ...state, status: "victory" as const },
    }),
  );

  approve = true;
  mockApi({ games: { get, loadFromTurn } });
  renderWithApp(<GamePage gameId="game-1" />);

  await screen.findByText(/The story has ended/);
  expect(control("Your action")).toBeUndefined();

  await pressed("Previous turn");
  await screen.findByText("Turn 2 of 3");

  const loaded = await loadFrom("Load from turn 2?");

  expect(loaded.ok, loaded.error?.message).toBe(true);
  expect(loadFromTurn).toHaveBeenCalledExactlyOnceWith("game-1", 2);
  await screen.findByText("Turn 2 of 2");
  expect(screen.queryByText(/The story has ended/)).toBeNull();
  expect(control("Swim out to sea")).toBeTruthy();
  expect(control("Your action")).toBeTruthy();
});

test("the confirmation counts a single deleted turn", async () => {
  mockApi();
  renderWithApp(<PlayView game={threeTurns} />);

  await pressed("Previous turn");
  await screen.findByText("Turn 2 of 3");
  await pressed("Load from this turn");
  await screen.findByRole("alertdialog", { name: "Load from turn 2?" });
  expect(
    screen.getByText(
      "1 later turn will be permanently deleted, and turn 2 becomes the current turn.",
    ),
  ).toBeTruthy();
});

test("an agent can act, follow a suggested action, direct the story and regenerate", async () => {
  const turn = vi.fn(() => Promise.resolve(game));
  const setTracked = vi.fn(() => Promise.resolve(game));

  mockApi({ games: { turn, setTracked } });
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
    "Swim out to sea",
    "Your action",
    "Act",
  ]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label);
  }
  expect(labels).not.toContain("Undo last turn");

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
  expect(screen.getByRole("textbox", { name: "Your action" })).toHaveProperty(
    "value",
    "Swim out to sea",
  );
  expect(turn).toHaveBeenCalledTimes(1);

  await pressed("Act");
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

  const regenerated = await agent.act({
    steps: [{ ref: "Regenerate turn", action: "press" }],
  });

  expect(regenerated.ok, regenerated.error?.message).toBe(true);
  await waitFor(() => {
    expect(turn).toHaveBeenLastCalledWith({
      gameId: "game-1",
      action: "Look around",
      guidance: "A gull cries",
      loadFromTurn: 1,
    });
  });
});

test("pressing a suggested action fills the action box without taking a turn, and Enter sends it with the storyteller direction", async () => {
  const turn = vi.fn(() => Promise.resolve(game));

  mockApi({ games: { turn } });
  renderWithApp(<PlayView game={game} />);

  const filled = await agent.act({
    steps: [
      { ref: "Storyteller mode", action: "setChecked", args: [true] },
      {
        ref: "Storyteller direction",
        action: "setValue",
        args: ["A storm hits"],
      },
      { ref: "Your action", action: "setValue", args: ["Build a raft"] },
      { ref: "Climb the cliff", action: "press" },
    ],
  });

  expect(filled.ok, filled.error?.message).toBe(true);

  const box = screen.getByRole<HTMLTextAreaElement>("textbox", {
    name: "Your action",
  });

  expect(box.value).toBe("Climb the cliff");
  expect(document.activeElement).toBe(box);
  expect(box.selectionStart).toBe("Climb the cliff".length);
  expect(box.selectionEnd).toBe("Climb the cliff".length);
  expect(
    screen.getByRole("textbox", { name: "Storyteller direction" }),
  ).toHaveProperty("value", "A storm hits");
  expect(turn).not.toHaveBeenCalled();

  fireEvent.keyDown(box, { key: "Enter" });
  await waitFor(() => {
    expect(turn).toHaveBeenCalledWith({
      gameId: "game-1",
      action: "Climb the cliff",
      guidance: "A storm hits",
    });
  });
});

test("suggested actions can't be pressed while a turn is being written", async () => {
  const turn = vi.fn(() => new Promise<GameDetail>(() => undefined));

  mockApi({ games: { turn } });
  renderWithApp(<PlayView game={game} />);

  const box = screen.getByRole<HTMLTextAreaElement>("textbox", {
    name: "Your action",
  });

  fireEvent.input(box, { target: { value: "Build a raft" } });
  fireEvent.keyDown(box, { key: "Enter" });
  await screen.findByText("The storyteller is thinking…");

  const suggestion = control("Climb the cliff");

  expect(!suggestion || suggestion.disabled).toBe(true);
  expect(box.value).toBe("Build a raft");
  expect(turn).toHaveBeenCalledTimes(1);
});

test("on turn 1, regenerating plays turn 1 again from the start", async () => {
  const turn = vi.fn(() => Promise.resolve(firstTurnOnly));

  mockApi({ games: { turn } });
  renderWithApp(<PlayView game={firstTurnOnly} />);

  const regenerated = await agent.act({
    steps: [{ ref: "Regenerate turn", action: "press" }],
  });

  expect(regenerated.ok, regenerated.error?.message).toBe(true);
  await waitFor(() => {
    expect(turn).toHaveBeenLastCalledWith({
      gameId: "game-1",
      action: "Wake up",
      guidance: "",
      loadFromTurn: 0,
    });
  });
});

test("while regenerating, the new turn's page replaces the old one with navigation locked, and a failure brings the old one back", async () => {
  let fail: (error: Error) => void = () => undefined;
  const turn = vi.fn(
    () =>
      new Promise<GameDetail>((_, reject) => {
        fail = reject;
      }),
  );

  mockApi({ games: { turn } });
  renderWithApp(<PlayView game={game} />);

  expect(screen.getByText("Waves crash.")).toBeTruthy();

  // The press settles once the turn does
  const regenerating = agent.act({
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
  expect(control("Load from this turn")).toBeUndefined();

  fail(new Error("The model is offline"));

  const regenerated = await regenerating;

  expect(regenerated.ok, regenerated.error?.message).toBe(true);

  await screen.findByText("The model is offline");
  expect(screen.getByText("Waves crash.")).toBeTruthy();
  expect(screen.getByText("Turn 2 of 2")).toBeTruthy();
});

test("while a turn is regenerated, the sidebar shows the state it starts from", async () => {
  const turn = vi.fn(() => new Promise<GameDetail>(() => undefined));

  mockApi({ games: { turn } });
  renderWithApp(<PlayView game={threeTurns} />);

  const sheet = () =>
    screen.getByRole("complementary", { name: "Character sheet" });

  expect(within(sheet()).getByText("6")).toBeTruthy();

  await pressed("Regenerate turn");
  await screen.findByText("The storyteller is thinking…");
  expect(within(sheet()).getByText("10")).toBeTruthy();
});

test("while turn 1 is regenerated, the sidebar shows the starting state", async () => {
  const turn = vi.fn(() => new Promise<GameDetail>(() => undefined));

  mockApi({ games: { turn } });
  renderWithApp(<PlayView game={firstTurnOnly} />);

  const sheet = () =>
    screen.getByRole("complementary", { name: "Character sheet" });

  await pressed("Regenerate turn");
  await screen.findByText("Writing the opening turn…");
  expect(within(sheet()).getByText("15")).toBeTruthy();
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
    steps: [
      { ref: "Your action", action: "setValue", args: ["Climb the cliff"] },
      { ref: "Act", action: "press" },
    ],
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

test("while the turn is wrapped up, the play screen keeps the narration and shows Finishing the turn…, then drops it when the turn is saved", async () => {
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
    steps: [
      { ref: "Your action", action: "setValue", args: ["Climb the cliff"] },
      { ref: "Act", action: "press" },
    ],
  });

  await screen.findByText("Turn 3 of 3");
  report({ gameId: "game-1", outcome: "The wind howls." });
  await screen.findByText("The wind howls.");
  expect(screen.queryByText("Finishing the turn…")).toBeNull();

  report({ gameId: "game-1", outcome: "The wind howls.", finishing: true });
  await screen.findByText("Finishing the turn…");
  expect(screen.getByText("The wind howls.")).toBeTruthy();

  finish(threeTurns);

  const acted = await acting;

  expect(acted.ok, acted.error?.message).toBe(true);
  await screen.findByRole("button", { name: "Shout" });
  expect(screen.queryByText("Finishing the turn…")).toBeNull();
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

test("while the opening turn is written, the play screen streams it instead of offering Begin story, and shows turn 1 when it's done", async () => {
  let report: (progress: TurnProgress) => void = () => undefined;
  let written = false;
  const get = vi.fn(() =>
    Promise.resolve(
      written ? firstTurnOnly : { ...notStarted, writingTurn: true },
    ),
  );
  const onProgress = (listener: (progress: TurnProgress) => void) => {
    report = listener;

    return () => undefined;
  };

  mockApi({ games: { get, onProgress, list: () => Promise.resolve([]) } });
  renderWithApp(<GamePage gameId="game-1" />);

  expect(await screen.findByText("Writing the opening turn…")).toBeTruthy();
  expect(control("Begin story")).toBeUndefined();
  expect(control("Your action")).toBeUndefined();
  expect(control("Previous turn")).toBeUndefined();

  report({ gameId: "game-1", outcome: "Sand" });
  expect(await screen.findByText("Sand")).toBeTruthy();

  written = true;

  expect(
    await screen.findByText("Sand everywhere.", {}, { timeout: 3000 }),
  ).toBeTruthy();
  expect(screen.getByText("Turn 1 of 1")).toBeTruthy();
  expect(control("Stand up")).toBeTruthy();
});

test("a playthrough ended before its opening turn shows its ending instead of Begin story", () => {
  mockApi();
  renderWithApp(
    <PlayView
      game={{
        ...notStarted,
        status: "defeat",
        state: { ...notStarted.state, status: "defeat" },
      }}
    />,
  );

  expect(screen.getByText(/The story has ended/)).toBeTruthy();
  expect(control("Begin story")).toBeUndefined();
});

test("the turn bar reads Turn [n] of N, with the turn number editable in place", () => {
  mockApi();
  renderWithApp(<PlayView game={threeTurns} />);

  const bar = screen.getByRole("navigation", { name: "Turns" });
  const field = within(bar).getByLabelText("Go to turn");
  const before = within(bar).getByText("Turn", { exact: true });
  const after = within(bar).getByText("of 3", { exact: true });
  const follows = (a: Node, b: Node) =>
    Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

  expect((field as HTMLInputElement).value).toBe("3");
  expect(follows(before, field)).toBe(true);
  expect(follows(field, after)).toBe(true);
  expect(within(bar).getByText("Go to turn").closest(".sr-only")).toBeTruthy();
  expect(within(bar).getByText("Turn 3 of 3").getAttribute("aria-live")).toBe(
    "polite",
  );
});
