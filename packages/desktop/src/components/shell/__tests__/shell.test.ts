import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ProjectSummary, SessionSummary } from "@pi-desktop/shared";
import { describe, expect, it } from "vitest";
import {
  clampMenuPosition,
  filterAndGroupProjects,
  getBatchSelectionState,
  getSessionDisplayTitle,
  matchesSidebarQuery,
  pruneSelection,
  selectAllVisible,
  sortSessionsForSidebar,
  toggleSelection,
} from "../session-utils.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const appCssPath = resolve(__dirname, "../../../styles/app.css");

function makeSession(overrides: Partial<SessionSummary> = {}): SessionSummary {
  const id = overrides.sessionId ?? "sess-12345678";
  return {
    sessionId: id,
    sessionPath: overrides.sessionPath ?? `/tmp/sessions/${id}.jsonl`,
    cwd: overrides.cwd ?? "/work/pi-desktop",
    encodedProjectDir: "--work-pi-desktop--",
    createdAt: "2026-12-01T10:00:00.000Z",
    modifiedAt: "2026-12-09T10:00:00.000Z",
    messageCount: 8,
    entryCount: 16,
    branchCount: 1,
    firstUserMessage: "Investigate test flake",
    isLive: false,
    ...overrides,
  };
}

function makeProject(overrides: Partial<ProjectSummary> = {}): ProjectSummary {
  return {
    id: overrides.id ?? "proj-pi",
    cwd: overrides.cwd ?? "/work/pi-desktop",
    name: overrides.name ?? "pi-desktop",
    encodedSessionDir: "--work-pi-desktop--",
    sessionDirPath: "/tmp/sessions/--work-pi-desktop--",
    exists: true,
    isGitRepo: true,
    gitBranch: "main",
    sessionCount: 2,
    liveSessionCount: 0,
    lastActivityAt: "2026-12-09T10:00:00.000Z",
    ...overrides,
  };
}

describe("Sidebar session title & sorting helpers", () => {
  it("prioritizes cleanTitle over name and raw firstUserMessage", () => {
    const withClean = makeSession({
      cleanTitle: "  Refactor   composer  ",
      name: "Raw Name",
      firstUserMessage: "You are working inside Orca...",
    });
    expect(getSessionDisplayTitle(withClean)).toBe("Refactor composer");

    const withName = makeSession({
      cleanTitle: undefined,
      name: "Auth middleware fix",
      firstUserMessage: "Long prompt",
    });
    expect(getSessionDisplayTitle(withName)).toBe("Auth middleware fix");

    const fallback = makeSession({
      sessionId: "abcdef123456",
      cleanTitle: "",
      name: "   ",
      firstUserMessage: "   ",
    });
    expect(getSessionDisplayTitle(fallback)).toBe("Session abcdef12");
  });

  it("sorts pinned sessions first, then by modifiedAt descending", () => {
    const oldPinned = makeSession({
      sessionId: "old-pinned",
      pinned: true,
      modifiedAt: "2026-12-01T09:00:00.000Z",
    });
    const newerPinned = makeSession({
      sessionId: "new-pinned",
      pinned: true,
      modifiedAt: "2026-12-05T09:00:00.000Z",
    });
    const latestUnpinned = makeSession({
      sessionId: "latest-unpinned",
      pinned: false,
      modifiedAt: "2026-12-09T12:00:00.000Z",
    });
    const olderUnpinned = makeSession({
      sessionId: "older-unpinned",
      pinned: false,
      modifiedAt: "2026-12-02T12:00:00.000Z",
    });

    const sorted = sortSessionsForSidebar([
      olderUnpinned,
      oldPinned,
      latestUnpinned,
      newerPinned,
    ]);
    expect(sorted.map((s) => s.sessionId)).toEqual([
      "new-pinned",
      "old-pinned",
      "latest-unpinned",
      "older-unpinned",
    ]);
  });
});

