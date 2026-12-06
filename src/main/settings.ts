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

  const saved = (row?.value ?? {}) as Partial<Settings>;

  // Only known settings are read, so ones that were removed (such as the old
  // reply limit) are ignored.
  return Object.fromEntries(
    Object.entries(DEFAULT_SETTINGS).map(([key, fallback]) => [
      key,
      saved[key as keyof Settings] ?? fallback,
    ]),
  ) as Settings;
};

export const updateSettings = (value: Settings): Settings => {
  getDb()
    .insert(settings)
    .values({ key: KEY, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } })
    .run();

  return getSettings();
};
