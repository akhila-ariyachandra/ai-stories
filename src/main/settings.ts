import { DEFAULT_SETTINGS, type Settings } from "@shared/game";
import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { settings } from "./db/schema";

const KEY = "app";

export const getSettings = (): Settings => {
  const row = getDb()
    .select()
    .from(settings)
    .where(eq(settings.key, KEY))
    .get();

  return {
    ...DEFAULT_SETTINGS,
    ...(row?.value as Partial<Settings> | undefined),
  };
};

export const updateSettings = (value: Settings): Settings => {
  getDb()
    .insert(settings)
    .values({ key: KEY, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } })
    .run();

  return getSettings();
};
