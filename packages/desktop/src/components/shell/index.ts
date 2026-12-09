export { Titlebar } from "./Titlebar.js";
export {
  ContextUsagePopover,
  GitBranchPopover,
  type ContextUsagePopoverProps,
  type GitBranchPopoverProps,
} from "./TitlebarPopovers.js";
export { FolioRail, type FolioRailProps } from "./FolioRail.js";
export { useSidebarActions } from "./useSidebarActions.js";
export { WelcomeFolio } from "./WelcomeFolio.js";
export { BatchSelectBar, type BatchSelectBarProps } from "./BatchSelectBar.js";
export { SessionRow, type SessionRowProps } from "./SessionRow.js";
export { ProjectGroup, type ProjectGroupProps } from "./ProjectGroup.js";
export { SidebarFooter, type SidebarFooterProps } from "./SidebarFooter.js";
export { PiMarkIcon, type PiMarkIconProps } from "./Icons.js";
export {
  clampMenuPosition,
  filterAndGroupProjects,
  getBatchSelectionState,
  getSessionDisplayTitle,
  matchesSidebarQuery,
  pruneSelection,
  selectAllVisible,
  sortSessionsForSidebar,
  toggleSelection,
  type BatchSelectionState,
  type GroupedProject,
  type SidebarFilterInput,
  type SidebarFilterResult,
} from "./session-utils.js";
