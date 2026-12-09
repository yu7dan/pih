import { RotateCcw } from "lucide-react";
import type { FileDiffDetail, TurnDiffSnapshot } from "@pi-desktop/shared";
import {
  MorphButton,
  OdometerNumber,
  ProgressRing,
  TactileCheckbox,
  type MorphButtonState,
} from "../primitives/index.js";
import { DiffFileRow } from "./DiffFileRow.js";

export interface TurnTimelineViewProps {
  readonly turns: readonly TurnDiffSnapshot[];
  readonly activeTurn: TurnDiffSnapshot | null;
  readonly loading: boolean;
  readonly inspectTurnNumber: number | null;
  readonly checkedPaths: ReadonlySet<string>;
  readonly expandedPaths: ReadonlySet<string>;
  readonly turnRevertState: MorphButtonState;
  readonly canRevert: boolean;
  readonly onSelectTurn: (turnId: string) => void;
  readonly onToggleAll: (checked: boolean) => void;
  readonly onToggleFile: (path: string, checked: boolean) => void;
  readonly onToggleExpand: (turnId: string, path: string) => void;
  readonly getDiffState: (
    turnId: string,
    filePath: string,
  ) => {
    detail: FileDiffDetail | null;
    loading: boolean;
    error: string | null;
  };
  readonly onRevertTurn: () => void;
  readonly onRevertFile?: (filePath: string) => Promise<void>;
  readonly onOpenInEditor: (filePath: string) => void;
  readonly onInsertFilePath?: (filePath: string) => void;
}

export function TurnTimelineView({
  turns,
  activeTurn,
  loading,
  inspectTurnNumber,
  checkedPaths,
  expandedPaths,
  turnRevertState,
  canRevert,
  onSelectTurn,
  onToggleAll,
  onToggleFile,
  onToggleExpand,
  getDiffState,
  onRevertTurn,
  onRevertFile,
  onOpenInEditor,
  onInsertFilePath,
}: TurnTimelineViewProps) {
  if (loading && turns.length === 0) {
    return (
      <div className="pi-inspector-scroll scrollbar-sleek">
        <div className="pi-inspector-loading">
          <ProgressRing progress={0} indeterminate size={16} strokeWidth={2} />
          <span>Loading turn snapshots…</span>
        </div>
      </div>
    );
  }

  if (turns.length === 0) {
    return (
      <div className="pi-inspector-scroll scrollbar-sleek">
        <div className="pi-inspector-empty">
          No turn diffs captured yet. Edits made during agent turns appear here automatically.
        </div>
      </div>
    );
  }

  const activeTurnFiles = activeTurn?.files ?? [];
  const allChecked =
    activeTurnFiles.length > 0 && checkedPaths.size === activeTurnFiles.length;

  return (
    <div className="pi-inspector-scroll scrollbar-sleek">
      <div
        className="pi-turn-strip scrollbar-sleek"
        role="tablist"
        aria-label="Turn diff snapshots"
      >
        {turns.map((turn) => {
          const isActive = turn.id === activeTurn?.id;
          const isHighlighted =
            inspectTurnNumber !== null &&
            (turn.turnIndex + 1 === inspectTurnNumber ||
              turn.id === `turn-${inspectTurnNumber}`);
          return (
            <button
              key={turn.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-active={isActive ? "true" : "false"}
              data-highlighted={isHighlighted ? "true" : "false"}
              className="pi-turn-chip"
              onClick={() => onSelectTurn(turn.id)}
            >
              <span className="pi-turn-chip__title">Turn {turn.turnIndex + 1}</span>
              <span className="pi-turn-chip__stats pi-mono pi-tabular">
                <span className="pi-diff-stat--add">
                  <OdometerNumber value={turn.totalAdditions} prefix="+" />
                </span>
                <span className="pi-diff-stat--del">
                  <OdometerNumber value={turn.totalDeletions} prefix="-" />
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {activeTurn ? (
        <>
          <div className="pi-turn-toolbar">
            <div className="pi-turn-toolbar__left">
              {activeTurnFiles.length > 0 ? (
                <TactileCheckbox
                  checked={allChecked}
                  ariaLabel="Select all changed files in turn"
                  label={
                    <span className="pi-tabular">
                      <OdometerNumber
                        value={activeTurnFiles.length}
                        suffix={activeTurnFiles.length === 1 ? " file" : " files"}
                      />
                    </span>
                  }
                  onChange={onToggleAll}
                />
              ) : (
                <span className="pi-inspector-muted-label">No file edits in this turn</span>
              )}
            </div>

            {activeTurnFiles.length > 0 && canRevert ? (
              <MorphButton
                size="sm"
                variant="destructive"
                requireConfirm
                state={turnRevertState}
                idleLabel="Revert turn"
                confirmLabel="Confirm revert"
                loadingLabel="Reverting…"
                successLabel="Reverted"
                errorLabel="Conflict"
                idleIcon={<RotateCcw size={12} strokeWidth={1.75} />}
                onClick={onRevertTurn}
              />
            ) : null}
          </div>

          <div className="pi-diff-list">
            {activeTurnFiles.map((file) => {
              const state = getDiffState(activeTurn.id, file.path);
              return (
                <DiffFileRow
                  key={file.path}
                  file={file}
                  selectable={canRevert}
                  selected={checkedPaths.has(file.path)}
                  onToggleSelect={onToggleFile}
                  expanded={expandedPaths.has(file.path)}
                  onToggleExpand={(path) => onToggleExpand(activeTurn.id, path)}
                  detail={state.detail}
                  loadingDetail={state.loading}
                  detailError={state.error}
                  canRevert={canRevert}
                  onRevertFile={onRevertFile}
                  onOpenInEditor={onOpenInEditor}
                  onInsertFilePath={onInsertFilePath}
                />
              );
            })}
          </div>
        </>
      ) : null}
    </div>
  );
}
