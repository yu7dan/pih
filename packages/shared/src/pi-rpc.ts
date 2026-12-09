/**
 * Exact Pi 1.7.0 `--mode rpc` wire protocol types, message/content models,
 * streaming events, Extension UI subprotocol, runtime guards, and strict
 * LF-only JSONL framing helpers.
 *
 * Grounded directly in `@earendil-works/pi-coding-agent@1.7.0`,
 * `@earendil-works/pi-agent-core@1.7.0`, and `@earendil-works/pi-ai@1.7.0`.
 */

import type { SessionEntry, SessionTreeNode } from "./session-tree.js";

export const PI_COMPATIBLE_VERSION = "1.7.0" as const;

// ============================================================================
// JSON Primitives & Model / Reasoning Enums
// ============================================================================

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | readonly JsonValue[]
  | JsonObject;

export type JsonObject = {
  [key: string]: JsonValue;
};

/**
 * Pi 1.7.0 thinking/reasoning levels.
 * Note: `"xhigh"` and `"max"` are exposed only when supported by the active model.
 */
export type ThinkingLevel =
  | "off"
  | "minimal"
  | "low"
  | "medium"
  | "high"
  | "xhigh"
  | "max";

export const THINKING_LEVELS: readonly ThinkingLevel[] = [
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
] as const;

export type ModelThinkingLevel = ThinkingLevel;

export type QueueMode = "all" | "one-at-a-time";

export type StopReason =
  | "pending"
  | "stop"
  | "length"
  | "toolUse"
  | "error"
  | "aborted"
  | "deferred";

export type CompactionReason = "manual" | "threshold" | "overflow";

export type QueuedInputDisposition = "handled" | "queued";
export type PromptDisposition = QueuedInputDisposition | "started";

// ============================================================================
// Content Blocks
// ============================================================================

export interface TextContent {
  type: "text";
  text: string;
  /** Opaque provider-specific message metadata. */
  textSignature?: string;
}

export interface ImageContent {
  type: "image";
  /** Base64-encoded image bytes. */
  data: string;
  /** Media type such as `"image/png"` or `"image/jpeg"`. */
  mimeType: string;
}

export interface ThinkingContent {
  type: "thinking";
  thinking: string;
  /** Opaque provider-specific replay signature. */
  thinkingSignature?: string;
  /** True when thinking text was redacted by safety filters while keeping `thinkingSignature`. */
  redacted?: boolean;
}

export interface ToolCall {
  type: "toolCall";
  id: string;
  name: string;
  arguments: JsonObject;
  thoughtSignature?: string;
  /** OpenAI Responses namespace for dynamically loaded or namespaced tools. */
  namespace?: string;
  /** Present if the model emitted malformed JSON arguments (`arguments` is then `{}`). */
  argumentsError?: string;
}

export type AssistantContentBlock = TextContent | ThinkingContent | ToolCall;
export type UserContentBlock = TextContent | ImageContent;

// ============================================================================
// Usage, Diagnostics, Deferred Handles, Nested Tool Calls
// ============================================================================

export interface UsageCost {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  total: number;
  /** True when `total` is provider-reported billed cost rather than a catalog estimate. */
  totalFromProvider?: boolean;
}

export interface Usage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  /** Subset of `cacheWrite` written with 1-hour retention (Anthropic). */
  cacheWrite1h?: number;
  /** Reasoning/thinking tokens; already included in `output`. */
  reasoning?: number;
  /** Image output tokens; already included in `output`. */
  imageOutput?: number;
  totalTokens: number;
  cost: UsageCost;
}

export interface DiagnosticErrorInfo {
  name?: string;
  message: string;
  stack?: string;
  code?: string | number;
}

export interface AssistantMessageDiagnostic {
  type: string;
  timestamp: number;
  error?: DiagnosticErrorInfo;
  details?: JsonObject;
}

export interface DeferredHandle {
  provider: string;
  modelId: string;
  api: string;
  id: string;
  expiresAt?: number;
  pollAfterMs?: number;
  data?: JsonValue;
}

export interface NestedToolCallRecord {
  id: string;
  name: string;
  arguments?: JsonObject;
  argumentsBytes?: number;
  status: "ok" | "error" | "unfinished";
  durationMs?: number;
  error?: string;
}

