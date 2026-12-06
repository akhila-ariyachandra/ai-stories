import type { GameSummary } from "@shared/game";
import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { mockApi, renderWithApp } from "../test/render";
import { HomePage } from "./home";

const playthrough = (overrides: Partial<GameSummary>): GameSummary => ({
  id: "game-1",
  worldId: "world-1",
  title: "Island",
  playerName: "Ann",
  status: "active",
  turnCount: 9,
  viewedTurn: null,
  writingTurn: false,
  createdAt: 0,
  updatedAt: 0,
  ...overrides,
});

test("the Continue card says which turn is being read, or just the turn number on the current turn", async () => {
  mockApi({
    worlds: { list: () => Promise.resolve([]) },
    games: {
      list: () =>
        Promise.resolve([
          playthrough({ id: "game-1", title: "Island", viewedTurn: 4 }),
          playthrough({ id: "game-2", title: "Harbour", playerName: "Bo" }),
        ]),
    },
  });
  renderWithApp(<HomePage />);

  expect(await screen.findByText(/Ann · Reading turn 4 of 9 ·/)).toBeTruthy();
  expect(screen.getByText(/Bo · turn 9 ·/)).toBeTruthy();
  expect(screen.queryByText(/Bo · Reading turn/)).toBeNull();
});

test("the Continue card says a playthrough with no turns is not started", async () => {
  mockApi({
    worlds: { list: () => Promise.resolve([]) },
    games: {
      list: () => Promise.resolve([playthrough({ turnCount: 0 })]),
    },
  });
  renderWithApp(<HomePage />);

  expect(await screen.findByText(/Ann · Not started ·/)).toBeTruthy();
  expect(screen.queryByText(/turn 0/)).toBeNull();
});
