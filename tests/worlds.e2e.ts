import { test } from "@e2e-dev/electron";
import { expect } from "e2e";

test("creates, saves and deletes a world", async ({ app, screen }) => {
  await app.open();

  // Every test starts with an empty user-data directory, so the library is empty
  await expect(screen.getByRole("heading", "Worlds")).toBeVisible();
  await expect(screen.getByText(/No worlds yet/)).toBeVisible();

  await screen.getByRole("button", "New world").tap();
  await screen.getByRole("textbox", "Title").fill("Storm Island");
  await screen.getByRole("button", "Save world").tap();
  await expect(screen.getByText("All changes saved")).toBeVisible();

  await screen.getByRole("button", "Library").tap();
  await expect(screen.getByRole("heading", "Storm Island")).toBeVisible();

  await screen.getByRole("button", "Edit Storm Island").tap();
  await screen.getByRole("button", "Delete world").tap();
  await expect(
    screen.getByRole("alertdialog", "Delete Storm Island?"),
  ).toBeVisible();
  await screen.getByRole("button", "Delete forever").tap();

  await expect(screen.getByText(/No worlds yet/)).toBeVisible();
});
