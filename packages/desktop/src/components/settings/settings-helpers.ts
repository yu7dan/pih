import type {
  DaemonLogEntry,
  DesktopEditor,
  PiModel,
  PiProviderAuthType,
  ThinkingLevel,
} from "@pi-desktop/shared";
import type { SettingsSection } from "../../state/index.js";

export interface SettingsNavItem {
  readonly id: SettingsSection;
  readonly label: string;
  readonly description: string;
}

export const SETTINGS_NAV_ITEMS: readonly SettingsNavItem[] = [
  {
    id: "general",
    label: "General",
    description: "External editor, default workspace, and Pi configuration directories.",
  },
  {
    id: "appearance",
    label: "Appearance",
    description: "Theme, density, typography scale, and reduced-motion behavior.",
  },
  {
    id: "models",
    label: "Models & Agent",
    description: "Default model, reasoning depth, and live Pi session controls.",
  },
  {
    id: "providers",
    label: "Providers",
    description: "Configured model providers and authentication status.",
  },
  {
    id: "ecosystem",
    label: "Ecosystem",
    description: "Discovered Pi skills, extensions, prompt templates, and themes.",
  },
  {
    id: "shortcuts",
    label: "Shortcuts",
    description: "Keyboard navigation and command bindings across Pi Desktop.",
  },
  {
    id: "daemon",
    label: "Daemon & Logs",
    description: "Local Pi Daemon health telemetry, lifecycle controls, and diagnostics.",
  },
] as const;

export interface EditorChoice {
  readonly value: DesktopEditor;
  readonly label: string;
}

export const EDITOR_OPTIONS: readonly EditorChoice[] = [
  { value: "cursor", label: "Cursor" },
  { value: "vscode", label: "VS Code" },
  { value: "zed", label: "Zed" },
  { value: "finder", label: "Finder" },
  { value: "terminal", label: "Terminal" },
] as const;

export interface ThinkingLevelChoice {
  readonly value: ThinkingLevel;
  readonly label: string;
}

export const THINKING_LEVEL_OPTIONS: readonly ThinkingLevelChoice[] = [
  { value: "off", label: "Off" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "max", label: "Max" },
] as const;

export type ShortcutCategory = "Navigation" | "Session" | "Composer";

export interface KeyboardShortcutEntry {
  readonly id: string;
  readonly category: ShortcutCategory;
  readonly label: string;
  readonly description: string;
  readonly keys: readonly string[];
}

export const KEYBOARD_SHORTCUTS: readonly KeyboardShortcutEntry[] = [
  {
    id: "command-palette",
    category: "Navigation",
    label: "Command Palette",
    description: "Search sessions, switch models, and trigger workspace commands.",
    keys: ["⌘", "K"],
  },
  {
    id: "toggle-sidebar",
    category: "Navigation",
    label: "Toggle Sidebar",
    description: "Show or hide the project & session rail.",
    keys: ["⌘", "B"],
  },
  {
    id: "toggle-inspector",
    category: "Navigation",
    label: "Toggle Inspector",
    description: "Open or collapse the right Changes, Tree, Files & Terminal studio.",
    keys: ["⌘", "I"],
  },
  {
    id: "open-settings",
    category: "Navigation",
    label: "Settings",
    description: "Open Pi Desktop preferences and diagnostics.",
    keys: ["⌘", ","],
  },
  {
    id: "toggle-theme",
    category: "Navigation",
    label: "Toggle Theme",
    description: "Quickly switch between Light and Dark monochrome modes.",
    keys: ["⌘", "⇧", "L"],
  },
  {
    id: "close-overlay",
    category: "Navigation",
    label: "Close Overlay",
    description: "Dismiss open settings, command palette, or active confirmation.",
    keys: ["Esc"],
  },
  {
    id: "new-session",
    category: "Session",
    label: "New Session",
    description: "Start a fresh Pi session in the current workspace.",
    keys: ["⌘", "N"],
  },
  {
    id: "abort-run",
    category: "Session",
    label: "Abort Run",
    description: "Interrupt the active agent run and restore queued input.",
    keys: ["⌘", "."],
  },
  {
    id: "cycle-thinking",
    category: "Composer",
    label: "Cycle Thinking Depth",
    description: "Step through supported reasoning levels for the active model.",
    keys: ["⇧", "Tab"],
  },
  {
    id: "send-or-steer",
    category: "Composer",
    label: "Send / Steer",
    description: "Send a prompt while idle, or steer an active agent run.",
    keys: ["Enter"],
  },
  {
    id: "newline-or-queue",
    category: "Composer",
    label: "Newline / Queue Follow-Up",
    description: "Insert a line break or queue a follow-up message.",
    keys: ["⇧", "Enter"],
  },
] as const;

