import { DEFAULT_SETTINGS, type Settings } from "@shared/game";
import { resolve } from "node:path";
import { beforeEach, expect, test } from "vitest";
import { openDatabase, setDb } from "./db";
import { getSettings, updateSettings } from "./settings";

const migrationsFolder = resolve(import.meta.dirname, "../../drizzle");

beforeEach(() => {
  setDb(openDatabase(":memory:", migrationsFolder));
});

test("there is no reply limit when nothing is saved", () => {
  expect(getSettings()).not.toHaveProperty("maxOutputTokens");
});

test("a reply limit saved before is ignored", () => {
  const saved = { ...DEFAULT_SETTINGS, maxOutputTokens: 2048 } as Settings;
  updateSettings(saved);

  expect(getSettings()).not.toHaveProperty("maxOutputTokens");
});

test("saved settings are kept", () => {
  updateSettings({
    ...DEFAULT_SETTINGS,
    model: "cydonia-24b-v4.3",
    temperature: 1,
  });

  expect(getSettings()).toEqual({
    ...DEFAULT_SETTINGS,
    model: "cydonia-24b-v4.3",
    temperature: 1,
  });
});

test("a setting saved as empty falls back to its default", () => {
  updateSettings({
    ...DEFAULT_SETTINGS,
    model: null,
    temperature: undefined,
  } as unknown as Settings);

  expect(getSettings()).toEqual(DEFAULT_SETTINGS);
});
