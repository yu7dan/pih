export type InspectorTab = "changes" | "tree" | "files" | "terminal";

export type SettingsSection =
  | "general"
  | "appearance"
  | "models"
  | "providers"
  | "ecosystem"
  | "shortcuts"
  | "daemon";

export type WorkbenchShortcutId =
  | "toggle-sidebar"
  | "toggle-inspector"
  | "open-settings"
  | "command-palette"
  | "new-session"
  | "abort-stream"
  | "toggle-theme";

export interface WorkbenchLayoutState {
  sidebarOpen: boolean;
  inspectorOpen: boolean;
  inspectorTab: InspectorTab;
  settingsOpen: boolean;
  settingsSection: SettingsSection;
  commandPaletteOpen: boolean;
  inspectTurnNumber: number | null;
  previewFilePath: string | null;
}

export type WorkbenchLayoutAction =
  | { type: "SET_SIDEBAR_OPEN"; open: boolean }
  | { type: "TOGGLE_SIDEBAR" }
  | { type: "SET_INSPECTOR_OPEN"; open: boolean }
  | { type: "TOGGLE_INSPECTOR" }
  | { type: "SET_INSPECTOR_TAB"; tab: InspectorTab }
  | { type: "SET_SETTINGS_OPEN"; open: boolean }
  | { type: "TOGGLE_SETTINGS" }
  | { type: "OPEN_SETTINGS"; section?: SettingsSection }
  | { type: "SET_SETTINGS_SECTION"; section: SettingsSection }
  | { type: "SET_COMMAND_PALETTE_OPEN"; open: boolean }
  | { type: "TOGGLE_COMMAND_PALETTE" }
  | { type: "OPEN_TURN_DIFF"; turnNumber: number }
  | { type: "CLEAR_INSPECT_TURN" }
  | { type: "OPEN_FILE_PREVIEW"; relativePath: string }
  | { type: "CLEAR_FILE_PREVIEW" };

export const SIDEBAR_STORAGE_KEY = "pi-desktop:sidebar-open";
export const INSPECTOR_STORAGE_KEY = "pi-desktop:inspector-open";
export const INSPECTOR_TAB_STORAGE_KEY = "pi-desktop:inspector-tab";

const VALID_INSPECTOR_TABS: ReadonlySet<InspectorTab> = new Set([
  "changes",
  "tree",
  "files",
  "terminal",
]);

export function createInitialWorkbenchLayoutState(
  overrides: Partial<WorkbenchLayoutState> = {},
): WorkbenchLayoutState {
  return {
    sidebarOpen: true,
    inspectorOpen: false,
    inspectorTab: "changes",
    settingsOpen: false,
    settingsSection: "general",
    commandPaletteOpen: false,
    inspectTurnNumber: null,
    previewFilePath: null,
    ...overrides,
  };
}

export function readPersistedWorkbenchLayout(): WorkbenchLayoutState {
  const base = createInitialWorkbenchLayoutState();
  if (typeof window === "undefined") return base;

  try {
    const savedSidebar = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (savedSidebar === "false") base.sidebarOpen = false;
    else if (savedSidebar === "true") base.sidebarOpen = true;

    const savedInspector = window.localStorage.getItem(INSPECTOR_STORAGE_KEY);
    if (savedInspector === "true") base.inspectorOpen = true;
    else if (savedInspector === "false") base.inspectorOpen = false;

    const savedTab = window.localStorage.getItem(INSPECTOR_TAB_STORAGE_KEY);
    if (savedTab && VALID_INSPECTOR_TABS.has(savedTab as InspectorTab)) {
      base.inspectorTab = savedTab as InspectorTab;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }

  return base;
}

export function persistWorkbenchLayout(state: WorkbenchLayoutState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(state.sidebarOpen));
    window.localStorage.setItem(INSPECTOR_STORAGE_KEY, String(state.inspectorOpen));
    window.localStorage.setItem(INSPECTOR_TAB_STORAGE_KEY, state.inspectorTab);
  } catch {
    // Ignore storage access errors
  }
}

