import type { GameDetail } from "@shared/game";
import { emptyCharacter, emptyWorld, type World } from "@shared/world";
import { screen, waitFor } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import { mockApi, renderWithApp } from "../test/render";
import { CharacterSelect } from "./start-game";

const agent = createAgent();

const world: World = {
  ...emptyWorld(),
  contentWarnings: "Violence",
  characters: [
    { ...emptyCharacter(), id: "ann", name: "Ann", description: "A sailor" },
    { ...emptyCharacter(), id: "bo", name: "Bo", description: "A smuggler" },
  ],
};

test("an agent can accept warnings, pick a character and begin", async () => {
  const start = vi.fn(() => Promise.resolve({ id: "game-1" } as GameDetail));

  mockApi({ games: { start } });
  renderWithApp(<CharacterSelect worldId="world-1" world={world} />);

  screen.getByRole("heading", { name: "Content warnings" });
  screen.getByText("Violence");
  expect(screen.queryByRole("radiogroup")).toBeNull();

  const warnings = await agent.act({
    steps: [{ ref: "I understand, continue", action: "press" }],
  });

  expect(warnings.ok, warnings.error?.message).toBe(true);
  await screen.findByRole("radiogroup", { name: "Choose your character" });

  expect(
    agent
      .snapshot()
      .filter((entry) => !entry.offPage && entry.component !== "more")
      .map((entry) => entry.label),
  ).toEqual([
    "Choose your character",
    "Character name",
    "Character description",
    "Start playthrough",
  ]);

  const pick = await agent.act({
    steps: [{ ref: "Choose your character", action: "setValue", args: ["bo"] }],
  });

  expect(pick.ok, pick.error?.message).toBe(true);
  await waitFor(() => {
    expect(
      screen.getByRole<HTMLInputElement>("textbox", { name: "Character name" })
        .value,
    ).toBe("Bo");
  });
  expect(
    screen.getByRole<HTMLTextAreaElement>("textbox", {
      name: "Character description",
    }).value,
  ).toBe("A smuggler");

  const begin = await agent.act({
    steps: [
      { ref: "Character name", action: "setValue", args: ["Captain Bo"] },
      { ref: "Start playthrough", action: "press" },
    ],
  });

  expect(begin.ok, begin.error?.message).toBe(true);
  await waitFor(() => {
    expect(start).toHaveBeenCalledExactlyOnceWith({
      worldId: "world-1",
      characterId: "bo",
      name: "Captain Bo",
      description: "A smuggler",
    });
  });
});
