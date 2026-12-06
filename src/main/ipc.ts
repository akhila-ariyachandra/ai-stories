import { CHANNELS, type StartGameInput, type TurnInput } from "@shared/api";
import type { Settings, TurnProgress, ViewedTurn } from "@shared/game";
import type { World } from "@shared/world";
import { ipcMain, type WebContents } from "electron";
import {
  beginStory,
  getGame,
  listGames,
  loadFromTurn,
  removeGame,
  setTracked,
  setViewedTurn,
  startGame,
  takeTurn,
} from "./games";
import { listModels } from "./llm";
import { getSettings, updateSettings } from "./settings";
import {
  createWorld,
  exportWorld,
  generateWorld,
  getWorld,
  importWorld,
  listWorlds,
  removeWorld,
  updateWorld,
} from "./worlds";

/** Streams a turn's progress to the window that asked for it, while it's open */
const sendProgress = (sender: WebContents) => (progress: TurnProgress) => {
  if (!sender.isDestroyed()) {
    sender.send(CHANNELS.gamesProgress, progress);
  }
};

export const registerIpc = (): void => {
  ipcMain.handle(CHANNELS.worldsList, () => listWorlds());
  ipcMain.handle(CHANNELS.worldsGet, (_, id: string) => getWorld(id));
  ipcMain.handle(CHANNELS.worldsCreate, (_, data: World) => createWorld(data));
  ipcMain.handle(CHANNELS.worldsUpdate, (_, id: string, data: World) =>
    updateWorld(id, data),
  );
  ipcMain.handle(CHANNELS.worldsRemove, (_, id: string) => {
    removeWorld(id);
  });
  ipcMain.handle(CHANNELS.worldsGenerate, (_, prompt: string) =>
    generateWorld(prompt),
  );
  ipcMain.handle(CHANNELS.worldsExport, (_, id: string) => exportWorld(id));
  ipcMain.handle(CHANNELS.worldsImport, () => importWorld());

  ipcMain.handle(CHANNELS.gamesList, () => listGames());
  ipcMain.handle(CHANNELS.gamesGet, (_, id: string) => getGame(id));
  ipcMain.handle(CHANNELS.gamesStart, (event, input: StartGameInput) =>
    startGame(input, sendProgress(event.sender)),
  );
  ipcMain.handle(CHANNELS.gamesRemove, (_, id: string) => {
    removeGame(id);
  });
  ipcMain.handle(CHANNELS.gamesTurn, (event, input: TurnInput) =>
    takeTurn(input, sendProgress(event.sender)),
  );
  ipcMain.handle(CHANNELS.gamesBeginStory, (event, gameId: string) =>
    beginStory(gameId, sendProgress(event.sender)),
  );
  ipcMain.handle(
    CHANNELS.gamesLoadFromTurn,
    (_, gameId: string, turnNumber: number) => loadFromTurn(gameId, turnNumber),
  );
  ipcMain.handle(
    CHANNELS.gamesSetViewedTurn,
    (_, gameId: string, turnNumber: ViewedTurn) =>
      setViewedTurn(gameId, turnNumber),
  );
  ipcMain.handle(
    CHANNELS.gamesSetTracked,
    (_, gameId: string, itemId: string, value: string) =>
      setTracked(gameId, itemId, value),
  );

  ipcMain.handle(CHANNELS.settingsGet, () => getSettings());
  ipcMain.handle(CHANNELS.settingsUpdate, (_, settings: Settings) =>
    updateSettings(settings),
  );
  ipcMain.handle(CHANNELS.settingsListModels, (_, baseUrl: string) =>
    listModels(baseUrl),
  );
};
