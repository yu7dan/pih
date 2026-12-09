import type {
  AgentMessage,
  CompactionReason,
  CompactionResult,
  DaemonInfo,
  ImageContent,
  JsonObject,
  LiveSessionDescriptor,
  NestedToolCalls,
  PiModel,
  PiRpcEvent,
  ProjectSummary,
  PromptDisposition,
  QueueMode,
  QueuedInputDisposition,
  RpcExtensionUIDialogRequest,
  RpcExtensionUIRequest,
  RpcExtensionUIResponse,
  RpcSessionState,
  RpcSlashCommand,
  SessionEntry,
  SessionStats,
  SessionSummary,
  StopReason,
  ThinkingLevel,
  ToolExecutionPartialResult,
  Usage,
  UserContentBlock,
} from "@pi-desktop/shared";
import type { DesktopTheme } from "../env.js";
import type { DaemonConnectionStatus } from "../lib/daemon-client.js";

// ============================================================================
// Streaming & Hydrated Conversation View Models
// ============================================================================

export interface ThinkingSegment {
  contentIndex: number;
  text: string;
  isStreaming: boolean;
  redacted?: boolean;
  startedAt?: number;
  endedAt?: number;
  durationMs?: number;
}

export interface TextSegment {
  contentIndex: number;
  text: string;
  isStreaming: boolean;
}

export type ToolCallStatus = "streaming_args" | "pending" | "running" | "done" | "error";

export interface ToolCallItem {
  id: string;
  contentIndex?: number;
  name: string;
  arguments: JsonObject;
  /** Accumulated JSON argument delta text while streaming toolcall arguments. */
  rawArgumentsJson: string;
  argumentsError?: string;
  status: ToolCallStatus;
  parentToolCallId?: string;
  /** Nested sub-tool executions invoked via `ctx.executeTool()` (`parentToolCallId`). */
  children: ToolCallItem[];
  partialResult?: ToolExecutionPartialResult | unknown;
  result?: ToolExecutionPartialResult | unknown;
  resultContent?: UserContentBlock[];
  isError: boolean;
  startedAt?: number;
  endedAt?: number;
  durationMs?: number;
  nestedCalls?: NestedToolCalls;
}

export type AssistantContentSegment =
  | { kind: "thinking"; contentIndex: number; segment: ThinkingSegment }
  | { kind: "text"; contentIndex: number; segment: TextSegment }
  | { kind: "toolCall"; contentIndex: number; toolCallId: string };

export interface BashExecutionItem {
  id: string;
  command: string;
  output: string;
  exitCode?: number;
  cancelled: boolean;
  truncated: boolean;
  fullOutputPath?: string;
  excludeFromContext?: boolean;
  status: "running" | "done" | "error" | "cancelled";
  timestamp: number;
}

export interface UserTurnItem {
  kind: "user";
  id: string;
  entryId?: string;
  text: string;
  images: ImageContent[];
  timestamp: number;
  source?: "prompt" | "steer" | "follow_up";
}

export interface AssistantTurnItem {
  kind: "assistant";
  id: string;
  entryId?: string;
  /** Ordered content blocks preserving exact Pi `contentIndex` interleaving. */
  blocks: AssistantContentSegment[];
  thinkingSegments: ThinkingSegment[];
  /** Concatenated assistant prose across text segments. */
  text: string;
  /** Top-level tool calls in this assistant message (each may contain nested `children`). */
  toolCalls: ToolCallItem[];
  isStreaming: boolean;
  model?: string;
  provider?: string;
  thinkingLevel?: ThinkingLevel;
  usage?: Usage;
  stopReason?: StopReason;
  errorMessage?: string;
  timestamp: number;
  durationMs?: number;
}

export interface BashTurnItem {
  kind: "bash";
  id: string;
  entryId?: string;
  bash: BashExecutionItem;
}

export interface CompactionTurnItem {
  kind: "compaction";
  id: string;
  entryId?: string;
  summary: string;
  tokensBefore: number;
  timestamp: number;
}

export interface BranchSummaryTurnItem {
  kind: "branch_summary";
  id: string;
  entryId?: string;
  summary: string;
  fromId: string | null;
  timestamp: number;
}

export interface CustomTurnItem {
  kind: "custom";
  id: string;
  entryId?: string;
  customType: string;
  content: string;
  display: boolean;
  timestamp: number;
}

export interface SystemNoticeTurnItem {
  kind: "system_notice";
  id: string;
  level: "info" | "warning" | "error";
  title: string;
  detail?: string;
  timestamp: number;
}

