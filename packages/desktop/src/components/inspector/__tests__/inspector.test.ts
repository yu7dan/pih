import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type {
  FileDiffDetail,
  SessionNode,
  SessionTree,
  TurnDiffSnapshot,
  WorkspaceFileEntry,
} from "@pi-desktop/shared";
import type { StreamTurnItem } from "../../../state/index.js";
import {
  buildWorkspaceFileTree,
  computeFileDiffLineStats,
  extractBashHistoryFromItems,
  filterWorkspaceFiles,
  flattenSessionTree,
  formatFileSize,
  getGitStatusMeta,
  isDirtyOverwriteError,
  summarizeTurnDiffs,
} from "../index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const stylesDir = resolve(__dirname, "../../../styles");

describe("Workspace file path-to-tree builder & fuzzy filter", () => {
  const sampleFiles: WorkspaceFileEntry[] = [
    { relativePath: "README.md", name: "README.md", isDirectory: false, size: 1200 },
    { relativePath: "src/components/App.tsx", name: "App.tsx", isDirectory: false, size: 3400 },
    { relativePath: "src/components/Button.tsx", name: "Button.tsx", isDirectory: false, size: 900 },
    { relativePath: "src/index.ts", name: "index.ts", isDirectory: false, size: 420 },
    { relativePath: "package.json", name: "package.json", isDirectory: false, size: 780 },
  ];

  it("builds a sorted directory-first nested tree with accurate file counts", () => {
    const tree = buildWorkspaceFileTree(sampleFiles);

    expect(tree.map((n) => [n.name, n.isDirectory, n.fileCount])).toEqual([
      ["src", true, 3],
      ["package.json", false, 1],
      ["README.md", false, 1],
    ]);

    const srcDir = tree[0]!;
    expect(srcDir.children.map((n) => [n.name, n.isDirectory, n.fileCount])).toEqual([
      ["components", true, 2],
      ["index.ts", false, 1],
    ]);

    const compDir = srcDir.children[0]!;
    expect(compDir.children.map((n) => n.path)).toEqual([
      "src/components/App.tsx",
      "src/components/Button.tsx",
    ]);
  });

  it("ranks exact, prefix, substring, and subsequence file matches", () => {
    expect(filterWorkspaceFiles(sampleFiles, "App.tsx")[0]?.relativePath).toBe(
      "src/components/App.tsx",
    );
    expect(filterWorkspaceFiles(sampleFiles, "btn").map((f) => f.name)).toContain(
      "Button.tsx",
    );
    expect(filterWorkspaceFiles(sampleFiles, "nonexistent-xyz")).toEqual([]);
  });
});

describe("Pi v3 session branch tree layout helper", () => {
  it("keeps the active branch on lane 0 and assigns forked branches to new lanes", () => {
    const leafActive: SessionNode = {
      id: "e3",
      parentId: "e1",
      entry: {
        type: "message",
        id: "e3",
        parentId: "e1",
        timestamp: "2026-01-01T10:02:00.000Z",
        message: {
          role: "assistant",
          content: [{ type: "text", text: "Implemented active solution." }],
          api: "anthropic-messages",
          provider: "anthropic",
          model: "claude-sonnet-4-5",
          usage: {
            input: 100,
            output: 40,
            cacheRead: 0,
            cacheWrite: 0,
            totalTokens: 140,
            cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
          },
          stopReason: "stop",
          timestamp: 1735725720000,
        },
      },
      children: [],
      depth: 1,
      branchId: "b0",
      isOnActiveBranch: true,
      isForkPoint: false,
      label: "final",
    };

    const leafFork: SessionNode = {
      id: "e2",
      parentId: "e1",
      entry: {
        type: "compaction",
        id: "e2",
        parentId: "e1",
        timestamp: "2026-01-01T10:01:00.000Z",
        summary: "Compacted earlier branch",
        firstKeptEntryId: "e1",
        tokensBefore: 42000,
      },
      children: [],
      depth: 1,
      branchId: "b1",
      isOnActiveBranch: false,
      isForkPoint: false,
    };

    const rootNode: SessionNode = {
      id: "e1",
      parentId: null,
      entry: {
        type: "message",
        id: "e1",
        parentId: null,
        timestamp: "2026-01-01T10:00:00.000Z",
        message: {
          role: "user",
          content: "Build the settings center",
          timestamp: 1735725600000,
        },
      },
      children: [leafFork, leafActive],
      depth: 0,
      branchId: "b0",
      isOnActiveBranch: true,
      isForkPoint: true,
    };

    const tree: SessionTree = {
      sessionId: "s1",
      sessionPath: "/tmp/s1.jsonl",
      header: {
        type: "session",
        version: 3,
        id: "s1",
        timestamp: "2026-01-01T10:00:00.000Z",
        cwd: "/repo",
      },
      roots: [rootNode],
      rawRoots: [],
      activeLeafId: "e3",
      activeBranchIds: ["e1", "e3"],
      branches: [],
      forkPoints: ["e1"],
      labels: { e3: { label: "final", timestamp: "2026-01-01T10:02:00.000Z" } },
      entryCount: 3,
    };

    const rows = flattenSessionTree(tree);
    expect(rows).toHaveLength(3);

    // Root and active child stay on lane 0; forked child gets lane 1
    expect(rows[0]).toMatchObject({
      id: "e1",
      lane: 0,
      parentLane: null,
      isForkPoint: true,
      kind: "user",
      canFork: true,
    });
    expect(rows[1]).toMatchObject({
      id: "e3",
      lane: 0,
      parentLane: 0,
      isActiveLeaf: true,
      label: "final",
      kind: "assistant",
    });
    expect(rows[2]).toMatchObject({
      id: "e2",
      lane: 1,
      parentLane: 0,
      isOnActiveBranch: false,
      kind: "compaction",
      maxLane: 1,
    });
  });
});

