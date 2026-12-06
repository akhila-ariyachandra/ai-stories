import type { WorldDetail } from "@shared/game";
import { emptyWorld, type World } from "@shared/world";
import { screen, waitFor } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import { mockApi, renderWithApp } from "../../test/render";
import { Editor } from "./index";

let approve = false;
const agent = createAgent({ allow: (step) => !step.confirm || approve });

const world: World = { ...emptyWorld(), title: "Island" };

test("an agent can edit sections, save, and delete only with approval", async () => {
  const update = vi.fn((id: string, data: World) =>
    Promise.resolve({ id, data } as WorldDetail),
  );
  const remove = vi.fn(() => Promise.resolve());

  mockApi({ worlds: { update, remove, list: () => Promise.resolve([]) } });
  renderWithApp(<Editor worldId="world-1" initial={world} />);

  const components = agent
    .snapshot()
    .filter(
      (entry) =>
        !entry.offPage &&
        entry.component !== "more" &&
        entry.component !== "closed",
    );

  for (const entry of components) {
    expect(
      entry.label,
      `${entry.component} ${entry.ref} has no name`,
    ).toBeTruthy();
  }

  const labels = components.map((entry) => entry.label);

  for (const label of [
    "World sections",
    "Title",
    "Delete world",
    "Export JSON",
    "Save world",
  ]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label);
  }

  const edited = await agent.act({
    steps: [
      { ref: "Title", action: "setValue", args: ["Storm Island"] },
      { ref: "World sections", action: "setValue", args: ["Tracked items"] },
      { ref: "Add tracked item", action: "press" },
      { ref: "Item name", action: "setValue", args: ["Health"] },
      { ref: "Variable name", action: "setValue", args: ["Hit Points"] },
      { ref: "Visibility", action: "setValue", args: ["AI only"] },
      { ref: "World sections", action: "setValue", args: ["Endings"] },
      { ref: "Enable victory", action: "setChecked", args: [true] },
      { ref: "Victory condition", action: "setValue", args: ["Escape"] },
      { ref: "Save world", action: "press" },
    ],
  });

  expect(edited.ok, edited.error?.message).toBe(true);
  await waitFor(() => {
    expect(update).toHaveBeenCalledOnce();
  });

  const saved = update.mock.calls[0]?.[1];

  expect(saved?.title).toBe("Storm Island");
  expect(saved?.trackedItems).toMatchObject([
    { name: "Health", varName: "hit_points", visibility: "ai" },
  ]);
  expect(saved?.victory).toMatchObject({ enabled: true, condition: "Escape" });

  const deleteWorld = async () => {
    const opened = await agent.act({
      steps: [{ ref: "Delete world", action: "press" }],
    });

    expect(opened.ok, opened.error?.message).toBe(true);
    await screen.findByRole("alertdialog", { name: "Delete Storm Island?" });

    return agent.act({
      steps: [
        {
          ref: "Delete Storm Island?",
          action: "press",
          args: ["Delete forever"],
        },
      ],
    });
  };

  const refused = await deleteWorld();

  expect(refused.ok).toBe(false);
  expect(refused.error?.message).toContain("The person said no");

  const cancelled = await agent.act({
    steps: [{ ref: "Delete Storm Island?", action: "press", args: ["Cancel"] }],
  });

  expect(cancelled.ok, cancelled.error?.message).toBe(true);
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
  expect(remove).not.toHaveBeenCalled();

  approve = true;

  const deleted = await deleteWorld();

  expect(deleted.ok, deleted.error?.message).toBe(true);
  await waitFor(() => {
    expect(remove).toHaveBeenCalledExactlyOnceWith("world-1");
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

test("the editor calls a run through the world a playthrough", async () => {
  mockApi({ worlds: { list: () => Promise.resolve([]) } });
  renderWithApp(<Editor worldId="world-1" initial={world} />);

  const opened = await agent.act({
    steps: [
      { ref: "World sections", action: "setValue", args: ["Triggers"] },
      { ref: "Add trigger", action: "press" },
      { ref: "World sections", action: "setValue", args: ["Endings"] },
      { ref: "Enable victory", action: "setChecked", args: [true] },
    ],
  });

  expect(opened.ok, opened.error?.message).toBe(true);

  const labels = agent.snapshot().map((entry) => entry.label);

  expect(labels).toContain("Fire at start of playthrough");
  expect(labels).toContain("Ends the playthrough");
  screen.getByText("Shown before a playthrough starts.");
  screen.getByText("Shown to the player when the playthrough ends.");
  expect(document.body.textContent).not.toMatch(/\bgames?\b/i);
});