export type StreamTurnItem =
  | UserTurnItem
  | AssistantTurnItem
  | BashTurnItem
  | CompactionTurnItem
  | BranchSummaryTurnItem
  | CustomTurnItem
  | SystemNoticeTurnItem;

// ============================================================================
// Extension UI, Notifications, Status Pills, Widgets & Runtime Metadata
// ============================================================================

export interface ExtensionDialogItem {
  request: RpcExtensionUIDialogRequest;
  receivedAt: number;
  /** Absolute expiry timestamp when the dialog carries a server-side `timeout`. */
  expiresAt?: number;
}

export interface DesktopToastAction {
  label: string;
  onClick: () => void | Promise<void>;
}

export interface DesktopToast {
  id: string;
  message: string;
  notifyType: "info" | "warning" | "error";
  timestamp: number;
  durationMs?: number;
  action?: DesktopToastAction;
}

export type NotificationToast = DesktopToast;

export interface StatusPill {
  key: string;
  text: string;
}

export interface WidgetItem {
  key: string;
  lines: string[];
  placement: "aboveEditor" | "belowEditor";
}

export interface RetryState {
  kind: "assistant" | "summarization";
  attempt: number;
  maxAttempts?: number;
  delayMs?: number;
  errorMessage?: string;
  source?: "branchSummary" | "compaction";
  reason?: CompactionReason;
  startedAt: number;
}

export interface CompactionState {
  active: boolean;
  reason?: CompactionReason;
  startedAt?: number;
  lastResult?: CompactionResult;
  lastError?: string;
}

export interface QueuedMessagesState {
  steering: string[];
  followUp: string[];
}

export type SessionRuntimePhase =
  | "idle"
  | "thinking"
  | "streaming"
  | "tool_running"
  | "compacting"
  | "retrying"
  | "awaiting_ui"
  | "error";

export interface EditorTextOverride {
  text: string;
  seq: number;
}

export interface ActiveSessionViewState {
  sessionId: string;
  piSessionId?: string;
  sessionPath?: string;
  sessionName?: string;
  cwd: string;
  descriptor: LiveSessionDescriptor | null;
  hydrated: boolean;
  hydrating: boolean;
  model: PiModel | null;
  thinkingLevel: ThinkingLevel;
  availableModels: PiModel[];
  availableThinkingLevels: ThinkingLevel[];
  commands: RpcSlashCommand[];
  stats: SessionStats | null;
  steeringMode: QueueMode;
  followUpMode: QueueMode;
  autoCompactionEnabled: boolean;
  /**
   * True from `agent_start` (or `prompt` returning `"started"`) until `agent_settled`.
   * Intentionally remains true across `agent_end(willRetry: true)` until Pi settles.
   */
  isAgentRunning: boolean;
  isStreaming: boolean;
  willRetry: boolean;
  aborted: boolean;
  phase: SessionRuntimePhase;
  runStartedAt: number | null;
  turnCount: number;
  items: StreamTurnItem[];
  activeAssistantId: string | null;
  activeToolCallIds: string[];
  queued: QueuedMessagesState;
  compaction: CompactionState;
  retry: RetryState | null;
  pendingDialogs: ExtensionDialogItem[];
  statusPills: Record<string, StatusPill>;
  widgets: Record<string, WidgetItem>;
  notifications: NotificationToast[];
  windowTitle: string | null;
  editorTextOverride: EditorTextOverride | null;
  lastError: string | null;
  lastUpdatedAt: number;
}

// ============================================================================
// Reducer Actions
// ============================================================================

