import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeTheme,
  shell,
  type BrowserWindowConstructorOptions,
  type MenuItemConstructorOptions,
} from "electron";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DAEMON_HEALTH_PATH,
  DAEMON_WS_PATH,
  DEFAULT_DAEMON_HOST,
  DEFAULT_DAEMON_PORT,
} from "@pi-desktop/shared";
import { DaemonSupervisor } from "./daemon-supervisor.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const isMac = process.platform === "darwin";

export type DesktopTheme = "dark" | "light";

export type DesktopShortcutAction =
  | "command-palette"
  | "new-session"
  | "toggle-sidebar"
  | "abort-stream"
  | "toggle-theme";

export interface DaemonConnectionConfig {
  host: string;
  port: number;
  httpBaseUrl: string;
  healthUrl: string;
  wsUrl: string;
}

const SURFACE_0_DARK = "#111110";
const SURFACE_0_LIGHT = "#EDEAE3";

let currentTheme: DesktopTheme = nativeTheme.shouldUseDarkColors ? "dark" : "light";
let mainWindow: BrowserWindow | null = null;
let isQuitting = false;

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

const daemonConfig = resolveDaemonConfig();
const daemonSupervisor = new DaemonSupervisor({
  host: daemonConfig.host,
  port: daemonConfig.port,
  healthUrl: daemonConfig.healthUrl,
});

function getWindowBackgroundColor(theme: DesktopTheme = currentTheme): string {
  return theme === "dark" ? SURFACE_0_DARK : SURFACE_0_LIGHT;
}

function dispatchShortcut(action: DesktopShortcutAction): void {
  const target = BrowserWindow.getFocusedWindow() ?? mainWindow ?? BrowserWindow.getAllWindows()[0];
  if (target && !target.isDestroyed()) {
    target.webContents.send("desktop:shortcut", action);
  }
}

function buildApplicationMenu(): Menu {
  const template: MenuItemConstructorOptions[] = [];

  if (isMac) {
    template.push({
      label: app.name,
      submenu: [
        { role: "about" },
        { type: "separator" },
        { role: "services" },
        { type: "separator" },
        { role: "hide" },
        { role: "hideOthers" },
        { role: "unhide" },
        { type: "separator" },
        { role: "quit" },
      ],
    });
  }

  template.push(
    {
      label: "Session",
      submenu: [
        {
          label: "New Session",
          accelerator: "CmdOrCtrl+N",
          click: () => dispatchShortcut("new-session"),
        },
        {
          label: "Command Palette…",
          accelerator: "CmdOrCtrl+K",
          click: () => dispatchShortcut("command-palette"),
        },
        { type: "separator" },
        {
          label: "Abort Active Run",
          accelerator: "CmdOrCtrl+.",
          click: () => dispatchShortcut("abort-stream"),
        },
        { type: "separator" },
        isMac ? { role: "close" } : { role: "quit" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: "View",
      submenu: [
        {
          label: "Toggle Folio Rail",
          accelerator: "CmdOrCtrl+B",
          click: () => dispatchShortcut("toggle-sidebar"),
        },
        {
          label: "Toggle Dark / Light Theme",
          accelerator: "CmdOrCtrl+Shift+L",
          click: () => dispatchShortcut("toggle-theme"),
        },
        { type: "separator" },
        { role: "reload" },
        { role: "forceReload" },
        { role: "toggleDevTools" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    {
      label: "Window",
      submenu: [
        { role: "minimize" },
        { role: "zoom" },
        ...(isMac
          ? [{ type: "separator" as const }, { role: "front" as const }]
          : [{ role: "close" as const }]),
      ],
    },
  );

  return Menu.buildFromTemplate(template);
}

function createMainWindow(): BrowserWindow {
  const options: BrowserWindowConstructorOptions = {
    width: 1380,
    height: 880,
    minWidth: 940,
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
    options.trafficLightPosition = { x: 16, y: 13 };
    options.vibrancy = "under-window";
    options.visualEffectState = "active";
  }

  const win = new BrowserWindow(options);
  mainWindow = win;

  win.once("ready-to-show", () => {
    win.show();
  });

  win.on("closed", () => {
    if (mainWindow === win) {
      mainWindow = null;
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: "deny" };
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void win.loadURL(devServerUrl);
  } else {
    void win.loadFile(join(__dirname, "..", "dist", "index.html"));
  }

  return win;
}

function isAllowedExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:";
  } catch {
    return false;
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle("daemon:get-config", () => daemonConfig);
  ipcMain.handle("daemon:ensure-running", () => daemonSupervisor.ensureRunning());

  ipcMain.handle("window:get-platform", () => ({
    platform: process.platform,
    shouldUseDarkColors: nativeTheme.shouldUseDarkColors,
  }));

  ipcMain.handle("window:set-theme", (_event, theme: unknown) => {
    if (theme !== "dark" && theme !== "light") {
      return;
    }
    currentTheme = theme;
    nativeTheme.themeSource = theme;
    const bg = getWindowBackgroundColor(theme);
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) {
        win.setBackgroundColor(bg);
      }
    }
  });

  ipcMain.handle("dialog:pick-directory", async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? mainWindow;
    const dialogOptions: Electron.OpenDialogOptions = {
      title: "Open Project Directory",
      buttonLabel: "Open Folder",
      properties: ["openDirectory", "createDirectory"],
    };
    const result = win
      ? await dialog.showOpenDialog(win, dialogOptions)
      : await dialog.showOpenDialog(dialogOptions);
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    return result.filePaths[0] ?? null;
  });

  ipcMain.handle("shell:open-external", async (_event, url: unknown) => {
    if (typeof url !== "string" || !isAllowedExternalUrl(url)) {
      return false;
    }
    await shell.openExternal(url);
    return true;
  });
}

void app.whenReady().then(async () => {
  registerIpcHandlers();
  Menu.setApplicationMenu(buildApplicationMenu());

  // Auto-start local daemon if not already running externally
  const daemonStatus = await daemonSupervisor.ensureRunning();
  if (!daemonStatus.healthy && daemonStatus.error) {
    console.warn(`[pi-desktop] Daemon auto-start warning: ${daemonStatus.error}`);
  }

  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("before-quit", (event) => {
  if (!daemonSupervisor.isManagedByUs() || isQuitting) {
    return;
  }
  event.preventDefault();
  isQuitting = true;
  void daemonSupervisor.stop().finally(() => {
    app.quit();
  });
});

app.on("window-all-closed", () => {
  if (!isMac) {
    app.quit();
  }
});
