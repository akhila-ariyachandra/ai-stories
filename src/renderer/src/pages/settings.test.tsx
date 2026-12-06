import { DEFAULT_SETTINGS, type Settings } from "@shared/game";
import { screen, waitFor } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import { mockApi, renderWithApp } from "../test/render";
import { SettingsPage } from "./settings";

const agent = createAgent();

test("an agent can find and change every setting", async () => {
  const update = vi.fn((value: Settings) => Promise.resolve(value));

  mockApi({
    settings: {
      get: () => Promise.resolve(DEFAULT_SETTINGS),
      listModels: () =>
        Promise.resolve(["cydonia-24b-v4.3", "fallen-gemma3-4b"]),
      update,
    },
  });
  renderWithApp(<SettingsPage />);
  await screen.findByText("LM Studio");
  await screen.findByRole("combobox", { name: "Story model" });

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
    "Server URL",
    "Refresh models",
    "Story model",
    "Summary model",
    "Temperature",
    "Max output tokens per turn",
    "Recent turns kept verbatim",
    "Summarize every N turns",
    "Save settings",
  ]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label);
  }

  const result = await agent.act({
    steps: [
      { ref: "Story model", action: "setValue", args: ["cydonia-24b-v4.3"] },
      { ref: "Summary model", action: "setValue", args: ["fallen-gemma3-4b"] },
      { ref: "Temperature", action: "setValue", args: [1] },
      { ref: "Max output tokens per turn", action: "setValue", args: [4096] },
      { ref: "Recent turns kept verbatim", action: "setValue", args: [8] },
      { ref: "Summarize every N turns", action: "setValue", args: [4] },
      { ref: "Save settings", action: "press" },
    ],
  });

  expect(result.ok, result.error?.message).toBe(true);
  await waitFor(() => {
    expect(update).toHaveBeenCalledWith({
      ...DEFAULT_SETTINGS,
      model: "cydonia-24b-v4.3",
      utilityModel: "fallen-gemma3-4b",
      temperature: 1,
      maxOutputTokens: 4096,
      contextTurns: 8,
      summaryInterval: 4,
    });
  });
});