export type SessionReducerAction =
  | { type: "SET_HYDRATING"; hydrating: boolean }
  | { type: "UPDATE_DESCRIPTOR"; descriptor: LiveSessionDescriptor; now?: number }
  | { type: "HYDRATE_STATE"; state: RpcSessionState; now?: number }
  | { type: "HYDRATE_MESSAGES"; messages: AgentMessage[]; now?: number }
  | { type: "HYDRATE_ENTRIES"; entries: SessionEntry[]; now?: number }
  | { type: "HYDRATE_MODELS"; models: PiModel[]; now?: number }
  | { type: "HYDRATE_THINKING_LEVELS"; levels: ThinkingLevel[]; now?: number }
  | { type: "HYDRATE_COMMANDS"; commands: RpcSlashCommand[]; now?: number }
  | { type: "HYDRATE_STATS"; stats: SessionStats; now?: number }
  | { type: "PI_EVENT"; event: PiRpcEvent; now?: number }
  | {
      type: "PROMPT_RESULT";
      message: string;
      disposition: PromptDisposition;
      streamingBehavior?: "steer" | "followUp";
      now?: number;
    }
  | {
      type: "STEER_RESULT";
      message: string;
      disposition: QueuedInputDisposition;
      now?: number;
    }
  | {
      type: "FOLLOW_UP_RESULT";
      message: string;
      disposition: QueuedInputDisposition;
      now?: number;
    }
  | { type: "CLEAR_QUEUE_RESULT"; now?: number }
  | { type: "BASH_STARTED"; id: string; command: string; excludeFromContext?: boolean; now?: number }
  | {
      type: "BASH_FINISHED";
      id: string;
      command: string;
      output: string;
      exitCode: number | undefined;
      cancelled: boolean;
      truncated: boolean;
      fullOutputPath?: string;
      now?: number;
    }
  | { type: "EXTENSION_UI_REQUEST"; request: RpcExtensionUIRequest; now?: number }
  | { type: "EXTENSION_UI_RESPONDED"; id: string; now?: number }
  | { type: "DISMISS_NOTIFICATION"; id: string }
  | { type: "SET_MODEL_OPTIMISTIC"; model: PiModel; now?: number }
  | { type: "SET_THINKING_LEVEL_OPTIMISTIC"; level: ThinkingLevel; now?: number }
  | { type: "SET_ERROR"; message: string | null; now?: number }
  | { type: "PROCESS_EXIT"; exitCode: number | null; signal: string | null; unexpected: boolean; stderrTail?: string; now?: number };

// ============================================================================
// React Context Value & Shell Contracts (Shared with Stage / Overlay Consumers)
// ============================================================================

export interface RestoredQueueText {
  steering: string[];
  followUp: string[];
}

export interface PiDesktopContextValue {
  // Connection & Daemon
  connectionStatus: DaemonConnectionStatus;
  daemonInfo: DaemonInfo | null;
  connectionError: string | null;
  wsUrl: string;
  reconnectDaemon: () => Promise<void>;

  // Workspace Discovery
  projects: ProjectSummary[];
  sessions: SessionSummary[];
  liveSessions: LiveSessionDescriptor[];
  isLoadingWorkspace: boolean;
  refreshWorkspace: () => Promise<void>;

  // Active Session State
  activeSessionId: string | null;
  activeSession: ActiveSessionViewState | null;
  sessionsById: Record<string, ActiveSessionViewState>;

  // Session Lifecycle Actions
  startNewSession: (
    cwd: string,
    options?: { provider?: string; model?: string; name?: string },
  ) => Promise<string | null>;
  resumeSession: (cwd: string, sessionPath: string) => Promise<string | null>;
  selectLiveSession: (sessionId: string) => Promise<void>;
  closeSession: (sessionId: string, force?: boolean) => Promise<void>;
  openFolderAndStartSession: () => Promise<string | null>;
  deselectSession: () => void;

  // Pi Command Actions (operate on active session)
  sendPrompt: (
    message: string,
    images?: ImageContent[],
    streamingBehavior?: "steer" | "followUp",
  ) => Promise<PromptDisposition | null>;
  sendSteer: (message: string, images?: ImageContent[]) => Promise<QueuedInputDisposition | null>;
  sendFollowUp: (message: string, images?: ImageContent[]) => Promise<QueuedInputDisposition | null>;
  clearQueue: () => Promise<RestoredQueueText>;
  abortRun: () => Promise<RestoredQueueText>;
  runBash: (command: string, excludeFromContext?: boolean) => Promise<void>;
  abortBash: () => Promise<void>;
  setModel: (provider: string, modelId: string) => Promise<void>;
  setThinkingLevel: (level: ThinkingLevel) => Promise<void>;
  cycleThinkingLevel: () => Promise<void>;
  compactSession: (customInstructions?: string) => Promise<void>;
  renameSession: (name: string) => Promise<void>;
  respondExtensionUI: (response: RpcExtensionUIResponse) => Promise<void>;
  dismissNotification: (id: string) => void;
  refreshActiveSessionStats: () => Promise<void>;

  // Shell & Theme State
  theme: DesktopTheme;
  setTheme: (theme: DesktopTheme) => void;
  toggleTheme: () => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  toggleCommandPalette: () => void;
  /** Draft text restored after Esc-to-cancel `clear_queue` + `abort`, consumed by Composer. */
  restoredDraft: { text: string; seq: number } | null;
}

/**
 * Clean prop contract for pluggable Stage / Overlay components (Phase 1 Worker 3 integration).
 */
export interface StageSlotProps {
  session: ActiveSessionViewState;
  onRespondExtensionUI: (response: RpcExtensionUIResponse) => Promise<void>;
  onDismissNotification: (id: string) => void;
  onCompact: () => Promise<void>;
}
