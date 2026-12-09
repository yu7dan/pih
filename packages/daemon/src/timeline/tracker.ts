import { resolve } from "node:path";
import type {
  DaemonMethodMap,
  FileDiffDetail,
  FileDiffSummary,
  GitRevertResult,
  GitRevertTarget,
  GitWorkingTreeStatus,
  PiRpcEvent,
  SessionTimelineSummary,
  TurnDiffSnapshot,
  TurnToolTouch,
} from "@pi-desktop/shared";
import { DaemonError } from "../errors.js";
import {
  captureWorkingTreeSnapshot,
  checkoutGitRef,
  diffTreesFileDetail,
  diffTreesSummary,
  getGitWorkingTreeStatus,
  resolveGitRepoRoot,
  restoreFileFromTree,
  revertHunkInWorkingTree,
} from "./git-ops.js";

export interface TimelineTrackerHooks {
  onTurnDiffUpdated: (sessionId: string, snapshot: TurnDiffSnapshot) => void;
}

interface SessionTimelineState {
  sessionId: string;
  cwd: string;
  turns: TurnDiffSnapshot[];
  activeTurn: TurnDiffSnapshot | null;
  pendingTools: Map<string, { toolName: string; filePath?: string }>;
  pendingUserEntryId?: string;
  queue: Promise<void>;
}

