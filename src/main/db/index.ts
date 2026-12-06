import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

/** Opens a SQLite database (a file path or ":memory:") and applies the migrations */
export const openDatabase = (filename: string, migrationsFolder: string) => {
  const sqlite = new Database(filename);

  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");

  const db = drizzle(sqlite, { schema });

  migrate(db, { migrationsFolder });

  return db;
};

type Db = ReturnType<typeof openDatabase>;

let instance: Db | undefined;

/** Sets the connection every store uses. Production opens the user-data file, tests an in-memory database. */
export const setDb = (db: Db): void => {
  instance = db;
};

export const getDb = (): Db => {
  if (!instance) {
    throw new Error("The database has not been opened");
  }

  return instance;
};
