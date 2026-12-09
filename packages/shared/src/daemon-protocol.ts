/**
 * Versioned WebSocket & HTTP protocol contract between Pi Desktop UI (`packages/desktop`)
 * and the independent Local Pi Daemon (`packages/daemon`).
 */

import type {
  PiModel,
  PiRpcEvent,
  RpcCommandPayload,
  RpcExtensionUIRequest,
  RpcExtensionUIResponse,
  RpcResponse,
  ThinkingLevel,
} from "./pi-rpc.js";
import type { ProjectSummary, SessionSummary, SessionTree } from "./session-tree.js";
import type {
  FileDiffDetail,
  GitRevertResult,
  GitRevertTarget,
  GitWorkingTreeStatus,
  SessionTimelineSummary,
  TurnDiffSnapshot,
} from "./timeline.js";

// ============================================================================
// Constants & Connection Defaults
// ============================================================================

export const DAEMON_PROTOCOL_VERSION = "1.0.0" as const;
export const DEFAULT_DAEMON_HOST = "127.0.0.1" as const;
export const DEFAULT_DAEMON_PORT = 18420 as const;
export const DAEMON_WS_PATH = "/ws" as const;
export const DAEMON_HEALTH_PATH = "/health" as const;

export type DaemonProtocolVersion = typeof DAEMON_PROTOCOL_VERSION;

// ============================================================================
// Daemon & Live Session State Types
// ============================================================================

export type LiveSessionStatus =
  | "starting"
  | "idle"
  | "streaming"
  | "compacting"
  | "retrying"
  | "waiting_ui"
  | "exited"
  | "error";

export interface LiveSessionDescriptor {
  /** Daemon-managed handle ID (stable across RPC reconnects / session switches). */
  sessionId: string;
  /** Active Pi session UUID reported by `get_state`. */
  piSessionId?: string;
  /** Path to the active JSONL session file, if persisted. */
  sessionPath?: string;
  cwd: string;
  status: LiveSessionStatus;
  pid?: number;
  startedAt: string;
  lastActivityAt: string;
  isStreaming: boolean;
  isCompacting: boolean;
  model?: PiModel;
  thinkingLevel?: ThinkingLevel;
  sessionName?: string;
  pendingUiRequestCount: number;
  exitCode?: number | null;
  exitSignal?: string | null;
  lastError?: string;
}

export interface DaemonInfo {
  name: "pi-desktop-daemon";
  version: string;
  protocolVersion: DaemonProtocolVersion;
  piVersion?: string;
  piBinPath?: string;
  agentDir: string;
  sessionsDir: string;
  pid: number;
  uptimeMs: number;
  host: string;
  port: number;
  activeSessions: number;
  connectedClients: number;
  startedAt: string;
}

export interface DaemonHealthResponse {
  ok: true;
  status: "healthy";
  daemon: DaemonInfo;
}

// ============================================================================
// Desktop Settings, Workspace, Pi Ecosystem & Diagnostics Models (Phase 2)
// ============================================================================

export type DesktopThemePreference = "light" | "dark" | "system";
export type DesktopDensity = "compact" | "comfortable";
export type DesktopEditor = "cursor" | "vscode" | "zed" | "finder" | "terminal";

export interface DesktopSettings {
  theme: DesktopThemePreference;
  fontSize: number;
  codeFontSize: number;
  density: DesktopDensity;
  reduceMotion: boolean;
  defaultEditor: DesktopEditor;
  defaultCwd?: string;
  defaultModel?: {
    provider: string;
    id: string;
  };
  defaultThinkingLevel?: ThinkingLevel;
  sidebarWidth: number;
  inspectorWidth: number;
  showArchivedSessions: boolean;
}

export interface WorkspaceFileEntry {
  relativePath: string;
  name: string;
  isDirectory: boolean;
  size?: number;
  extension?: string;
}

export interface GitBranchInfo {
  name: string;
  current: boolean;
  upstream?: string;
  ahead?: number;
  behind?: number;
}

export type PiResourceScope = "global" | "project";
export type PiResourceKind = "skill" | "extension" | "prompt" | "theme";

export interface PiResourceItem {
  name: string;
  description?: string;
  path: string;
  scope: PiResourceScope;
  kind: PiResourceKind;
}

