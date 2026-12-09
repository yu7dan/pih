import { createContext, useContext } from "react";
import type { ActiveSessionViewState, PiDesktopContextValue } from "./types.js";

export const PiDesktopContext = createContext<PiDesktopContextValue | null>(null);

export function usePiDesktop(): PiDesktopContextValue {
  const ctx = useContext(PiDesktopContext);
  if (!ctx) {
    throw new Error("usePiDesktop must be used inside a <DaemonProvider>");
  }
  return ctx;
}

export function useActiveSession(): ActiveSessionViewState | null {
  return usePiDesktop().activeSession;
}

export function useDaemonConnection() {
  const { connectionStatus, daemonInfo, connectionError, wsUrl, reconnectDaemon } =
    usePiDesktop();
  return { connectionStatus, daemonInfo, connectionError, wsUrl, reconnectDaemon };
}

export function useTheme() {
  const { theme, setTheme, toggleTheme } = usePiDesktop();
  return { theme, setTheme, toggleTheme };
}
