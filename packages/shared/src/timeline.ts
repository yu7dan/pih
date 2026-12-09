/**
 * Turn-level Git / file diff tracking types for the Code Timeline & Review UI.
 *
 * The Local Daemon captures lightweight workspace snapshots around each Pi turn
 * (without polluting user git commits or staging area) so Phase 1/2 UI workers
 * can render per-turn diff timelines, hunk-level reviews, and safe revert helpers.
 */

export type FileChangeStatus =
  | "added"
  | "modified"
  | "deleted"
  | "renamed"
  | "copied"
  | "untracked"
  | "typechange";

export type DiffLineKind = "context" | "add" | "delete" | "no_newline";

export interface DiffLine {
  kind: DiffLineKind;
  /** Raw line text without the leading `+` / `-` / ` ` marker or trailing newline. */
  content: string;
  /** 1-based line number in the before-file, or `null` for added lines. */
  oldLineNumber: number | null;
  /** 1-based line number in the after-file, or `null` for deleted lines. */
  newLineNumber: number | null;
}

export interface DiffHunk {
  /** Unified diff hunk header, e.g. `@@ -12,6 +12,9 @@ function foo()`. */
  header: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  /** Optional function/symbol context trailing the `@@` header. */
  sectionHeader?: string;
  lines: DiffLine[];
}

export interface FileDiffSummary {
  /** Repo-relative POSIX path (or cwd-relative when outside git). */
  path: string;
  /** Previous path when `status` is `"renamed"` or `"copied"`. */
  oldPath?: string;
  status: FileChangeStatus;
  additions: number;
  deletions: number;
  isBinary: boolean;
  /** True when the diff was omitted or truncated due to size limits. */
  isLarge?: boolean;
  byteSize?: number;
}

export interface FileDiffDetail extends FileDiffSummary {
  hunks: DiffHunk[];
  /** Optional raw unified diff string for copy/export or fallback rendering. */
  rawUnifiedDiff?: string;
  truncated?: boolean;
}

export interface GitWorkingTreeStatus {
  isGitRepo: boolean;
  repoRoot?: string;
  branch?: string;
  headCommit?: string;
  detached?: boolean;
  ahead?: number;
  behind?: number;
  stagedCount: number;
  unstagedCount: number;
  untrackedCount: number;
  hasConflicts: boolean;
  isDirty: boolean;
}

export interface TurnToolTouch {
  toolCallId: string;
  toolName: string;
  filePath?: string;
  isError: boolean;
  durationMs?: number;
}

export type TurnDiffCaptureMethod =
  | "git_tree_snapshot"
  | "git_worktree_diff"
  | "fs_hash_fallback";

export type TurnDiffSnapshotStatus = "capturing" | "ready" | "empty" | "unavailable";

export interface TurnDiffSnapshot {
  /** Stable daemon-assigned turn snapshot ID (e.g. `turn-1`). */
  id: string;
  sessionId: string;
  /** 0-based turn index within the attached session. */
  turnIndex: number;
  /** Session JSONL entry ID of the triggering user message, when known. */
  userEntryId?: string;
  /** Session JSONL entry ID of the completed assistant message, when known. */
  assistantEntryId?: string;
  /** ISO 8601 timestamp when `turn_start` occurred. */
  startedAt: string;
  /** ISO 8601 timestamp when `turn_end` completed and diff capture finished. */
  completedAt?: string;
  captureMethod: TurnDiffCaptureMethod;
  /** Ephemeral git tree SHA captured before the turn (via temporary index; never touches user index). */
  baseTreeRef?: string;
  /** Ephemeral git tree SHA captured after the turn. */
  afterTreeRef?: string;
  gitStatusBefore?: GitWorkingTreeStatus;
  gitStatusAfter?: GitWorkingTreeStatus;
  files: FileDiffSummary[];
  totalAdditions: number;
  totalDeletions: number;
  toolTouches: TurnToolTouch[];
  status: TurnDiffSnapshotStatus;
  unavailableReason?: string;
}

export interface SessionTimelineSummary {
  sessionId: string;
  cwd: string;
  gitStatus: GitWorkingTreeStatus;
  turns: TurnDiffSnapshot[];
  /** Aggregated diff across all tracked turns in this session. */
  cumulativeFiles: FileDiffSummary[];
  totalAdditions: number;
  totalDeletions: number;
}

export interface GitRevertTarget {
  scope: "file" | "turn" | "hunk";
  sessionId: string;
  turnId: string;
  /** Required when `scope` is `"file"` or `"hunk"`. */
  filePath?: string;
  /** 0-based hunk index; required when `scope` is `"hunk"`. */
  hunkIndex?: number;
  /** Safety guard: must be true if reverting would overwrite uncommitted edits made after the turn. */
  confirmDirtyOverwrite?: boolean;
}

export interface GitRevertResult {
  success: boolean;
  restoredFiles: string[];
  /** Optional ephemeral git tree SHA of the pre-revert working tree so revert itself can be undone. */
  backupTreeRef?: string;
  error?: string;
}