function extractToolFilePath(args: unknown): string | undefined {
  if (!args || typeof args !== "object" || Array.isArray(args)) return undefined;
  const obj = args as Record<string, unknown>;
  for (const key of ["path", "file_path", "filePath", "target_file", "filename"]) {
    const val = obj[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return undefined;
}

function cloneSnapshot(snapshot: TurnDiffSnapshot): TurnDiffSnapshot {
  return {
    ...snapshot,
    files: snapshot.files.map((f) => ({ ...f })),
    toolTouches: snapshot.toolTouches.map((t) => ({ ...t })),
  };
}

export class TimelineTracker {
  private readonly hooks: TimelineTrackerHooks;
  private readonly sessions = new Map<string, SessionTimelineState>();

  constructor(hooks: TimelineTrackerHooks) {
    this.hooks = hooks;
  }

  registerSession(sessionId: string, cwd: string): void {
    const existing = this.sessions.get(sessionId);
    if (existing) {
      existing.cwd = resolve(cwd);
      return;
    }
    this.sessions.set(sessionId, {
      sessionId,
      cwd: resolve(cwd),
      turns: [],
      activeTurn: null,
      pendingTools: new Map(),
      queue: Promise.resolve(),
    });
  }

  /**
   * Process a live Pi RPC event to capture per-turn working-tree snapshots and tool touches.
   */
  handlePiEvent(sessionId: string, event: PiRpcEvent): void {
    const state = this.sessions.get(sessionId);
    if (!state) return;

    switch (event.type) {
      case "entry_appended":
        if (event.entry.type === "message") {
          if (event.entry.message.role === "user") {
            state.pendingUserEntryId = event.entry.id;
            if (state.activeTurn && !state.activeTurn.userEntryId) {
              state.activeTurn.userEntryId = event.entry.id;
            }
          } else if (event.entry.message.role === "assistant") {
            const target = state.activeTurn ?? state.turns[state.turns.length - 1];
            if (target && !target.assistantEntryId) {
              target.assistantEntryId = event.entry.id;
            }
          }
        }
        break;

      case "turn_start": {
        const turnIndex = state.turns.length;
        const snapshot: TurnDiffSnapshot = {
          id: `turn-${turnIndex + 1}`,
          sessionId,
          turnIndex,
          startedAt: new Date().toISOString(),
          captureMethod: "git_tree_snapshot",
          files: [],
          totalAdditions: 0,
          totalDeletions: 0,
          toolTouches: [],
          status: "capturing",
        };
        if (state.pendingUserEntryId) {
          snapshot.userEntryId = state.pendingUserEntryId;
          state.pendingUserEntryId = undefined;
        }
        state.turns.push(snapshot);
        state.activeTurn = snapshot;

        this.enqueue(state, async () => {
          const gitStatus = await getGitWorkingTreeStatus(state.cwd);
          snapshot.gitStatusBefore = gitStatus;
          if (gitStatus.isGitRepo && gitStatus.repoRoot) {
            try {
              snapshot.baseTreeRef = await captureWorkingTreeSnapshot(gitStatus.repoRoot);
              snapshot.captureMethod = "git_tree_snapshot";
            } catch (err) {
              snapshot.captureMethod = "fs_hash_fallback";
              snapshot.unavailableReason =
                err instanceof Error ? err.message : "Failed to snapshot git tree";
            }
          } else {
            snapshot.captureMethod = "fs_hash_fallback";
            snapshot.unavailableReason = "Workspace is not a Git repository";
          }
          this.hooks.onTurnDiffUpdated(sessionId, cloneSnapshot(snapshot));
        });
        break;
      }

      case "tool_execution_start": {
        const filePath = extractToolFilePath(event.args);
        state.pendingTools.set(event.toolCallId, {
          toolName: event.toolName,
          filePath,
        });
        break;
      }

      case "tool_execution_end": {
        const startedTool = state.pendingTools.get(event.toolCallId);
        state.pendingTools.delete(event.toolCallId);
        const touch: TurnToolTouch = {
          toolCallId: event.toolCallId,
          toolName: event.toolName,
          isError: event.isError,
        };
        if (startedTool?.filePath !== undefined) {
          touch.filePath = startedTool.filePath;
        }
        if (event.durationMs !== undefined) {
          touch.durationMs = event.durationMs;
        }
        const targetTurn = state.activeTurn ?? state.turns[state.turns.length - 1];
        if (targetTurn) {
          targetTurn.toolTouches.push(touch);
        }
        break;
      }

      case "turn_end": {
        const snapshot = state.activeTurn ?? state.turns[state.turns.length - 1];
        if (!snapshot) break;
        state.activeTurn = null;

        this.enqueue(state, async () => {
          const gitStatusAfter = await getGitWorkingTreeStatus(state.cwd);
          snapshot.gitStatusAfter = gitStatusAfter;

          if (
            snapshot.captureMethod === "git_tree_snapshot" &&
            snapshot.baseTreeRef &&
            gitStatusAfter.isGitRepo &&
            gitStatusAfter.repoRoot
          ) {
            try {
              const afterTreeRef = await captureWorkingTreeSnapshot(gitStatusAfter.repoRoot);
              snapshot.afterTreeRef = afterTreeRef;
              const files = await diffTreesSummary(
                gitStatusAfter.repoRoot,
                snapshot.baseTreeRef,
                afterTreeRef,
              );
              snapshot.files = files;
              snapshot.totalAdditions = files.reduce((acc, f) => acc + f.additions, 0);
              snapshot.totalDeletions = files.reduce((acc, f) => acc + f.deletions, 0);
              snapshot.status = files.length > 0 ? "ready" : "empty";
            } catch (err) {
              snapshot.status = "unavailable";
              snapshot.unavailableReason =
                err instanceof Error ? err.message : "Failed to compute turn diff";
            }
          } else {
            snapshot.status = "unavailable";
            if (!snapshot.unavailableReason) {
              snapshot.unavailableReason = "Workspace is not a Git repository";
            }
          }

          snapshot.completedAt = new Date().toISOString();
          this.hooks.onTurnDiffUpdated(sessionId, cloneSnapshot(snapshot));
        });
        break;
      }

      default:
        break;
    }
  }

  /**
   * Wait until all queued snapshot operations for a session have completed.
   */
  async flush(sessionId: string): Promise<void> {
    const state = this.sessions.get(sessionId);
    if (state) {
      await state.queue;
    }
  }

  async getGitStatus(cwd: string): Promise<GitWorkingTreeStatus> {
    if (typeof cwd !== "string" || cwd.trim().length === 0) {
      throw new DaemonError("INVALID_PARAMS", "timeline.get_git_status requires a non-empty 'cwd'");
    }
    return getGitWorkingTreeStatus(resolve(cwd));
  }

  async getTurns(sessionId: string): Promise<SessionTimelineSummary> {
    const state = this.sessions.get(sessionId);
    if (!state) {
      throw new DaemonError("SESSION_NOT_FOUND", `No timeline tracked for session '${sessionId}'`);
    }

    await state.queue;

    const gitStatus = await getGitWorkingTreeStatus(state.cwd);
    const turns = state.turns.map(cloneSnapshot);

    let cumulativeFiles: FileDiffSummary[] = [];
    const firstGitTurn = turns.find((t) => t.baseTreeRef !== undefined);
    const lastCompletedGitTurn = [...turns]
      .reverse()
      .find((t) => t.afterTreeRef !== undefined);

    if (
      gitStatus.isGitRepo &&
      gitStatus.repoRoot &&
      firstGitTurn?.baseTreeRef &&
      lastCompletedGitTurn?.afterTreeRef
    ) {
      cumulativeFiles = await diffTreesSummary(
        gitStatus.repoRoot,
        firstGitTurn.baseTreeRef,
        lastCompletedGitTurn.afterTreeRef,
      );
    }

    const totalAdditions = cumulativeFiles.reduce((acc, f) => acc + f.additions, 0);
    const totalDeletions = cumulativeFiles.reduce((acc, f) => acc + f.deletions, 0);

    return {
      sessionId,
      cwd: state.cwd,
      gitStatus,
      turns,
      cumulativeFiles,
      totalAdditions,
      totalDeletions,
    };
  }

  async getFileDiff(
    params: DaemonMethodMap["timeline.get_file_diff"]["params"],
  ): Promise<FileDiffDetail> {
    const state = this.sessions.get(params.sessionId);
    if (!state) {
      throw new DaemonError(
        "SESSION_NOT_FOUND",
        `No timeline tracked for session '${params.sessionId}'`,
      );
    }

    await state.queue;

    const repoRoot = await resolveGitRepoRoot(state.cwd);
    if (!repoRoot) {
      throw new DaemonError("GIT_ERROR", `Workspace '${state.cwd}' is not a Git repository`);
    }

    let baseTreeRef: string | undefined;
    let afterTreeRef: string | undefined;

    if (params.turnId) {
      const turn = state.turns.find((t) => t.id === params.turnId);
      if (!turn) {
        throw new DaemonError(
          "INVALID_PARAMS",
          `Unknown turnId '${params.turnId}' for session '${params.sessionId}'`,
        );
      }
      baseTreeRef = turn.baseTreeRef;
      afterTreeRef = turn.afterTreeRef ?? (await captureWorkingTreeSnapshot(repoRoot));
    } else {
      const firstGitTurn = state.turns.find((t) => t.baseTreeRef !== undefined);
      const lastGitTurn = [...state.turns].reverse().find((t) => t.afterTreeRef !== undefined);
      baseTreeRef = firstGitTurn?.baseTreeRef;
      afterTreeRef = lastGitTurn?.afterTreeRef ?? (await captureWorkingTreeSnapshot(repoRoot));
    }

    if (!baseTreeRef || !afterTreeRef) {
      throw new DaemonError(
        "GIT_ERROR",
        `No git tree snapshot available for session '${params.sessionId}'`,
      );
    }

    return diffTreesFileDetail(
      repoRoot,
      baseTreeRef,
      afterTreeRef,
      params.filePath,
      params.includeRawUnifiedDiff ?? false,
    );
  }

  async revert(target: GitRevertTarget): Promise<GitRevertResult> {
    if (!target || typeof target !== "object") {
      throw new DaemonError("INVALID_PARAMS", "git.revert requires a 'target' object");
    }

    const state = this.sessions.get(target.sessionId);
    if (!state) {
      throw new DaemonError(
        "SESSION_NOT_FOUND",
        `No timeline tracked for session '${target.sessionId}'`,
      );
    }

    await state.queue;

    const turn = state.turns.find((t) => t.id === target.turnId);
    if (!turn) {
      throw new DaemonError(
        "INVALID_PARAMS",
        `Unknown turnId '${target.turnId}' for session '${target.sessionId}'`,
      );
    }

    if (!turn.baseTreeRef) {
      throw new DaemonError(
        "GIT_ERROR",
        `Turn '${target.turnId}' has no baseTreeRef snapshot to revert to`,
      );
    }

    const repoRoot = await resolveGitRepoRoot(state.cwd);
    if (!repoRoot) {
      throw new DaemonError("GIT_ERROR", `Workspace '${state.cwd}' is not a Git repository`);
    }

    // Capture a pre-revert backup tree ref so the revert itself can be undone.
    const backupTreeRef = await captureWorkingTreeSnapshot(repoRoot);

    let targetPaths: string[];
    if (target.scope === "turn") {
      targetPaths = turn.files.flatMap((f) => (f.oldPath ? [f.path, f.oldPath] : [f.path]));
      targetPaths = Array.from(new Set(targetPaths));
    } else if (target.scope === "file" || target.scope === "hunk") {
      if (!target.filePath || target.filePath.trim().length === 0) {
        throw new DaemonError(
          "INVALID_PARAMS",
          `git.revert with scope '${target.scope}' requires 'filePath'`,
        );
      }
      targetPaths = [target.filePath];
    } else {
      throw new DaemonError("INVALID_PARAMS", `Unsupported git.revert scope '${String(target.scope)}'`);
    }

    if (targetPaths.length === 0) {
      return { success: true, restoredFiles: [], backupTreeRef };
    }

    // Dirty overwrite safety check (docs/PROTOCOL.md §6.3):
    // Refuse to overwrite edits made after the turn unless confirmDirtyOverwrite === true.
    if (target.confirmDirtyOverwrite !== true && turn.afterTreeRef) {
      const diverged = await diffTreesSummary(repoRoot, turn.afterTreeRef, backupTreeRef, targetPaths);
      if (diverged.length > 0) {
        const conflictingPaths = diverged.map((d) => d.path);
        throw new DaemonError(
          "GIT_ERROR",
          `Refusing to overwrite post-turn edits in ${conflictingPaths.join(", ")}. Pass confirmDirtyOverwrite: true to force.`,
          { conflictingPaths, backupTreeRef },
        );
      }
    }

    if (target.scope === "hunk") {
      if (typeof target.hunkIndex !== "number" || !Number.isInteger(target.hunkIndex) || target.hunkIndex < 0) {
        throw new DaemonError("INVALID_PARAMS", "git.revert with scope 'hunk' requires a non-negative integer 'hunkIndex'");
      }
      const afterRef = turn.afterTreeRef ?? backupTreeRef;
      const detail = await diffTreesFileDetail(repoRoot, turn.baseTreeRef, afterRef, target.filePath!, false);
      const hunk = detail.hunks[target.hunkIndex];
      if (!hunk) {
        throw new DaemonError(
          "INVALID_PARAMS",
          `hunkIndex ${target.hunkIndex} out of range (file has ${detail.hunks.length} hunks)`,
        );
      }
      await revertHunkInWorkingTree(repoRoot, target.filePath!, hunk);
      return {
        success: true,
        restoredFiles: [target.filePath!],
        backupTreeRef,
      };
    }

    // Scope "file" or "turn": restore each target file directly from baseTreeRef without touching .git/index.
    for (const filePath of targetPaths) {
      await restoreFileFromTree(repoRoot, turn.baseTreeRef, filePath);
    }

    return {
      success: true,
      restoredFiles: targetPaths,
      backupTreeRef,
    };
  }

  async checkout(
    params: DaemonMethodMap["git.checkout"]["params"],
  ): Promise<DaemonMethodMap["git.checkout"]["result"]> {
    if (typeof params.cwd !== "string" || params.cwd.trim().length === 0) {
      throw new DaemonError("INVALID_PARAMS", "git.checkout requires a non-empty 'cwd'");
    }
    return checkoutGitRef(resolve(params.cwd), params.ref, params.filePaths);
  }

  private enqueue(state: SessionTimelineState, task: () => Promise<void>): void {
    state.queue = state.queue.then(task).catch(() => {
      // Never let a single snapshot error poison the per-session queue.
    });
  }
}
