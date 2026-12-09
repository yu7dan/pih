import type { DesktopThemePreference } from "@pi-desktop/shared";
import type { CommandPaletteItem } from "../components/overlays/index.js";
import type { DesktopSettingsContextValue } from "./SettingsProvider.js";
import { buildCommandPaletteItems } from "./stage-adapter.js";
import type { PushToastInput } from "./toast-store.js";
import type { PiDesktopContextValue } from "./types.js";
import type { InspectorTab } from "./ui-layout.js";
import type { WorkbenchLayoutContextValue } from "./useWorkbenchLayout.js";
import type { WorkspaceOps } from "./workspace-actions.js";

export interface DesktopPaletteBuilderInput {
  readonly ctx: PiDesktopContextValue;
  readonly layout: WorkbenchLayoutContextValue;
  readonly settings: DesktopSettingsContextValue;
  readonly workspaceOps: WorkspaceOps;
  readonly pushToast: (toast: PushToastInput) => string;
}

const INSPECTOR_TAB_SPECS: ReadonlyArray<{
  readonly tab: InspectorTab;
  readonly label: string;
  readonly subtitle: string;
  readonly keywords: readonly string[];
}> = [
  {
    tab: "changes",
    label: "Inspector: Changes & Diffs",
    subtitle: "Inspect per-turn diffs and working tree changes",
    keywords: ["inspector", "changes", "diff", "git", "timeline", "revert"],
  },
  {
    tab: "tree",
    label: "Inspector: Session Tree",
    subtitle: "Browse Pi v3 session branches and fork points",
    keywords: ["inspector", "tree", "branch", "fork", "history"],
  },
  {
    tab: "files",
    label: "Inspector: Workspace Files",
    subtitle: "Explore workspace files, preview code, and insert @path",
    keywords: ["inspector", "files", "explorer", "preview", "mention"],
  },
  {
    tab: "terminal",
    label: "Inspector: Quick Terminal",
    subtitle: "Run workspace shell commands in the right studio drawer",
    keywords: ["inspector", "terminal", "shell", "bash", "command"],
  },
];

const THEME_OPTIONS: ReadonlyArray<{
  readonly value: DesktopThemePreference;
  readonly label: string;
  readonly subtitle: string;
  readonly keywords: readonly string[];
}> = [
  {
    value: "light",
    label: "Theme: Light",
    subtitle: "Crisp neutral monochrome light surface",
    keywords: ["theme", "light", "appearance", "monochrome", "day"],
  },
  {
    value: "dark",
    label: "Theme: Dark",
    subtitle: "Deep neutral obsidian monochrome dark surface",
    keywords: ["theme", "dark", "appearance", "monochrome", "night"],
  },
  {
    value: "system",
    label: "Theme: System",
    subtitle: "Automatically follow macOS / OS appearance",
    keywords: ["theme", "system", "auto", "appearance", "os"],
  },
];

/**
 * Builds the enriched Phase 2 `⌘K` Command Palette catalog combining live Pi
 * sessions, models, thinking levels, slash commands, Settings, Inspector Studio,
 * Theme switching (Light / Dark / System), Markdown export, and Sidebar toggle.
 */
export function buildDesktopPaletteItems({
  ctx,
  layout,
  settings,
  workspaceOps,
  pushToast,
}: DesktopPaletteBuilderInput): CommandPaletteItem[] {
  const baseItems = buildCommandPaletteItems(ctx);
  const extraActions: CommandPaletteItem[] = [
    {
      id: "action-open-settings",
      group: "actions",
      title: "Open Settings",
      subtitle: "Configure appearance, models, providers, Pi ecosystem, and daemon",
      keywords: ["settings", "preferences", "config", "appearance", "models", "providers"],
      shortcut: ["⌘", ","],
      icon: "action",
      onSelect: () => {
        layout.openSettings();
      },
    },
    {
      id: "action-toggle-inspector",
      group: "actions",
      title: layout.inspectorOpen ? "Hide Inspector Drawer" : "Show Inspector Drawer",
      subtitle: "Toggle right-side Changes, Tree, Files, and Terminal studio",
      keywords: ["inspector", "drawer", "panel", "right", "diff", "files", "tree", "terminal"],
      shortcut: ["⌘", "I"],
      icon: "sidebar",
      onSelect: () => {
        layout.toggleInspector();
      },
    },
  ];

  for (const spec of INSPECTOR_TAB_SPECS) {
    const isActive = layout.inspectorOpen && layout.inspectorTab === spec.tab;
    extraActions.push({
      id: `action-inspector-${spec.tab}`,
      group: "actions",
      title: spec.label,
      subtitle: spec.subtitle,
      keywords: [...spec.keywords],
      active: isActive,
      badge: isActive ? "OPEN" : undefined,
      badgeTone: "neutral",
      icon: spec.tab === "terminal" ? "command" : spec.tab === "files" ? "folder" : "session",
      onSelect: () => {
        layout.setInspectorTab(spec.tab);
        layout.setInspectorOpen(true);
      },
    });
  }

  for (const opt of THEME_OPTIONS) {
    const isActive = settings.settings.theme === opt.value;
    extraActions.push({
      id: `action-theme-${opt.value}`,
      group: "actions",
      title: opt.label,
      subtitle: opt.subtitle,
      keywords: [...opt.keywords],
      active: isActive,
      badge: isActive ? "ACTIVE" : undefined,
      badgeTone: "neutral",
      icon: "theme",
      onSelect: () => {
        void settings.updateSettings({ theme: opt.value });
      },
    });
  }

  const activeSessionPath = ctx.activeSession?.sessionPath;
  if (activeSessionPath) {
    extraActions.push({
      id: "action-export-markdown",
      group: "actions",
      title: "Export Active Session to Markdown…",
      subtitle: "Save the current conversation transcript as a .md file",
      keywords: ["export", "markdown", "md", "save", "transcript", "session"],
      icon: "action",
      onSelect: () => {
        void workspaceOps
          .exportSessionMarkdown(activeSessionPath)
          .then((res) => {
            if (res.canceled) return;
            if (res.error) {
              pushToast({ message: `Export failed: ${res.error}`, notifyType: "error" });
            } else if (res.saved) {
              pushToast({
                message: `Exported ${res.filename}`,
                notifyType: "info",
              });
            }
          })
          .catch((err) => {
            pushToast({
              message: err instanceof Error ? err.message : "Failed to export Markdown",
              notifyType: "error",
            });
          });
      },
    });
  }

  // Insert Phase 2 workbench actions right before the base actions so core actions surface immediately
  const firstActionIdx = baseItems.findIndex((item) => item.group === "actions");
  if (firstActionIdx === -1) {
    return [...baseItems, ...extraActions];
  }
  return [
    ...baseItems.slice(0, firstActionIdx),
    ...extraActions,
    ...baseItems.slice(firstActionIdx),
  ];
}
