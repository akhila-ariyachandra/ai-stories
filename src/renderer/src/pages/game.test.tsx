import type { GameDetail, GameState, TurnProgress } from "@shared/game";
import { emptyTrackedItem, emptyWorld } from "@shared/world";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { controlNames, mockApi, renderWithApp } from "../test/render";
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

const firstTurnOnly: GameDetail = {
  ...game,
  turnCount: 1,
  turns: game.turns.slice(0, 1),
};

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

const neverDone = () => new Promise<GameDetail>(() => undefined);

const noGames = () => Promise.resolve([]);

beforeEach(() => {
  approve = false;
});

const control = (label: string) =>
  agent.snapshot().find((entry) => entry.label === label && !entry.offPage);

const button = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name });

const textbox = (name: string) =>
  screen.getByRole<HTMLInputElement>("textbox", { name });

const characterSheet = () =>
  screen.getByRole("complementary", { name: "Character sheet" });

const wholeText = (text: string) => (_: string, element: Element | null) =>
  element?.textContent === text &&
  Array.from(element.children).every((child) => child.textContent !== text);

const expectAlert = async (message: string) => {
  await waitFor(() => {
    expect(screen.getByRole("alert").textContent).toBe(message);
  });
};

const pressed = async (label: string) => {
  const result = await agent.act({ steps: [{ ref: label, action: "press" }] });

  expect(result.ok, result.error?.message).toBe(true);
};

const turnOnStoryteller = async () => {
  const result = await agent.act({
    steps: [{ ref: "Storyteller mode", action: "setChecked", args: [true] }],
  });

  expect(result.ok, result.error?.message).toBe(true);
};

const progressReporter = () => {
  let report: (progress: TurnProgress) => void = () => undefined;
  const onProgress = (listener: (progress: TurnProgress) => void) => {
    report = listener;

    return () => undefined;
  };

  return {
    onProgress,
    report: (progress: TurnProgress) => {
      act(() => {
        report(progress);
      });
    },
  };
};

