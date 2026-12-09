import { describe, expect, it } from "vitest";
import {
  createInitialWorkbenchLayoutState,
  matchWorkbenchShortcut,
  workbenchLayoutReducer,
} from "../ui-layout.js";

describe("ui-layout reducer & shortcut matcher", () => {
  it("handles sidebar, inspector, settings, and command palette transitions cleanly", () => {
    let state = createInitialWorkbenchLayoutState();
    expect(state.sidebarOpen).toBe(true);
    expect(state.inspectorOpen).toBe(false);
    expect(state.inspectorTab).toBe("changes");
    expect(state.settingsOpen).toBe(false);
    expect(state.settingsSection).toBe("general");

    state = workbenchLayoutReducer(state, { type: "TOGGLE_SIDEBAR" });
    expect(state.sidebarOpen).toBe(false);

    state = workbenchLayoutReducer(state, { type: "TOGGLE_INSPECTOR" });
    expect(state.inspectorOpen).toBe(true);

    state = workbenchLayoutReducer(state, { type: "SET_INSPECTOR_TAB", tab: "tree" });
    expect(state.inspectorTab).toBe("tree");

    // Opening settings closes command palette if open and switches section
    state = workbenchLayoutReducer(state, { type: "SET_COMMAND_PALETTE_OPEN", open: true });
    expect(state.commandPaletteOpen).toBe(true);

    state = workbenchLayoutReducer(state, { type: "OPEN_SETTINGS", section: "providers" });
    expect(state.settingsOpen).toBe(true);
    expect(state.settingsSection).toBe("providers");
    expect(state.commandPaletteOpen).toBe(false);

    state = workbenchLayoutReducer(state, { type: "SET_SETTINGS_SECTION", section: "daemon" });
    expect(state.settingsSection).toBe("daemon");

    state = workbenchLayoutReducer(state, { type: "TOGGLE_SETTINGS" });
    expect(state.settingsOpen).toBe(false);
  });

  it("opens turn diffs and file previews directly in the right inspector drawer", () => {
    let state = createInitialWorkbenchLayoutState({ inspectorOpen: false, inspectorTab: "tree" });

    state = workbenchLayoutReducer(state, { type: "OPEN_TURN_DIFF", turnNumber: 4 });
    expect(state.inspectorOpen).toBe(true);
    expect(state.inspectorTab).toBe("changes");
    expect(state.inspectTurnNumber).toBe(4);

    state = workbenchLayoutReducer(state, {
      type: "OPEN_FILE_PREVIEW",
      relativePath: "src/App.tsx",
    });
    expect(state.inspectorOpen).toBe(true);
    expect(state.inspectorTab).toBe("files");
    expect(state.previewFilePath).toBe("src/App.tsx");

    state = workbenchLayoutReducer(state, { type: "CLEAR_INSPECT_TURN" });
    state = workbenchLayoutReducer(state, { type: "CLEAR_FILE_PREVIEW" });
    expect(state.inspectTurnNumber).toBeNull();
    expect(state.previewFilePath).toBeNull();
  });

  it("matches all Cmd/Ctrl workbench keyboard shortcuts and ignores non-shortcut keys", () => {
    const base = { metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

    expect(matchWorkbenchShortcut({ ...base, metaKey: true, key: "," })).toBe("open-settings");
    expect(matchWorkbenchShortcut({ ...base, ctrlKey: true, key: "i" })).toBe("toggle-inspector");
    expect(matchWorkbenchShortcut({ ...base, metaKey: true, key: "B" })).toBe("toggle-sidebar");
    expect(matchWorkbenchShortcut({ ...base, metaKey: true, key: "k" })).toBe("command-palette");
    expect(matchWorkbenchShortcut({ ...base, ctrlKey: true, key: "n" })).toBe("new-session");
    expect(matchWorkbenchShortcut({ ...base, metaKey: true, key: "." })).toBe("abort-stream");
    expect(matchWorkbenchShortcut({ ...base, metaKey: true, shiftKey: true, key: "L" })).toBe(
      "toggle-theme",
    );

    // Without modifier or with Alt should not match
    expect(matchWorkbenchShortcut({ ...base, key: "k" })).toBeNull();
    expect(matchWorkbenchShortcut({ ...base, metaKey: true, altKey: true, key: "i" })).toBeNull();
    expect(matchWorkbenchShortcut({ ...base, metaKey: true, shiftKey: true, key: "k" })).toBeNull();
  });
});
