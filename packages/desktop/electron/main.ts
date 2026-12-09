import { app, BrowserWindow, ipcMain, nativeTheme, type BrowserWindowConstructorOptions } from "electron";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DAEMON_HEALTH_PATH,
  DAEMON_WS_PATH,
  DEFAULT_DAEMON_HOST,
  DEFAULT_DAEMON_PORT,
} from "@pi-desktop/shared";

const __dirname = dirname(fileURLToPath(import.meta.url));
const isMac = process.platform === "darwin";

export interface DaemonConnectionConfig {
  host: string;
  port: number;
  httpBaseUrl: string;
  healthUrl: string;
  wsUrl: string;
}

function resolveDaemonConfig(): DaemonConnectionConfig {
  const host = process.env.PI_DESKTOP_DAEMON_HOST ?? DEFAULT_DAEMON_HOST;
  const parsedPort = process.env.PI_DESKTOP_DAEMON_PORT
    ? Number.parseInt(process.env.PI_DESKTOP_DAEMON_PORT, 10)
    : DEFAULT_DAEMON_PORT;
  const port = Number.isFinite(parsedPort) ? parsedPort : DEFAULT_DAEMON_PORT;
  const httpBaseUrl = `http://${host}:${port}`;
  return {
    host,
    port,
    httpBaseUrl,
    healthUrl: `${httpBaseUrl}${DAEMON_HEALTH_PATH}`,
    wsUrl: `ws://${host}:${port}${DAEMON_WS_PATH}`,
  };
}

function getWindowBackgroundColor(): string {
  return nativeTheme.shouldUseDarkColors ? "#101114" : "#f7f7f5";
}

function createMainWindow(): BrowserWindow {
  const options: BrowserWindowConstructorOptions = {
    width: 1360,
    height: 880,
    minWidth: 960,
    minHeight: 620,
    show: false,
    backgroundColor: getWindowBackgroundColor(),
    webPreferences: {
      preload: join(__dirname, "preload", "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  };

  if (isMac) {
    options.titleBarStyle = "hiddenInset";
    options.trafficLightPosition = { x: 16, y: 16 };
    options.vibrancy = "under-window";
    options.visualEffectState = "active";
  }

  const win = new BrowserWindow(options);

  win.once("ready-to-show", () => {
    win.show();
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void win.loadURL(devServerUrl);
  } else {
    void win.loadFile(join(__dirname, "..", "dist", "index.html"));
  }

  return win;
}

function registerIpcHandlers(): void {
  ipcMain.handle("daemon:get-config", () => resolveDaemonConfig());
  ipcMain.handle("window:get-platform", () => ({
    platform: process.platform,
    shouldUseDarkColors: nativeTheme.shouldUseDarkColors,
  }));
}

void app.whenReady().then(() => {
  registerIpcHandlers();
  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (!isMac) {
    app.quit();
  }
});
