import type {
  FileDiffDetail,
  ImageContent,
  JsonObject,
  StopReason,
  ThinkingLevel,
  Usage,
} from "@pi-desktop/shared";

/**
 * Image attachment displayed inside user prompts or tool results.
 * Extends Pi 1.7.0 `ImageContent` with optional display metadata.
 */
export interface StageImageAttachment extends ImageContent {
  name?: string;
  sizeBytes?: number;
}

export type StageToolCallStatus = "running" | "done" | "error";

/**
 * Structured representation of a Pi tool call (including live streaming state
 * and Pi 1.7.0 nested sub-tool calls via `parentToolCallId`).
 */
export interface StageToolCall {
  id: string;
  name: string;
  arguments: JsonObject | Record<string, unknown>;
  status: StageToolCallStatus;
  /** Unix timestamp in milliseconds when execution began. */
  startedAt: number;
  /** Unix timestamp in milliseconds when execution settled. */
  endedAt?: number;
  /** Explicit duration in milliseconds if reported by Pi. */
  durationMs?: number;
  /** Streaming partial output text while `status === "running"`. */
  partialText?: string;
  /** Final text output after execution settles. */
  resultText?: string;
  /** Image outputs returned by the tool, if any. */
  resultImages?: StageImageAttachment[];
  isError?: boolean;
  /** Optional rich diff payload (e.g. from TurnDiffSnapshot or edit tool details). */
  diff?: FileDiffDetail;
  /** Optional structured details payload from Pi `ToolResultMessage`. */
  details?: unknown;
  /** Present when the model emitted malformed JSON arguments. */
  argumentsError?: string;
  /** Parent tool call ID when spawned via `ctx.executeTool()`. */
  parentToolCallId?: string;
  /** Child tool calls invoked within this tool execution (Pi 1.7.0). */
  nestedCalls?: StageToolCall[];
}

export interface StageThinkingBlock {
  type: "thinking";
  id?: string;
  thinking: string;
  redacted?: boolean;
  isStreaming?: boolean;
  startedAt?: number;
  endedAt?: number;
  durationMs?: number;
}

export interface StageTextBlock {
  type: "text";
  id?: string;
  text: string;
  isStreaming?: boolean;
}

export interface StageToolCallBlock {
  type: "toolCall";
  toolCall: StageToolCall;
}

export type StageAssistantBlock =
  | StageThinkingBlock
  | StageTextBlock
  | StageToolCallBlock;

export type StageUserDeliveryMode = "prompt" | "steer" | "follow_up";

export interface StageUserMessage {
  kind: "user";
  id: string;
  /** Unix timestamp in milliseconds. */
  timestamp: number;
  text: string;
  images?: StageImageAttachment[];
  deliveryMode?: StageUserDeliveryMode;
  turnNumber?: number;
  entryId?: string;
  branchLabel?: string;
}

export interface StageAssistantMessage {
  kind: "assistant";
  id: string;
  /** Unix timestamp in milliseconds. */
  timestamp: number;
  blocks: StageAssistantBlock[];
  model?: string;
  provider?: string;
  thinkingLevel?: ThinkingLevel;
  isStreaming?: boolean;
  startedAt?: number;
  elapsedMs?: number;
  stopReason?: StopReason;
  errorMessage?: string;
  usage?: Usage;
  turnNumber?: number;
  entryId?: string;
}

export interface StageBashMessage {
  kind: "bash";
  id: string;
  /** Unix timestamp in milliseconds. */
  timestamp: number;
  command: string;
  output: string;
  exitCode?: number;
  cancelled?: boolean;
  truncated?: boolean;
  isRunning?: boolean;
  startedAt?: number;
  endedAt?: number;
  fullOutputPath?: string;
  excludeFromContext?: boolean;
  turnNumber?: number;
  entryId?: string;
}

export interface StageCompactionMessage {
  kind: "compaction";
  id: string;
  /** Unix timestamp in milliseconds. */
  timestamp: number;
  summary: string;
  tokensBefore: number;
  estimatedTokensAfter?: number;
  readFiles?: string[];
  modifiedFiles?: string[];
  entryId?: string;
}

export interface StageBranchSummaryMessage {
  kind: "branchSummary";
  id: string;
  /** Unix timestamp in milliseconds. */
  timestamp: number;
  summary: string;
  fromId: string | null;
  entryId?: string;
}

