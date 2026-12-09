import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";

export type DesktopTheme = "dark" | "light";
export type DesktopEditor = "cursor" | "vscode" | "zed" | "finder" | "terminal";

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

export interface DaemonEnsureResult {
  healthy: boolean;
  managedByUs: boolean;
  pid?: number;
  error?: string;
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

export interface PiDesktopBridge {
  readonly platform: NodeJS.Platform;
  readonly versions: {
    readonly electron: string;
    readonly node: string;
    readonly chrome: string;
  };
  getDaemonConfig(): Promise<DaemonConnectionConfig>;
  ensureDaemonRunning(): Promise<DaemonEnsureResult>;
  restartDaemon(): Promise<DaemonRestartResult>;
  getWindowPlatform(): Promise<{
    platform: NodeJS.Platform;
    shouldUseDarkColors: boolean;
  }>;
  pickDirectory(): Promise<string | null>;
  setWindowTheme(theme: DesktopTheme): Promise<void>;
  openExternal(url: string): Promise<boolean>;
  openInEditor(targetPath: string, editor: DesktopEditor): Promise<OpenInEditorResult>;
  revealInFinder(targetPath: string): Promise<boolean>;
  exportMarkdownFile(defaultFilename: string, content: string): Promise<ExportMarkdownResult>;
  onShortcut(callback: (action: DesktopShortcutAction) => void): () => void;
  onNewSession(callback: () => void): () => void;
  onToggleSidebar(callback: () => void): () => void;
  onCommandPalette(callback: () => void): () => void;
  onOpenSettings(callback: () => void): () => void;
  onToggleInspector(callback: () => void): () => void;
}

const VALID_SHORTCUTS = new Set<DesktopShortcutAction>([
  "command-palette",
  "new-session",
  "toggle-sidebar",
  "toggle-inspector",
  "open-settings",
  "abort-stream",
  "toggle-theme",
]);

function subscribeShortcutAction(
  targetAction: DesktopShortcutAction,
  callback: () => void,
): () => void {
  const listener = (_event: IpcRendererEvent, action: unknown) => {
    if (action === targetAction) {
      callback();
    }
  };
  ipcRenderer.on("desktop:shortcut", listener);
  return () => {
    ipcRenderer.removeListener("desktop:shortcut", listener);
  };
}

const bridge: PiDesktopBridge = {
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome,
  },
  getDaemonConfig: () => ipcRenderer.invoke("daemon:get-config"),
  ensureDaemonRunning: () => ipcRenderer.invoke("daemon:ensure-running"),
  restartDaemon: () => ipcRenderer.invoke("daemon:restart"),
  getWindowPlatform: () => ipcRenderer.invoke("window:get-platform"),
  pickDirectory: () => ipcRenderer.invoke("dialog:pick-directory"),
  setWindowTheme: (theme) => ipcRenderer.invoke("window:set-theme", theme),
  openExternal: (url) => ipcRenderer.invoke("shell:open-external", url),
  openInEditor: (targetPath, editor) =>
    ipcRenderer.invoke("shell:open-in-editor", targetPath, editor),
  revealInFinder: (targetPath) => ipcRenderer.invoke("shell:reveal-in-finder", targetPath),
  exportMarkdownFile: (defaultFilename, content) =>
    ipcRenderer.invoke("dialog:export-markdown", defaultFilename, content),
  onShortcut: (callback) => {
    const listener = (_event: IpcRendererEvent, action: unknown) => {
      if (typeof action === "string" && VALID_SHORTCUTS.has(action as DesktopShortcutAction)) {
        callback(action as DesktopShortcutAction);
      }
    };
    ipcRenderer.on("desktop:shortcut", listener);
    return () => {
      ipcRenderer.removeListener("desktop:shortcut", listener);
    };
  },
  onNewSession: (callback) => subscribeShortcutAction("new-session", callback),
  onToggleSidebar: (callback) => subscribeShortcutAction("toggle-sidebar", callback),
  onCommandPalette: (callback) => subscribeShortcutAction("command-palette", callback),
  onOpenSettings: (callback) => subscribeShortcutAction("open-settings", callback),
  onToggleInspector: (callback) => subscribeShortcutAction("toggle-inspector", callback),
};

contextBridge.exposeInMainWorld("piDesktop", bridge);
