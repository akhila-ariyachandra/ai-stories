import type { World } from "./world";

type PlayerState = {
  characterId: string;
  name: string;
  description: string;
  skills: { name: string; level: number; hidden: boolean }[];
};

type NpcState = {
  id: string;
  name: string;
  summary: string;
  detail: string;
  appearance: string;
  location: string;
  secret: string;
  aliases: string;
  /** Whether the character has appeared in the story yet */
  introduced: boolean;
};

export type GameStatus = "active" | "victory" | "defeat";

/** Everything needed to play the next turn. Snapshotted after every turn. */
export type GameState = {
  /** The game's own (trigger-mutable) copy of the world */
  world: World;
  player: PlayerState;
  npcs: NpcState[];
  tracked: Record<string, string>;
  /** Trigger id -> times fired */
  firedTriggers: Record<string, number>;
  /** Keyword block id -> turns remaining active */
  activeKeywordBlocks: Record<string, number>;
  /** Rolling summary of turns that have dropped out of the context window */
  summary: string;
  /** Turn number up to which the summary is current */
  summarizedThrough: number;
  /** Guidance queued by triggers for the next turn */
  pendingGuidance: string[];
  /** Secret info accumulated by triggers */
  secretNotes: string[];
  status: GameStatus;
};

export type TurnRecord = {
  id: string;
  gameId: string;
  turnNumber: number;
  playerAction: string;
  guidance: string;
  evaluation: string;
  whereWhen: string;
  outcome: string;
  secretInfo: string;
  scriptedText: string;
  options: string[];
  trackedChanges: { name: string; from: string; to: string }[];
  firedTriggers: string[];
  /** The playthrough as it stood after this turn */
  stateAfter: GameState;
  createdAt: number;
};

/**
 * The turn being read, or null to follow the current turn, so a new turn
 * always comes into view. A turn at or past the current turn follows it too.
 */
export type ViewedTurn = number | null;

/** Applies the rule that a viewed turn at or past the current turn follows the current turn */
export const toViewedTurn = (
  turnNumber: ViewedTurn,
  currentTurn: number,
): ViewedTurn =>
  turnNumber !== null && turnNumber >= 1 && turnNumber < currentTurn
    ? turnNumber
    : null;

export type GameSummary = {
  id: string;
  worldId: string | null;
  title: string;
  playerName: string;
  status: GameStatus;
  turnCount: number;
  viewedTurn: ViewedTurn;
  /** Whether a turn is being written for the playthrough right now */
  writingTurn: boolean;
  createdAt: number;
  updatedAt: number;
};

export type GameDetail = GameSummary & {
  /** The playthrough as it stood before turn 1 */
  initialState: GameState;
  /** The playthrough as it stands after the current turn */
  state: GameState;
  turns: TurnRecord[];
  /** Why the last attempt to write the opening turn failed, until the next attempt */
  openingTurnError: string | null;
};

export type WorldSummary = {
  id: string;
  title: string;
  description: string;
  version: number;
  createdAt: number;
  updatedAt: number;
};

export type WorldDetail = WorldSummary & { data: World };

export type Settings = {
  baseUrl: string;
  /** Model used for storytelling */
  model: string;
  /** Optional smaller model for summaries, so long games stay fast */
  utilityModel: string;
  temperature: number;
  /** How many recent turns are sent verbatim */
  contextTurns: number;
  /** Summarize every N turns once the context window is full */
  summaryInterval: number;
};

export const DEFAULT_SETTINGS: Settings = {
  baseUrl: "http://localhost:1235/v1",
  model: "",
  utilityModel: "",
  temperature: 0.8,
  contextTurns: 6,
  summaryInterval: 6,
};

/** Partial output streamed to the renderer while a turn is being generated */
export type TurnProgress = {
  gameId: string;
  evaluation?: string;
  whereWhen?: string;
  outcome?: string;
  /** The narration is done, and the turn is being wrapped up */
  finishing?: boolean;
};
