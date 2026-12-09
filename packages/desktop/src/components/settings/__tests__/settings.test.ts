import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { DaemonLogEntry, PiModel } from "@pi-desktop/shared";
import {
  KEYBOARD_SHORTCUTS,
  SETTINGS_NAV_ITEMS,
  clampFontSize,
  filterDaemonLogs,
  filterModels,
  filterShortcuts,
  formatDaemonLogsForCopy,
  formatUptime,
  getProviderAuthLabel,
  groupModelsByProvider,
  groupShortcutsByCategory,
} from "../index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const stylesDir = resolve(__dirname, "../../../styles");

describe("Settings helpers & shortcut catalog", () => {
  it("exposes all 7 Orca settings sections in deterministic order", () => {
    expect(SETTINGS_NAV_ITEMS.map((item) => item.id)).toEqual([
      "general",
      "appearance",
      "models",
      "providers",
      "ecosystem",
      "shortcuts",
      "daemon",
    ]);
  });

  it("filters keyboard shortcuts by label, category, description, and keycaps", () => {
    expect(filterShortcuts(KEYBOARD_SHORTCUTS, "")).toHaveLength(KEYBOARD_SHORTCUTS.length);

    const byLabel = filterShortcuts(KEYBOARD_SHORTCUTS, "inspector");
    expect(byLabel.map((s) => s.id)).toEqual(["toggle-inspector"]);

    const byCategory = filterShortcuts(KEYBOARD_SHORTCUTS, "composer");
    expect(byCategory.length).toBeGreaterThanOrEqual(3);
    expect(byCategory.every((s) => s.category === "Composer")).toBe(true);

    const byKeycap = filterShortcuts(KEYBOARD_SHORTCUTS, "⌘ K");
    expect(byKeycap.map((s) => s.id)).toEqual(["command-palette"]);

    const grouped = groupShortcutsByCategory(KEYBOARD_SHORTCUTS);
    expect(grouped.map((g) => g.category)).toEqual(["Navigation", "Session", "Composer"]);
  });

  it("filters and groups available Pi models cleanly by provider", () => {
    const sampleModels: PiModel[] = [
      {
        id: "claude-sonnet-4-5",
        name: "Claude Sonnet 4.5",
        api: "anthropic-messages",
        provider: "anthropic",
        baseUrl: "https://api.anthropic.com",
        reasoning: true,
        input: ["text", "image"],
        cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
        contextWindow: 200000,
        maxTokens: 8192,
      },
      {
        id: "gpt-4.1",
        name: "GPT-4.1",
        api: "openai-responses",
        provider: "openai",
        baseUrl: "https://api.openai.com",
        reasoning: false,
        input: ["text", "image"],
        cost: { input: 2, output: 8, cacheRead: 0.5, cacheWrite: 0 },
        contextWindow: 128000,
        maxTokens: 16384,
      },
      {
        id: "claude-opus-4-1",
        name: "Claude Opus 4.1",
        api: "anthropic-messages",
        provider: "anthropic",
        baseUrl: "https://api.anthropic.com",
        reasoning: true,
        input: ["text", "image"],
        cost: { input: 15, output: 75, cacheRead: 1.5, cacheWrite: 18.75 },
        contextWindow: 200000,
        maxTokens: 8192,
      },
    ];

    expect(filterModels(sampleModels, "sonnet").map((m) => m.id)).toEqual([
      "claude-sonnet-4-5",
    ]);
    expect(filterModels(sampleModels, "openai").map((m) => m.id)).toEqual(["gpt-4.1"]);

    const grouped = groupModelsByProvider(sampleModels);
    expect(grouped.map((g) => g.provider)).toEqual(["anthropic", "openai"]);
    expect(grouped[0]?.models.map((m) => m.id)).toEqual([
      "claude-opus-4-1",
      "claude-sonnet-4-5",
    ]);
  });

  it("filters and formats daemon diagnostic logs accurately", () => {
    const entries: DaemonLogEntry[] = [
      { id: 1, timestamp: "2026-01-01T10:00:00.000Z", level: "info", source: "server", message: "Started" },
      { id: 2, timestamp: "2026-01-01T10:01:00.000Z", level: "warn", source: "git", message: "Dirty tree" },
      { id: 3, timestamp: "2026-01-01T10:02:00.000Z", level: "error", source: "rpc", message: "Crash" },
    ];

    expect(filterDaemonLogs(entries, "all")).toHaveLength(3);
    expect(filterDaemonLogs(entries, "warn_error").map((e) => e.id)).toEqual([2, 3]);

    const formatted = formatDaemonLogsForCopy(filterDaemonLogs(entries, "warn_error"));
    expect(formatted).toContain("[WARN] (git) Dirty tree");
    expect(formatted).toContain("[ERROR] (rpc) Crash");
  });

  it("clamps typography sizes and formats uptime / auth labels cleanly", () => {
    expect(clampFontSize(10, 12, 17)).toBe(12);
    expect(clampFontSize(22, 12, 17)).toBe(17);
    expect(clampFontSize(14.6, 12, 17)).toBe(15);
    expect(clampFontSize(Number.NaN, 12, 17)).toBe(12);

    expect(formatUptime(undefined)).toBe("—");
    expect(formatUptime(45_000)).toBe("45s");
    expect(formatUptime(125_000)).toBe("2m 5s");
    expect(formatUptime(3_720_000)).toBe("1h 2m");
    expect(formatUptime(90_060_000)).toBe("1d 1h 1m");

    expect(getProviderAuthLabel("oauth")).toBe("OAuth");
    expect(getProviderAuthLabel("api_key")).toBe("API Key");
    expect(getProviderAuthLabel("custom")).toBe("Custom");
    expect(getProviderAuthLabel("unknown")).toBe("Configured");
  });
});

describe("settings.css Orca monochrome token audit", () => {
  const settingsCss = readFileSync(resolve(stylesDir, "settings.css"), "utf8");

  it("contains zero hardcoded hex, rgb, rgba, or hsl color literals", () => {
    expect(settingsCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(settingsCss).not.toMatch(/\brgba?\s*\(/i);
    expect(settingsCss).not.toMatch(/\bhsla?\s*\(/i);
  });

  it("contains zero hardcoded cubic-bezier curves", () => {
    expect(settingsCss).not.toMatch(/cubic-bezier\s*\(/i);
  });

  it("contains zero legacy Phase 1 --surface-*, --ink-*, or --signal-* variables", () => {
    expect(settingsCss).not.toMatch(/--surface-/);
    expect(settingsCss).not.toMatch(/--ink-/);
    expect(settingsCss).not.toMatch(/--signal-/);
    expect(settingsCss).not.toMatch(/--scrim-backdrop/);
    expect(settingsCss).not.toMatch(/--border-hairline/);
    expect(settingsCss).not.toMatch(/--border-subtle/);
  });

  it("uses canonical Orca monochrome tokens for cards, rails, and borders", () => {
    expect(settingsCss).toContain("var(--sidebar)");
    expect(settingsCss).toContain("var(--card)");
    expect(settingsCss).toContain("var(--border)");
    expect(settingsCss).toContain("var(--foreground)");
    expect(settingsCss).toContain("var(--muted-foreground)");
  });
});
