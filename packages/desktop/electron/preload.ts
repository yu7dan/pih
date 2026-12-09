import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";

export type DesktopTheme = "dark" | "light";

export type DesktopShortcutAction =
  | "command-palette"
  | "new-session"
  | "toggle-sidebar"
  | "abort-stream"
  | "toggle-theme";

export interface PiDesktopBridge {
  readonly platform: NodeJS.Platform;
  readonly versions: {
    readonly electron: string;
    readonly node: string;
    readonly chrome: string;
  };
  getDaemonConfig(): Promise<{
    host: string;
    port: number;
    httpBaseUrl: string;
    healthUrl: string;
    wsUrl: string;
  }>;
  ensureDaemonRunning(): Promise<{
    healthy: boolean;
    managedByUs: boolean;
    pid?: number;
    error?: string;
  }>;
  getWindowPlatform(): Promise<{
    platform: NodeJS.Platform;
    shouldUseDarkColors: boolean;
  }>;
  pickDirectory(): Promise<string | null>;
  setWindowTheme(theme: DesktopTheme): Promise<void>;
  openExternal(url: string): Promise<boolean>;
  onShortcut(callback: (action: DesktopShortcutAction) => void): () => void;
}

const VALID_SHORTCUTS = new Set<DesktopShortcutAction>([
  "command-palette",
  "new-session",
  "toggle-sidebar",
  "abort-stream",
  "toggle-theme",
]);

const bridge: PiDesktopBridge = {
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome,
  },
  getDaemonConfig: () => ipcRenderer.invoke("daemon:get-config"),
  ensureDaemonRunning: () => ipcRenderer.invoke("daemon:ensure-running"),
  getWindowPlatform: () => ipcRenderer.invoke("window:get-platform"),
  pickDirectory: () => ipcRenderer.invoke("dialog:pick-directory"),
  setWindowTheme: (theme) => ipcRenderer.invoke("window:set-theme", theme),
  openExternal: (url) => ipcRenderer.invoke("shell:open-external", url),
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
};

contextBridge.exposeInMainWorld("piDesktop", bridge);
