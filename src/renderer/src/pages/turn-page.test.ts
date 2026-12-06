import type { GameDetail, GameState, TurnRecord } from "@shared/game";
import { emptyWorld } from "@shared/world";
import { expect, test } from "vitest";
import { turnPage } from "./turn-page";

const stateWith = (hp: string): GameState => ({
  world: emptyWorld(),
  player: { characterId: "ann", name: "Ann", description: "", skills: [] },
  npcs: [],
  tracked: { hp },
  firedTriggers: {},
  activeKeywordBlocks: {},
  summary: "",
  summarizedThrough: 0,
  pendingGuidance: [],
  secretNotes: [],
  status: "active",
});

const turnWith = (turnNumber: number, hp: string): TurnRecord => ({
  id: `turn-${String(turnNumber)}`,
  gameId: "game-1",
  turnNumber,
  playerAction: `Action ${String(turnNumber)}`,
  guidance: "",
  evaluation: "",
  whereWhen: "",
  outcome: `Outcome ${String(turnNumber)}`,
  secretInfo: "",
  scriptedText: "",
  options: [],
  trackedChanges: [],
  firedTriggers: [],
  stateAfter: stateWith(hp),
  createdAt: 0,
});

/** Three turns, with health 15 at the start and 12, 10 and 6 after each turn */
const game: GameDetail = {
  id: "game-1",
  worldId: null,
  title: "Island",
  playerName: "Ann",
  status: "active",
  turnCount: 3,
  viewedTurn: null,
  writingTurn: false,
  openingTurnError: null,
  createdAt: 0,
  updatedAt: 0,
  initialState: stateWith("15"),
  state: stateWith("6"),
  turns: [turnWith(1, "12"), turnWith(2, "10"), turnWith(3, "6")],
};

const summarise = (page: ReturnType<typeof turnPage>) => ({
  turnNumber: page.turnNumber,
  turnTotal: page.turnTotal,
  outcome: page.turn?.outcome,
  isCurrentTurn: page.isCurrentTurn,
  hp: page.sidebarState.tracked.hp,
});

test("the current turn's page is the current turn, with the state after it", () => {
  expect(summarise(turnPage(game, 3, null))).toEqual({
    turnNumber: 3,
    turnTotal: 3,
    outcome: "Outcome 3",
    isCurrentTurn: true,
    hp: "6",
  });
});

test("an earlier turn's page shows that turn, with the state after it", () => {
  expect(summarise(turnPage(game, 1, null))).toEqual({
    turnNumber: 1,
    turnTotal: 3,
    outcome: "Outcome 1",
    isCurrentTurn: false,
    hp: "12",
  });
});

test("before turn 1, the page is the current turn with the starting state", () => {
  const fresh = { ...game, turnCount: 0, state: game.initialState, turns: [] };

  expect(summarise(turnPage(fresh, 0, null))).toEqual({
    turnNumber: 0,
    turnTotal: 0,
    outcome: undefined,
    isCurrentTurn: true,
    hp: "15",
  });
});

test("a new turn being written gets its own page, with the current state", () => {
  expect(summarise(turnPage(game, 1, 4))).toEqual({
    turnNumber: 4,
    turnTotal: 4,
    outcome: undefined,
    isCurrentTurn: false,
    hp: "6",
  });
});

test("a regenerated turn being written shows the state of the turn before it", () => {
  expect(summarise(turnPage(game, 3, 3)).hp).toBe("10");
  expect(summarise(turnPage(game, 3, 1)).hp).toBe("15");
  expect(turnPage(game, 3, 1).turnTotal).toBe(1);
});
