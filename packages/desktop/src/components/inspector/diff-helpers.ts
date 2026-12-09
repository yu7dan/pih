import type {
  FileChangeStatus,
  FileDiffDetail,
  TurnDiffSnapshot,
} from "@pi-desktop/shared";
import type { BashExecutionItem, StreamTurnItem } from "../../state/index.js";

export interface DiffStatsSummary {
  readonly totalFiles: number;
  readonly totalAdditions: number;
  readonly totalDeletions: number;
  readonly turnsWithChanges: number;
}

export function summarizeTurnDiffs(
  turns: readonly TurnDiffSnapshot[],
): DiffStatsSummary {
  const uniqueFiles = new Set<string>();
  let totalAdditions = 0;
  let totalDeletions = 0;
  let turnsWithChanges = 0;

  for (const turn of turns) {
    if (turn.files.length > 0) {
      turnsWithChanges += 1;
    }
    totalAdditions += turn.totalAdditions;
    totalDeletions += turn.totalDeletions;
    for (const file of turn.files) {
      uniqueFiles.add(file.path);
    }
  }

  return {
    totalFiles: uniqueFiles.size,
    totalAdditions,
    totalDeletions,
    turnsWithChanges,
  };
}

export interface FileDiffLineCounts {
  readonly added: number;
  readonly deleted: number;
  readonly context: number;
  readonly hunks: number;
}

export function computeFileDiffLineStats(detail: FileDiffDetail): FileDiffLineCounts {
  let added = 0;
  let deleted = 0;
  let context = 0;

  for (const hunk of detail.hunks) {
    for (const line of hunk.lines) {
      if (line.kind === "add") added += 1;
      else if (line.kind === "delete") deleted += 1;
      else if (line.kind === "context") context += 1;
    }
  }

  return {
    added,
    deleted,
    context,
    hunks: detail.hunks.length,
  };
}

export interface GitStatusBadgeMeta {
  readonly letter: string;
  readonly tone: "added" | "modified" | "deleted" | "renamed" | "untracked";
  readonly title: string;
}

export function getGitStatusMeta(status: FileChangeStatus): GitStatusBadgeMeta {
  switch (status) {
    case "added":
      return { letter: "A", tone: "added", title: "Added" };
    case "modified":
      return { letter: "M", tone: "modified", title: "Modified" };
    case "deleted":
      return { letter: "D", tone: "deleted", title: "Deleted" };
    case "renamed":
      return { letter: "R", tone: "renamed", title: "Renamed" };
    case "copied":
      return { letter: "C", tone: "renamed", title: "Copied" };
    case "untracked":
      return { letter: "U", tone: "untracked", title: "Untracked" };
    case "typechange":
    default:
      return { letter: "T", tone: "modified", title: "Type changed" };
  }
}

export function isDirtyOverwriteError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("confirmdirtyoverwrite") ||
    lower.includes("post-turn edits") ||
    lower.includes("refusing to overwrite")
  );
}

export function extractBashHistoryFromItems(
  items: readonly StreamTurnItem[],
): BashExecutionItem[] {
  const results: BashExecutionItem[] = [];
  for (const item of items) {
    if (item.kind === "bash") {
      results.push(item.bash);
    }
  }
  return results;
}

export function formatShortTime(timestamp: string | number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}
