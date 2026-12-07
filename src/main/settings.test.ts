import { DEFAULT_SETTINGS, type Settings } from "@shared/game";
import { resolve } from "node:path";
import { beforeEach, expect, test } from "vitest";
import { openDatabase, setDb } from "./db";
import { getSettings, updateSettings } from "./settings";

const migrationsFolder = resolve(import.meta.dirname, "../../drizzle");

beforeEach(() => {
  setDb(openDatabase(":memory:", migrationsFolder));
});

test("the defaults, with no reply limit, are used when nothing is saved", () => {
  expect(getSettings()).toEqual(DEFAULT_SETTINGS);
  expect(DEFAULT_SETTINGS).not.toHaveProperty("maxOutputTokens");
});

test("a reply limit saved before is ignored", () => {
  const saved = { ...DEFAULT_SETTINGS, maxOutputTokens: 2048 } as Settings;

  expect(updateSettings(saved)).toEqual(DEFAULT_SETTINGS);
  expect(getSettings()).toEqual(DEFAULT_SETTINGS);
});

test("saved settings are kept, and saving again replaces them", () => {
  updateSettings({ ...DEFAULT_SETTINGS, temperature: 0.2 });

  const saved = updateSettings({
    ...DEFAULT_SETTINGS,
    model: "cydonia-24b-v4.3",
    temperature: 1,
  });

  expect(saved).toEqual(getSettings());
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
