/// <reference types="vite/client" />

export interface PiDesktopDaemonConfig {
  host: string;
  port: number;
  httpBaseUrl: string;
  healthUrl: string;
  wsUrl: string;
}

export interface PiDesktopWindowBridge {
  readonly platform: string;
  readonly versions: {
    readonly electron: string;
    readonly node: string;
    readonly chrome: string;
  };
  getDaemonConfig(): Promise<PiDesktopDaemonConfig>;
  getWindowPlatform(): Promise<{
    platform: string;
    shouldUseDarkColors: boolean;
  }>;
}

declare global {
  interface Window {
    piDesktop?: PiDesktopWindowBridge;
  }
}
