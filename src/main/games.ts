import type { StartGameInput, TurnInput } from "@shared/api";
import type {
  GameDetail,
  GameState,
  GameSummary,
  TurnProgress,
  TurnRecord,
} from "@shared/game";
import { newId } from "@shared/world";
import { and, asc, desc, eq, gt, max, sql } from "drizzle-orm";
import { getDb } from "./db";
import { games, turns } from "./db/schema";
import { summarize } from "./engine/summary";
import { runTriggers } from "./engine/triggers";
import { playTurn } from "./engine/turn";
import { getSettings } from "./settings";
import { getWorld } from "./worlds";

type GameRow = typeof games.$inferSelect;
type TurnRow = typeof turns.$inferSelect;

const toTurn = (row: TurnRow): TurnRecord => ({
  id: row.id,
  gameId: row.gameId,
  turnNumber: row.turnNumber,
  playerAction: row.playerAction,
  guidance: row.guidance,
  evaluation: row.evaluation,
  whereWhen: row.whereWhen,
  outcome: row.outcome,
  secretInfo: row.secretInfo,
  scriptedText: row.scriptedText,
  options: row.options,
  trackedChanges: row.trackedChanges,
  firedTriggers: row.firedTriggers,
  stateAfter: row.stateAfter,
  createdAt: row.createdAt.getTime(),
});

const turnCounts = () =>
  new Map(
    getDb()
      .select({ gameId: turns.gameId, count: max(turns.turnNumber) })
      .from(turns)
      .groupBy(turns.gameId)
      .all()
      .map((row) => [row.gameId, row.count ?? 0]),
  );

const toSummary = (row: GameRow, turnCount: number): GameSummary => ({
  id: row.id,
  worldId: row.worldId,
  title: row.title,
  playerName: row.playerName,
  status: row.status,
  turnCount,
  // A viewed turn at or past the current turn means "follow the current turn"
  viewedTurn:
    row.viewedTurn !== null && row.viewedTurn < turnCount
      ? row.viewedTurn
      : null,
  createdAt: row.createdAt.getTime(),
  updatedAt: row.updatedAt.getTime(),
});

export const listGames = (): GameSummary[] => {
  const counts = turnCounts();

  return getDb()
    .select()
    .from(games)
    .orderBy(desc(games.updatedAt))
    .all()
    .map((row) => toSummary(row, counts.get(row.id) ?? 0));
};

const getTurnRows = (gameId: string) =>
  getDb()
    .select()
    .from(turns)
    .where(eq(turns.gameId, gameId))
    .orderBy(asc(turns.turnNumber))
    .all();

export const getGame = (id: string): GameDetail => {
  const row = getDb().select().from(games).where(eq(games.id, id)).get();

  if (!row) {
    throw new Error("Playthrough not found");
  }

  const turnRows = getTurnRows(id);
  const state = turnRows.at(-1)?.stateAfter ?? row.initialState;

  return {
    ...toSummary(row, turnRows.length),
    state,
    turns: turnRows.map(toTurn),
  };
};

export const startGame = (input: StartGameInput): GameDetail => {
  const { data: world } = getWorld(input.worldId);
  const character = world.characters.find(
    (candidate) => candidate.id === input.characterId,
  );

  if (!character) {
    throw new Error("Character not found");
  }

  const initial: GameState = {
    world,
    player: {
      characterId: character.id,
      name: input.name.trim() || character.name,
      description: input.description.trim() || character.description,
      skills: character.skills,
    },
    npcs: world.npcs.map((npc) => ({ ...npc, introduced: false })),
    tracked: Object.fromEntries(
      world.trackedItems.map((item) => [
        item.id,
        item.characterInitialValues[character.id] ?? item.initialValue,
      ]),
    ),
    firedTriggers: {},
    activeKeywordBlocks: {},
    summary: "",
    summarizedThrough: 0,
    pendingGuidance: [],
    secretNotes: [],
    status: "active",
  };

  const { state } = runTriggers(initial, {
    turnNumber: 0,
    aiEvents: new Set(),
    isStartOfGame: true,
  });

  const id = newId();

  getDb()
    .insert(games)
    .values({
      id,
      worldId: input.worldId,
      title: world.title,
      playerName: state.player.name,
      status: state.status,
      initialState: state,
    })
    .run();

  return getGame(id);
};

export const removeGame = (id: string): void => {
  getDb().delete(games).where(eq(games.id, id)).run();
};

/**
 * Deletes every turn after the given one in one transaction, takes the status
 * from that turn's snapshot and clears the viewed turn. Turn 0 deletes every
 * turn. The current turn, or one past it, changes nothing.
 */