describe("Sidebar project/session filtering & grouping", () => {
  it("matches multi-token queries case-insensitively", () => {
    expect(matchesSidebarQuery("Orca Monochrome Shell", "orca shell")).toBe(true);
    expect(matchesSidebarQuery("Orca Monochrome Shell", "orca dark")).toBe(false);
    expect(matchesSidebarQuery("Anything", "   ")).toBe(true);
  });

  it("excludes hidden projects, hides archived sessions by default, and separates pinned sessions without duplication", () => {
    const sPinned = makeSession({
      sessionId: "s-pinned",
      sessionPath: "/s/pinned.jsonl",
      cwd: "/work/alpha",
      cleanTitle: "Pinned Architecture Review",
      pinned: true,
      modifiedAt: "2026-12-09T11:00:00.000Z",
    });
    const sRegular = makeSession({
      sessionId: "s-regular",
      sessionPath: "/s/regular.jsonl",
      cwd: "/work/alpha",
      cleanTitle: "Fix sidebar filter",
      modifiedAt: "2026-12-09T12:00:00.000Z",
    });
    const sArchived = makeSession({
      sessionId: "s-archived",
      sessionPath: "/s/archived.jsonl",
      cwd: "/work/alpha",
      cleanTitle: "Old migration",
      archived: true,
      modifiedAt: "2026-12-01T12:00:00.000Z",
    });
    const sBeta = makeSession({
      sessionId: "s-beta",
      sessionPath: "/s/beta.jsonl",
      cwd: "/work/beta",
      cleanTitle: "Beta API client",
      modifiedAt: "2026-12-09T09:00:00.000Z",
    });

    const projAlpha = makeProject({
      id: "alpha",
      cwd: "/work/alpha",
      name: "alpha",
      lastActivityAt: "2026-12-09T12:00:00.000Z",
    });
    const projBetaPinned = makeProject({
      id: "beta",
      cwd: "/work/beta",
      name: "beta",
      pinned: true,
      lastActivityAt: "2026-12-08T12:00:00.000Z",
    });
    const projHidden = makeProject({
      id: "hidden",
      cwd: "/work/hidden",
      name: "hidden",
      hidden: true,
    });

    const hiddenArchived = filterAndGroupProjects({
      projects: [projAlpha, projBetaPinned, projHidden],
      sessions: [sPinned, sRegular, sArchived, sBeta],
      query: "",
      showArchived: false,
    });

    // Hidden project excluded; pinned project sorts first
    expect(hiddenArchived.groups.map((g) => g.project.id)).toEqual(["beta", "alpha"]);
    expect(hiddenArchived.pinnedSessions.map((s) => s.sessionId)).toEqual(["s-pinned"]);
    // Pinned session is not duplicated inside alpha's non-pinned list
    const alphaGroup = hiddenArchived.groups.find((g) => g.project.id === "alpha");
    expect(alphaGroup?.sessions.map((s) => s.sessionId)).toEqual(["s-regular"]);
    expect(hiddenArchived.archivedCount).toBe(1);
    expect(hiddenArchived.visibleSessionPaths).toEqual([
      "/s/pinned.jsonl",
      "/s/beta.jsonl",
      "/s/regular.jsonl",
    ]);

    // When showArchived is true, archived session appears
    const withArchived = filterAndGroupProjects({
      projects: [projAlpha, projBetaPinned],
      sessions: [sPinned, sRegular, sArchived, sBeta],
      query: "",
      showArchived: true,
    });
    expect(withArchived.visibleSessionPaths).toContain("/s/archived.jsonl");

    // Query filters across session titles and prunes non-matching projects
    const filtered = filterAndGroupProjects({
      projects: [projAlpha, projBetaPinned],
      sessions: [sPinned, sRegular, sArchived, sBeta],
      query: "sidebar filter",
      showArchived: false,
    });
    expect(filtered.groups.map((g) => g.project.id)).toEqual(["alpha"]);
    expect(filtered.pinnedSessions).toEqual([]);
    expect(filtered.visibleSessionPaths).toEqual(["/s/regular.jsonl"]);
  });
});

describe("Batch multi-select logic & menu clamping", () => {
  it("toggles, selects all, prunes stale paths, and computes batch state", () => {
    const visible = ["/s/a.jsonl", "/s/b.jsonl", "/s/c.jsonl"];
    let selected = new Set<string>();

    selected = toggleSelection(selected, "/s/a.jsonl");
    expect(getBatchSelectionState(selected, visible)).toEqual({
      count: 1,
      allSelected: false,
      someSelected: true,
    });

    selected = selectAllVisible(visible);
    expect(getBatchSelectionState(selected, visible)).toEqual({
      count: 3,
      allSelected: true,
      someSelected: true,
    });

    selected = toggleSelection(selected, "/s/b.jsonl");
    expect(selected.has("/s/b.jsonl")).toBe(false);
    expect(selected.size).toBe(2);

    const pruned = pruneSelection(selected, new Set(["/s/c.jsonl"]));
    expect([...pruned]).toEqual(["/s/c.jsonl"]);
  });

  it("clamps right-click menu coordinates inside viewport bounds", () => {
    expect(clampMenuPosition(1180, 780, 1200, 800, 212, 290, 8)).toEqual({
      x: 980,
      y: 502,
    });
    expect(clampMenuPosition(-10, -5, 1200, 800, 212, 290, 8)).toEqual({
      x: 8,
      y: 8,
    });
  });
});

describe("Orca monochrome token audit for app.css", () => {
  const css = readFileSync(appCssPath, "utf8");

  it("contains ZERO hardcoded hex, rgb, rgba, hsl, or hsla color literals", () => {
    const hexMatches = css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
    const rgbMatches = css.match(/\brgba?\s*\(/gi) ?? [];
    const hslMatches = css.match(/\bhsla?\s*\(/gi) ?? [];

    expect(hexMatches).toEqual([]);
    expect(rgbMatches).toEqual([]);
    expect(hslMatches).toEqual([]);
  });

  it("contains ZERO legacy Phase 1 --surface-, --ink-, or --signal- variables", () => {
    const legacySurface = css.match(/--surface-[a-z0-9-]+/g) ?? [];
    const legacyInk = css.match(/--ink-[a-z0-9-]+/g) ?? [];
    const legacySignal = css.match(/--signal-[a-z0-9-]+/g) ?? [];

    expect(legacySurface).toEqual([]);
    expect(legacyInk).toEqual([]);
    expect(legacySignal).toEqual([]);
  });

  it("implements Orca floating workspace card framing and monochrome composer tokens", () => {
    expect(css).toContain("var(--shell-frame)");
    expect(css).toContain("var(--shell-card-radius)");
    expect(css).toContain("var(--chat-composer-surface)");
    expect(css).toContain("var(--chat-composer-border)");
    expect(css).toContain("var(--destructive-surface)");
    expect(css).toContain("var(--floating-surface)");
    expect(css).toContain("var(--palette-selection-surface)");
  });
});