export function filterShortcuts(
  shortcuts: readonly KeyboardShortcutEntry[],
  query: string,
): KeyboardShortcutEntry[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [...shortcuts];
  return shortcuts.filter((item) => {
    const keyText = item.keys.join(" ").toLowerCase();
    return (
      item.label.toLowerCase().includes(normalized) ||
      item.description.toLowerCase().includes(normalized) ||
      item.category.toLowerCase().includes(normalized) ||
      keyText.includes(normalized)
    );
  });
}

export function groupShortcutsByCategory(
  shortcuts: readonly KeyboardShortcutEntry[],
): Array<{ category: ShortcutCategory; items: KeyboardShortcutEntry[] }> {
  const order: ShortcutCategory[] = ["Navigation", "Session", "Composer"];
  const map = new Map<ShortcutCategory, KeyboardShortcutEntry[]>();
  for (const cat of order) {
    map.set(cat, []);
  }
  for (const item of shortcuts) {
    map.get(item.category)?.push(item);
  }
  return order
    .map((category) => ({ category, items: map.get(category) ?? [] }))
    .filter((group) => group.items.length > 0);
}

export function filterModels(models: readonly PiModel[], query: string): PiModel[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [...models];
  return models.filter(
    (model) =>
      model.id.toLowerCase().includes(normalized) ||
      model.name.toLowerCase().includes(normalized) ||
      model.provider.toLowerCase().includes(normalized),
  );
}

export function groupModelsByProvider(
  models: readonly PiModel[],
): Array<{ provider: string; models: PiModel[] }> {
  const grouped = new Map<string, PiModel[]>();
  for (const model of models) {
    const existing = grouped.get(model.provider);
    if (existing) {
      existing.push(model);
    } else {
      grouped.set(model.provider, [model]);
    }
  }
  return Array.from(grouped.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([provider, list]) => ({
      provider,
      models: [...list].sort((a, b) => a.name.localeCompare(b.name)),
    }));
}

export type DaemonLogFilter = "all" | "warn_error";

export function filterDaemonLogs(
  entries: readonly DaemonLogEntry[],
  filter: DaemonLogFilter,
): DaemonLogEntry[] {
  if (filter === "all") return [...entries];
  return entries.filter((entry) => entry.level === "warn" || entry.level === "error");
}

export function formatDaemonLogsForCopy(entries: readonly DaemonLogEntry[]): string {
  return entries
    .map(
      (entry) =>
        `${entry.timestamp} [${entry.level.toUpperCase()}] (${entry.source}) ${entry.message}`,
    )
    .join("\n");
}

export function formatUptime(uptimeMs: number | undefined): string {
  if (uptimeMs === undefined || !Number.isFinite(uptimeMs) || uptimeMs < 0) {
    return "—";
  }
  const totalSeconds = Math.floor(uptimeMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

export function clampFontSize(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function getProviderAuthLabel(authType: PiProviderAuthType): string {
  switch (authType) {
    case "oauth":
      return "OAuth";
    case "api_key":
      return "API Key";
    case "custom":
      return "Custom";
    case "unknown":
    default:
      return "Configured";
  }
}

export function formatLogTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString(undefined, {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
