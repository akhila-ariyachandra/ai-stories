import type { GameState, GameStatus, TurnRecord } from "@shared/game";
import type { World } from "@shared/world";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
};

export const worlds = sqliteTable("worlds", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  version: integer("version").notNull().default(1),
  data: text("data", { mode: "json" }).$type<World>().notNull(),
  ...timestamps,
});

export const games = sqliteTable(
  "games",
  {
    id: text("id").primaryKey(),
    worldId: text("world_id").references(() => worlds.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    playerName: text("player_name").notNull(),
    status: text("status").$type<GameStatus>().notNull().default("active"),
    /** State before the first turn, used when every turn is deleted */
    initialState: text("initial_state", { mode: "json" })
      .$type<GameState>()
      .notNull(),
    /** Scripted text from start-of-playthrough triggers, shown at the top of turn 1 */
    startScriptedText: text("start_scripted_text").notNull().default(""),
    /** The turn being read, or null to follow the current turn */
    viewedTurn: integer("viewed_turn"),
    ...timestamps,
  },
  (table) => [index("games_world_idx").on(table.worldId)],
);

export const turns = sqliteTable(
  "turns",
  {
    id: text("id").primaryKey(),
    gameId: text("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    turnNumber: integer("turn_number").notNull(),
    playerAction: text("player_action").notNull(),
    guidance: text("guidance").notNull().default(""),
    evaluation: text("evaluation").notNull().default(""),
    whereWhen: text("where_when").notNull().default(""),
    outcome: text("outcome").notNull(),
    secretInfo: text("secret_info").notNull().default(""),
    scriptedText: text("scripted_text").notNull().default(""),
    options: text("options", { mode: "json" }).$type<string[]>().notNull(),
    trackedChanges: text("tracked_changes", { mode: "json" })
      .$type<TurnRecord["trackedChanges"]>()
      .notNull(),
    firedTriggers: text("fired_triggers", { mode: "json" })
      .$type<string[]>()
      .notNull(),
    /** Snapshot of the game state after this turn */
    stateAfter: text("state_after", { mode: "json" })
      .$type<GameState>()
      .notNull(),
    createdAt: timestamps.createdAt,
  },
  (table) => [index("turns_game_idx").on(table.gameId, table.turnNumber)],
);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).notNull(),
});
