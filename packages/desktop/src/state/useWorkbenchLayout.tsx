import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import { DesktopSettingsContext } from "./SettingsProvider.js";
import {
  matchWorkbenchShortcut,
  persistWorkbenchLayout,
  readPersistedWorkbenchLayout,
  workbenchLayoutReducer,
  type InspectorTab,
  type SettingsSection,
  type WorkbenchShortcutId,
} from "./ui-layout.js";
import { PiDesktopContext } from "./usePiDesktop.js";

export interface WorkbenchLayoutContextValue {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  inspectorOpen: boolean;
  setInspectorOpen: (open: boolean) => void;
  toggleInspector: () => void;
  inspectorTab: InspectorTab;
  setInspectorTab: (tab: InspectorTab) => void;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  toggleSettings: () => void;
  openSettings: (section?: SettingsSection) => void;
  settingsSection: SettingsSection;
  setSettingsSection: (section: SettingsSection) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  toggleCommandPalette: () => void;
  inspectTurnNumber: number | null;
  openTurnDiff: (turnNumber: number) => void;
  clearInspectTurn: () => void;
  previewFilePath: string | null;
  openFilePreview: (relativePath: string) => void;
  clearFilePreview: () => void;
}

export const WorkbenchLayoutContext = createContext<WorkbenchLayoutContextValue | null>(null);

export interface WorkbenchLayoutProviderProps {
  children: ReactNode;
}

const SHORTCUT_DEDUP_WINDOW_MS = 80;