export type PiProviderAuthType = "oauth" | "api_key" | "custom" | "unknown";

/** Non-sensitive provider auth status. Raw keys, tokens, and secrets are NEVER included. */
export interface PiProviderAuthStatus {
  provider: string;
  configured: boolean;
  authType: PiProviderAuthType;
  modelCount?: number;
}

export interface PiResourcesSnapshot {
  agentDir: string;
  skills: PiResourceItem[];
  extensions: PiResourceItem[];
  prompts: PiResourceItem[];
  themes: PiResourceItem[];
  providers: PiProviderAuthStatus[];
  piSettings?: Record<string, unknown>;
}

export type DaemonLogLevel = "info" | "warn" | "error";

export interface DaemonLogEntry {
  id: number;
  timestamp: string;
  level: DaemonLogLevel;
  source: string;
  message: string;
}

// ============================================================================
// Error Envelope
// ============================================================================

export type DaemonErrorCode =
  | "INVALID_MESSAGE"
  | "UNSUPPORTED_PROTOCOL"
  | "UNKNOWN_METHOD"
  | "NOT_IMPLEMENTED"
  | "INVALID_PARAMS"
  | "SESSION_NOT_FOUND"
  | "SESSION_ALREADY_ATTACHED"
  | "PI_SPAWN_FAILED"
  | "PI_NOT_RUNNING"
  | "PI_COMMAND_FAILED"
  | "GIT_ERROR"
  | "FS_ERROR"
  | "INTERNAL_ERROR";

