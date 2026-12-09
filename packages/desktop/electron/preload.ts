import { contextBridge, ipcRenderer } from "electron";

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
  getWindowPlatform(): Promise<{
    platform: NodeJS.Platform;
    shouldUseDarkColors: boolean;
  }>;
}

const bridge: PiDesktopBridge = {
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome,
  },
  getDaemonConfig: () => ipcRenderer.invoke("daemon:get-config"),
  getWindowPlatform: () => ipcRenderer.invoke("window:get-platform"),
};

contextBridge.exposeInMainWorld("piDesktop", bridge);
