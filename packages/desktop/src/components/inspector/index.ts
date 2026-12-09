export { InspectorDrawer, type InspectorDrawerProps } from "./InspectorDrawer.js";
export { ChangesPanel, type ChangesPanelProps } from "./ChangesPanel.js";
export { DiffFileRow, type DiffFileRowProps } from "./DiffFileRow.js";
export { TreePanel } from "./TreePanel.js";
export { FilesPanel, type FilesPanelProps } from "./FilesPanel.js";
export { TerminalPanel } from "./TerminalPanel.js";
export {
  buildWorkspaceFileTree,
  filterWorkspaceFiles,
  flattenSessionTree,
  summarizeTurnDiffs,
  computeFileDiffLineStats,
  getGitStatusMeta,
  isDirtyOverwriteError,
  extractBashHistoryFromItems,
  formatFileSize,
  formatShortTime,
  type FileTreeNode,
  type TreeEntryBadgeKind,
  type FlatTreeRow,
  type DiffStatsSummary,
  type FileDiffLineCounts,
  type GitStatusBadgeMeta,
} from "./inspector-helpers.js";