export interface StageCustomMessage {
  kind: "custom";
  id: string;
  /** Unix timestamp in milliseconds. */
  timestamp: number;
  customType: string;
  text: string;
  images?: StageImageAttachment[];
  display?: boolean;
  details?: unknown;
  entryId?: string;
}

export type StageMessageItem =
  | StageUserMessage
  | StageAssistantMessage
  | StageBashMessage
  | StageCompactionMessage
  | StageBranchSummaryMessage
  | StageCustomMessage;

export type StagePhase =
  | "idle"
  | "thinking"
  | "streaming"
  | "tool"
  | "compacting"
  | "retrying"
  | "awaiting_ui"
  | "error";

export interface StageStatusPill {
  key: string;
  text: string;
}

export interface StageWidget {
  key: string;
  lines: string[];
  placement?: "aboveEditor" | "belowEditor";
}

export interface StageLiveStatus {
  phase: StagePhase;
  activeToolName?: string;
  activeToolTarget?: string;
  startedAt?: number;
  retryAttempt?: number;
  retryMax?: number;
  retryDelayMs?: number;
  retryReason?: string;
  queuedSteers: string[];
  queuedFollowUps: string[];
  statusPills: StageStatusPill[];
  widgets: StageWidget[];
  usage?: Usage;
  contextPercent?: number | null;
  errorMessage?: string;
}

export interface ConversationStageProps {
  messages: StageMessageItem[];
  liveStatus: StageLiveStatus;
  /** Optional workspace/project name shown in the empty drafting canvas. */
  workspaceName?: string;
  /** Optional git branch label shown in the empty drafting canvas. */
  gitBranch?: string;
  /** Active model display label (optional metadata for empty state). */
  activeModelName?: string;
  /** Extra bottom clearance in px (e.g. to accommodate the floating composer). */
  bottomInsetPx?: number;
  /** Invoked when the user clicks an external link inside markdown prose. */
  onOpenExternal?: (url: string) => void;
  /** Invoked when the user requests to open a file path from a tool card. */
  onOpenFile?: (filePath: string, line?: number) => void;
  /** Invoked when the user clicks "Steer" on a diff line inside an edit/write card. */
  onSteerDiffLine?: (filePath: string, lineNumber: number, lineText: string) => void;
  /** Invoked when the user clicks "Fork from here" on a turn footer. */
  onForkFromEntry?: (entryId: string) => void;
  /** Invoked when the user clicks "Inspect Diff" on a turn footer. */
  onInspectTurnDiff?: (turnNumber: number) => void;
  /** Invoked when the user clears queued steer/follow-up messages from the status bar. */
  onClearQueue?: () => void;
  /** Invoked when the user aborts a retry countdown or active run from the status bar. */
  onAbort?: () => void;
  /** Optional click handler for quick starter prompts in the empty state. */
  onSelectStarterPrompt?: (prompt: string) => void;
  /** Optional custom className on the stage root. */
  className?: string;
}

export interface MarkdownProseProps {
  content: string;
  isStreaming?: boolean;
  showCodeLineNumbers?: boolean;
  onOpenExternal?: (url: string) => void;
  className?: string;
}

export interface ThinkingBlockProps {
  thinking: string;
  redacted?: boolean;
  isStreaming?: boolean;
  startedAt?: number;
  endedAt?: number;
  durationMs?: number;
  defaultOpen?: boolean;
}

export interface BashCardProps {
  command: string;
  output: string;
  exitCode?: number;
  cancelled?: boolean;
  truncated?: boolean;
  isRunning?: boolean;
  startedAt?: number;
  endedAt?: number;
  durationMs?: number;
  fullOutputPath?: string;
  excludeFromContext?: boolean;
  /** Compact variant when rendered inside a ToolCallCard stack. */
  embedded?: boolean;
  defaultOpen?: boolean;
}

export interface ToolCallCardProps {
  toolCall: StageToolCall;
  /** Nesting depth (0 for top-level tool calls, >0 for Pi 1.7.0 nested calls). */
  depth?: number;
  defaultOpen?: boolean;
  onOpenFile?: (filePath: string, line?: number) => void;
  onSteerDiffLine?: (filePath: string, lineNumber: number, lineText: string) => void;
}

export interface TurnStatusBarProps {
  liveStatus: StageLiveStatus;
  onClearQueue?: () => void;
  onAbort?: () => void;
  className?: string;
}