const deleteTurnsAfter = (gameId: string, turnNumber: number): void => {
  getDb().transaction((tx) => {
    const current = tx
      .select({ turnNumber: max(turns.turnNumber) })
      .from(turns)
      .where(eq(turns.gameId, gameId))
      .get();

    if (turnNumber >= (current?.turnNumber ?? 0)) {
      return;
    }

    tx.delete(turns)
      .where(and(eq(turns.gameId, gameId), gt(turns.turnNumber, turnNumber)))
      .run();

    const game = tx.select().from(games).where(eq(games.id, gameId)).get();
    const turn = tx
      .select({ stateAfter: turns.stateAfter })
      .from(turns)
      .where(and(eq(turns.gameId, gameId), eq(turns.turnNumber, turnNumber)))
      .get();
    const state = turn?.stateAfter ?? game?.initialState;

    if (state) {
      tx.update(games)
        .set({ status: state.status, viewedTurn: null })
        .where(eq(games.id, gameId))
        .run();
    }
  });
};

/** Games currently generating a turn, to reject double submissions */
const busy = new Set<string>();

export const takeTurn = async (
  input: TurnInput,
  onProgress: (progress: TurnProgress) => void,
): Promise<GameDetail> => {
  if (busy.has(input.gameId)) {
    throw new Error("A turn is already being generated for this playthrough");
  }

  busy.add(input.gameId);

  try {
    if (input.loadFromTurn !== undefined) {
      if (!Number.isInteger(input.loadFromTurn) || input.loadFromTurn < 0) {
        throw new Error("Turn numbers start at 0");
      }

      deleteTurnsAfter(input.gameId, input.loadFromTurn);
    }

    const game = getGame(input.gameId);

    if (game.state.status !== "active") {
      throw new Error("This playthrough has ended");
    }

    const settings = getSettings();
    const turnNumber = game.turns.length + 1;
    const unsummarized = game.turns.filter(
      (turn) => turn.turnNumber > game.state.summarizedThrough,
    );

    const { state, turn } = await playTurn({
      state: game.state,
      recentTurns: unsummarized,
      turnNumber,
      action: input.action,
      guidance: input.guidance,
      settings,
      onProgress: (progress) => {
        onProgress({ gameId: input.gameId, ...progress });
      },
    });

    // Fold older turns into the summary once enough have piled up
    const pending = [
      ...unsummarized,
      { ...turn, id: "", gameId: "", stateAfter: state, createdAt: 0 },
    ];
    let nextState = state;

    if (pending.length >= settings.contextTurns + settings.summaryInterval) {
      nextState = await summarize(
        state,
        pending.slice(0, pending.length - settings.contextTurns),
        settings,
      );
    }

    const db = getDb();

    db.transaction((tx) => {
      tx.insert(turns)
        .values({
          id: newId(),
          gameId: input.gameId,
          ...turn,
          stateAfter: nextState,
        })
        .run();
      tx.update(games)
        .set({
          status: nextState.status,
          playerName: nextState.player.name,
          viewedTurn: null,
        })
        .where(eq(games.id, input.gameId))
        .run();
    });

    return getGame(input.gameId);
  } finally {
    busy.delete(input.gameId);
  }
};

/** Makes an earlier turn the current turn by permanently deleting every turn after it */
export const loadFromTurn = (
  gameId: string,
  turnNumber: number,
): GameDetail => {
  if (!Number.isInteger(turnNumber) || turnNumber < 1) {
    throw new Error("Turn numbers start at 1");
  }

  deleteTurnsAfter(gameId, turnNumber);

  return getGame(gameId);
};

/** Saves the turn being read. Null, or the current turn, follows the current turn. */
export const setViewedTurn = (
  gameId: string,
  turnNumber: number | null,
): GameDetail => {
  if (
    turnNumber !== null &&
    (!Number.isInteger(turnNumber) || turnNumber < 1)
  ) {
    throw new Error("Turn numbers start at 1");
  }

  const db = getDb();
  const current = db
    .select({ turnNumber: max(turns.turnNumber) })
    .from(turns)
    .where(eq(turns.gameId, gameId))
    .get();
  const viewedTurn =
    turnNumber !== null && turnNumber < (current?.turnNumber ?? 0)
      ? turnNumber
      : null;

  // Keeps updated-at as it is, so reading back doesn't reorder the Library
  db.update(games)
    .set({ viewedTurn, updatedAt: sql`${games.updatedAt}` })
    .where(eq(games.id, gameId))
    .run();

  return getGame(gameId);
};

/** Storyteller-mode manual edit of a tracked value */
export const setTracked = (
  gameId: string,
  itemId: string,
  value: string,
): GameDetail => {
  const db = getDb();
  const game = getGame(gameId);
  const state: GameState = {
    ...game.state,
    tracked: { ...game.state.tracked, [itemId]: value },
  };
  const lastTurn = game.turns.at(-1);

  if (lastTurn) {
    db.update(turns)
      .set({ stateAfter: state })
      .where(eq(turns.id, lastTurn.id))
      .run();
  } else {
    db.update(games)
      .set({ initialState: state })
      .where(eq(games.id, gameId))
      .run();
  }

  return getGame(gameId);
};
