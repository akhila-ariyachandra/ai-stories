import { type Api, CHANNELS } from "@shared/api";
import type { TurnProgress } from "@shared/game";
import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";

const invoke =
  <T>(channel: string) =>
  (...args: unknown[]) =>
    ipcRenderer.invoke(channel, ...args) as Promise<T>;

const api: Api = {
  worlds: {
    list: invoke(CHANNELS.worldsList),
    get: invoke(CHANNELS.worldsGet),
    create: invoke(CHANNELS.worldsCreate),
    update: invoke(CHANNELS.worldsUpdate),
    remove: invoke(CHANNELS.worldsRemove),
    generate: invoke(CHANNELS.worldsGenerate),
    exportJson: invoke(CHANNELS.worldsExport),
    importJson: invoke(CHANNELS.worldsImport),
  },
  games: {
    list: invoke(CHANNELS.gamesList),
    get: invoke(CHANNELS.gamesGet),
    start: invoke(CHANNELS.gamesStart),
    remove: invoke(CHANNELS.gamesRemove),
    turn: invoke(CHANNELS.gamesTurn),
    beginStory: invoke(CHANNELS.gamesBeginStory),
    loadFromTurn: invoke(CHANNELS.gamesLoadFromTurn),
    setViewedTurn: invoke(CHANNELS.gamesSetViewedTurn),
    setTracked: invoke(CHANNELS.gamesSetTracked),
    onProgress: (callback) => {
      const listener = (_: IpcRendererEvent, progress: TurnProgress) => {
        callback(progress);
      };

      ipcRenderer.on(CHANNELS.gamesProgress, listener);

      return () => {
        ipcRenderer.removeListener(CHANNELS.gamesProgress, listener);
      };
    },
  },
  settings: {
    get: invoke(CHANNELS.settingsGet),
    update: invoke(CHANNELS.settingsUpdate),
    listModels: invoke(CHANNELS.settingsListModels),
  },
};

contextBridge.exposeInMainWorld("api", api);