export interface NestedToolCalls {
  calls: NestedToolCallRecord[];
  complete: boolean;
}

// ============================================================================
// Tool Definitions & Agent Messages
// ============================================================================

export interface ToolDefinitionSchema {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  constrainedSampling?:
    | false
    | { type: "json_schema"; strict: "prefer" | "require" }
    | { type: "grammar"; variants: Partial<Record<"openai_lark" | "openai_regex", string>> };
}

export interface ToolReference {
  name: string;
}

export interface SystemMessage {
  role: "system";
  content: string | TextContent[];
  sections?: Record<string, string | null>;
  toolsAdded?: ToolDefinitionSchema[];
  toolsRemoved?: ToolReference[];
  /** Unix timestamp in milliseconds. */
  timestamp: number;
}

export interface UserMessage {
  role: "user";
  content: string | UserContentBlock[];
  /** Unix timestamp in milliseconds. */
  timestamp: number;
}

export interface AssistantMessage {
  role: "assistant";
  content: AssistantContentBlock[];
  api: string;
  provider: string;
  model: string;
  responseModel?: string;
  responseId?: string;
  providerThinkingLevel?: string;
  thinkingLevel?: ModelThinkingLevel;
  diagnostics?: AssistantMessageDiagnostic[];
  usage: Usage;
  stopReason: StopReason;
  deferred?: DeferredHandle;
  errorMessage?: string;
  rawStopReason?: string;
  endTurn?: boolean;
  /** Unix timestamp in milliseconds when the request started. */
  timestamp: number;
  /** Elapsed milliseconds from start to completion, when recorded. */
  durationMs?: number;
}

export interface ToolResultMessage<TDetails = JsonValue> {
  role: "toolResult";
  toolCallId: string;
  toolName: string;
  content: UserContentBlock[];
  details?: TDetails;
  usage?: Usage;
  nestedCalls?: NestedToolCalls;
  isError: boolean;
  /** Unix timestamp in milliseconds. */
  timestamp: number;
  durationMs?: number;
}

export interface BashExecutionMessage {
  role: "bashExecution";
  command: string;
  output: string;
  exitCode: number | undefined;
  cancelled: boolean;
  truncated: boolean;
  fullOutputPath?: string;
  fullOutputError?: string;
  excludeFromContext?: boolean;
  /** Unix timestamp in milliseconds. */
  timestamp: number;
}

export interface CustomMessage<T = unknown> {
  role: "custom";
  customType: string;
  content: string | UserContentBlock[];
  display: boolean;
  details?: T;
  /** Unix timestamp in milliseconds. */
  timestamp: number;
}

export interface BranchSummaryMessage {
  role: "branchSummary";
  summary: string;
  fromId: string | null;
  /** Unix timestamp in milliseconds. */
  timestamp: number;
}

export interface CompactionSummaryMessage {
  role: "compactionSummary";
  summary: string;
  tokensBefore: number;
  /** Unix timestamp in milliseconds. */
  timestamp: number;
}

export type BaseMessage =
  | SystemMessage
  | UserMessage
  | AssistantMessage
  | ToolResultMessage;

export type AgentMessage =
  | BaseMessage
  | BashExecutionMessage
  | CustomMessage
  | BranchSummaryMessage
  | CompactionSummaryMessage;

// ============================================================================
// Model Metadata & Resource / Slash Command Metadata
// ============================================================================

export type ModelInputModality = "text" | "image";