test("one turn shows at a time, and an agent can move to the previous, next and current turn", async () => {
  const world = { ...state.world, background: "An island at dawn." };

  mockApi();
  renderWithApp(
    <PlayView game={{ ...threeTurns, state: { ...state, world } }} />,
  );

  expect(document.body).toContain(screen.getByText("Turn 3 of 3"));
  expect(document.body).toContain(screen.getByText("The wind howls."));
  expect(screen.queryByText("Waves crash.")).toBeNull();
  expect(screen.queryByText("An island at dawn.")).toBeNull();
  expect(button("Previous turn").disabled).toBe(false);
  expect(button("Next turn").disabled).toBe(true);
  expect(button("Current turn").disabled).toBe(true);

  await pressed("Previous turn");
  await screen.findByText("Turn 2 of 3");
  expect(document.body).toContain(screen.getByText("Waves crash."));
  expect(screen.queryByText("The wind howls.")).toBeNull();
  expect(button("Previous turn").disabled).toBe(false);
  expect(button("Next turn").disabled).toBe(false);
  expect(button("Current turn").disabled).toBe(false);

  await pressed("Previous turn");
  await screen.findByText("Turn 1 of 3");
  expect(screen.queryByText("An island at dawn.")).toBeNull();
  expect(document.body).toContain(screen.getByText("Sand everywhere."));
  expect(button("Previous turn").disabled).toBe(true);

  await pressed("Next turn");
  await screen.findByText("Turn 2 of 3");
  expect(document.body).toContain(screen.getByText("Waves crash."));

  await pressed("Current turn");
  await screen.findByText("Turn 3 of 3");
  expect(document.body).toContain(screen.getByText("The wind howls."));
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

  expect(document.body).toContain(screen.getByText("Waves crash."));
  expect(document.body).toContain(screen.getByText("A gull circles overhead."));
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

  expect(controlNames(agent)).toEqual([
    "Storyteller mode",
    "Previous turn",
    "Go to turn",
    "Next turn",
    "Current turn",
    "Regenerate turn",
    "Shout",
    "Jump",
    "Climb down",
    "Your action",
    "Act",
  ]);
  expect(screen.queryByText(/You're reading turn/)).toBeNull();

  await pressed("Previous turn");
  await screen.findByText(
    "You're reading turn 2. The story continues to turn 3.",
  );
  expect(controlNames(agent)).toEqual([
    "Storyteller mode",
    "Previous turn",
    "Go to turn",
    "Next turn",
    "Current turn",
    "Load from this turn",
  ]);

  await turnOnStoryteller();
  await screen.findByText(wholeText("Secret: The gull is a spy"));
  expect(document.body).toContain(
    screen.getByText(wholeText("Triggers fired: Gull")),
  );
  expect(document.body).toContain(
    screen.getByText(wholeText("Evaluation: SUCCESS")),
  );
  expect(control("Storyteller direction")).toBeUndefined();
});

test("the sidebar shows the playthrough as of the viewed turn, editable only on the current turn", async () => {
  mockApi();
  renderWithApp(<PlayView game={threeTurns} />);

  const health = () => screen.queryByRole("textbox", { name: "Health" });

  expect(document.body).toContain(within(characterSheet()).getByText("6"));

  await pressed("Previous turn");
  await screen.findByText("Turn 2 of 3");
  expect(document.body).toContain(within(characterSheet()).getByText("10"));

  await pressed("Previous turn");
  await screen.findByText("Turn 1 of 3");
  expect(document.body).toContain(within(characterSheet()).getByText("12"));

  await turnOnStoryteller();
  expect(document.body).toContain(within(characterSheet()).getByText("12"));
  expect(health()).toBeNull();
  expect(control("Health")).toBeUndefined();

  await pressed("Current turn");
  await screen.findByText("Turn 3 of 3");

  const field = await screen.findByRole<HTMLInputElement>("textbox", {
    name: "Health",
  });

  expect(field.value).toBe("6");
  expect(field.disabled).toBe(false);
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

  expect(document.body).toContain(
    screen.getByText("Defeat. The story has ended."),
  );
  expect(control("Your action")).toBeUndefined();
  expect(control("Act")).toBeUndefined();

  await pressed("Previous turn");
  await screen.findByText("Turn 2 of 3");
  expect(screen.queryByText(/The story has ended/)).toBeNull();
  expect(document.body).toContain(screen.getByText("Waves crash."));
});

test("a playthrough with no turns offers Begin story, without the background, navigation, action box or editable values", async () => {
  mockApi();
  renderWithApp(<PlayView game={notStarted} />);

  expect(controlNames(agent)).toEqual(["Storyteller mode", "Begin story"]);
  expect(screen.queryByText("An island at dawn.")).toBeNull();
  expect(screen.queryByText("Open your eyes")).toBeNull();
  expect(screen.queryByRole("navigation", { name: "Turns" })).toBeNull();

  await turnOnStoryteller();
  expect(control("Health")).toBeUndefined();
  expect(screen.queryByRole("textbox", { name: "Health" })).toBeNull();
});

test("an agent can begin the story without approval, and the opening turn shows as the current turn with its action", async () => {
  const beginStory = vi.fn(() => Promise.resolve(firstTurnOnly));

  mockApi({
    games: {
      get: () => Promise.resolve(notStarted),
      beginStory,
      list: noGames,
    },
  });
  renderWithApp(<GamePage gameId="game-1" />);

  await screen.findByRole("button", { name: "Begin story" });
  await pressed("Begin story");

  await screen.findByText("Sand everywhere.");
  expect(beginStory).toHaveBeenCalledExactlyOnceWith("game-1");
  expect(document.body).toContain(screen.getByText("Wake up"));
  expect(document.body).toContain(screen.getByText("Turn 1 of 1"));
  expect(document.body).toContain(button("Stand up"));
  expect(document.body).toContain(textbox("Your action"));
  expect(screen.queryByRole("button", { name: "Begin story" })).toBeNull();
});

test("a failed opening turn shows its error beside Begin story, replaced by the error of a failed retry", async () => {
  const beginStory = vi.fn(() =>
    Promise.reject(new Error("LM Studio is not running")),
  );

  mockApi({ games: { beginStory } });
  renderWithApp(
    <PlayView
      game={{ ...notStarted, openingTurnError: "The model is offline" }}
    />,
  );

  expect(screen.getByRole("alert").textContent).toBe("The model is offline");

  await pressed("Begin story");

  await expectAlert("LM Studio is not running");
  expect(beginStory).toHaveBeenCalledExactlyOnceWith("game-1");
  expect(document.body).toContain(button("Begin story"));
});

test("an agent can go to a turn by number, and turns outside the story are refused", async () => {
  mockApi({
    games: { setViewedTurn: neverDone },
  });
  renderWithApp(<PlayView game={threeTurns} />);

  const went = await agent.act({
    steps: [{ ref: "Go to turn", action: "setValue", args: [1] }],
  });

  expect(went.ok, went.error?.message).toBe(true);
  await screen.findByText("Turn 1 of 3");
  expect(document.body).toContain(screen.getByText("Sand everywhere."));

  for (const outside of [0, 4]) {
    const refused = await agent.act({
      steps: [{ ref: "Go to turn", action: "setValue", args: [outside] }],
    });

    expect(refused.ok).toBe(false);
    expect(refused.error?.message).toEqual(
      expect.stringMatching(
        new RegExp(
          String.raw`^setValue on Go to turn \(c\d+\) takes a number from 1 to 3, not ${String(outside)}\.$`,
        ),
      ),
    );
    expect(document.body).toContain(screen.getByText("Turn 1 of 3"));
    expect(document.body).toContain(screen.getByText("Sand everywhere."));
  }
});

test("a turn number typed outside the story is refused, and the field resets to the viewed turn", async () => {
  const setViewedTurn = vi.fn(neverDone);

  mockApi({ games: { setViewedTurn } });
  renderWithApp(<PlayView game={{ ...threeTurns, viewedTurn: 2 }} />);

  const field = textbox("Go to turn");

  for (const outside of ["9", "0"]) {
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: outside } });
    fireEvent.keyDown(field, { key: "Enter" });

    await waitFor(() => {
      expect(field.value).toBe("2");
    });
    expect(document.body).toContain(screen.getByText("Turn 2 of 3"));
    expect(document.body).toContain(screen.getByText("Waves crash."));
  }
  expect(setViewedTurn).not.toHaveBeenCalled();

  fireEvent.change(field, { target: { value: "1" } });
  fireEvent.keyDown(field, { key: "Enter" });
  await screen.findByText("Turn 1 of 3");
  expect(document.body).toContain(screen.getByText("Sand everywhere."));
  expect(field.value).toBe("1");
  expect(setViewedTurn).toHaveBeenCalledExactlyOnceWith("game-1", 1);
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

  mockApi({
    games: {
      get,
      loadFromTurn,
      setViewedTurn: neverDone,
    },
  });
  renderWithApp(<GamePage gameId="game-1" />);

  await screen.findByText("Turn 3 of 3");
  expect(control("Load from this turn")).toBeUndefined();

  await pressed("Previous turn");
  await pressed("Previous turn");
  await screen.findByText("Turn 1 of 3");

  const refused = await loadFrom("Load from turn 1?");

  expect(refused.ok).toBe(false);
  expect(refused.error?.message).toBe(
    'The person said no to "Permanently deletes the 2 later turns after turn 1. This can\'t be undone.".',
  );
  expect(document.body).toContain(
    screen.getByText(
      "2 later turns will be permanently deleted, and turn 1 becomes the current turn.",
    ),
  );

  const cancelled = await agent.act({
    steps: [{ ref: "Load from turn 1?", action: "press", args: ["Cancel"] }],
  });

  expect(cancelled.ok, cancelled.error?.message).toBe(true);
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
  expect(loadFromTurn).not.toHaveBeenCalled();
  expect(document.body).toContain(screen.getByText("Turn 1 of 3"));

  approve = true;

  const loaded = await loadFrom("Load from turn 1?");

  expect(loaded.ok, loaded.error?.message).toBe(true);
  await screen.findByText("Turn 1 of 1");
  expect(loadFromTurn).toHaveBeenCalledExactlyOnceWith("game-1", 1);
  expect(document.body).toContain(button("Stand up"));
  expect(document.body).toContain(textbox("Your action"));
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
  mockApi({
    games: {
      get,
      loadFromTurn,
      setViewedTurn: neverDone,
    },
  });
  renderWithApp(<GamePage gameId="game-1" />);

  await screen.findByText("Victory. The story has ended.");
  expect(control("Your action")).toBeUndefined();

  await pressed("Previous turn");
  await screen.findByText("Turn 2 of 3");

  const loaded = await loadFrom("Load from turn 2?");

  expect(loaded.ok, loaded.error?.message).toBe(true);
  await screen.findByText("Turn 2 of 2");
  expect(loadFromTurn).toHaveBeenCalledExactlyOnceWith("game-1", 2);
  expect(screen.queryByText(/The story has ended/)).toBeNull();
  expect(document.body).toContain(button("Swim out to sea"));
  expect(document.body).toContain(textbox("Your action"));
});

