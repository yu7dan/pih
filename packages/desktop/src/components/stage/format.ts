import type { DiffHunk, DiffLine } from "@pi-desktop/shared";

/**
 * Format a duration in milliseconds into crisp, compact instrument notation:
 * - `< 1000ms`: `42ms`
 * - `< 60s`: `2.4s`
 * - `>= 60s`: `1m 14s`
 */
export function formatDurationMs(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  if (safe < 1000) {
    return `${safe}ms`;
  }
  const seconds = safe / 1000;
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`;
  }
  const mins = Math.floor(seconds / 60);
  const remSec = Math.floor(seconds % 60);
  return `${mins}m ${String(remSec).padStart(2, "0")}s`;
}

/**
 * Format token counts compactly (`420`, `2.4k`, `1.2M`).
 */
export function formatTokenCount(tokens: number): string {
  const safe = Math.max(0, Math.round(tokens));
  if (safe < 1000) return String(safe);
  if (safe < 1_000_000) {
    const k = safe / 1000;
    return `${k >= 100 ? k.toFixed(0) : k.toFixed(1)}k`;
  }
  return `${(safe / 1_000_000).toFixed(2)}M`;
}

/**
 * Format USD cost with adaptive precision (`$0.0042`, `$0.18`, `$2.45`).
 */
export function formatCostUsd(cost: number): string {
  if (!Number.isFinite(cost) || cost <= 0) return "$0.00";
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  if (cost < 1) return `$${cost.toFixed(3)}`;
  return `$${cost.toFixed(2)}`;
}

/**
 * Format a Unix millisecond timestamp to `HH:MM` (24-hour editorial ledger time).
 */
export function formatLedgerTime(timestampMs: number): string {
  if (!Number.isFinite(timestampMs)) return "";
  const date = new Date(timestampMs);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Format bytes cleanly (`842 B`, `14.2 KB`, `1.8 MB`).
 */
export function formatBytes(bytes: number): string {
  const safe = Math.max(0, bytes);
  if (safe < 1024) return `${safe} B`;
  if (safe < 1024 * 1024) return `${(safe / 1024).toFixed(1)} KB`;
  return `${(safe / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Split a POSIX or Windows file path into `{ dir, base }` so ToolCallCard can
 * emphasize the basename while keeping the relative directory quiet.
 */
export function splitFilePath(filePath: string): { dir: string; base: string } {
  const normalized = filePath.replace(/\\/g, "/").replace(/\/+$/, "");
  const lastSlash = normalized.lastIndexOf("/");
  if (lastSlash === -1) {
    return { dir: "", base: normalized };
  }
  return {
    dir: normalized.slice(0, lastSlash + 1),
    base: normalized.slice(lastSlash + 1),
  };
}

/**
 * Guess a syntax highlighter language key from a file path extension.
 */
export function guessLanguageFromPath(filePath?: string): string {
  if (!filePath) return "text";
  const lower = filePath.toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  if (dotIdx === -1) {
    const base = lower.split("/").pop() ?? "";
    if (base === "dockerfile" || base === "makefile") return "bash";
    return "text";
  }
  const ext = lower.slice(dotIdx + 1);
  switch (ext) {
    case "ts":
    case "mts":
    case "cts":
      return "ts";
    case "tsx":
      return "tsx";
    case "js":
    case "mjs":
    case "cjs":
      return "js";
    case "jsx":
      return "jsx";
    case "py":
      return "python";
    case "rs":
      return "rust";
    case "go":
      return "go";
    case "sh":
    case "bash":
    case "zsh":
      return "bash";
    case "json":
    case "jsonc":
      return "json";
    case "css":
    case "scss":
      return "css";
    case "html":
    case "htm":
    case "xml":
    case "svg":
      return "html";
    case "diff":
    case "patch":
      return "diff";
    case "sql":
      return "sql";
    case "yaml":
    case "yml":
      return "yaml";
    case "md":
    case "markdown":
      return "markdown";
    default:
      return "text";
  }
}

export interface ComputedDiffResult {
  hunks: DiffHunk[];
  additions: number;
  deletions: number;
}

/**
 * Lightweight Myers-like LCS line diff for inline `edit` / `write` tool previews
 * when a daemon `FileDiffDetail` is not pre-attached.
 * Caps LCS DP size gracefully so very large edits never block the main thread.
 */
export function computeLineDiff(
  oldText: string,
  newText: string,
  startOldLine = 1,
  startNewLine = 1,
): ComputedDiffResult {
  const oldLines = oldText.length === 0 ? [] : oldText.replace(/\r\n/g, "\n").split("\n");
  const newLines = newText.length === 0 ? [] : newText.replace(/\r\n/g, "\n").split("\n");

  const lines: DiffLine[] = [];
  let additions = 0;
  let deletions = 0;

  // Fast-path: pure creation or deletion, or very large edits (>400x400 matrix)
  if (oldLines.length === 0 || newLines.length === 0 || oldLines.length * newLines.length > 160_000) {
    let oldNo = startOldLine;
    let newNo = startNewLine;
    for (const line of oldLines) {
      lines.push({ kind: "delete", content: line, oldLineNumber: oldNo++, newLineNumber: null });
      deletions++;
    }
    for (const line of newLines) {
      lines.push({ kind: "add", content: line, oldLineNumber: null, newLineNumber: newNo++ });
      additions++;
    }
  } else {
    const m = oldLines.length;
    const n = newLines.length;
    // Build LCS length table bottom-up
    const dp: Int32Array[] = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
    for (let i = m - 1; i >= 0; i--) {
      const row = dp[i]!;
      const nextRow = dp[i + 1]!;
      const oldLine = oldLines[i];
      for (let j = n - 1; j >= 0; j--) {
        if (oldLine === newLines[j]) {
          row[j] = nextRow[j + 1]! + 1;
        } else {
          const down = nextRow[j]!;
          const right = row[j + 1]!;
          row[j] = down >= right ? down : right;
        }
      }
    }

    let i = 0;
    let j = 0;
    let oldNo = startOldLine;
    let newNo = startNewLine;

    while (i < m && j < n) {
      if (oldLines[i] === newLines[j]) {
        lines.push({
          kind: "context",
          content: oldLines[i]!,
          oldLineNumber: oldNo++,
          newLineNumber: newNo++,
        });
        i++;
        j++;
      } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
        lines.push({
          kind: "delete",
          content: oldLines[i]!,
          oldLineNumber: oldNo++,
          newLineNumber: null,
        });
        deletions++;
        i++;
      } else {
        lines.push({
          kind: "add",
          content: newLines[j]!,
          oldLineNumber: null,
          newLineNumber: newNo++,
        });
        additions++;
        j++;
      }
    }

    while (i < m) {
      lines.push({
        kind: "delete",
        content: oldLines[i]!,
        oldLineNumber: oldNo++,
        newLineNumber: null,
      });
      deletions++;
      i++;
    }

    while (j < n) {
      lines.push({
        kind: "add",
        content: newLines[j]!,
        oldLineNumber: null,
        newLineNumber: newNo++,
      });
      additions++;
      j++;
    }
  }

  const header = `@@ -${startOldLine},${oldLines.length} +${startNewLine},${newLines.length} @@`;
  return {
    hunks:
      lines.length > 0
        ? [
            {
              header,
              oldStart: startOldLine,
              oldLines: oldLines.length,
              newStart: startNewLine,
              newLines: newLines.length,
              lines,
            },
          ]
        : [],
    additions,
    deletions,
  };
}
