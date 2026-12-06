import type {
  GameDetail,
  GameSummary,
  Settings,
  TurnProgress,
  WorldDetail,
  WorldSummary,
} from "./game";
import type { World } from "./world";

export type StartGameInput = {
  worldId: string;
  characterId: string;
  name: string;
  description: string;
};

export type TurnInput = {
  gameId: string;
  action: string;
  /** Storyteller-mode direct instruction for this turn */
  guidance: string;
  /**
   * Load from this turn before taking the turn, for Regenerate turn. Unlike
   * games.loadFromTurn it accepts 0, which deletes every turn.
   */
  loadFromTurn?: number;
};

/** The API exposed to the renderer through the preload script */
export type Api = {
  worlds: {
    list: () => Promise<WorldSummary[]>;
    get: (id: string) => Promise<WorldDetail>;
    create: (data: World) => Promise<WorldDetail>;
    update: (id: string, data: World) => Promise<WorldDetail>;
    remove: (id: string) => Promise<void>;
    generate: (prompt: string) => Promise<WorldDetail>;
    exportJson: (id: string) => Promise<boolean>;
    importJson: () => Promise<WorldDetail | null>;
  };
  games: {
    list: () => Promise<GameSummary[]>;
    get: (id: string) => Promise<GameDetail>;
    start: (input: StartGameInput) => Promise<GameDetail>;
    remove: (id: string) => Promise<void>;
    turn: (input: TurnInput) => Promise<GameDetail>;
    /** Makes an earlier turn the current turn by permanently deleting every turn after it */
    loadFromTurn: (gameId: string, turnNumber: number) => Promise<GameDetail>;
    /** Saves the turn being read, or null to follow the current turn */
    setViewedTurn: (
      gameId: string,
      turnNumber: number | null,
    ) => Promise<GameDetail>;
    setTracked: (
      gameId: string,
      itemId: string,
      value: string,
    ) => Promise<GameDetail>;
    onProgress: (callback: (progress: TurnProgress) => void) => () => void;
  };
  settings: {
    get: () => Promise<Settings>;
    update: (settings: Settings) => Promise<Settings>;
    listModels: (baseUrl: string) => Promise<string[]>;
  };
};

export const CHANNELS = {
  worldsList: "worlds:list",
  worldsGet: "worlds:get",
  worldsCreate: "worlds:create",
  worldsUpdate: "worlds:update",
  worldsRemove: "worlds:remove",
  worldsGenerate: "worlds:generate",
  worldsExport: "worlds:export",
  worldsImport: "worlds:import",
  gamesList: "games:list",
  gamesGet: "games:get",
  gamesStart: "games:start",
  gamesRemove: "games:remove",
  gamesTurn: "games:turn",
  gamesLoadFromTurn: "games:loadFromTurn",
  gamesSetViewedTurn: "games:setViewedTurn",
  gamesSetTracked: "games:setTracked",
  gamesProgress: "games:progress",
  settingsGet: "settings:get",
  settingsUpdate: "settings:update",
  settingsListModels: "settings:listModels",
} as const;