test("the confirmation counts a single deleted turn", async () => {
  mockApi({
    games: { setViewedTurn: neverDone },
  });
  renderWithApp(<PlayView game={threeTurns} />);

  await pressed("Previous turn");
  await screen.findByText("Turn 2 of 3");
  await pressed("Load from this turn");

  const dialog = await screen.findByRole("alertdialog", {
    name: "Load from turn 2?",
  });

  expect(document.body).toContain(
    within(dialog).getByText(
      "1 later turn will be permanently deleted, and turn 2 becomes the current turn.",
    ),
  );
});

test("an agent can act, direct the story, edit a tracked value and regenerate", async () => {
  const turn = vi.fn(() => Promise.resolve(game));
  const setTracked = vi.fn(() => Promise.resolve(game));

  mockApi({ games: { turn, setTracked, list: noGames } });
  renderWithApp(<PlayView game={game} />);

  const typed = await agent.act({
    steps: [
      { ref: "Your action", action: "setValue", args: ["Build a raft"] },
      { ref: "Act", action: "press" },
    ],
  });

  expect(typed.ok, typed.error?.message).toBe(true);
  await waitFor(() => {
    expect(turn).toHaveBeenCalledExactlyOnceWith({
      gameId: "game-1",
      action: "Build a raft",
      guidance: "",
    });
  });
  await waitFor(() => {
    expect(textbox("Your action").value).toBe("");
  });

  await turnOnStoryteller();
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
    expect(turn).toHaveBeenCalledTimes(2);
  });
  expect(setTracked).toHaveBeenCalledExactlyOnceWith("game-1", "hp", "7");
  expect(turn).toHaveBeenLastCalledWith({
    gameId: "game-1",
    action: "Hold on",
    guidance: "A storm hits",
  });

  const regenerated = await agent.act({
    steps: [{ ref: "Regenerate turn", action: "press" }],
  });

  expect(regenerated.ok, regenerated.error?.message).toBe(true);
  await waitFor(() => {
    expect(turn).toHaveBeenCalledTimes(3);
  });
  expect(turn).toHaveBeenLastCalledWith({
    gameId: "game-1",
    action: "Look around",
    guidance: "A gull cries",
    loadFromTurn: 1,
  });
});

