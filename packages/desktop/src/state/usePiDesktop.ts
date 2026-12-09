import { createContext, useCallback, useContext, useMemo } from "react";
import type { DesktopTheme } from "../env.js";
import { DesktopSettingsContext } from "./SettingsProvider.js";
import type { ActiveSessionViewState, PiDesktopContextValue } from "./types.js";
import { WorkbenchLayoutContext } from "./useWorkbenchLayout.js";

export const PiDesktopContext = createContext<PiDesktopContextValue | null>(null);

export function usePiDesktop(): PiDesktopContextValue {
  const base = useContext(PiDesktopContext);
  if (!base) {
    throw new Error("usePiDesktop must be used inside a <DaemonProvider>");
  }

  const settingsCtx = useContext(DesktopSettingsContext);
  const layoutCtx = useContext(WorkbenchLayoutContext);

  const setTheme = useCallback(
    (next: DesktopTheme) => {
      if (settingsCtx) {
        void settingsCtx.updateSettings({ theme: next });
      } else {
        base.setTheme(next);
      }
    },
    [base, settingsCtx],
  );

  const toggleTheme = useCallback(() => {
    if (settingsCtx) {
      const next: DesktopTheme = settingsCtx.effectiveTheme === "dark" ? "light" : "dark";
      void settingsCtx.updateSettings({ theme: next });
    } else {
      base.toggleTheme();
    }
  }, [base, settingsCtx]);

  return useMemo<PiDesktopContextValue>(() => {
    if (!settingsCtx && !layoutCtx) return base;
    return {
      ...base,
      ...(settingsCtx
        ? {
            theme: settingsCtx.effectiveTheme,
            setTheme,
            toggleTheme,
          }
        : {}),
      ...(layoutCtx
        ? {
            sidebarOpen: layoutCtx.sidebarOpen,
            setSidebarOpen: layoutCtx.setSidebarOpen,
            toggleSidebar: layoutCtx.toggleSidebar,
            commandPaletteOpen: layoutCtx.commandPaletteOpen,
            setCommandPaletteOpen: layoutCtx.setCommandPaletteOpen,
            toggleCommandPalette: layoutCtx.toggleCommandPalette,
          }
        : {}),
    };
  }, [base, layoutCtx, setTheme, settingsCtx, toggleTheme]);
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
