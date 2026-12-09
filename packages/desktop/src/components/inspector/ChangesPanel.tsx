import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, RotateCcw } from "lucide-react";
import type {
  FileDiffDetail,
  GitRevertTarget,
  GitWorkingTreeStatus,
  SessionTimelineSummary,
  TurnDiffSnapshot,
} from "@pi-desktop/shared";
import {
  useActiveSession,
  useDaemonClient,
  useDesktopSettings,
  useDesktopToasts,
  useWorkbenchLayout,
  useWorkspaceOps,
} from "../../state/index.js";
import {
  MorphButton,
  OdometerNumber,
  SegmentedControl,
  type MorphButtonState,
  type SegmentedOption,
} from "../primitives/index.js";
import { RevertConflictBanner } from "./RevertConflictBanner.js";
import { TurnTimelineView } from "./TurnTimelineView.js";
import { WorkingTreeView } from "./WorkingTreeView.js";
import { isDirtyOverwriteError } from "./inspector-helpers.js";

type ChangesMode = "timeline" | "worktree";

const MODE_OPTIONS: readonly SegmentedOption<ChangesMode>[] = [
  { value: "timeline", label: "Turn timeline" },
  { value: "worktree", label: "Working tree" },
];

export interface ChangesPanelProps {
  readonly onInsertFilePath?: (path: string) => void;
  readonly onFileCountChange?: (count: number) => void;
}

interface PendingDirtyConflict {
  readonly targets: readonly GitRevertTarget[];
  readonly message: string;
}

function joinWorkspacePath(cwd: string, relativePath: string): string {
  return `${cwd.replace(/\/+$/, "")}/${relativePath.replace(/^\/+/, "")}`;
}