test("pressing a suggested action fills the action box without taking a turn, and Enter sends it with the storyteller direction", async () => {
  const turn = vi.fn(() => Promise.resolve(game));

  mockApi({ games: { turn, list: noGames } });
  renderWithApp(<PlayView game={game} />);

  expect(
    within(screen.getByRole("group", { name: "Suggested actions" }))
      .getAllByRole("button")
      .map((option) => option.textContent),
  ).toEqual(["Swim out to sea", "Climb the cliff", "Wait for a ship"]);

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
  expect(textbox("Storyteller direction").value).toBe("A storm hits");
  expect(turn).not.toHaveBeenCalled();

  fireEvent.keyDown(box, { key: "Enter" });
  await waitFor(() => {
    expect(turn).toHaveBeenCalledExactlyOnceWith({
      gameId: "game-1",
      action: "Climb the cliff",
      guidance: "A storm hits",
    });
  });
});

test("suggested actions can't be pressed while a turn is being written", async () => {
  const turn = vi.fn(neverDone);

  mockApi({ games: { turn } });
  renderWithApp(<PlayView game={game} />);

  const box = screen.getByRole<HTMLTextAreaElement>("textbox", {
    name: "Your action",
  });

  fireEvent.input(box, { target: { value: "Build a raft" } });
  fireEvent.keyDown(box, { key: "Enter" });
  await screen.findByText("The storyteller is thinking…");

  expect(screen.queryByRole("group", { name: "Suggested actions" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Climb the cliff" })).toBeNull();

  const pressedSuggestion = await agent.act({
    steps: [{ ref: "Climb the cliff", action: "press" }],
  });

  expect(pressedSuggestion.ok).toBe(false);
  expect(box.value).toBe("Build a raft");
  expect(box.disabled).toBe(true);
  expect(turn).toHaveBeenCalledExactlyOnceWith({
    gameId: "game-1",
    action: "Build a raft",
    guidance: "",
  });
});

test("on turn 1, regenerating plays turn 1 again from the start", async () => {
  const turn = vi.fn(() => Promise.resolve(firstTurnOnly));

  mockApi({ games: { turn, list: noGames } });
  renderWithApp(<PlayView game={firstTurnOnly} />);

  const regenerated = await agent.act({
    steps: [{ ref: "Regenerate turn", action: "press" }],
  });

  expect(regenerated.ok, regenerated.error?.message).toBe(true);
  await waitFor(() => {
    expect(turn).toHaveBeenCalledExactlyOnceWith({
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

  expect(document.body).toContain(screen.getByText("Waves crash."));

  // The press settles once the turn does
  const regenerating = agent.act({
    steps: [{ ref: "Regenerate turn", action: "press" }],
  });

  await screen.findByText("The storyteller is thinking…");
  expect(screen.queryByText("Waves crash.")).toBeNull();
  expect(document.body).toContain(screen.getByText("Turn 2 of 2"));
  expect(document.body).toContain(screen.getByText("Look around"));
  for (const name of ["Previous turn", "Next turn", "Current turn"]) {
    expect(button(name).disabled, `${name} is enabled`).toBe(true);
  }
  expect(textbox("Go to turn").disabled).toBe(true);
  expect(control("Load from this turn")).toBeUndefined();

  fail(new Error("The model is offline"));

  const regenerated = await regenerating;

  expect(regenerated.ok, regenerated.error?.message).toBe(true);

  await expectAlert("The model is offline");
  expect(document.body).toContain(screen.getByText("Waves crash."));
  expect(document.body).toContain(screen.getByText("Turn 2 of 2"));
  expect(button("Previous turn").disabled).toBe(false);
});

test("while a turn is regenerated, the sidebar shows the state it starts from", async () => {
  const turn = vi.fn(neverDone);

  mockApi({ games: { turn } });
  renderWithApp(<PlayView game={threeTurns} />);

  expect(document.body).toContain(within(characterSheet()).getByText("6"));

  await pressed("Regenerate turn");
  await screen.findByText("The storyteller is thinking…");
  expect(document.body).toContain(within(characterSheet()).getByText("10"));
  expect(within(characterSheet()).queryByText("6")).toBeNull();
});

test("while turn 1 is regenerated, the sidebar shows the starting state", async () => {
  const turn = vi.fn(neverDone);

  mockApi({ games: { turn } });
  renderWithApp(<PlayView game={firstTurnOnly} />);

  expect(document.body).toContain(within(characterSheet()).getByText("12"));

  await pressed("Regenerate turn");
  await screen.findByText("Writing the opening turn…");
  expect(document.body).toContain(within(characterSheet()).getByText("15"));
  expect(within(characterSheet()).queryByText("12")).toBeNull();
});

test("taking a turn streams the story on the new turn's page, shows Finishing the turn… while it's wrapped up, then shows it as the current turn", async () => {
  let finish: (detail: GameDetail) => void = () => undefined;
  const turn = vi.fn(
    () =>
      new Promise<GameDetail>((resolve) => {
        finish = resolve;
      }),
  );
  const get = vi.fn(() => Promise.resolve(game));
  const progress = progressReporter();

  mockApi({
    games: {
      turn,
      get,
      onProgress: progress.onProgress,
      list: noGames,
    },
  });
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
  expect(document.body).toContain(
    screen.getByText("Climb the cliff", { ignore: "textarea" }),
  );
  expect(document.body).toContain(
    screen.getByText("The storyteller is thinking…"),
  );
  expect(button("Previous turn").disabled).toBe(true);

  progress.report({ gameId: "game-1", outcome: "The wind" });
  await screen.findByText("The wind");
  expect(screen.queryByText("The storyteller is thinking…")).toBeNull();
  expect(screen.queryByText("Finishing the turn…")).toBeNull();

  progress.report({
    gameId: "game-1",
    outcome: "The wind howls.",
    finishing: true,
  });
  await screen.findByText("Finishing the turn…");
  expect(document.body).toContain(screen.getByText("The wind howls."));

  finish(threeTurns);

  const acted = await acting;

  expect(acted.ok, acted.error?.message).toBe(true);
  await screen.findByRole("button", { name: "Shout" });
  expect(screen.queryByText("Finishing the turn…")).toBeNull();
  expect(document.body).toContain(screen.getByText("The wind howls."));
  expect(document.body).toContain(screen.getByText("Turn 3 of 3"));
  expect(button("Previous turn").disabled).toBe(false);
  expect(textbox("Your action").value).toBe("");
});

test("the play screen opens on the playthrough's saved viewed turn", async () => {
  const get = vi.fn(() => Promise.resolve({ ...threeTurns, viewedTurn: 2 }));

  mockApi({ games: { get } });
  renderWithApp(<GamePage gameId="game-1" />);

  await screen.findByText("Turn 2 of 3");
  expect(document.body).toContain(screen.getByText("Waves crash."));
  expect(document.body).toContain(
    screen.getByText("You're reading turn 2. The story continues to turn 3."),
  );
});

test("navigating shows the turn at once and saves the viewed turn in the background, with the current turn saved as null", async () => {
  // Saves never finish, so the screen can't be waiting on them
  const setViewedTurn = vi.fn(neverDone);

  mockApi({ games: { setViewedTurn } });
  renderWithApp(<PlayView game={threeTurns} />);

  await pressed("Previous turn");
  await screen.findByText("Turn 2 of 3");

  const went = await agent.act({
    steps: [{ ref: "Go to turn", action: "setValue", args: [1] }],
  });

  expect(went.ok, went.error?.message).toBe(true);
  await screen.findByText("Turn 1 of 3");

  await pressed("Next turn");
  await screen.findByText("Turn 2 of 3");

  await pressed("Next turn");
  await screen.findByText("Turn 3 of 3");

  await pressed("Previous turn");
  await screen.findByText("Turn 2 of 3");

  await pressed("Current turn");
  await screen.findByText("Turn 3 of 3");

  expect(setViewedTurn.mock.calls).toEqual([
    ["game-1", 2],
    ["game-1", 1],
    ["game-1", 2],
    ["game-1", null],
    ["game-1", 2],
    ["game-1", null],
  ]);
});

test("while the opening turn is written, the play screen streams it instead of offering Begin story, and shows turn 1 when it's done", async () => {
  // The play screen polls for the finished turn; the test moves that clock by hand
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });

  let written = false;
  const get = vi.fn(() =>
    Promise.resolve(
      written ? firstTurnOnly : { ...notStarted, writingTurn: true },
    ),
  );
  const progress = progressReporter();

  mockApi({
    games: {
      get,
      onProgress: progress.onProgress,
      list: noGames,
    },
  });
  renderWithApp(<GamePage gameId="game-1" />);

  await screen.findByText("Writing the opening turn…");
  expect(controlNames(agent)).toEqual(["Storyteller mode"]);

  progress.report({ gameId: "game-1", outcome: "Sand" });
  await screen.findByText("Sand");

  written = true;
  await act(() => vi.advanceTimersByTimeAsync(500));

  await screen.findByText("Sand everywhere.");
  expect(document.body).toContain(screen.getByText("Turn 1 of 1"));
  expect(document.body).toContain(button("Stand up"));
  expect(screen.queryByText("Writing the opening turn…")).toBeNull();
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

  expect(document.body).toContain(
    screen.getByText("Defeat. The story has ended."),
  );
  expect(screen.queryByRole("button", { name: "Begin story" })).toBeNull();
});

test("the turn bar reads Turn [n] of N with the turn number editable in place, and announces the turn as Turn n of N", () => {
  mockApi();
  renderWithApp(<PlayView game={threeTurns} />);

  const bar = screen.getByRole("navigation", { name: "Turns" });
  const field = within(bar).getByRole<HTMLInputElement>("textbox", {
    name: "Go to turn",
  });
  const before = within(bar).getByText("Turn", { exact: true });
  const after = within(bar).getByText("of 3", { exact: true });
  const follows = (a: Node, b: Node) =>
    Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

  expect(field.value).toBe("3");
  expect(follows(before, field)).toBe(true);
  expect(follows(field, after)).toBe(true);
  expect(within(bar).getByText("Turn 3 of 3").getAttribute("aria-live")).toBe(
    "polite",
  );
});
