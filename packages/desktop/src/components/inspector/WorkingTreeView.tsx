import { GitBranch } from "lucide-react";
import type {
  FileDiffDetail,
  FileDiffSummary,
  GitWorkingTreeStatus,
} from "@pi-desktop/shared";
import { OdometerNumber } from "../primitives/index.js";
import { DiffFileRow } from "./DiffFileRow.js";

export interface WorkingTreeViewProps {
  readonly gitStatus: GitWorkingTreeStatus | null;
  readonly cumulativeFiles: readonly FileDiffSummary[];
  readonly expandedPaths: ReadonlySet<string>;
  readonly onToggleExpand: (filePath: string) => void;
  readonly getDiffState: (filePath: string) => {
    detail: FileDiffDetail | null;
    loading: boolean;
    error: string | null;
  };
  readonly onOpenInEditor: (filePath: string) => void;
  readonly onInsertFilePath?: (filePath: string) => void;
}

export function WorkingTreeView({
  gitStatus,
  cumulativeFiles,
  expandedPaths,
  onToggleExpand,
  getDiffState,
  onOpenInEditor,
  onInsertFilePath,
}: WorkingTreeViewProps) {
  return (
    <div className="pi-inspector-scroll scrollbar-sleek">
      {gitStatus ? (
        <div className="pi-worktree-card">
          <div className="pi-worktree-card__branch">
            <GitBranch size={14} strokeWidth={1.75} />
            <span className="pi-mono">
              {gitStatus.isGitRepo ? (gitStatus.branch ?? "detached HEAD") : "Not a Git repo"}
            </span>
            {gitStatus.headCommit ? (
              <span className="pi-worktree-sha pi-mono">
                {gitStatus.headCommit.slice(0, 7)}
              </span>
            ) : null}
          </div>

          {gitStatus.isGitRepo ? (
            <div className="pi-worktree-stats">
              <div className="pi-worktree-stat">
                <span className="pi-worktree-stat__label">Staged</span>
                <span className="pi-worktree-stat__val pi-mono">
                  <OdometerNumber value={gitStatus.stagedCount} />
                </span>
              </div>
              <div className="pi-worktree-stat">
                <span className="pi-worktree-stat__label">Unstaged</span>
                <span className="pi-worktree-stat__val pi-mono">
                  <OdometerNumber value={gitStatus.unstagedCount} />
                </span>
              </div>
              <div className="pi-worktree-stat">
                <span className="pi-worktree-stat__label">Untracked</span>
                <span className="pi-worktree-stat__val pi-mono">
                  <OdometerNumber value={gitStatus.untrackedCount} />
                </span>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="pi-inspector-section-head">
        <span className="pi-label-caps">Session Cumulative Changes</span>
        <span className="pi-mono pi-tabular pi-inspector-muted-label">
          <OdometerNumber value={cumulativeFiles.length} />
        </span>
      </div>

      {cumulativeFiles.length === 0 ? (
        <div className="pi-inspector-empty">Working tree has no tracked session edits yet.</div>
      ) : (
        <div className="pi-diff-list">
          {cumulativeFiles.map((file) => {
            const state = getDiffState(file.path);
            return (
              <DiffFileRow
                key={file.path}
                file={file}
                expanded={expandedPaths.has(file.path)}
                onToggleExpand={onToggleExpand}
                detail={state.detail}
                loadingDetail={state.loading}
                detailError={state.error}
                onOpenInEditor={onOpenInEditor}
                onInsertFilePath={onInsertFilePath}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
