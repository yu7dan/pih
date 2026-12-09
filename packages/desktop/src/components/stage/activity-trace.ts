import { splitFilePath } from "./format.js";
import { extractToolFilePath, getStringArg, normalizeToolName } from "./tool-helpers.js";
import type { StageAssistantBlock, StageToolCall } from "./types.js";

export type GroupedAssistantSegment =
  | {
      kind: "thinking";
      block: Extract<StageAssistantBlock, { type: "thinking" }>;
      key: string;
    }
  | {
      kind: "text";
      block: Extract<StageAssistantBlock, { type: "text" }>;
      key: string;
    }
  | {
      kind: "tools";
      tools: StageToolCall[];
      key: string;
    };

/**
 * Groups consecutive `toolCall` blocks inside an assistant turn into a single
 * collapsible activity segment while preserving exact order of interleaved
 * `thinking` and `text` blocks.
 */
export function groupAssistantBlocks(
  blocks: readonly StageAssistantBlock[],
): GroupedAssistantSegment[] {
  const segments: GroupedAssistantSegment[] = [];
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i]!;
    if (block.type === "toolCall") {
      const prev = segments[segments.length - 1];
      if (prev && prev.kind === "tools") {
        prev.tools.push(block.toolCall);
      } else {
        segments.push({
          kind: "tools",
          tools: [block.toolCall],
          key: `tools-${block.toolCall.id}`,
        });
      }
    } else if (block.type === "thinking") {
      segments.push({
        kind: "thinking",
        block,
        key: block.id ?? `thinking-${i}`,
      });
    } else {
      segments.push({
        kind: "text",
        block,
        key: block.id ?? `text-${i}`,
      });
    }
  }
  return segments;
}

/**
 * Single standalone `bash`, `edit`, or `write` calls render directly as compact
 * expandable monochrome rows without an extra group wrapper. Multiple consecutive
 * tool calls (or exploration calls like read/grep/find/ls) collapse into an
 * `ActivityTraceGroup`.
 */
export function shouldCollapseAsActivityGroup(
  tools: readonly StageToolCall[],
): boolean {
  if (tools.length === 0) return false;
  if (tools.length >= 2) return true;
  const sole = tools[0]!;
  const base = normalizeToolName(sole.name);
  return base !== "bash" && base !== "edit" && base !== "write";
}

function isFileMutatingTool(tool: StageToolCall): boolean {
  const base = normalizeToolName(tool.name);
  if (base === "edit" || base === "write" || base.endsWith("_edit") || base.endsWith("_write")) {
    return true;
  }
  if (tool.diff && tool.diff.hunks.length > 0) {
    return true;
  }
  if (tool.nestedCalls?.some((child) => isFileMutatingTool(child))) {
    return true;
  }
  return false;
}

/**
 * Returns true if any tool call in an assistant turn edited or wrote files
 * (used to gate the hover "Inspect changes" turn action).
 */
export function didTurnTouchFiles(blocks: readonly StageAssistantBlock[]): boolean {
  for (const block of blocks) {
    if (block.type === "toolCall" && isFileMutatingTool(block.toolCall)) {
      return true;
    }
  }
  return false;
}

export interface ActivityTraceSummary {
  label: string;
  totalCount: number;
  completedCount: number;
  completedRatio: number;
  hasRunning: boolean;
  hasError: boolean;
  earliestStartedAt: number | undefined;
  settledDurationMs: number | undefined;
}

function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function shortTargetName(tool: StageToolCall): string | undefined {
  const filePath = extractToolFilePath(tool);
  if (filePath) {
    return splitFilePath(filePath).base || filePath;
  }
  const args = tool.arguments as Record<string, unknown>;
  const cmd = getStringArg(args, "command", "cmd", "CommandLine");
  if (cmd) {
    const first = cmd.trim().split(/\s+/).slice(0, 2).join(" ");
    return first.length > 26 ? `${first.slice(0, 23)}…` : first;
  }
  const pat = getStringArg(args, "pattern", "query", "glob");
  if (pat) {
    return pat.length > 24 ? `${pat.slice(0, 21)}…` : pat;
  }
  return undefined;
}

function countByCategory(tools: readonly StageToolCall[]) {
  let reads = 0;
  let edits = 0;
  let commands = 0;
  let searches = 0;
  let other = 0;

  let singleReadTarget: string | undefined;
  let singleEditTarget: string | undefined;
  let singleCommandTarget: string | undefined;

  for (const tool of tools) {
    const base = normalizeToolName(tool.name);
    if (base === "read") {
      reads += 1;
      singleReadTarget = shortTargetName(tool);
    } else if (base === "edit" || base === "write" || base.endsWith("_edit") || base.endsWith("_write")) {
      edits += 1;
      singleEditTarget = shortTargetName(tool);
    } else if (base === "bash") {
      commands += 1;
      singleCommandTarget = shortTargetName(tool);
    } else if (base === "grep" || base === "find" || base === "ls") {
      searches += 1;
    } else {
      other += 1;
    }
  }

  return {
    reads,
    edits,
    commands,
    searches,
    other,
    singleReadTarget,
    singleEditTarget,
    singleCommandTarget,
  };
}