export function ChangesPanel({
  onInsertFilePath,
  onFileCountChange,
}: ChangesPanelProps) {
  const activeSession = useActiveSession();
  const { client } = useDaemonClient();
  const { settings } = useDesktopSettings();
  const { inspectTurnNumber, clearInspectTurn } = useWorkbenchLayout();
  const { pushToast } = useDesktopToasts();
  const { getTurnDiffs, getFileDiff, getGitStatus, revertGit } = useWorkspaceOps();

  const [mode, setMode] = useState<ChangesMode>("timeline");
  const [timeline, setTimeline] = useState<SessionTimelineSummary | null>(null);
  const [gitStatus, setGitStatus] = useState<GitWorkingTreeStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTurnId, setSelectedTurnId] = useState<string | null>(null);
  const [checkedPaths, setCheckedPaths] = useState<Set<string>>(new Set());
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());
  const [diffCache, setDiffCache] = useState<Record<string, FileDiffDetail>>({});
  const [diffLoading, setDiffLoading] = useState<Record<string, boolean>>({});
  const [diffErrors, setDiffErrors] = useState<Record<string, string>>({});
  const [batchRevertState, setBatchRevertState] = useState<MorphButtonState>("idle");
  const [turnRevertState, setTurnRevertState] = useState<MorphButtonState>("idle");
  const [dirtyConflict, setDirtyConflict] = useState<PendingDirtyConflict | null>(null);

  const sessionId = activeSession?.sessionId ?? null;
  const cwd = activeSession?.cwd ?? null;
  const turnCount = activeSession?.turnCount ?? 0;

  const refreshAll = useCallback(async () => {
    if (!sessionId || !cwd) return;
    setLoading(true);
    setError(null);
    try {
      const [nextTimeline, nextStatus] = await Promise.all([
        getTurnDiffs(sessionId),
        getGitStatus(cwd),
      ]);
      setTimeline(nextTimeline);
      setGitStatus(nextStatus);
      setDiffCache({});
      const workingCount = nextStatus.isGitRepo
        ? nextStatus.stagedCount + nextStatus.unstagedCount + nextStatus.untrackedCount
        : 0;
      const badgeCount =
        nextTimeline.cumulativeFiles.length > 0
          ? nextTimeline.cumulativeFiles.length
          : workingCount;
      onFileCountChange?.(badgeCount);
      if (
        inspectTurnNumber === null &&
        nextTimeline.turns.length === 0 &&
        nextStatus.isGitRepo &&
        workingCount > 0
      ) {
        setMode("worktree");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load diff timeline");
    } finally {
      setLoading(false);
    }
  }, [cwd, getGitStatus, getTurnDiffs, inspectTurnNumber, onFileCountChange, sessionId]);

  useEffect(() => {
    setCheckedPaths(new Set());
    setExpandedPaths(new Set());
    setDiffCache({});
    setDirtyConflict(null);
    if (sessionId && cwd) {
      void refreshAll();
    } else {
      setTimeline(null);
      setGitStatus(null);
      onFileCountChange?.(0);
    }
  }, [cwd, onFileCountChange, refreshAll, sessionId, turnCount]);

  useEffect(() => {
    if (!client || !sessionId) return;
    return client.onEvent("timeline.turn_diff_updated", (payload) => {
      if (payload.sessionId === sessionId) void refreshAll();
    });
  }, [client, refreshAll, sessionId]);

  const turns = timeline?.turns ?? [];

  useEffect(() => {
    if (turns.length === 0) {
      setSelectedTurnId(null);
      return;
    }
    if (inspectTurnNumber !== null) {
      const matched =
        turns.find((t) => t.turnIndex + 1 === inspectTurnNumber) ??
        turns.find((t) => t.id === `turn-${inspectTurnNumber}`) ??
        turns[inspectTurnNumber - 1];
      if (matched) {
        setMode("timeline");
        setSelectedTurnId(matched.id);
        setCheckedPaths(new Set());
        return;
      }
    }
    if (!selectedTurnId || !turns.some((t) => t.id === selectedTurnId)) {
      const latestWithFiles = [...turns].reverse().find((t) => t.files.length > 0);
      setSelectedTurnId((latestWithFiles ?? turns[turns.length - 1])?.id ?? null);
    }
  }, [inspectTurnNumber, selectedTurnId, turns]);

  const activeTurn: TurnDiffSnapshot | null = useMemo(
    () => turns.find((t) => t.id === selectedTurnId) ?? null,
    [selectedTurnId, turns],
  );

  const cacheKeyFor = useCallback(
    (turnId: string | undefined, filePath: string) => `${turnId ?? "cumulative"}::${filePath}`,
    [],
  );

  const loadFileDiffDetail = useCallback(
    async (turnId: string | undefined, filePath: string) => {
      if (!sessionId) return;
      const key = cacheKeyFor(turnId, filePath);
      if (diffCache[key] || diffLoading[key]) return;
      setDiffLoading((prev) => ({ ...prev, [key]: true }));
      setDiffErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      try {
        const detail = await getFileDiff(sessionId, turnId, filePath);
        setDiffCache((prev) => ({ ...prev, [key]: detail }));
      } catch (err) {
        setDiffErrors((prev) => ({
          ...prev,
          [key]: err instanceof Error ? err.message : "Failed to load diff",
        }));
      } finally {
        setDiffLoading((prev) => ({ ...prev, [key]: false }));
      }
    },
    [cacheKeyFor, diffCache, diffLoading, getFileDiff, sessionId],
  );

  const handleToggleExpand = useCallback(
    (turnId: string | undefined, filePath: string) => {
      setExpandedPaths((prev) => {
        const next = new Set(prev);
        if (next.has(filePath)) {
          next.delete(filePath);
        } else {
          next.add(filePath);
          void loadFileDiffDetail(turnId, filePath);
        }
        return next;
      });
    },
    [loadFileDiffDetail],
  );

  const executeRevertTargets = useCallback(
    async (targets: readonly GitRevertTarget[], forceDirty = false) => {
      const restored: string[] = [];
      for (const target of targets) {
        const res = await revertGit({
          ...target,
          ...(forceDirty ? { confirmDirtyOverwrite: true } : {}),
        });
        if (!res.success) throw new Error(res.error ?? "Git revert failed");
        restored.push(...res.restoredFiles);
      }
      setDirtyConflict(null);
      setCheckedPaths(new Set());
      pushToast({
        message:
          restored.length === 1 ? `Reverted ${restored[0]}` : `Reverted ${restored.length} files`,
        notifyType: "info",
      });
      await refreshAll();
    },
    [pushToast, refreshAll, revertGit],
  );

  const handleRevertWithFeedback = useCallback(
    async (
      targets: readonly GitRevertTarget[],
      setState?: (state: MorphButtonState) => void,
    ) => {
      setState?.("loading");
      try {
        await executeRevertTargets(targets);
        setState?.("success");
      } catch (err) {
        setState?.("error");
        const message = err instanceof Error ? err.message : "Git revert failed";
        if (isDirtyOverwriteError(message)) {
          setDirtyConflict({ targets, message });
        } else {
          pushToast({ message, notifyType: "error" });
        }
        if (!setState) throw err;
      } finally {
        if (setState) setTimeout(() => setState("idle"), 1600);
      }
    },
    [executeRevertTargets, pushToast],
  );

  const handleOpenInEditor = useCallback(
    (relativePath: string) => {
      if (!cwd) return;
      void window.piDesktop?.openInEditor?.(
        joinWorkspacePath(cwd, relativePath),
        settings.defaultEditor,
      );
    },
    [cwd, settings.defaultEditor],
  );

  const getDiffState = useCallback(
    (turnId: string | undefined, filePath: string) => {
      const key = cacheKeyFor(turnId, filePath);
      return {
        detail: diffCache[key] ?? null,
        loading: Boolean(diffLoading[key]),
        error: diffErrors[key] ?? null,
      };
    },
    [cacheKeyFor, diffCache, diffErrors, diffLoading],
  );

  if (!activeSession) {
    return (
      <div className="pi-inspector-empty">
        Open or resume a session to track per-turn file changes and working tree diffs.
      </div>
    );
  }

  return (
    <div className="pi-changes-panel">
      <div className="pi-inspector-subbar">
        <SegmentedControl<ChangesMode>
          options={MODE_OPTIONS}
          value={mode}
          onChange={setMode}
          layoutId="changes-mode-pill"
          size="sm"
          ariaLabel="Changes view mode"
        />
        <button
          type="button"
          className="pi-inspector-icon-btn"
          title="Refresh diffs"
          aria-label="Refresh diffs"
          onClick={() => void refreshAll()}
        >
          <RefreshCw size={13} strokeWidth={1.75} className={loading ? "pi-spin" : ""} />
        </button>
      </div>

      {dirtyConflict ? (
        <RevertConflictBanner
          message={dirtyConflict.message}
          onForceRevert={() => executeRevertTargets(dirtyConflict.targets, true)}
          onDismiss={() => setDirtyConflict(null)}
        />
      ) : null}

      {error ? <div className="pi-inspector-inline-error">{error}</div> : null}

      {mode === "timeline" ? (
        <TurnTimelineView
          turns={turns}
          activeTurn={activeTurn}
          loading={loading}
          inspectTurnNumber={inspectTurnNumber}
          checkedPaths={checkedPaths}
          expandedPaths={expandedPaths}
          turnRevertState={turnRevertState}
          canRevert={Boolean(activeTurn?.baseTreeRef && sessionId)}
          onSelectTurn={(turnId) => {
            setSelectedTurnId(turnId);
            setCheckedPaths(new Set());
            setExpandedPaths(new Set());
            if (inspectTurnNumber !== null) clearInspectTurn();
          }}
          onToggleAll={(checked) =>
            setCheckedPaths(
              checked && activeTurn ? new Set(activeTurn.files.map((f) => f.path)) : new Set(),
            )
          }
          onToggleFile={(path, checked) => {
            setCheckedPaths((prev) => {
              const next = new Set(prev);
              if (checked) next.add(path);
              else next.delete(path);
              return next;
            });
          }}
          onToggleExpand={(turnId, path) => handleToggleExpand(turnId, path)}
          getDiffState={(turnId, path) => getDiffState(turnId, path)}
          onRevertTurn={() => {
            if (!sessionId || !activeTurn) return;
            void handleRevertWithFeedback(
              [{ scope: "turn", sessionId, turnId: activeTurn.id }],
              setTurnRevertState,
            );
          }}
          onRevertFile={
            sessionId && activeTurn
              ? (filePath) =>
                  handleRevertWithFeedback([
                    { scope: "file", sessionId, turnId: activeTurn.id, filePath },
                  ])
              : undefined
          }
          onOpenInEditor={handleOpenInEditor}
          onInsertFilePath={onInsertFilePath}
        />
      ) : (
        <WorkingTreeView
          gitStatus={gitStatus}
          cumulativeFiles={timeline?.cumulativeFiles ?? []}
          expandedPaths={expandedPaths}
          onToggleExpand={(path) => handleToggleExpand(undefined, path)}
          getDiffState={(filePath) => getDiffState(undefined, filePath)}
          onOpenInEditor={handleOpenInEditor}
          onInsertFilePath={onInsertFilePath}
        />
      )}

      {mode === "timeline" && checkedPaths.size > 0 && activeTurn && sessionId ? (
        <div className="pi-batch-revert-bar">
          <span className="pi-batch-revert-bar__count pi-tabular">
            <OdometerNumber
              value={checkedPaths.size}
              suffix={checkedPaths.size === 1 ? " file selected" : " files selected"}
            />
          </span>
          <div className="pi-batch-revert-bar__actions">
            <button
              type="button"
              className="pi-inspector-mini-btn"
              onClick={() => setCheckedPaths(new Set())}
            >
              Clear
            </button>
            <MorphButton
              size="sm"
              variant="destructive"
              requireConfirm
              state={batchRevertState}
              idleLabel="Revert selected"
              confirmLabel="Confirm revert"
              loadingLabel="Reverting…"
              successLabel="Reverted"
              errorLabel="Conflict"
              idleIcon={<RotateCcw size={12} strokeWidth={1.75} />}
              onClick={() =>
                void handleRevertWithFeedback(
                  Array.from(checkedPaths).map((filePath) => ({
                    scope: "file" as const,
                    sessionId,
                    turnId: activeTurn.id,
                    filePath,
                  })),
                  setBatchRevertState,
                )
              }
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
