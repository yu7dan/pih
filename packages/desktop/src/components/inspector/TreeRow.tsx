import {
  Cpu,
  GitBranch,
  GitFork,
  MessageSquare,
  Minimize2,
  Sparkles,
  Tag,
  Terminal,
} from "lucide-react";
import {
  MorphButton,
  SpringCollapse,
  type MorphButtonState,
} from "../primitives/index.js";
import {
  formatShortTime,
  type FlatTreeRow,
  type TreeEntryBadgeKind,
} from "./inspector-helpers.js";

const LANE_WIDTH = 14;
const ROW_HEIGHT = 34;

function renderKindIcon(kind: TreeEntryBadgeKind) {
  switch (kind) {
    case "user":
      return <MessageSquare size={12} strokeWidth={1.75} />;
    case "assistant":
      return <Sparkles size={12} strokeWidth={1.75} />;
    case "bash":
      return <Terminal size={12} strokeWidth={1.75} />;
    case "model":
      return <Cpu size={12} strokeWidth={1.75} />;
    case "compaction":
      return <Minimize2 size={12} strokeWidth={1.75} />;
    case "branch_summary":
      return <GitBranch size={12} strokeWidth={1.75} />;
    case "label":
      return <Tag size={12} strokeWidth={1.75} />;
    default:
      return <GitBranch size={12} strokeWidth={1.75} />;
  }
}

export interface TreeRowProps {
  readonly row: FlatTreeRow;
  readonly isSelected: boolean;
  readonly forkState: MorphButtonState;
  readonly onSelect: (entryId: string) => void;
  readonly onFork: (entryId: string) => void;
}

export function TreeRow({
  row,
  isSelected,
  forkState,
  onSelect,
  onFork,
}: TreeRowProps) {
  const laneCount = Math.min(row.maxLane + 1, 6);
  const svgWidth = laneCount * LANE_WIDTH + 8;
  const cx = Math.min(row.lane, 5) * LANE_WIDTH + 10;
  const parentCx =
    row.parentLane !== null ? Math.min(row.parentLane, 5) * LANE_WIDTH + 10 : cx;
  const cy = ROW_HEIGHT / 2;

  return (
    <div className="pi-tree-item">
      <button
        type="button"
        role="treeitem"
        aria-selected={isSelected}
        data-active-branch={row.isOnActiveBranch ? "true" : "false"}
        data-leaf={row.isActiveLeaf ? "true" : "false"}
        data-selected={isSelected ? "true" : "false"}
        className="pi-tree-node"
        onClick={() => onSelect(row.id)}
      >
        <svg
          width={svgWidth}
          height={ROW_HEIGHT}
          viewBox={`0 0 ${svgWidth} ${ROW_HEIGHT}`}
          className="pi-tree-rail-svg"
          aria-hidden="true"
        >
          {row.parentId !== null ? (
            parentCx === cx ? (
              <line
                x1={cx}
                y1={0}
                x2={cx}
                y2={cy}
                className={
                  row.isOnActiveBranch ? "pi-tree-edge pi-tree-edge--active" : "pi-tree-edge"
                }
              />
            ) : (
              <path
                d={`M ${parentCx} 0 C ${parentCx} ${cy * 0.65}, ${cx} ${cy * 0.35}, ${cx} ${cy}`}
                fill="none"
                className={
                  row.isOnActiveBranch ? "pi-tree-edge pi-tree-edge--active" : "pi-tree-edge"
                }
              />
            )
          ) : null}

          {!row.isActiveLeaf ? (
            <line
              x1={cx}
              y1={cy}
              x2={cx}
              y2={ROW_HEIGHT}
              className={
                row.isOnActiveBranch ? "pi-tree-edge pi-tree-edge--active" : "pi-tree-edge"
              }
            />
          ) : null}

          <circle
            cx={cx}
            cy={cy}
            r={row.isActiveLeaf ? 4 : row.isForkPoint ? 3.5 : 2.75}
            className={
              row.isActiveLeaf
                ? "pi-tree-dot pi-tree-dot--leaf"
                : row.isOnActiveBranch
                  ? "pi-tree-dot pi-tree-dot--active"
                  : "pi-tree-dot"
            }
          />
        </svg>

        <span className="pi-tree-node__icon" aria-hidden="true">
          {renderKindIcon(row.kind)}
        </span>

        <span className="pi-tree-node__body">
          <span className="pi-tree-node__top">
            <span className="pi-tree-node__role">{row.roleLabel}</span>
            {row.label ? <span className="pi-tree-tag">{row.label}</span> : null}
            {row.isForkPoint ? (
              <span className="pi-tree-tag" title="Fork point">
                <GitFork size={10} strokeWidth={1.75} />
              </span>
            ) : null}
            {row.isActiveLeaf ? <span className="pi-tree-leaf-pill">HEAD</span> : null}
          </span>
          <span className="pi-tree-node__preview">{row.preview}</span>
        </span>
      </button>

      <SpringCollapse open={isSelected}>
        <div className="pi-tree-detail">
          <div className="pi-tree-detail__meta pi-mono">
            <span>{row.id}</span>
            <span>{formatShortTime(row.timestamp)}</span>
          </div>
          <p className="pi-tree-detail__text">{row.fullText}</p>
          <div className="pi-tree-detail__actions">
            {row.canFork ? (
              <MorphButton
                size="sm"
                variant="primary"
                state={forkState}
                idleLabel="Fork from here"
                loadingLabel="Forking…"
                successLabel="Forked"
                errorLabel="Fork failed"
                idleIcon={<GitFork size={12} strokeWidth={1.75} />}
                onClick={() => onFork(row.id)}
              />
            ) : (
              <span className="pi-inspector-muted-label">
                Metadata entry — select a message node to fork.
              </span>
            )}
          </div>
        </div>
      </SpringCollapse>
    </div>
  );
}
