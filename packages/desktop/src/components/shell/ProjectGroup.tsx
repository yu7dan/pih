import { useMemo, useState, type MouseEvent } from "react";
import type {
  DesktopEditor,
  LiveSessionDescriptor,
  ProjectSummary,
  SessionSummary,
} from "@pi-desktop/shared";
import {
  ChevronRight,
  ExternalLink,
  FolderOpen,
  GitBranch,
  MoreHorizontal,
  Pin,
  PinOff,
  Plus,
  Trash2,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import {
  ContextMenu,
  resolveSpring,
  SPRING_SNAPPY,
  SpringCollapse,
  type ContextMenuItem,
  type ContextMenuPosition,
} from "../primitives/index.js";
import { clampMenuPosition } from "./session-utils.js";
import { SessionRow } from "./SessionRow.js";

const EDITOR_LABELS: Record<DesktopEditor, string> = {
  cursor: "Cursor",
  vscode: "VS Code",
  zed: "Zed",
  finder: "Finder",
  terminal: "Terminal",
};

export interface ProjectGroupProps {
  readonly project: ProjectSummary;
  readonly sessions: readonly SessionSummary[];
  readonly totalSessionCount: number;
  readonly isExpanded: boolean;
  readonly defaultEditor: DesktopEditor;
  readonly activeSessionId: string | null;
  readonly activeSessionPath?: string;
  readonly liveByPath: ReadonlyMap<string, LiveSessionDescriptor>;
  readonly selectionMode: boolean;
  readonly selectedPaths: ReadonlySet<string>;
  readonly onToggleExpand: (projectId: string) => void;
  readonly onNewSession: (cwd: string) => void;
  readonly onOpenInEditor: (cwd: string) => void;
  readonly onRevealInFinder: (cwd: string) => void;
  readonly onTogglePinProject: (project: ProjectSummary) => void;
  readonly onRemoveProject: (cwd: string) => void;
  readonly onOpenSession: (session: SessionSummary) => void;
  readonly onToggleCheckSession: (sessionPath: string) => void;
  readonly onRenameSession: (sessionPath: string, name: string) => Promise<void> | void;
  readonly onTogglePinSession: (session: SessionSummary) => Promise<void> | void;
  readonly onToggleArchiveSession: (session: SessionSummary) => Promise<void> | void;
  readonly onForkSession: (session: SessionSummary) => Promise<void> | void;
  readonly onExportSessionMarkdown: (session: SessionSummary) => Promise<void> | void;
  readonly onRevealSessionInFinder: (session: SessionSummary) => void;
  readonly onDeleteSession: (sessionPath: string) => Promise<void> | void;
}

export function ProjectGroup({
  project,
  sessions,
  totalSessionCount,
  isExpanded,
  defaultEditor,
  activeSessionId,
  activeSessionPath,
  liveByPath,
  selectionMode,
  selectedPaths,
  onToggleExpand,
  onNewSession,
  onOpenInEditor,
  onRevealInFinder,
  onTogglePinProject,
  onRemoveProject,
  onOpenSession,
  onToggleCheckSession,
  onRenameSession,
  onTogglePinSession,
  onToggleArchiveSession,
  onForkSession,
  onExportSessionMarkdown,
  onRevealSessionInFinder,
  onDeleteSession,
}: ProjectGroupProps) {
  const reducedMotion = useReducedMotion();
  const chevronTransition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<ContextMenuPosition | null>(null);

  const handleContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const pos = clampMenuPosition(
      event.clientX,
      event.clientY,
      window.innerWidth,
      window.innerHeight,
      204,
      200,
    );
    setMenuPosition(pos);
    setMenuOpen(true);
  };

  const menuItems = useMemo<ContextMenuItem[]>(
    () => [
      {
        id: "new-session",
        label: "New session",
        icon: <Plus size={13} strokeWidth={1.6} />,
        onSelect: () => onNewSession(project.cwd),
      },
      {
        id: "open-editor",
        label: `Open in ${EDITOR_LABELS[defaultEditor] ?? "Editor"}`,
        icon: <ExternalLink size={13} strokeWidth={1.6} />,
        onSelect: () => onOpenInEditor(project.cwd),
      },
      {
        id: "reveal-finder",
        label: "Reveal in Finder",
        icon: <FolderOpen size={13} strokeWidth={1.6} />,
        onSelect: () => onRevealInFinder(project.cwd),
      },
      {
        id: "pin-project",
        label: project.pinned ? "Unpin project" : "Pin project",
        icon: project.pinned ? (
          <PinOff size={13} strokeWidth={1.6} />
        ) : (
          <Pin size={13} strokeWidth={1.6} />
        ),
        onSelect: () => onTogglePinProject(project),
      },
      { type: "separator", id: "sep-remove" },
      {
        id: "remove-project",
        label: "Remove from sidebar",
        icon: <Trash2 size={13} strokeWidth={1.6} />,
        destructive: true,
        onSelect: () => onRemoveProject(project.cwd),
      },
    ],
    [
      defaultEditor,
      onNewSession,
      onOpenInEditor,
      onRemoveProject,
      onRevealInFinder,
      onTogglePinProject,
      project,
    ],
  );

  return (
    <div className="pi-project-group" data-open={isExpanded ? "true" : "false"}>
      <div
        className="pi-project-group__head"
        data-menu-open={menuOpen ? "true" : "false"}
        onContextMenu={handleContextMenu}
      >
        <button
          type="button"
          className="pi-project-group__toggle"
          aria-expanded={isExpanded}
          onClick={() => onToggleExpand(project.id)}
          title={project.cwd}
        >
          <motion.span
            className="pi-project-group__chevron"
            animate={{ rotate: isExpanded ? 90 : 0 }}
            transition={chevronTransition}
            aria-hidden="true"
          >
            <ChevronRight size={12} strokeWidth={1.75} />
          </motion.span>
          <span className="pi-project-group__name">{project.name}</span>
          {project.pinned ? (
            <Pin
              size={10}
              strokeWidth={1.7}
              className="pi-project-group__pin-glyph"
              aria-label="Pinned project"
            />
          ) : null}
          {project.gitBranch ? (
            <span className="pi-project-group__branch pi-mono">
              <GitBranch size={10} strokeWidth={1.6} aria-hidden="true" />
              <span>{project.gitBranch}</span>
            </span>
          ) : null}
        </button>

        <div className="pi-project-group__actions">
          <span className="pi-folio-count pi-mono pi-tabular">
            {totalSessionCount}
          </span>

          <button
            type="button"
            className="pi-row-action-btn pi-interactive"
            onClick={(event) => {
              event.stopPropagation();
              onNewSession(project.cwd);
            }}
            title={`New session in ${project.name}`}
            aria-label={`New session in ${project.name}`}
          >
            <Plus size={12} strokeWidth={1.7} />
          </button>

          <ContextMenu
            open={menuOpen && menuPosition === null}
            onOpenChange={(nextOpen) => {
              if (!nextOpen) {
                setMenuOpen(false);
                setMenuPosition(null);
              }
            }}
            items={menuItems}
            align="end"
            side="bottom"
            ariaLabel={`Project actions for ${project.name}`}
            trigger={
              <button
                type="button"
                className="pi-row-action-btn pi-interactive"
                onClick={(event) => {
                  event.stopPropagation();
                  setMenuPosition(null);
                  setMenuOpen((prev) => !prev);
                }}
                title={`Actions for ${project.name}`}
                aria-label={`Actions for ${project.name}`}
                aria-expanded={menuOpen && menuPosition === null}
              >
                <MoreHorizontal size={12} strokeWidth={1.6} />
              </button>
            }
          />
        </div>
      </div>

      {menuPosition !== null ? (
        <ContextMenu
          open={menuOpen}
          onOpenChange={(nextOpen) => {
            setMenuOpen(nextOpen);
            if (!nextOpen) setMenuPosition(null);
          }}
          items={menuItems}
          position={menuPosition}
          ariaLabel={`Project actions for ${project.name}`}
        />
      ) : null}

      <SpringCollapse open={isExpanded} blur={false}>
        {sessions.length === 0 ? (
          <div className="pi-project-group__empty">
            {totalSessionCount > 0 ? "All sessions pinned above" : "No sessions yet"}
          </div>
        ) : (
          <ul className="pi-folio-list pi-folio-sublist">
            {sessions.map((session) => {
              const liveMatch = liveByPath.get(session.sessionPath);
              const isSelected =
                (liveMatch !== undefined && liveMatch.sessionId === activeSessionId) ||
                activeSessionPath === session.sessionPath;

              return (
                <SessionRow
                  key={session.sessionPath}
                  session={session}
                  liveDescriptor={liveMatch}
                  isActive={isSelected}
                  selectionMode={selectionMode}
                  isChecked={selectedPaths.has(session.sessionPath)}
                  onOpen={onOpenSession}
                  onToggleCheck={onToggleCheckSession}
                  onRename={onRenameSession}
                  onTogglePin={onTogglePinSession}
                  onToggleArchive={onToggleArchiveSession}
                  onFork={onForkSession}
                  onExportMarkdown={onExportSessionMarkdown}
                  onRevealInFinder={onRevealSessionInFinder}
                  onDelete={onDeleteSession}
                />
              );
            })}
          </ul>
        )}
      </SpringCollapse>
    </div>
  );
}
