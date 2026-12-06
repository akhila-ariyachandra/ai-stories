import { app, BrowserWindow, shell } from "electron";
import { join } from "node:path";
import { openDatabase, setDb } from "./db";
import { registerIpc } from "./ipc";

const createWindow = () => {
  const window = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#0c0a09",
    title: "AI Stories",
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      sandbox: true,
    },
  });

  window.once("ready-to-show", () => {
    window.show();
  });

  // Open external links in the default browser instead of a new window
  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);

    return { action: "deny" };
  });

  const devServerUrl = process.env.ELECTRON_RENDERER_URL;

  if (!app.isPackaged && devServerUrl) {
    void window.loadURL(devServerUrl);
  } else {
    void window.loadFile(join(__dirname, "../renderer/index.html"));
  }
};

void app.whenReady().then(() => {
  // Open the database and run migrations before anything else
  setDb(
    openDatabase(
      join(app.getPath("userData"), "ai-stories.sqlite"),
      app.isPackaged
        ? join(process.resourcesPath, "drizzle")
        : join(app.getAppPath(), "drizzle"),
    ),
  );
  registerIpc();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
