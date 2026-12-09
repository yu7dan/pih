import type { DiffHunk } from "@pi-desktop/shared";
import { computeLineDiff } from "./format.js";
import type { StageToolCall } from "./types.js";

export function normalizeToolName(name: string): string {
  return name.replace(/^pi_/, "").toLowerCase();
}

export function getStringArg(
  args: Record<string, unknown>,
  ...keys: string[]
): string | undefined {
  for (const key of keys) {
    const val = args[key];
    if (typeof val === "string" && val.length > 0) return val;
  }
  return undefined;
}

export function getNumberArg(
  args: Record<string, unknown>,
  ...keys: string[]
): number | undefined {
  for (const key of keys) {
    const val = args[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
  }
  return undefined;
}

export function extractToolFilePath(toolCall: StageToolCall): string | undefined {
  const args = toolCall.arguments as Record<string, unknown>;
  return getStringArg(args, "path", "filePath", "file_path", "Path");
}

export function extractLineRangePill(args: Record<string, unknown>): string | undefined {
  const offset = getNumberArg(args, "offset", "startLine", "start_line");
  const limit = getNumberArg(args, "limit");
  const endLine = getNumberArg(args, "endLine", "end_line");

  if (offset !== undefined && endLine !== undefined) {
    return `L${offset}–L${endLine}`;
  }
  if (offset !== undefined && limit !== undefined) {
    return `L${offset}–L${offset + Math.max(0, limit - 1)}`;
  }
  if (offset !== undefined) {
    return `L${offset}+`;
  }
  if (limit !== undefined) {
    return `L1–L${limit}`;
  }
  return undefined;
}

export function extractCompactArgSummary(args: Record<string, unknown>): string {
  const keys = Object.keys(args);
  if (keys.length === 0) return "";
  const parts: string[] = [];
  for (const key of keys.slice(0, 3)) {
    const val = args[key];
    if (val === undefined || val === null) continue;
    let formatted: string;
    if (typeof val === "string") {
      const compact = val.replace(/\s+/g, " ").trim();
      formatted = compact.length > 42 ? `"${compact.slice(0, 39)}…"` : `"${compact}"`;
    } else if (typeof val === "number" || typeof val === "boolean") {
      formatted = String(val);
    } else if (Array.isArray(val)) {
      formatted = `[${val.length}]`;
    } else {
      formatted = "{…}";
    }
    parts.push(`${key}=${formatted}`);
  }
  if (keys.length > 3) parts.push(`+${keys.length - 3}`);
  return parts.join(" · ");
}

export interface EditDiffData {
  hunks: DiffHunk[];
  additions: number;
  deletions: number;
}

export function extractEditDiffData(toolCall: StageToolCall): EditDiffData | null {
  if (toolCall.diff && toolCall.diff.hunks.length > 0) {
    return {
      hunks: toolCall.diff.hunks,
      additions: toolCall.diff.additions,
      deletions: toolCall.diff.deletions,
    };
  }

  const args = toolCall.arguments as Record<string, unknown>;
  const nameLower = normalizeToolName(toolCall.name);

  const oldText = getStringArg(args, "oldText", "old_text", "oldString", "Target");
  const newText =
    typeof args.newText === "string"
      ? args.newText
      : typeof args.new_text === "string"
        ? args.new_text
        : typeof args.newString === "string"
          ? args.newString
          : typeof args.Replacement === "string"
            ? args.Replacement
            : undefined;

  if (oldText !== undefined && newText !== undefined) {
    return computeLineDiff(oldText, newText);
  }

  if (Array.isArray(args.edits) && args.edits.length > 0) {
    const hunks: DiffHunk[] = [];
    let additions = 0;
    let deletions = 0;
    for (const rawEdit of args.edits) {
      if (!rawEdit || typeof rawEdit !== "object") continue;
      const rec = rawEdit as Record<string, unknown>;
      const o =
        typeof rec.oldText === "string"
          ? rec.oldText
          : typeof rec.Target === "string"
            ? rec.Target
            : "";
      const n =
        typeof rec.newText === "string"
          ? rec.newText
          : typeof rec.Replacement === "string"
            ? rec.Replacement
            : "";
      if (o.length === 0 && n.length === 0) continue;
      const diff = computeLineDiff(o, n);
      hunks.push(...diff.hunks);
      additions += diff.additions;
      deletions += diff.deletions;
    }
    if (hunks.length > 0) {
      return { hunks, additions, deletions };
    }
  }

  if (nameLower === "write" || nameLower.endsWith("_write")) {
    const content =
      typeof args.content === "string"
        ? args.content
        : typeof args.Content === "string"
          ? args.Content
          : undefined;
    if (content !== undefined) {
      return computeLineDiff("", content);
    }
  }

  return null;
}

export interface BashToolDetails {
  command: string;
  exitCode?: number;
  cancelled?: boolean;
  truncated?: boolean;
  fullOutputPath?: string;
}

export function getBashDetails(toolCall: StageToolCall): BashToolDetails {
  const args = toolCall.arguments as Record<string, unknown>;
  const command = getStringArg(args, "command", "cmd", "CommandLine") ?? "";
  const details =
    toolCall.details && typeof toolCall.details === "object"
      ? (toolCall.details as Record<string, unknown>)
      : undefined;

  let exitCode =
    details && typeof details.exitCode === "number" ? details.exitCode : undefined;
  if (exitCode === undefined && toolCall.status === "done") {
    exitCode = toolCall.isError ? 1 : 0;
  } else if (exitCode === undefined && toolCall.status === "error") {
    exitCode = 1;
  }

  return {
    command,
    exitCode,
    cancelled:
      details && typeof details.cancelled === "boolean" ? details.cancelled : undefined,
    truncated:
      details && typeof details.truncated === "boolean" ? details.truncated : undefined,
    fullOutputPath:
      details && typeof details.fullOutputPath === "string"
        ? details.fullOutputPath
        : undefined,
  };
}

export function formatToolVerbLabel(name: string): string {
  const clean = normalizeToolName(name);
  switch (clean) {
    case "read":
      return "Read";
    case "edit":
      return "Edit";
    case "write":
      return "Write";
    case "bash":
      return "Bash";
    case "grep":
      return "Grep";
    case "find":
      return "Find";
    case "ls":
      return "List";
    default:
      return name.replace(/^pi_/, "");
  }
}
