/// <reference types="vite/client" />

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

export interface PiDesktopDaemonRestartResult extends PiDesktopDaemonConfig {
  healthy: boolean;
  managedByUs: boolean;
  pid?: number;
  error?: string;
}

export interface PiDesktopOpenInEditorResult {
  ok: boolean;
  error?: string;
}

export interface PiDesktopExportMarkdownResult {
  saved: boolean;
  filePath?: string;
  canceled?: boolean;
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
  restartDaemon?(): Promise<PiDesktopDaemonRestartResult>;
  getWindowPlatform(): Promise<{
    platform: string;
    shouldUseDarkColors: boolean;
  }>;
  pickDirectory(): Promise<string | null>;
  setWindowTheme(theme: DesktopTheme): Promise<void>;
  openExternal(url: string): Promise<boolean>;
  openInEditor?(
    targetPath: string,
    editor: DesktopEditor,
  ): Promise<PiDesktopOpenInEditorResult>;
  revealInFinder?(targetPath: string): Promise<boolean>;
  exportMarkdownFile?(
    defaultFilename: string,
    content: string,
  ): Promise<PiDesktopExportMarkdownResult>;
  onShortcut(callback: (action: DesktopShortcutAction) => void): () => void;
  onNewSession?(callback: () => void): () => void;
  onToggleSidebar?(callback: () => void): () => void;
  onCommandPalette?(callback: () => void): () => void;
  onOpenSettings?(callback: () => void): () => void;
  onToggleInspector?(callback: () => void): () => void;
}

declare global {
  interface Window {
    piDesktop?: PiDesktopWindowBridge;
  }
}
