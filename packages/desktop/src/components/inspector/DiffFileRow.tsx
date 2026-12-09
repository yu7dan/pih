import { useCallback, useState } from "react";
import { ChevronRight, ExternalLink, Plus, RotateCcw } from "lucide-react";
import type { FileDiffDetail, FileDiffSummary } from "@pi-desktop/shared";
import {
  MorphButton,
  OdometerNumber,
  ProgressRing,
  SpringCollapse,
  TactileCheckbox,
  type MorphButtonState,
} from "../primitives/index.js";
import { getGitStatusMeta } from "./inspector-helpers.js";

export interface DiffFileRowProps {
  readonly file: FileDiffSummary;
  readonly selectable?: boolean;
  readonly selected?: boolean;
  readonly onToggleSelect?: (path: string, checked: boolean) => void;
  readonly expanded: boolean;
  readonly onToggleExpand: (path: string) => void;
  readonly detail: FileDiffDetail | null;
  readonly loadingDetail: boolean;
  readonly detailError: string | null;
  readonly canRevert?: boolean;
  readonly onRevertFile?: (filePath: string) => Promise<void>;
  readonly onOpenInEditor?: (filePath: string) => void;
  readonly onInsertFilePath?: (filePath: string) => void;
}

export function DiffFileRow({
  file,
  selectable = false,
  selected = false,
  onToggleSelect,
  expanded,
  onToggleExpand,
  detail,
  loadingDetail,
  detailError,
  canRevert = false,
  onRevertFile,
  onOpenInEditor,
  onInsertFilePath,
}: DiffFileRowProps) {
  const [revertState, setRevertState] = useState<MorphButtonState>("idle");
  const statusMeta = getGitStatusMeta(file.status);

  const handleRevert = useCallback(async () => {
    if (!onRevertFile) return;
    setRevertState("loading");
    try {
      await onRevertFile(file.path);
      setRevertState("success");
    } catch {
      setRevertState("error");
    } finally {
      setTimeout(() => setRevertState("idle"), 1600);
    }
  }, [file.path, onRevertFile]);

  const pathParts = file.path.split("/");
  const fileName = pathParts[pathParts.length - 1] ?? file.path;
  const dirPrefix = pathParts.length > 1 ? `${pathParts.slice(0, -1).join("/")}/` : "";

  return (
    <div className="pi-diff-file" data-expanded={expanded ? "true" : "false"}>
      <div className="pi-diff-file__row">
        {selectable && onToggleSelect ? (
          <TactileCheckbox
            checked={selected}
            onChange={(checked) => onToggleSelect(file.path, checked)}
            ariaLabel={`Select ${file.path} for revert`}
          />
        ) : null}

        <button
          type="button"
          className="pi-diff-file__trigger"
          aria-expanded={expanded}
          onClick={() => onToggleExpand(file.path)}
        >
          <ChevronRight size={13} strokeWidth={1.75} className="pi-chevron pi-diff-file__chev" />
          <span
            className="pi-git-badge pi-mono"
            data-tone={statusMeta.tone}
            title={statusMeta.title}
          >
            {statusMeta.letter}
          </span>
          <span className="pi-diff-file__path" title={file.path}>
            <span className="pi-diff-file__name">{fileName}</span>
            {dirPrefix ? <span className="pi-diff-file__dir">{dirPrefix}</span> : null}
          </span>
          <span className="pi-diff-file__stats pi-mono pi-tabular">
            {file.additions > 0 ? (
              <span className="pi-diff-stat--add">
                <OdometerNumber value={file.additions} prefix="+" />
              </span>
            ) : null}
            {file.deletions > 0 ? (
              <span className="pi-diff-stat--del">
                <OdometerNumber value={file.deletions} prefix="-" />
              </span>
            ) : null}
          </span>
        </button>
      </div>

      <SpringCollapse open={expanded}>
        <div className="pi-diff-file__body">
          <div className="pi-diff-file__toolbar">
            <span className="pi-diff-file__fullpath pi-mono" title={file.path}>
              {file.oldPath ? `${file.oldPath} → ${file.path}` : file.path}
            </span>
            <div className="pi-diff-file__actions">
              {onInsertFilePath ? (
                <button
                  type="button"
                  className="pi-inspector-mini-btn"
                  title="Insert @path in composer"
                  onClick={() => onInsertFilePath(file.path)}
                >
                  <Plus size={12} strokeWidth={1.75} />
                  <span>@path</span>
                </button>
              ) : null}
              {onOpenInEditor ? (
                <button
                  type="button"
                  className="pi-inspector-mini-btn"
                  title="Open in external editor"
                  aria-label={`Open ${file.path} in editor`}
                  onClick={() => onOpenInEditor(file.path)}
                >
                  <ExternalLink size={12} strokeWidth={1.75} />
                </button>
              ) : null}
              {canRevert && onRevertFile ? (
                <MorphButton
                  size="sm"
                  variant="destructive"
                  requireConfirm
                  state={revertState}
                  idleLabel="Revert"
                  confirmLabel="Confirm revert"
                  loadingLabel="Reverting…"
                  successLabel="Reverted"
                  errorLabel="Conflict"
                  idleIcon={<RotateCcw size={12} strokeWidth={1.75} />}
                  onClick={() => void handleRevert()}
                />
              ) : null}
            </div>
          </div>

          {loadingDetail ? (
            <div className="pi-inspector-loading-inline">
              <ProgressRing progress={0} indeterminate size={13} strokeWidth={2} />
              <span>Loading unified diff…</span>
            </div>
          ) : detailError ? (
            <div className="pi-inspector-inline-error">{detailError}</div>
          ) : detail?.isBinary ? (
            <div className="pi-inspector-muted-note">Binary file changed — inline diff unavailable.</div>
          ) : detail && detail.hunks.length > 0 ? (
            <div className="pi-diff-viewer scrollbar-sleek">
              {detail.hunks.map((hunk, hIdx) => (
                <div key={`${hunk.header}-${hIdx}`} className="pi-diff-hunk">
                  <div className="pi-diff-hunk__header pi-mono">{hunk.header}</div>
                  {hunk.lines.map((line, lIdx) => (
                    <div
                      key={`${hIdx}-${lIdx}`}
                      className="pi-diff-line pi-mono"
                      data-kind={line.kind}
                    >
                      <span className="pi-diff-line__num pi-tabular">
                        {line.oldLineNumber ?? ""}
                      </span>
                      <span className="pi-diff-line__num pi-tabular">
                        {line.newLineNumber ?? ""}
                      </span>
                      <span className="pi-diff-line__sig">
                        {line.kind === "add" ? "+" : line.kind === "delete" ? "-" : " "}
                      </span>
                      <span className="pi-diff-line__code">{line.content}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <div className="pi-inspector-muted-note">No textual diff hunks recorded for this file.</div>
          )}
        </div>
      </SpringCollapse>
    </div>
  );
}
