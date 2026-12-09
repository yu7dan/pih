import { createContext, useContext } from "react";
import type { DaemonClient, DaemonConnectionStatus } from "../lib/daemon-client.js";

export interface DaemonClientBridge {
  client: DaemonClient | null;
  connectionStatus: DaemonConnectionStatus;
  rehydrateSession: (sessionId: string) => Promise<void>;
}

export const DaemonClientContext = createContext<DaemonClientBridge>({
  client: null,
  connectionStatus: "disconnected",
  rehydrateSession: async () => {},
});

export function useDaemonClient(): DaemonClientBridge {
  return useContext(DaemonClientContext);
}
