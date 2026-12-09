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
import { execFile } from "node:child_process";
import { stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import {
  DAEMON_HEALTH_PATH,
  DAEMON_WS_PATH,
  DEFAULT_DAEMON_HOST,
  DEFAULT_DAEMON_PORT,
  type DesktopEditor,
} from "@pi-desktop/shared";
import { DaemonSupervisor } from "./daemon-supervisor.js";

const execFileAsync = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const isMac = process.platform === "darwin";

export type DesktopTheme = "dark" | "light";
export type DesktopThemeInput = DesktopTheme | "system";

export type DesktopShortcutAction =
  | "command-palette"
  | "new-session"
  | "toggle-sidebar"
  | "toggle-inspector"
  | "open-settings"
  | "abort-stream"
  | "toggle-theme";

export interface DaemonConnectionConfig {
  host: string;
  port: number;
  httpBaseUrl: string;
  healthUrl: string;
  wsUrl: string;
}

export interface DaemonRestartResult extends DaemonConnectionConfig {
  healthy: boolean;
  managedByUs: boolean;
  pid?: number;
  error?: string;
}

export interface OpenInEditorResult {
  ok: boolean;
  error?: string;
}

export interface ExportMarkdownResult {
  saved: boolean;
  filePath?: string;
  canceled?: boolean;
  error?: string;
}

const VALID_EDITORS: ReadonlySet<DesktopEditor> = new Set([
  "cursor",
  "vscode",
  "zed",
  "finder",
  "terminal",
]);

const SURFACE_0_DARK = "#0a0a0a";
const SURFACE_0_LIGHT = "#f5f5f5";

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
        {
          label: "Settings…",
          accelerator: "CmdOrCtrl+,",
          click: () => dispatchShortcut("open-settings"),
        },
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
        ...(!isMac
          ? [
              { type: "separator" as const },
              {
                label: "Settings…",
                accelerator: "CmdOrCtrl+,",
                click: () => dispatchShortcut("open-settings"),
              },
            ]
          : []),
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
          label: "Toggle Sidebar",
          accelerator: "CmdOrCtrl+B",
          click: () => dispatchShortcut("toggle-sidebar"),
        },
        {
          label: "Toggle Inspector",
          accelerator: "CmdOrCtrl+I",
          click: () => dispatchShortcut("toggle-inspector"),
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

function isValidTargetPath(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && !value.includes("\0");
}

async function openTargetInEditor(
  targetPath: string,
  editor: DesktopEditor,
): Promise<OpenInEditorResult> {
  const resolvedPath = resolve(targetPath);

  try {
    if (editor === "finder") {
      let isDir = false;
      try {
        const s = await stat(resolvedPath);
        isDir = s.isDirectory();
      } catch {
        isDir = false;
      }
      if (isDir) {
        const errMsg = await shell.openPath(resolvedPath);
        return errMsg ? { ok: false, error: errMsg } : { ok: true };
      }
      shell.showItemInFolder(resolvedPath);
      return { ok: true };
    }

    if (isMac) {
      const appMap: Record<Exclude<DesktopEditor, "finder">, string> = {
        cursor: "Cursor",
        vscode: "Visual Studio Code",
        zed: "Zed",
        terminal: "Terminal",
      };
      await execFileAsync("open", ["-a", appMap[editor], resolvedPath], {
        timeout: 8000,
      });
      return { ok: true };
    }

    const cliMap: Partial<Record<DesktopEditor, string>> = {
      cursor: "cursor",
      vscode: "code",
      zed: "zed",
    };
    const cliBin = cliMap[editor];
    if (cliBin) {
      await execFileAsync(cliBin, [resolvedPath], { timeout: 8000, windowsHide: true });
      return { ok: true };
    }

    const errMsg = await shell.openPath(resolvedPath);
    return errMsg ? { ok: false, error: errMsg } : { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle("daemon:get-config", () => daemonConfig);
  ipcMain.handle("daemon:ensure-running", () => daemonSupervisor.ensureRunning());
  ipcMain.handle("daemon:restart", async (): Promise<DaemonRestartResult> => {
    const status = await daemonSupervisor.restart();
    const freshConfig = resolveDaemonConfig();
    return {
      ...freshConfig,
      healthy: status.healthy,
      managedByUs: status.managedByUs,
      pid: status.pid,
      error: status.error,
    };
  });

  ipcMain.handle("window:get-platform", () => ({
    platform: process.platform,
    shouldUseDarkColors: nativeTheme.shouldUseDarkColors,
  }));

  ipcMain.handle("window:set-theme", (_event, theme: unknown) => {
    if (theme !== "dark" && theme !== "light" && theme !== "system") {
      return;
    }
    nativeTheme.themeSource = theme;
    const effective: DesktopTheme =
      theme === "system" ? (nativeTheme.shouldUseDarkColors ? "dark" : "light") : theme;
    currentTheme = effective;
    const bg = getWindowBackgroundColor(effective);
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

  ipcMain.handle(
    "dialog:export-markdown",
    async (event, defaultFilename: unknown, content: unknown): Promise<ExportMarkdownResult> => {
      if (typeof defaultFilename !== "string" || typeof content !== "string") {
        return { saved: false, error: "Invalid export parameters" };
      }
      const win = BrowserWindow.fromWebContents(event.sender) ?? mainWindow;
      const safeDefaultName = basename(defaultFilename.trim()) || "session.md";
      const saveOptions: Electron.SaveDialogOptions = {
        title: "Export Session as Markdown",
        defaultPath: safeDefaultName.endsWith(".md") ? safeDefaultName : `${safeDefaultName}.md`,
        filters: [{ name: "Markdown", extensions: ["md", "markdown"] }],
      };
      const result = win
        ? await dialog.showSaveDialog(win, saveOptions)
        : await dialog.showSaveDialog(saveOptions);
      if (result.canceled || !result.filePath) {
        return { saved: false, canceled: true };
      }
      try {
        await writeFile(result.filePath, content, "utf8");
        return { saved: true, filePath: result.filePath };
      } catch (err) {
        return {
          saved: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    },
  );

  ipcMain.handle(
    "shell:open-in-editor",
    async (_event, targetPath: unknown, editor: unknown): Promise<OpenInEditorResult> => {
      if (!isValidTargetPath(targetPath)) {
        return { ok: false, error: "Invalid target path" };
      }
      if (typeof editor !== "string" || !VALID_EDITORS.has(editor as DesktopEditor)) {
        return { ok: false, error: `Unsupported editor: ${String(editor)}` };
      }
      return openTargetInEditor(targetPath, editor as DesktopEditor);
    },
  );

  ipcMain.handle("shell:reveal-in-finder", (_event, targetPath: unknown): boolean => {
    if (!isValidTargetPath(targetPath)) {
      return false;
    }
    shell.showItemInFolder(resolve(targetPath));
    return true;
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