export function workbenchLayoutReducer(
  state: WorkbenchLayoutState,
  action: WorkbenchLayoutAction,
): WorkbenchLayoutState {
  switch (action.type) {
    case "SET_SIDEBAR_OPEN":
      return state.sidebarOpen === action.open
        ? state
        : { ...state, sidebarOpen: action.open };

    case "TOGGLE_SIDEBAR":
      return { ...state, sidebarOpen: !state.sidebarOpen };

    case "SET_INSPECTOR_OPEN":
      return state.inspectorOpen === action.open
        ? state
        : { ...state, inspectorOpen: action.open };

    case "TOGGLE_INSPECTOR":
      return { ...state, inspectorOpen: !state.inspectorOpen };

    case "SET_INSPECTOR_TAB":
      return state.inspectorTab === action.tab
        ? state
        : { ...state, inspectorTab: action.tab };

    case "SET_SETTINGS_OPEN":
      return state.settingsOpen === action.open
        ? state
        : {
            ...state,
            settingsOpen: action.open,
            commandPaletteOpen: action.open ? false : state.commandPaletteOpen,
          };

    case "TOGGLE_SETTINGS": {
      const nextOpen = !state.settingsOpen;
      return {
        ...state,
        settingsOpen: nextOpen,
        commandPaletteOpen: nextOpen ? false : state.commandPaletteOpen,
      };
    }

    case "OPEN_SETTINGS":
      return {
        ...state,
        settingsOpen: true,
        settingsSection: action.section ?? state.settingsSection,
        commandPaletteOpen: false,
      };

    case "SET_SETTINGS_SECTION":
      return state.settingsSection === action.section
        ? state
        : { ...state, settingsSection: action.section };

    case "SET_COMMAND_PALETTE_OPEN":
      return state.commandPaletteOpen === action.open
        ? state
        : { ...state, commandPaletteOpen: action.open };

    case "TOGGLE_COMMAND_PALETTE":
      return { ...state, commandPaletteOpen: !state.commandPaletteOpen };

    case "OPEN_TURN_DIFF":
      return {
        ...state,
        inspectorOpen: true,
        inspectorTab: "changes",
        inspectTurnNumber: action.turnNumber,
      };

    case "CLEAR_INSPECT_TURN":
      return state.inspectTurnNumber === null
        ? state
        : { ...state, inspectTurnNumber: null };

    case "OPEN_FILE_PREVIEW":
      return {
        ...state,
        inspectorOpen: true,
        inspectorTab: "files",
        previewFilePath: action.relativePath,
      };

    case "CLEAR_FILE_PREVIEW":
      return state.previewFilePath === null
        ? state
        : { ...state, previewFilePath: null };
  }
}

export interface KeyboardShortcutEventLike {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/**
 * Pure keyboard shortcut recognizer for browser/renderer fallback bindings:
 * - `Cmd/Ctrl + ,` -> open/toggle settings
 * - `Cmd/Ctrl + I` -> toggle right inspector drawer
 * - `Cmd/Ctrl + B` -> toggle left sidebar rail
 * - `Cmd/Ctrl + K` -> toggle command palette
 * - `Cmd/Ctrl + N` -> start new session
 * - `Cmd/Ctrl + .` -> abort active run
 * - `Cmd/Ctrl + Shift + L` -> toggle light/dark theme
 */
export function matchWorkbenchShortcut(
  event: KeyboardShortcutEventLike,
): WorkbenchShortcutId | null {
  const mod = event.metaKey || event.ctrlKey;
  if (!mod || event.altKey) return null;

  const key = event.key.toLowerCase();

  if (!event.shiftKey) {
    if (key === ",") return "open-settings";
    if (key === "i") return "toggle-inspector";
    if (key === "b") return "toggle-sidebar";
    if (key === "k") return "command-palette";
    if (key === "n") return "new-session";
    if (key === ".") return "abort-stream";
  } else if (key === "l") {
    return "toggle-theme";
  }

  return null;
}