function buildActiveLabel(tools: readonly StageToolCall[]): string {
  const running = tools.filter((t) => t.status === "running");
  const counts = countByCategory(running.length > 0 ? running : tools);
  const parts: string[] = [];

  if (counts.reads > 0) {
    parts.push(
      counts.reads === 1 && counts.singleReadTarget
        ? `Reading ${counts.singleReadTarget}`
        : `Reading ${pluralize(counts.reads, "file", "files")}`,
    );
  }
  if (counts.searches > 0) {
    parts.push(
      counts.searches === 1
        ? "Searching workspace"
        : `Running ${pluralize(counts.searches, "search", "searches")}`,
    );
  }
  if (counts.edits > 0) {
    parts.push(
      counts.edits === 1 && counts.singleEditTarget
        ? `Editing ${counts.singleEditTarget}`
        : `Editing ${pluralize(counts.edits, "file", "files")}`,
    );
  }
  if (counts.commands > 0) {
    parts.push(
      counts.commands === 1 && counts.singleCommandTarget
        ? `Running ${counts.singleCommandTarget}`
        : `Running ${pluralize(counts.commands, "command", "commands")}`,
    );
  }
  if (counts.other > 0) {
    parts.push(`Running ${pluralize(counts.other, "tool", "tools")}`);
  }

  return parts.length > 0 ? parts.join(" · ") : "Working…";
}

function buildSettledLabel(tools: readonly StageToolCall[]): string {
  const counts = countByCategory(tools);
  const parts: string[] = [];

  if (counts.reads > 0) {
    parts.push(
      counts.reads === 1 && counts.singleReadTarget
        ? `Read ${counts.singleReadTarget}`
        : `Read ${pluralize(counts.reads, "file", "files")}`,
    );
  }
  if (counts.searches > 0) {
    parts.push(
      counts.searches === 1
        ? "Searched workspace"
        : `Ran ${pluralize(counts.searches, "search", "searches")}`,
    );
  }
  if (counts.edits > 0) {
    parts.push(
      counts.edits === 1 && counts.singleEditTarget
        ? `Edited ${counts.singleEditTarget}`
        : `Edited ${pluralize(counts.edits, "file", "files")}`,
    );
  }
  if (counts.commands > 0) {
    parts.push(`Ran ${pluralize(counts.commands, "command", "commands")}`);
  }
  if (counts.other > 0) {
    parts.push(`Ran ${pluralize(counts.other, "tool", "tools")}`);
  }

  return parts.length > 0 ? parts.join(" · ") : "Completed activity";
}

export function summarizeToolActivity(
  tools: readonly StageToolCall[],
): ActivityTraceSummary {
  const totalCount = tools.length;
  let completedCount = 0;
  let hasRunning = false;
  let hasError = false;
  let earliestStartedAt: number | undefined;
  let latestEndedAt: number | undefined;
  let summedDurations = 0;
  let hasExplicitDuration = false;

  for (const tool of tools) {
    if (tool.status === "running") {
      hasRunning = true;
    } else {
      completedCount += 1;
    }
    if (tool.status === "error" || tool.isError) {
      hasError = true;
    }
    if (earliestStartedAt === undefined || tool.startedAt < earliestStartedAt) {
      earliestStartedAt = tool.startedAt;
    }
    if (tool.endedAt !== undefined) {
      if (latestEndedAt === undefined || tool.endedAt > latestEndedAt) {
        latestEndedAt = tool.endedAt;
      }
    }
    if (tool.durationMs !== undefined) {
      summedDurations += tool.durationMs;
      hasExplicitDuration = true;
    }
  }

  let settledDurationMs: number | undefined;
  if (!hasRunning) {
    if (earliestStartedAt !== undefined && latestEndedAt !== undefined && latestEndedAt >= earliestStartedAt) {
      settledDurationMs = latestEndedAt - earliestStartedAt;
    } else if (hasExplicitDuration) {
      settledDurationMs = summedDurations;
    }
  }

  const completedRatio = totalCount > 0 ? completedCount / totalCount : 1;
  const label = hasRunning ? buildActiveLabel(tools) : buildSettledLabel(tools);

  return {
    label,
    totalCount,
    completedCount,
    completedRatio,
    hasRunning,
    hasError,
    earliestStartedAt,
    settledDurationMs,
  };
}
