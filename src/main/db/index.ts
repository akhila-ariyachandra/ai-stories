import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { app } from "electron";
import { join } from "node:path";
import * as schema from "./schema";

const createDb = () => {
  const file = join(app.getPath("userData"), "ai-stories.sqlite");
  const sqlite = new Database(file);

  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");

  const db = drizzle(sqlite, { schema });

  const migrationsFolder = app.isPackaged
    ? join(process.resourcesPath, "drizzle")
    : join(app.getAppPath(), "drizzle");

  migrate(db, { migrationsFolder });

  return db;
};

type Db = ReturnType<typeof createDb>;

let instance: Db | undefined;

export const getDb = (): Db => {
  instance ??= createDb();

  return instance;
};