describe("Diff stats, Git status, dirty-overwrite & bash history helpers", () => {
  it("computes unified diff line stats and session turn summaries accurately", () => {
    const detail: FileDiffDetail = {
      path: "src/app.ts",
      status: "modified",
      additions: 2,
      deletions: 1,
      isBinary: false,
      hunks: [
        {
          header: "@@ -1,3 +1,4 @@",
          oldStart: 1,
          oldLines: 3,
          newStart: 1,
          newLines: 4,
          lines: [
            { kind: "context", content: "const a = 1;", oldLineNumber: 1, newLineNumber: 1 },
            { kind: "delete", content: "const b = 2;", oldLineNumber: 2, newLineNumber: null },
            { kind: "add", content: "const b = 3;", oldLineNumber: null, newLineNumber: 2 },
            { kind: "add", content: "const c = 4;", oldLineNumber: null, newLineNumber: 3 },
          ],
        },
      ],
    };

    expect(computeFileDiffLineStats(detail)).toEqual({
      added: 2,
      deleted: 1,
      context: 1,
      hunks: 1,
    });

    const turns: TurnDiffSnapshot[] = [
      {
        id: "turn-1",
        sessionId: "s1",
        turnIndex: 0,
        startedAt: "2026-01-01T10:00:00Z",
        captureMethod: "git_tree_snapshot",
        files: [
          { path: "a.ts", status: "added", additions: 10, deletions: 0, isBinary: false },
          { path: "b.ts", status: "modified", additions: 3, deletions: 2, isBinary: false },
        ],
        totalAdditions: 13,
        totalDeletions: 2,
        toolTouches: [],
        status: "ready",
      },
      {
        id: "turn-2",
        sessionId: "s1",
        turnIndex: 1,
        startedAt: "2026-01-01T10:05:00Z",
        captureMethod: "git_tree_snapshot",
        files: [{ path: "b.ts", status: "modified", additions: 5, deletions: 1, isBinary: false }],
        totalAdditions: 5,
        totalDeletions: 1,
        toolTouches: [],
        status: "ready",
      },
    ];

    expect(summarizeTurnDiffs(turns)).toEqual({
      totalFiles: 2,
      totalAdditions: 18,
      totalDeletions: 3,
      turnsWithChanges: 2,
    });
  });

  it("maps git statuses, detects dirty overwrite conflicts, and extracts bash history", () => {
    expect(getGitStatusMeta("added")).toEqual({ letter: "A", tone: "added", title: "Added" });
    expect(getGitStatusMeta("modified")).toEqual({ letter: "M", tone: "modified", title: "Modified" });
    expect(getGitStatusMeta("deleted")).toEqual({ letter: "D", tone: "deleted", title: "Deleted" });

    expect(
      isDirtyOverwriteError(
        "[GIT_ERROR] Refusing to overwrite post-turn edits in app.txt. Pass confirmDirtyOverwrite: true to force.",
      ),
    ).toBe(true);
    expect(isDirtyOverwriteError("Network error")).toBe(false);

    const items: StreamTurnItem[] = [
      { kind: "user", id: "u1", text: "hi", images: [], timestamp: 1 },
      {
        kind: "bash",
        id: "b1",
        bash: {
          id: "bash-1",
          command: "npm test",
          output: "ok",
          exitCode: 0,
          cancelled: false,
          truncated: false,
          status: "done",
          timestamp: 2,
        },
      },
    ];

    expect(extractBashHistoryFromItems(items).map((b) => b.command)).toEqual(["npm test"]);
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2.0 KB");
  });
});

describe("inspector.css Orca monochrome token audit", () => {
  const inspectorCss = readFileSync(resolve(stylesDir, "inspector.css"), "utf8");

  it("contains zero hardcoded hex, rgb, rgba, or hsl color literals", () => {
    expect(inspectorCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(inspectorCss).not.toMatch(/\brgba?\s*\(/i);
    expect(inspectorCss).not.toMatch(/\bhsla?\s*\(/i);
  });

  it("contains zero hardcoded cubic-bezier curves", () => {
    expect(inspectorCss).not.toMatch(/cubic-bezier\s*\(/i);
  });

  it("contains zero legacy Phase 1 --surface-*, --ink-*, or --signal-* variables", () => {
    expect(inspectorCss).not.toMatch(/--surface-/);
    expect(inspectorCss).not.toMatch(/--ink-/);
    expect(inspectorCss).not.toMatch(/--signal-/);
    expect(inspectorCss).not.toMatch(/--border-hairline/);
    expect(inspectorCss).not.toMatch(/--border-subtle/);
  });

  it("uses canonical Orca git/diff and monochrome tokens", () => {
    expect(inspectorCss).toContain("var(--git-added)");
    expect(inspectorCss).toContain("var(--git-modified)");
    expect(inspectorCss).toContain("var(--git-deleted)");
    expect(inspectorCss).toContain("var(--diff-added-bg)");
    expect(inspectorCss).toContain("var(--diff-removed-bg)");
    expect(inspectorCss).toContain("var(--sidebar)");
    expect(inspectorCss).toContain("var(--border)");
  });
});
