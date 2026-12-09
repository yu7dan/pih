/// <reference types="vite/client" />

export type DesktopTheme = "dark" | "light";

export type DesktopShortcutAction =
  | "command-palette"
  | "new-session"
  | "toggle-sidebar"
  | "abort-stream"
  | "toggle-theme";

export interface PiDesktopDaemonConfig {
  host: string;
  port: number;
  httpBaseUrl: string;
  healthUrl: string;
  wsUrl: string;
}

export interface PiDesktopDaemonEnsureResult {
  healthy: boolean;
  managedByUs: boolean;
  pid?: number;
  error?: string;
}

export interface PiDesktopWindowBridge {
  readonly platform: string;
  readonly versions: {
    readonly electron: string;
    readonly node: string;
    readonly chrome: string;
  };
  getDaemonConfig(): Promise<PiDesktopDaemonConfig>;
  ensureDaemonRunning?(): Promise<PiDesktopDaemonEnsureResult>;
  getWindowPlatform(): Promise<{
    platform: string;
    shouldUseDarkColors: boolean;
  }>;
  pickDirectory(): Promise<string | null>;
  setWindowTheme(theme: DesktopTheme): Promise<void>;
  openExternal(url: string): Promise<boolean>;
  onShortcut(callback: (action: DesktopShortcutAction) => void): () => void;
}

declare global {
  interface Window {
    piDesktop?: PiDesktopWindowBridge;
  }
}
