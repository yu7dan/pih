/**
 * Pi 1.7.0 JSONL session format (`~/.pi/agent/sessions`) and enriched
 * SessionTree / ProjectSummary / SessionSummary types for workspace & history UX.
 *
 * Grounded directly in `@earendil-works/pi-coding-agent@1.7.0` `SessionManager`.
 */

import type {
  AgentMessage,
  AssistantMessage,
  CustomMessage,
  ImageContent,
  SystemMessage,
  TextContent,
  ToolResultMessage,
  Usage,
  UserMessage,
} from "./pi-rpc.js";
import type { LiveSessionStatus } from "./daemon-protocol.js";

export const CURRENT_SESSION_VERSION = 3 as const;

// ============================================================================
// Raw Pi JSONL Session File Entries
// ============================================================================

export interface SessionHeader {
  type: "session";
  version?: number;
  id: string;
  /** ISO 8601 creation timestamp. */
  timestamp: string;
  cwd: string;
  /** Path to parent session JSONL when created via `/fork`, `/clone`, or `new_session`. */
  parentSession?: string;
}

export interface SessionEntryBase {
  type: string;
  /** Usually an 8-char hex ID; may fall back to a full UUID. */
  id: string;
  /** Parent entry ID, or `null` for a root entry. */
  parentId: string | null;
  /** ISO 8601 timestamp. */
  timestamp: string;
}

export interface SessionMessageEntry extends SessionEntryBase {
  type: "message";
  message: AgentMessage;
}

export interface ThinkingLevelChangeEntry extends SessionEntryBase {
  type: "thinking_level_change";
  thinkingLevel: string;
}

export interface ModelChangeEntry extends SessionEntryBase {
  type: "model_change";
  provider: string;
  modelId: string;
}

export interface UsageEntry extends SessionEntryBase {
  type: "usage";
  /** Arbitrary usage category such as `"cache_warm"`. */
  kind: string;
  provider: string;
  model: string;
  usage: Usage;
  note?: string;
}

export interface CompactionEntry<T = unknown> extends SessionEntryBase {
  type: "compaction";
  summary: string;
  firstKeptEntryId: string;
  tokensBefore: number;
  details?: T;
  usage?: Usage;
  fromHook?: boolean;
  /** Complete prompt and tool checkpoint at this compaction boundary. */
  systemMessage?: SystemMessage;
}

export interface BranchSummaryEntry<T = unknown> extends SessionEntryBase {
  type: "branch_summary";
  fromId: string;
  summary: string;
  details?: T;
  usage?: Usage;
  fromHook?: boolean;
}

/** Extension state persistence; does NOT participate in LLM context. */
export interface CustomEntry<T = unknown> extends SessionEntryBase {
  type: "custom";
  customType: string;
  data?: T;
}

/** Extension-injected message that DOES participate in LLM context. */
export interface CustomMessageEntry<T = unknown> extends SessionEntryBase {
  type: "custom_message";
  customType: string;
  content: string | (TextContent | ImageContent)[];
  details?: T;
  display: boolean;
}

export type ContextEditableContent =
  | UserMessage["content"]
  | AssistantMessage["content"]
  | ToolResultMessage["content"]
  | CustomMessage["content"];

/** Append-only branch-local edit to an earlier model-visible entry. */
export interface ContextEditEntry extends SessionEntryBase {
  type: "context_edit";
  targetId: string;
  /** `null` omits the target from model context; otherwise replaces only its content. */
  replacement: { content: ContextEditableContent } | null;
}

export interface LabelEntry extends SessionEntryBase {
  type: "label";
  targetId: string;
  label: string | undefined;
}

export interface SessionInfoEntry extends SessionEntryBase {
  type: "session_info";
  name?: string;
}

export type SessionEntry =
  | SessionMessageEntry
  | ThinkingLevelChangeEntry
  | ModelChangeEntry
  | UsageEntry
  | CompactionEntry
  | BranchSummaryEntry
  | CustomEntry
  | CustomMessageEntry
  | ContextEditEntry
  | LabelEntry
  | SessionInfoEntry;

export type SessionEntryType = SessionEntry["type"];

export type FileEntry = SessionHeader | SessionEntry;

/** Raw tree node shape returned by Pi 1.7.0 `get_tree` RPC command. */
export interface SessionTreeNode {
  entry: SessionEntry;
  children: SessionTreeNode[];
  label?: string;
  labelTimestamp?: string;
}

// ============================================================================
// Enriched Desktop Session Tree & Discovery Models
// ============================================================================

export interface SessionLabelMeta {
  label: string;
  timestamp: string;
}

/** Enriched node computed by the Daemon for the Session Tree & Fork Navigator UI. */
export interface SessionNode {
  id: string;
  parentId: string | null;
  entry: SessionEntry;
  children: SessionNode[];
  /** Depth from root (0 for root entries). */
  depth: number;
  /** Stable identifier of the logical branch segment containing this node. */
  branchId: string;
  /** True if this node lies on the path from root to `activeLeafId`. */
  isOnActiveBranch: boolean;
  /** True if this node has more than one child entry (a branching/fork point). */
  isForkPoint: boolean;
  label?: string;
  labelTimestamp?: string;
  /** Optional 0-based conversation turn index for message entries. */
  turnIndex?: number;
}