export interface ModelCostRates {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

export interface ModelCostTier extends ModelCostRates {
  inputTokensAbove: number;
}

export interface ModelCost extends ModelCostRates {
  imageOutput?: number;
  tiers?: ModelCostTier[];
}

export interface ModelPromptCache {
  short?: number;
  long?: number;
}

export type ThinkingLevelMap = Partial<Record<ModelThinkingLevel, string | null>>;

export interface ModelImageResizeOptions {
  maxWidth?: number;
  maxHeight?: number;
  maxBytes?: number;
  jpegQuality?: number;
}

export interface ModelImageInputLimits {
  resize?: ModelImageResizeOptions;
  maxPerMessage?: number;
  maxPerRequest?: number;
}

export interface ModelInputLimits {
  maxRequestBytes?: number;
  images?: ModelImageInputLimits;
}

/**
 * Complete Pi 1.7.0 chat model definition returned by `get_state`, `set_model`,
 * `cycle_model`, and `get_available_models`.
 */
export interface PiModel {
  type?: "chat";
  id: string;
  name: string;
  api: string;
  provider: string;
  baseUrl: string;
  reasoning: boolean;
  input: ModelInputModality[];
  inputLimits?: ModelInputLimits;
  contextWindow: number;
  maxTokens: number;
  cost: ModelCost;
  headers?: Record<string, string>;
  thinkingLevelMap?: ThinkingLevelMap;
  promptCache?: ModelPromptCache;
  samplingParams?: Record<string, unknown>;
  samplingParamsByThinkingLevel?: Partial<Record<ModelThinkingLevel, Record<string, unknown>>>;
  compat?: Record<string, unknown>;
}

export type SourceScope = "user" | "project" | "temporary";
export type SourceOrigin = "package" | "top-level";

export interface SourceInfo {
  path: string;
  source: string;
  scope: SourceScope;
  origin: SourceOrigin;
  baseDir?: string;
  changelogPath?: string;
}

/** Discoverable slash command returned by `get_commands`. */
export interface RpcSlashCommand {
  /** Command name without leading slash (skills are prefixed with `skill:`). */
  name: string;
  description?: string;
  source: "extension" | "prompt" | "skill";
  sourceInfo: SourceInfo;
}

// ============================================================================
// Compaction, Bash, Session Stats, Session State
// ============================================================================

export interface CompactionDetails {
  readFiles: string[];
  modifiedFiles: string[];
}

export interface CompactionResult<T = unknown> {
  summary: string;
  firstKeptEntryId: string;
  tokensBefore: number;
  estimatedTokensAfter?: number;
  usage?: Usage;
  details?: T;
}

export interface BashResult {
  output: string;
  exitCode: number | undefined;
  cancelled: boolean;
  truncated: boolean;
  fullOutputPath?: string;
  fullOutputError?: string;
}

export interface ContextUsage {
  /** Estimated context tokens, or `null` right after compaction before the next response. */
  tokens: number | null;
  contextWindow: number;
  /** Percentage of context window used, or `null` when `tokens` is `null`. */
  percent: number | null;
}

export interface SessionStats {
  sessionFile: string | undefined;
  sessionId: string;
  userMessages: number;
  assistantMessages: number;
  toolCalls: number;
  toolResults: number;
  totalMessages: number;
  tokens: {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
    total: number;
  };
  cost: number;
  contextUsage?: ContextUsage;
}

export interface RpcSessionState {
  model?: PiModel;
  thinkingLevel: ThinkingLevel;
  isStreaming: boolean;
  isCompacting: boolean;
  steeringMode: QueueMode;
  followUpMode: QueueMode;
  sessionFile?: string;
  sessionId: string;
  sessionName?: string;
  autoCompactionEnabled: boolean;
  messageCount: number;
  pendingMessageCount: number;
}

// ============================================================================
// Stdin Commands (All 33 Pi 1.7.0 RPC Commands)
// ============================================================================

export type RpcCommand =
  | {
      id?: string;
      type: "prompt";
      message: string;
      images?: ImageContent[];
      streamingBehavior?: "steer" | "followUp";
    }
  | {
      id?: string;
      type: "steer";
      message: string;
      images?: ImageContent[];
    }
  | {
      id?: string;
      type: "follow_up";
      message: string;
      images?: ImageContent[];
    }
  | { id?: string; type: "abort" }
  | { id?: string; type: "clear_queue" }
  | { id?: string; type: "new_session"; parentSession?: string }
  | { id?: string; type: "get_state" }
  | { id?: string; type: "set_model"; provider: string; modelId: string }
  | { id?: string; type: "cycle_model" }
  | { id?: string; type: "get_available_models" }
  | { id?: string; type: "set_thinking_level"; level: ThinkingLevel }
  | { id?: string; type: "cycle_thinking_level" }
  | { id?: string; type: "get_available_thinking_levels" }
  | { id?: string; type: "set_steering_mode"; mode: QueueMode }
  | { id?: string; type: "set_follow_up_mode"; mode: QueueMode }
  | { id?: string; type: "compact"; customInstructions?: string }
  | { id?: string; type: "set_auto_compaction"; enabled: boolean }
  | { id?: string; type: "set_auto_retry"; enabled: boolean }
  | { id?: string; type: "abort_retry" }
  | { id?: string; type: "bash"; command: string; excludeFromContext?: boolean }
  | { id?: string; type: "abort_bash" }
  | { id?: string; type: "get_session_stats" }
  | { id?: string; type: "export_html"; outputPath?: string }
  | { id?: string; type: "switch_session"; sessionPath: string }
  | { id?: string; type: "fork"; entryId: string }
  | { id?: string; type: "clone" }
  | { id?: string; type: "get_fork_messages" }
  | { id?: string; type: "get_entries"; since?: string }
  | { id?: string; type: "get_tree" }
  | { id?: string; type: "get_last_assistant_text" }
  | { id?: string; type: "set_session_name"; name: string }
  | { id?: string; type: "get_messages" }
  | { id?: string; type: "get_commands" };

export type RpcCommandType = RpcCommand["type"];

/** Helper distributing `Omit<T, "id">` over the `RpcCommand` union. */
export type RpcCommandPayload = RpcCommand extends infer T
  ? T extends RpcCommand
    ? Omit<T, "id">
    : never
  : never;

// ============================================================================
// Stdout Command Responses
// ============================================================================

export interface RpcErrorResponse {
  id?: string;
  type: "response";
  command: string;
  success: false;
  error: string;
}

export type RpcSuccessResponse =
  | {
      id?: string;
      type: "response";
      command: "prompt";
      success: true;
      data: { disposition: PromptDisposition };
    }
  | {
      id?: string;
      type: "response";
      command: "steer";
      success: true;
      data: { disposition: QueuedInputDisposition };
    }
  | {
      id?: string;
      type: "response";
      command: "follow_up";
      success: true;
      data: { disposition: QueuedInputDisposition };
    }
  | { id?: string; type: "response"; command: "abort"; success: true }
  | {
      id?: string;
      type: "response";
      command: "clear_queue";
      success: true;
      data: { steering: string[]; followUp: string[] };
    }
  | {
      id?: string;
      type: "response";
      command: "new_session";
      success: true;
      data: { cancelled: boolean };
    }
  | {
      id?: string;
      type: "response";
      command: "get_state";
      success: true;
      data: RpcSessionState;
    }
  | {
      id?: string;
      type: "response";
      command: "set_model";
      success: true;
      data: PiModel;
    }
  | {
      id?: string;
      type: "response";
      command: "cycle_model";
      success: true;
      data: {
        model: PiModel;
        thinkingLevel: ThinkingLevel;
        isScoped: boolean;
      } | null;
    }
  | {
      id?: string;
      type: "response";
      command: "get_available_models";
      success: true;
      data: { models: PiModel[] };
    }
  | { id?: string; type: "response"; command: "set_thinking_level"; success: true }
  | {
      id?: string;
      type: "response";
      command: "cycle_thinking_level";
      success: true;
      data: { level: ThinkingLevel } | null;
    }
  | {
      id?: string;
      type: "response";
      command: "get_available_thinking_levels";
      success: true;
      data: { levels: ThinkingLevel[] };
    }
  | { id?: string; type: "response"; command: "set_steering_mode"; success: true }
  | { id?: string; type: "response"; command: "set_follow_up_mode"; success: true }
  | {
      id?: string;
      type: "response";
      command: "compact";
      success: true;
      data: CompactionResult;
    }
  | { id?: string; type: "response"; command: "set_auto_compaction"; success: true }
  | { id?: string; type: "response"; command: "set_auto_retry"; success: true }
  | { id?: string; type: "response"; command: "abort_retry"; success: true }
  | {
      id?: string;
      type: "response";
      command: "bash";
      success: true;
      data: BashResult;
    }
  | { id?: string; type: "response"; command: "abort_bash"; success: true }
  | {
      id?: string;
      type: "response";
      command: "get_session_stats";
      success: true;
      data: SessionStats;
    }
  | {
      id?: string;
      type: "response";
      command: "export_html";
      success: true;
      data: { path: string };
    }
  | {
      id?: string;
      type: "response";
      command: "switch_session";
      success: true;
      data: { cancelled: boolean };
    }
  | {
      id?: string;
      type: "response";
      command: "fork";
      success: true;
      data: { text?: string; cancelled: boolean };
    }
  | {
      id?: string;
      type: "response";
      command: "clone";
      success: true;
      data: { cancelled: boolean };
    }
  | {
      id?: string;
      type: "response";
      command: "get_fork_messages";
      success: true;
      data: { messages: Array<{ entryId: string; text: string }> };
    }
  | {
      id?: string;
      type: "response";
      command: "get_entries";
      success: true;
      data: { entries: SessionEntry[]; leafId: string | null };
    }
  | {
      id?: string;
      type: "response";
      command: "get_tree";
      success: true;
      data: { tree: SessionTreeNode[]; leafId: string | null };
    }
  | {
      id?: string;
      type: "response";
      command: "get_last_assistant_text";
      success: true;
      data: { text: string | null };
    }
  | { id?: string; type: "response"; command: "set_session_name"; success: true }
  | {
      id?: string;
      type: "response";
      command: "get_messages";
      success: true;
      data: { messages: AgentMessage[] };
    }
  | {
      id?: string;
      type: "response";
      command: "get_commands";
      success: true;
      data: { commands: RpcSlashCommand[] };
    };

export type RpcResponse = RpcSuccessResponse | RpcErrorResponse;

export type RpcSuccessResponseFor<TCommand extends RpcCommandType> = Extract<
  RpcSuccessResponse,
  { command: TCommand }
>;

// ============================================================================
// Streaming Wire Events (Delta-Only `JsonAgentSessionEvent` + RPC-Only Events)
// ============================================================================

/**
 * Wire-format `assistantMessageEvent` inside `message_update` records.
 * Pi 1.7.0 strips cumulative `partial` snapshots to keep stream size linear,
 * and adds `id` + `toolName` directly onto `toolcall_start`.
 */
export type JsonAssistantMessageEvent =
  | { type: "start" }
  | { type: "text_start"; contentIndex: number }
  | { type: "text_delta"; contentIndex: number; delta: string }
  | { type: "text_end"; contentIndex: number; content: string }
  | { type: "thinking_start"; contentIndex: number }
  | { type: "thinking_delta"; contentIndex: number; delta: string }
  | { type: "thinking_end"; contentIndex: number; content: string }
  | { type: "toolcall_start"; contentIndex: number; id: string; toolName: string }
  | { type: "toolcall_delta"; contentIndex: number; delta: string }
  | { type: "toolcall_end"; contentIndex: number; toolCall: ToolCall }
  | {
      type: "done";
      reason: Extract<StopReason, "stop" | "length" | "toolUse" | "deferred">;
      message: AssistantMessage;
    }
  | {
      type: "error";
      reason: Extract<StopReason, "aborted" | "error">;
      error: AssistantMessage;
    };

export interface ToolExecutionPartialResult {
  content: UserContentBlock[];
  details?: unknown;
  structuredContent?: JsonValue;
  usage?: Usage;
  isError?: boolean;
  terminate?: boolean;
}

/**
 * Session event shape emitted on stdout by Pi 1.7.0 `--mode rpc` and `--mode json`.
 */
export type JsonAgentSessionEvent =
  | { type: "agent_start" }
  | { type: "agent_end"; messages: AgentMessage[]; willRetry: boolean }
  | { type: "agent_settled"; aborted: boolean }
  | { type: "turn_start" }
  | { type: "turn_end"; message: AgentMessage; toolResults: ToolResultMessage[] }
  | { type: "message_start"; message: AgentMessage }
  | {
      type: "message_update";
      usage: Usage;
      assistantMessageEvent: JsonAssistantMessageEvent;
    }
  | { type: "message_end"; message: AgentMessage }
  | {
      type: "tool_execution_start";
      toolCallId: string;
      toolName: string;
      args: unknown;
      /** Present when a tool invoked another tool via `ctx.executeTool()`. */
      parentToolCallId?: string;
    }
  | {
      type: "tool_execution_update";
      toolCallId: string;
      toolName: string;
      args: unknown;
      partialResult: ToolExecutionPartialResult | unknown;
      parentToolCallId?: string;
    }
  | {
      type: "tool_execution_end";
      toolCallId: string;
      toolName: string;
      result: ToolExecutionPartialResult | unknown;
      isError: boolean;
      durationMs?: number;
      parentToolCallId?: string;
    }
  | {
      type: "queue_update";
      steering: readonly string[];
      followUp: readonly string[];
    }
  | { type: "entry_appended"; entry: SessionEntry }
  | { type: "session_info_changed"; name: string | undefined }
  | { type: "thinking_level_changed"; level: ThinkingLevel }
  | { type: "compaction_start"; reason: CompactionReason }
  | {
      type: "compaction_end";
      reason: CompactionReason;
      result: CompactionResult | undefined;
      aborted: boolean;
      willRetry: boolean;
      errorMessage?: string;
    }
  | {
      type: "auto_retry_start";
      attempt: number;
      maxAttempts: number;
      delayMs: number;
      errorMessage: string;
    }
  | {
      type: "auto_retry_end";
      success: boolean;
      attempt: number;
      finalError?: string;
    }
  | {
      type: "summarization_retry_scheduled";
      attempt: number;
      maxAttempts: number;
      delayMs: number;
      errorMessage: string;
    }
  | { type: "summarization_retry_attempt_start"; source: "branchSummary" }
  | {
      type: "summarization_retry_attempt_start";
      source: "compaction";
      reason: CompactionReason;
    }
  | { type: "summarization_retry_finished" }
  | { type: "bash_execution_update"; id?: string; delta: string };

/** RPC-only diagnostic event emitted when an extension handler throws. */
export interface RpcExtensionErrorEvent {
  type: "extension_error";
  extensionPath: string;
  event: string;
  error: string;
}

/** Complete set of non-response, non-UI events emitted on Pi RPC stdout. */
export type PiRpcEvent = JsonAgentSessionEvent | RpcExtensionErrorEvent;

export type PiRpcEventType = PiRpcEvent["type"];

export const PI_RPC_EVENT_TYPES: ReadonlySet<PiRpcEventType> = new Set<PiRpcEventType>([
  "agent_start",
  "agent_end",
  "agent_settled",
  "turn_start",
  "turn_end",
  "message_start",
  "message_update",
  "message_end",
  "tool_execution_start",
  "tool_execution_update",
  "tool_execution_end",
  "queue_update",
  "entry_appended",
  "session_info_changed",
  "thinking_level_changed",
  "compaction_start",
  "compaction_end",
  "auto_retry_start",
  "auto_retry_end",
  "summarization_retry_scheduled",
  "summarization_retry_attempt_start",
  "summarization_retry_finished",
  "bash_execution_update",
  "extension_error",
]);

// ============================================================================
// Extension UI Subprotocol
// ============================================================================

/** Dialog methods block Pi until the client replies with `extension_ui_response`. */
export type RpcExtensionUIDialogRequest =
  | {
      type: "extension_ui_request";
      id: string;
      method: "select";
      title: string;
      options: string[];
      timeout?: number;
    }
  | {
      type: "extension_ui_request";
      id: string;
      method: "confirm";
      title: string;
      message: string;
      timeout?: number;
    }
  | {
      type: "extension_ui_request";
      id: string;
      method: "input";
      title: string;
      placeholder?: string;
      timeout?: number;
    }
  | {
      type: "extension_ui_request";
      id: string;
      method: "editor";
      title: string;
      prefill?: string;
    };

/** Fire-and-forget Extension UI notifications expect no response. */
export type RpcExtensionUINotificationRequest =
  | {
      type: "extension_ui_request";
      id: string;
      method: "notify";
      message: string;
      notifyType?: "info" | "warning" | "error";
    }
  | {
      type: "extension_ui_request";
      id: string;
      method: "setStatus";
      statusKey: string;
      statusText: string | undefined;
    }
  | {
      type: "extension_ui_request";
      id: string;
      method: "setWidget";
      widgetKey: string;
      widgetLines: string[] | undefined;
      widgetPlacement?: "aboveEditor" | "belowEditor";
    }
  | {
      type: "extension_ui_request";
      id: string;
      method: "setTitle";
      title: string;
    }
  | {
      type: "extension_ui_request";
      id: string;
      method: "set_editor_text";
      text: string;
    };

export type RpcExtensionUIRequest =
  | RpcExtensionUIDialogRequest
  | RpcExtensionUINotificationRequest;

export type RpcExtensionUIResponse =
  | { type: "extension_ui_response"; id: string; value: string }
  | { type: "extension_ui_response"; id: string; confirmed: boolean }
  | { type: "extension_ui_response"; id: string; cancelled: true };

export type PiRpcStdoutRecord = RpcResponse | PiRpcEvent | RpcExtensionUIRequest;
export type PiRpcStdinRecord = RpcCommand | RpcExtensionUIResponse;

// ============================================================================
// Runtime Type Guards
// ============================================================================

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const DIALOG_UI_METHODS = new Set(["select", "confirm", "input", "editor"]);
const ALL_UI_METHODS = new Set([
  "select",
  "confirm",
  "input",
  "editor",
  "notify",
  "setStatus",
  "setWidget",
  "setTitle",
  "set_editor_text",
]);

export function isRpcResponse(value: unknown): value is RpcResponse {
  if (!isRecord(value)) return false;
  if (value.type !== "response") return false;
  if (typeof value.command !== "string") return false;
  if (typeof value.success !== "boolean") return false;
  if (value.id !== undefined && typeof value.id !== "string") return false;
  if (value.success === false && typeof value.error !== "string") return false;
  return true;
}

export function isRpcExtensionUIRequest(value: unknown): value is RpcExtensionUIRequest {
  if (!isRecord(value)) return false;
  return (
    value.type === "extension_ui_request" &&
    typeof value.id === "string" &&
    typeof value.method === "string" &&
    ALL_UI_METHODS.has(value.method)
  );
}

export function isRpcExtensionUIDialogRequest(
  value: unknown,
): value is RpcExtensionUIDialogRequest {
  return isRpcExtensionUIRequest(value) && DIALOG_UI_METHODS.has(value.method);
}

export function isRpcExtensionUIResponse(value: unknown): value is RpcExtensionUIResponse {
  if (!isRecord(value)) return false;
  if (value.type !== "extension_ui_response" || typeof value.id !== "string") return false;
  return (
    typeof value.value === "string" ||
    typeof value.confirmed === "boolean" ||
    value.cancelled === true
  );
}

export function isPiRpcEvent(value: unknown): value is PiRpcEvent {
  if (!isRecord(value) || typeof value.type !== "string") return false;
  return PI_RPC_EVENT_TYPES.has(value.type as PiRpcEventType);
}

export function isPiRpcStdoutRecord(value: unknown): value is PiRpcStdoutRecord {
  return isRpcResponse(value) || isRpcExtensionUIRequest(value) || isPiRpcEvent(value);
}

// ============================================================================
// Strict LF-Only JSONL Framing Helpers (Pi 1.7.0 Requirement)
// ============================================================================

/**
 * Serialize one RPC command or Extension UI response as a strict LF-terminated JSONL line.
 * Never emits CRLF; valid Unicode separators (U+2028/U+2029) remain inside JSON strings.
 */
export function serializeJsonlRecord(record: PiRpcStdinRecord | Record<string, unknown>): string {
  return `${JSON.stringify(record)}\n`;
}

export interface JsonlSplitResult {
  /** Complete, non-empty JSONL lines extracted from the buffer. */
  lines: string[];
  /** Trailing incomplete fragment to prepend to the next stdout chunk. */
  remainder: string;
}

/**
 * Split a UTF-8 buffer strictly on LF (`\n`), stripping an optional preceding CR (`\r`).
 *
 * Unlike Node's `readline`, this NEVER splits on `U+2028` (Line Separator) or
 * `U+2029` (Paragraph Separator), which are valid inside JSON strings emitted by Pi.
 */
export function splitJsonlBuffer(buffer: string): JsonlSplitResult {
  const lines: string[] = [];
  let start = 0;

  while (true) {
    const lfIndex = buffer.indexOf("\n", start);
    if (lfIndex === -1) {
      return { lines, remainder: buffer.slice(start) };
    }

    const end = lfIndex > start && buffer.charCodeAt(lfIndex - 1) === 0x0d ? lfIndex - 1 : lfIndex;
    if (end > start) {
      lines.push(buffer.slice(start, end));
    }
    start = lfIndex + 1;
  }
}