export interface DaemonErrorPayload {
  code: DaemonErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

// ============================================================================
// Client -> Daemon Request Definitions
// ============================================================================

export interface DaemonMethodMap {
  "daemon.info": {
    params: Record<string, never>;
    result: DaemonInfo;
  };
  "projects.list": {
    params: {
      includeEmpty?: boolean;
      includeSessions?: boolean;
    };
    result: {
      projects: ProjectSummary[];
    };
  };
  "sessions.list": {
    params: {
      cwd?: string;
      projectDir?: string;
      limit?: number;
    };
    result: {
      sessions: SessionSummary[];
    };
  };
  "sessions.get_tree": {
    params: {
      sessionPath: string;
      sessionId?: string;
    };
    result: {
      tree: SessionTree;
    };
  };
  "sessions.list_live": {
    params: Record<string, never>;
    result: {
      sessions: LiveSessionDescriptor[];
    };
  };
  "sessions.attach": {
    params: {
      cwd: string;
      /** Resume an existing JSONL session file when provided (mode `"resume"`). */
      sessionPath?: string;
      /** Reuse an existing daemon session handle if already attached. */
      sessionId?: string;
      mode?: "new" | "resume" | "ephemeral";
      provider?: string;
      model?: string;
      name?: string;
      extraArgs?: string[];
    };
    result: {
      session: LiveSessionDescriptor;
      reused: boolean;
    };
  };
  "sessions.detach": {
    params: {
      sessionId: string;
    };
    result: {
      detached: boolean;
    };
  };
  "sessions.close": {
    params: {
      sessionId: string;
      force?: boolean;
    };
    result: {
      closed: boolean;
    };
  };
  "pi.command": {
    params: {
      sessionId: string;
      command: RpcCommandPayload;
    };
    result: {
      sessionId: string;
      response: RpcResponse;
    };
  };
  "pi.extension_ui_response": {
    params: {
      sessionId: string;
      response: RpcExtensionUIResponse;
    };
    result: {
      forwarded: boolean;
    };
  };
  "timeline.get_turns": {
    params: {
      sessionId: string;
    };
    result: {
      timeline: SessionTimelineSummary;
    };
  };
  "timeline.get_file_diff": {
    params: {
      sessionId: string;
      turnId?: string;
      filePath: string;
      includeRawUnifiedDiff?: boolean;
    };
    result: {
      diff: FileDiffDetail;
    };
  };
  "timeline.get_git_status": {
    params: {
      cwd: string;
    };
    result: {
      status: GitWorkingTreeStatus;
    };
  };
  "git.revert": {
    params: {
      target: GitRevertTarget;
    };
    result: GitRevertResult;
  };
  "git.checkout": {
    params: {
      cwd: string;
      ref: string;
      filePaths?: string[];
    };
    result: {
      success: boolean;
      checkedOutRef: string;
      restoredFiles: string[];
    };
  };
  "sessions.rename": {
    params: {
      sessionPath: string;
      name: string;
    };
    result: {
      sessionPath: string;
      name: string;
    };
  };
  "sessions.delete": {
    params: {
      sessionPaths: string[];
    };
    result: {
      deletedPaths: string[];
      trashToken: string;
      count: number;
    };
  };
  "sessions.restore": {
    params: {
      trashToken: string;
    };
    result: {
      restoredPaths: string[];
      count: number;
    };
  };
  "sessions.update_meta": {
    params: {
      sessionPath: string;
      pinned?: boolean;
      archived?: boolean;
      customTitle?: string | null;
    };
    result: {
      sessionPath: string;
      pinned: boolean;
      archived: boolean;
      customTitle?: string;
    };
  };
  "sessions.export_markdown": {
    params: {
      sessionPath: string;
    };
    result: {
      filename: string;
      markdown: string;
    };
  };
  "projects.add": {
    params: {
      cwd: string;
    };
    result: {
      project: ProjectSummary;
    };
  };
  "projects.remove": {
    params: {
      cwd: string;
    };
    result: {
      cwd: string;
      removed: boolean;
    };
  };
  "projects.update_meta": {
    params: {
      cwd: string;
      pinned?: boolean;
      hidden?: boolean;
    };
    result: {
      cwd: string;
      pinned: boolean;
      hidden: boolean;
    };
  };
  "workspace.list_files": {
    params: {
      cwd: string;
      query?: string;
      maxResults?: number;
      includeDirectories?: boolean;
    };
    result: {
      cwd: string;
      files: WorkspaceFileEntry[];
      truncated: boolean;
    };
  };
  "workspace.read_file": {
    params: {
      cwd: string;
      relativePath: string;
      maxBytes?: number;
    };
    result: {
      relativePath: string;
      content: string;
      truncated: boolean;
      binary: boolean;
      size: number;
    };
  };
  "workspace.git_branches": {
    params: {
      cwd: string;
    };
    result: {
      isGitRepo: boolean;
      currentBranch?: string;
      branches: GitBranchInfo[];
    };
  };
  "settings.get": {
    params: Record<string, never>;
    result: {
      settings: DesktopSettings;
      settingsPath: string;
    };
  };
  "settings.update": {
    params: {
      patch: Partial<DesktopSettings>;
    };
    result: {
      settings: DesktopSettings;
    };
  };
  "pi.resources": {
    params: {
      cwd?: string;
    };
    result: PiResourcesSnapshot;
  };
  "daemon.logs": {
    params: {
      limit?: number;
    };
    result: {
      entries: DaemonLogEntry[];
    };
  };
}

export type DaemonMethod = keyof DaemonMethodMap;

export type DaemonRequest<TMethod extends DaemonMethod = DaemonMethod> = {
  [M in TMethod]: {
    kind: "request";
    version: DaemonProtocolVersion;
    requestId: string;
    method: M;
    params: DaemonMethodMap[M]["params"];
  };
}[TMethod];

// ============================================================================
// Daemon -> Client Response Definitions
// ============================================================================

export type DaemonSuccessResponse<TMethod extends DaemonMethod = DaemonMethod> = {
  [M in TMethod]: {
    kind: "response";
    version: DaemonProtocolVersion;
    requestId: string;
    method: M;
    ok: true;
    data: DaemonMethodMap[M]["result"];
  };
}[TMethod];

export interface DaemonErrorResponse {
  kind: "response";
  version: DaemonProtocolVersion;
  requestId: string;
  method: string;
  ok: false;
  error: DaemonErrorPayload;
}

export type DaemonResponse<TMethod extends DaemonMethod = DaemonMethod> =
  | DaemonSuccessResponse<TMethod>
  | DaemonErrorResponse;

// ============================================================================
// Daemon -> Client Push Event Definitions
// ============================================================================

export type SessionLifecycleReason =
  | "attached"
  | "started"
  | "state_changed"
  | "detached"
  | "closed"
  | "exited"
  | "error";

export interface DaemonEventPayloadMap {
  "daemon.ready": {
    info: DaemonInfo;
  };
  "session.lifecycle": {
    session: LiveSessionDescriptor;
    reason: SessionLifecycleReason;
  };
  "pi.event": {
    sessionId: string;
    event: PiRpcEvent;
  };
  "pi.extension_ui_request": {
    sessionId: string;
    request: RpcExtensionUIRequest;
  };
  "pi.stderr": {
    sessionId: string;
    chunk: string;
  };
  "pi.process_exit": {
    sessionId: string;
    exitCode: number | null;
    signal: string | null;
    unexpected: boolean;
    stderrTail?: string;
  };
  "session.tree_updated": {
    sessionId: string;
    sessionPath?: string;
    leafId: string | null;
    entryCount: number;
  };
  "timeline.turn_diff_updated": {
    sessionId: string;
    snapshot: TurnDiffSnapshot;
  };
  "projects.updated": {
    reason: "session_created" | "session_modified" | "session_deleted" | "rescan";
  };
  "settings.updated": {
    settings: DesktopSettings;
  };
}

export type DaemonEventName = keyof DaemonEventPayloadMap;

export type DaemonEvent<TEvent extends DaemonEventName = DaemonEventName> = {
  [E in TEvent]: {
    kind: "event";
    version: DaemonProtocolVersion;
    event: E;
    timestamp: string;
    payload: DaemonEventPayloadMap[E];
  };
}[TEvent];

export type ClientToDaemonMessage = DaemonRequest;
export type DaemonToClientMessage = DaemonResponse | DaemonEvent;

// ============================================================================
// Envelope Builders & Runtime Type Guards
// ============================================================================

const DAEMON_METHODS: ReadonlySet<DaemonMethod> = new Set<DaemonMethod>([
  "daemon.info",
  "projects.list",
  "sessions.list",
  "sessions.get_tree",
  "sessions.list_live",
  "sessions.attach",
  "sessions.detach",
  "sessions.close",
  "pi.command",
  "pi.extension_ui_response",
  "timeline.get_turns",
  "timeline.get_file_diff",
  "timeline.get_git_status",
  "git.revert",
  "git.checkout",
  "sessions.rename",
  "sessions.delete",
  "sessions.restore",
  "sessions.update_meta",
  "sessions.export_markdown",
  "projects.add",
  "projects.remove",
  "projects.update_meta",
  "workspace.list_files",
  "workspace.read_file",
  "workspace.git_branches",
  "settings.get",
  "settings.update",
  "pi.resources",
  "daemon.logs",
]);

const DAEMON_EVENT_NAMES: ReadonlySet<DaemonEventName> = new Set<DaemonEventName>([
  "daemon.ready",
  "session.lifecycle",
  "pi.event",
  "pi.extension_ui_request",
  "pi.stderr",
  "pi.process_exit",
  "session.tree_updated",
  "timeline.turn_diff_updated",
  "projects.updated",
  "settings.updated",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isDaemonMethod(value: unknown): value is DaemonMethod {
  return typeof value === "string" && DAEMON_METHODS.has(value as DaemonMethod);
}

export function isDaemonEventName(value: unknown): value is DaemonEventName {
  return typeof value === "string" && DAEMON_EVENT_NAMES.has(value as DaemonEventName);
}

export function isDaemonRequest(value: unknown): value is DaemonRequest {
  if (!isRecord(value)) return false;
  return (
    value.kind === "request" &&
    typeof value.version === "string" &&
    typeof value.requestId === "string" &&
    value.requestId.length > 0 &&
    isDaemonMethod(value.method) &&
    isRecord(value.params)
  );
}

export function isDaemonResponse(value: unknown): value is DaemonResponse {
  if (!isRecord(value)) return false;
  if (
    value.kind !== "response" ||
    typeof value.version !== "string" ||
    typeof value.requestId !== "string" ||
    typeof value.method !== "string" ||
    typeof value.ok !== "boolean"
  ) {
    return false;
  }
  if (value.ok) {
    return "data" in value;
  }
  return (
    isRecord(value.error) &&
    typeof value.error.code === "string" &&
    typeof value.error.message === "string"
  );
}

export function isDaemonEvent(value: unknown): value is DaemonEvent {
  if (!isRecord(value)) return false;
  return (
    value.kind === "event" &&
    typeof value.version === "string" &&
    isDaemonEventName(value.event) &&
    typeof value.timestamp === "string" &&
    isRecord(value.payload)
  );
}

export function isDaemonToClientMessage(value: unknown): value is DaemonToClientMessage {
  return isDaemonResponse(value) || isDaemonEvent(value);
}

export function createDaemonRequest<TMethod extends DaemonMethod>(
  requestId: string,
  method: TMethod,
  params: DaemonMethodMap[TMethod]["params"],
): DaemonRequest<TMethod> {
  return {
    kind: "request",
    version: DAEMON_PROTOCOL_VERSION,
    requestId,
    method,
    params,
  } as DaemonRequest<TMethod>;
}

export function createDaemonSuccessResponse<TMethod extends DaemonMethod>(
  requestId: string,
  method: TMethod,
  data: DaemonMethodMap[TMethod]["result"],
): DaemonSuccessResponse<TMethod> {
  return {
    kind: "response",
    version: DAEMON_PROTOCOL_VERSION,
    requestId,
    method,
    ok: true,
    data,
  } as DaemonSuccessResponse<TMethod>;
}

export function createDaemonErrorResponse(
  requestId: string,
  method: string,
  code: DaemonErrorCode,
  message: string,
  details?: Record<string, unknown>,
): DaemonErrorResponse {
  return {
    kind: "response",
    version: DAEMON_PROTOCOL_VERSION,
    requestId,
    method,
    ok: false,
    error: details ? { code, message, details } : { code, message },
  };
}

export function createDaemonEvent<TEvent extends DaemonEventName>(
  event: TEvent,
  payload: DaemonEventPayloadMap[TEvent],
  timestamp = new Date().toISOString(),
): DaemonEvent<TEvent> {
  return {
    kind: "event",
    version: DAEMON_PROTOCOL_VERSION,
    event,
    timestamp,
    payload,
  } as DaemonEvent<TEvent>;
}

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: DaemonErrorCode; error: string; requestId?: string; method?: string };

export function parseClientMessage(raw: string): ParseResult<ClientToDaemonMessage> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return {
      ok: false,
      code: "INVALID_MESSAGE",
      error: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  if (!isRecord(parsed) || parsed.kind !== "request") {
    return {
      ok: false,
      code: "INVALID_MESSAGE",
      error: "Expected a DaemonRequest envelope with kind='request'",
    };
  }

  const requestId = typeof parsed.requestId === "string" ? parsed.requestId : undefined;
  const method = typeof parsed.method === "string" ? parsed.method : undefined;

  if (parsed.version !== DAEMON_PROTOCOL_VERSION) {
    return {
      ok: false,
      code: "UNSUPPORTED_PROTOCOL",
      error: `Unsupported protocol version: ${String(parsed.version)} (expected ${DAEMON_PROTOCOL_VERSION})`,
      requestId,
      method,
    };
  }

  if (!requestId) {
    return {
      ok: false,
      code: "INVALID_MESSAGE",
      error: "Missing non-empty string requestId",
      method,
    };
  }

  if (!isDaemonMethod(method)) {
    return {
      ok: false,
      code: "UNKNOWN_METHOD",
      error: `Unknown daemon method: ${String(parsed.method)}`,
      requestId,
      method,
    };
  }

  if (!isRecord(parsed.params)) {
    return {
      ok: false,
      code: "INVALID_PARAMS",
      error: `Expected object params for method '${method}'`,
      requestId,
      method,
    };
  }

  return { ok: true, value: parsed as unknown as ClientToDaemonMessage };
}

export function parseDaemonMessage(raw: string): ParseResult<DaemonToClientMessage> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return {
      ok: false,
      code: "INVALID_MESSAGE",
      error: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  if (!isDaemonToClientMessage(parsed)) {
    return {
      ok: false,
      code: "INVALID_MESSAGE",
      error: "Message is neither a valid DaemonResponse nor a valid DaemonEvent",
    };
  }

  return { ok: true, value: parsed };
}