export interface SessionBranch {
  id: string;
  rootEntryId: string;
  leafEntryId: string;
  parentBranchId: string | null;
  forkPointEntryId: string | null;
  entryCount: number;
  isActive: boolean;
  label?: string;
  /** ISO 8601 timestamp of the branch's leaf entry. */
  lastTimestamp: string;
}

export interface SessionTree {
  sessionId: string;
  sessionPath: string;
  header: SessionHeader;
  /** Enriched roots (multiple roots are valid in Pi via `resetLeaf()` / `branchWithSummary(null, ...)`). */
  roots: SessionNode[];
  /** Raw Pi-compatible `SessionTreeNode[]` matching `get_tree`. */
  rawRoots: SessionTreeNode[];
  activeLeafId: string | null;
  /** Entry IDs ordered from root to `activeLeafId`. */
  activeBranchIds: string[];
  branches: SessionBranch[];
  /** Entry IDs where `children.length > 1`. */
  forkPoints: string[];
  labels: Record<string, SessionLabelMeta>;
  entryCount: number;
}

export interface SessionSummary {
  sessionId: string;
  sessionPath: string;
  cwd: string;
  /** Encoded directory segment under `~/.pi/agent/sessions/`, e.g. `--Users-alice-repo--`. */
  encodedProjectDir: string;
  name?: string;
  parentSessionPath?: string;
  /** ISO 8601 creation timestamp. */
  createdAt: string;
  /** ISO 8601 last-modified timestamp. */
  modifiedAt: string;
  messageCount: number;
  entryCount: number;
  branchCount: number;
  firstUserMessage: string;
  lastModel?: {
    provider: string;
    modelId: string;
  };
  isLive: boolean;
  liveStatus?: LiveSessionStatus;
  /** Smart sanitized display title derived from custom name, session_info, or cleaned first prompt. */
  cleanTitle?: string;
  /** Whether the session is pinned in desktop sidebar metadata. */
  pinned?: boolean;
  /** Whether the session is archived in desktop sidebar metadata. */
  archived?: boolean;
}

export interface ProjectSummary {
  /** Stable project identifier (normalized `encodedSessionDir` or canonical path hash). */
  id: string;
  cwd: string;
  /** Basename of `cwd` for sidebar display. */
  name: string;
  encodedSessionDir: string;
  sessionDirPath: string;
  /** False when the recorded `cwd` no longer exists on disk. */
  exists: boolean;
  isGitRepo: boolean;
  gitBranch?: string;
  sessionCount: number;
  liveSessionCount: number;
  /** ISO 8601 timestamp of the most recently active session in this project. */
  lastActivityAt?: string;
  sessions?: SessionSummary[];
  /** Whether the project is pinned in desktop sidebar metadata. */
  pinned?: boolean;
  /** Whether the project is hidden in desktop sidebar metadata. */
  hidden?: boolean;
  /** Whether the project was explicitly added by the user via `projects.add`. */
  customAdded?: boolean;
}

// ============================================================================
// Runtime Type Guards & Path Helpers
// ============================================================================

const SESSION_ENTRY_TYPES: ReadonlySet<SessionEntryType> = new Set<SessionEntryType>([
  "message",
  "thinking_level_change",
  "model_change",
  "usage",
  "compaction",
  "branch_summary",
  "custom",
  "custom_message",
  "context_edit",
  "label",
  "session_info",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isSessionHeader(value: unknown): value is SessionHeader {
  if (!isRecord(value)) return false;
  return (
    value.type === "session" &&
    typeof value.id === "string" &&
    typeof value.timestamp === "string" &&
    typeof value.cwd === "string"
  );
}

export function isSessionEntry(value: unknown): value is SessionEntry {
  if (!isRecord(value)) return false;
  return (
    typeof value.type === "string" &&
    SESSION_ENTRY_TYPES.has(value.type as SessionEntryType) &&
    typeof value.id === "string" &&
    (value.parentId === null || typeof value.parentId === "string") &&
    typeof value.timestamp === "string"
  );
}

export function isFileEntry(value: unknown): value is FileEntry {
  return isSessionHeader(value) || isSessionEntry(value);
}

/**
 * Encode an absolute `cwd` into Pi 1.7.0's session directory name under `~/.pi/agent/sessions/`.
 * Matches Pi's `getDefaultSessionDirPath`: strip leading separator, replace `/`, `\`, `:` with `-`, wrap in `--`.
 */
export function encodePiSessionDirName(cwd: string): string {
  const normalized = cwd.replace(/[/\\]+$/, "") || "/";
  return `--${normalized.replace(/^[/\\]/, "").replace(/[/\\:]/g, "-")}--`;
}
