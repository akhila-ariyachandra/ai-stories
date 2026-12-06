import type { StartGameInput, TurnInput } from "@shared/api";
import type {
  GameDetail,
  GameState,
  GameSummary,
  TurnProgress,
  TurnRecord,
  ViewedTurn,
} from "@shared/game";
import { toViewedTurn } from "@shared/game";
import { newId } from "@shared/world";
import { and, asc, desc, eq, gt, max, sql } from "drizzle-orm";
import { getDb } from "./db";
import { games, turns } from "./db/schema";
import { substitute } from "./engine/prompt";
import { summarize } from "./engine/summary";
import { runTriggers } from "./engine/triggers";
import { playTurn } from "./engine/turn";
import { getSettings } from "./settings";
import { getWorld } from "./worlds";

type GameRow = typeof games.$inferSelect;
type TurnRow = typeof turns.$inferSelect;
/** The database, or a transaction on it */
type Queryable = Pick<ReturnType<typeof getDb>, "select">;

const assertTurnNumber = (turnNumber: number, lowest: 0 | 1): void => {
  if (!Number.isInteger(turnNumber) || turnNumber < lowest) {
    throw new Error(`Turn numbers start at ${String(lowest)}`);
  }
};

/** The current turn's number, or 0 before the first turn */
const currentTurnNumber = (gameId: string, db: Queryable = getDb()): number =>
  db
    .select({ turnNumber: max(turns.turnNumber) })
    .from(turns)
    .where(eq(turns.gameId, gameId))
    .get()?.turnNumber ?? 0;

/** The playthrough as it stood after the given turn, or its starting state for turn 0 */
const stateAfterTurn = (
  gameId: string,
  turnNumber: number,
  db: Queryable = getDb(),
): GameState => {
  const turn = db
    .select({ stateAfter: turns.stateAfter })
    .from(turns)
    .where(and(eq(turns.gameId, gameId), eq(turns.turnNumber, turnNumber)))
    .get();
  const state =
    turn?.stateAfter ??
    db
      .select({ initialState: games.initialState })
      .from(games)
      .where(eq(games.id, gameId))
      .get()?.initialState;

  if (!state) {
    throw new Error("Playthrough not found");
  }

  return state;
};

const joinScriptedText = (parts: string[]): string =>
  parts.filter(Boolean).join("\n\n");

/** Scripted text from the playthrough's start-of-playthrough triggers */
const startScriptedText = (gameId: string): string =>
  getDb()
    .select({ text: games.startScriptedText })
    .from(games)
    .where(eq(games.id, gameId))
    .get()?.text ?? "";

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

const currentTurnNumbers = () =>
  new Map(
    getDb()
      .select({ gameId: turns.gameId, count: max(turns.turnNumber) })
      .from(turns)
      .groupBy(turns.gameId)
      .all()
      .map((row) => [row.gameId, row.count ?? 0]),
  );

/** Games currently generating a turn, to reject double submissions */
const busy = new Set<string>();

/** Why each playthrough's last attempt at its opening turn failed, kept until the next attempt */
const openingTurnErrors = new Map<string, string>();

const toSummary = (row: GameRow, turnCount: number): GameSummary => ({
  id: row.id,
  worldId: row.worldId,
  title: row.title,
  playerName: row.playerName,
  status: row.status,
  turnCount,
  viewedTurn: toViewedTurn(row.viewedTurn, turnCount),
  writingTurn: busy.has(row.id),
  createdAt: row.createdAt.getTime(),
  updatedAt: row.updatedAt.getTime(),
});

export const listGames = (): GameSummary[] => {
  const counts = currentTurnNumbers();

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
    initialState: row.initialState,
    state,
    turns: turnRows.map(toTurn),
    openingTurnError: openingTurnErrors.get(id) ?? null,
  };
};

/**
 * Creates a playthrough and begins writing its opening turn in the background,
 * returning before turn 1 exists. A failure is kept as the opening turn's error.
 */
export const startGame = (
  input: StartGameInput,
  onProgress: (progress: TurnProgress) => void,
): GameDetail => {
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

  const { state, scriptedText } = runTriggers(initial, {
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
      startScriptedText: joinScriptedText(scriptedText),
    })
    .run();

  // Start-of-playthrough triggers can end it before the story begins
  if (state.status === "active") {
    beginStory(id, onProgress).catch(() => undefined);
  }

  return getGame(id);
};

export const removeGame = (id: string): void => {
  getDb().delete(games).where(eq(games.id, id)).run();
  openingTurnErrors.delete(id);
};