export function WorkbenchLayoutProvider({ children }: WorkbenchLayoutProviderProps) {
  const [state, dispatch] = useReducer(
    workbenchLayoutReducer,
    undefined,
    readPersistedWorkbenchLayout,
  );
  const piCtx = useContext(PiDesktopContext);
  const settingsCtx = useContext(DesktopSettingsContext);

  const piCtxRef = useRef(piCtx);
  piCtxRef.current = piCtx;
  const settingsCtxRef = useRef(settingsCtx);
  settingsCtxRef.current = settingsCtx;

  const lastNativeRef = useRef<{ action: WorkbenchShortcutId; at: number } | null>(null);

  // Persist sidebar & inspector layout preferences
  useEffect(() => {
    persistWorkbenchLayout(state);
  }, [state.inspectorOpen, state.inspectorTab, state.sidebarOpen]);

  const setSidebarOpen = useCallback((open: boolean) => {
    dispatch({ type: "SET_SIDEBAR_OPEN", open });
  }, []);

  const toggleSidebar = useCallback(() => {
    dispatch({ type: "TOGGLE_SIDEBAR" });
  }, []);

  const setInspectorOpen = useCallback((open: boolean) => {
    dispatch({ type: "SET_INSPECTOR_OPEN", open });
  }, []);

  const toggleInspector = useCallback(() => {
    dispatch({ type: "TOGGLE_INSPECTOR" });
  }, []);

  const setInspectorTab = useCallback((tab: InspectorTab) => {
    dispatch({ type: "SET_INSPECTOR_TAB", tab });
  }, []);

  const setSettingsOpen = useCallback((open: boolean) => {
    dispatch({ type: "SET_SETTINGS_OPEN", open });
  }, []);

  const toggleSettings = useCallback(() => {
    dispatch({ type: "TOGGLE_SETTINGS" });
  }, []);

  const openSettings = useCallback((section?: SettingsSection) => {
    dispatch({ type: "OPEN_SETTINGS", section });
  }, []);

  const setSettingsSection = useCallback((section: SettingsSection) => {
    dispatch({ type: "SET_SETTINGS_SECTION", section });
  }, []);

  const setCommandPaletteOpen = useCallback((open: boolean) => {
    dispatch({ type: "SET_COMMAND_PALETTE_OPEN", open });
  }, []);

  const toggleCommandPalette = useCallback(() => {
    dispatch({ type: "TOGGLE_COMMAND_PALETTE" });
  }, []);

  const openTurnDiff = useCallback((turnNumber: number) => {
    dispatch({ type: "OPEN_TURN_DIFF", turnNumber });
  }, []);

  const clearInspectTurn = useCallback(() => {
    dispatch({ type: "CLEAR_INSPECT_TURN" });
  }, []);

  const openFilePreview = useCallback((relativePath: string) => {
    dispatch({ type: "OPEN_FILE_PREVIEW", relativePath });
  }, []);

  const clearFilePreview = useCallback(() => {
    dispatch({ type: "CLEAR_FILE_PREVIEW" });
  }, []);

  const executeShortcut = useCallback((action: WorkbenchShortcutId) => {
    switch (action) {
      case "toggle-sidebar":
        dispatch({ type: "TOGGLE_SIDEBAR" });
        break;
      case "toggle-inspector":
        dispatch({ type: "TOGGLE_INSPECTOR" });
        break;
      case "open-settings":
        dispatch({ type: "TOGGLE_SETTINGS" });
        break;
      case "command-palette":
        dispatch({ type: "TOGGLE_COMMAND_PALETTE" });
        break;
      case "new-session": {
        const ctx = piCtxRef.current;
        if (!ctx) break;
        const fallbackCwd = ctx.activeSession?.cwd || ctx.projects[0]?.cwd;
        if (fallbackCwd) {
          void ctx.startNewSession(fallbackCwd);
        } else {
          void ctx.openFolderAndStartSession();
        }
        break;
      }
      case "abort-stream":
        void piCtxRef.current?.abortRun();
        break;
      case "toggle-theme": {
        const sCtx = settingsCtxRef.current;
        if (sCtx) {
          const nextTheme = sCtx.effectiveTheme === "dark" ? "light" : "dark";
          void sCtx.updateSettings({ theme: nextTheme });
        } else {
          piCtxRef.current?.toggleTheme();
        }
        break;
      }
    }
  }, []);

  // Wire Electron native shortcut listeners + browser/renderer keyboard fallbacks
  useEffect(() => {
    const bridge = typeof window !== "undefined" ? window.piDesktop : undefined;
    const unsubs: Array<() => void> = [];

    const dispatchNative = (action: WorkbenchShortcutId) => {
      lastNativeRef.current = { action, at: Date.now() };
      executeShortcut(action);
    };

    if (bridge?.onToggleSidebar) {
      unsubs.push(bridge.onToggleSidebar(() => dispatchNative("toggle-sidebar")));
    }
    if (bridge?.onToggleInspector) {
      unsubs.push(bridge.onToggleInspector(() => dispatchNative("toggle-inspector")));
    }
    if (bridge?.onOpenSettings) {
      unsubs.push(bridge.onOpenSettings(() => dispatchNative("open-settings")));
    }
    if (bridge?.onCommandPalette) {
      unsubs.push(bridge.onCommandPalette(() => dispatchNative("command-palette")));
    }
    if (bridge?.onNewSession) {
      unsubs.push(bridge.onNewSession(() => dispatchNative("new-session")));
    }
    if (bridge?.onShortcut) {
      unsubs.push(
        bridge.onShortcut((action) => {
          // Only handle shortcuts without dedicated named listeners to avoid double-firing
          if (action === "abort-stream" || action === "toggle-theme") {
            dispatchNative(action);
          }
        }),
      );
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const matched = matchWorkbenchShortcut(event);
      if (!matched) return;

      const lastNative = lastNativeRef.current;
      if (
        lastNative &&
        lastNative.action === matched &&
        Date.now() - lastNative.at < SHORTCUT_DEDUP_WINDOW_MS
      ) {
        return;
      }

      event.preventDefault();
      executeShortcut(matched);
    };

    if (typeof window !== "undefined") {
      window.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      for (const unsub of unsubs) {
        unsub();
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("keydown", handleKeyDown);
      }
    };
  }, [executeShortcut]);

  const value = useMemo<WorkbenchLayoutContextValue>(
    () => ({
      sidebarOpen: state.sidebarOpen,
      setSidebarOpen,
      toggleSidebar,
      inspectorOpen: state.inspectorOpen,
      setInspectorOpen,
      toggleInspector,
      inspectorTab: state.inspectorTab,
      setInspectorTab,
      settingsOpen: state.settingsOpen,
      setSettingsOpen,
      toggleSettings,
      openSettings,
      settingsSection: state.settingsSection,
      setSettingsSection,
      commandPaletteOpen: state.commandPaletteOpen,
      setCommandPaletteOpen,
      toggleCommandPalette,
      inspectTurnNumber: state.inspectTurnNumber,
      openTurnDiff,
      clearInspectTurn,
      previewFilePath: state.previewFilePath,
      openFilePreview,
      clearFilePreview,
    }),
    [
      clearFilePreview,
      clearInspectTurn,
      openFilePreview,
      openSettings,
      openTurnDiff,
      setCommandPaletteOpen,
      setInspectorOpen,
      setInspectorTab,
      setSettingsOpen,
      setSettingsSection,
      setSidebarOpen,
      state,
      toggleCommandPalette,
      toggleInspector,
      toggleSettings,
      toggleSidebar,
    ],
  );

  return (
    <WorkbenchLayoutContext.Provider value={value}>
      {children}
    </WorkbenchLayoutContext.Provider>
  );
}

export function useWorkbenchLayout(): WorkbenchLayoutContextValue {
  const ctx = useContext(WorkbenchLayoutContext);
  if (!ctx) {
    throw new Error("useWorkbenchLayout must be used inside a <WorkbenchLayoutProvider>");
  }
  return ctx;
}
