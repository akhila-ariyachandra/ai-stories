import type { GameDetail, GameState, TurnRecord } from "@shared/game";

/** What the play screen's page shows: one turn, or the one being written */
export type TurnPage = {
  /** The number of the turn on the page */
  turnNumber: number;
  /** How many turns there are, counting one being written */
  turnTotal: number;
  /** The saved turn on the page. None before turn 1 or while a turn is written. */
  turn: TurnRecord | undefined;
  /** Whether the page is the current turn, the only one the player can act from */
  isCurrentTurn: boolean;
  /** The playthrough as the sidebar shows it */
  sidebarState: GameState;
};

/** The playthrough as it stood after a turn, or its starting state for turn 0 */
const stateAfterTurn = (game: GameDetail, turnNumber: number): GameState =>
  game.turns.find((turn) => turn.turnNumber === turnNumber)?.stateAfter ??
  game.initialState;

/**
 * Works out the page for the viewed turn. While a turn is written its own page
 * shows instead, and the sidebar shows the state that turn starts from.
 */
export const turnPage = (
  game: GameDetail,
  viewedTurn: number,
  turnBeingWritten: number | null,
): TurnPage => {
  const currentTurnNumber = game.turns.length;

  if (turnBeingWritten !== null) {
    return {
      turnNumber: turnBeingWritten,
      turnTotal: turnBeingWritten,
      turn: undefined,
      isCurrentTurn: false,
      sidebarState: stateAfterTurn(game, turnBeingWritten - 1),
    };
  }

  return {
    turnNumber: viewedTurn,
    turnTotal: currentTurnNumber,
    turn: game.turns.find((turn) => turn.turnNumber === viewedTurn),
    isCurrentTurn: viewedTurn === currentTurnNumber,
    sidebarState: stateAfterTurn(game, viewedTurn),
  };
};
