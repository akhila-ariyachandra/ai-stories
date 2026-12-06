import { DEFAULT_SETTINGS } from "@shared/game";
import { resolve } from "node:path";
import { beforeEach, expect, test } from "vitest";
import { openDatabase, setDb } from "./db";
import { getSettings, updateSettings } from "./settings";

const migrationsFolder = resolve(import.meta.dirname, "../../drizzle");

beforeEach(() => {
  setDb(openDatabase(":memory:", migrationsFolder));
});

test("each reply gets room for 4,096 tokens when nothing is saved", () => {
  expect(getSettings().maxOutputTokens).toBe(4096);
});

test("a saved reply limit is kept", () => {
  updateSettings({ ...DEFAULT_SETTINGS, maxOutputTokens: 2048 });

  expect(getSettings().maxOutputTokens).toBe(2048);
});