/**
 * Deletes every turn after the given one, takes the status from that turn's
 * snapshot and clears the viewed turn. Turn 0 deletes every turn. The current
 * turn, or one past it, changes nothing. Run it inside a transaction.
 */
const deleteTurnsAfter = (
  tx: Queryable & Pick<ReturnType<typeof getDb>, "delete" | "update">,
  gameId: string,
  turnNumber: number,
): void => {
  if (turnNumber >= currentTurnNumber(gameId, tx)) {
    return;
  }

  tx.delete(turns)
    .where(and(eq(turns.gameId, gameId), gt(turns.turnNumber, turnNumber)))
    .run();

  tx.update(games)
    .set({
      status: stateAfterTurn(gameId, turnNumber, tx).status,
      viewedTurn: null,
    })
    .where(eq(games.id, gameId))
    .run();
};

const assertNotBusy = (gameId: string): void => {
  if (busy.has(gameId)) {
    throw new Error("A turn is already being generated for this playthrough");
  }
};

export const takeTurn = async (
  input: TurnInput,
  onProgress: (progress: TurnProgress) => void,
): Promise<GameDetail> => {
  assertNotBusy(input.gameId);
  busy.add(input.gameId);

  try {
    const game = getGame(input.gameId);
    // Regenerate turn plays from the turn it loads from, and only deletes the
    // later turns once the new turn is saved, so a failure loses nothing
    let loadFrom = game.turns.length;

    if (input.loadFromTurn !== undefined) {
      assertTurnNumber(input.loadFromTurn, 0);
      loadFrom = Math.min(input.loadFromTurn, loadFrom);
    }

    const earlierTurns = game.turns.slice(0, loadFrom);
    const startState = earlierTurns.at(-1)?.stateAfter ?? game.initialState;

    if (startState.status !== "active") {
      throw new Error("This playthrough has ended");
    }

    const settings = getSettings();
    const turnNumber = loadFrom + 1;
    const unsummarized = earlierTurns.filter(
      (turn) => turn.turnNumber > startState.summarizedThrough,
    );

    const { state, turn: played } = await playTurn({
      state: startState,
      recentTurns: unsummarized,
      turnNumber,
      action: input.action,
      guidance: input.guidance,
      settings,
      onProgress: (progress) => {
        onProgress({ gameId: input.gameId, ...progress });
      },
    });

    // Start-of-playthrough trigger text opens every version of turn 1
    const turn =
      turnNumber === 1
        ? {
            ...played,
            scriptedText: joinScriptedText([
              startScriptedText(input.gameId),
              played.scriptedText,
            ]),
          }
        : played;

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
      deleteTurnsAfter(tx, input.gameId, loadFrom);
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
  } finally {
    busy.delete(input.gameId);
  }

  // Read after the turn stops counting as being written, or the screen takes
  // the saved turn for the start of the next one
  return getGame(input.gameId);
};

/** Writes the opening turn of a playthrough with no turns, from the world's first action */
export const beginStory = async (
  gameId: string,
  onProgress: (progress: TurnProgress) => void,
): Promise<GameDetail> => {
  assertNotBusy(gameId);

  if (currentTurnNumber(gameId) > 0) {
    throw new Error("This story has already begun");
  }

  const { initialState } = getGame(gameId);

  openingTurnErrors.delete(gameId);

  try {
    return await takeTurn(
      {
        gameId,
        action: substitute(initialState.world.firstAction, initialState, 1),
        guidance: "",
      },
      onProgress,
    );
  } catch (error) {
    openingTurnErrors.set(
      gameId,
      error instanceof Error ? error.message : String(error),
    );
    throw error;
  }
};

/** Makes an earlier turn the current turn by permanently deleting every turn after it */
export const loadFromTurn = (
  gameId: string,
  turnNumber: number,
): GameDetail => {
  assertTurnNumber(turnNumber, 1);
  getDb().transaction((tx) => {
    deleteTurnsAfter(tx, gameId, turnNumber);
  });

  return getGame(gameId);
};

/** Saves the turn being read. Null, or the current turn, follows the current turn. */
export const setViewedTurn = (
  gameId: string,
  turnNumber: ViewedTurn,
): GameDetail => {
  if (turnNumber !== null) {
    assertTurnNumber(turnNumber, 1);
  }

  const viewedTurn = toViewedTurn(turnNumber, currentTurnNumber(gameId));

  // Keeps updated-at as it is, so reading back doesn't reorder the Library
  getDb()
    .update(games)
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
