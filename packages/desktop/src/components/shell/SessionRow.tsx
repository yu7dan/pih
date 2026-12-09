import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import type { LiveSessionDescriptor, SessionSummary } from "@pi-desktop/shared";
import {
  Archive,
  ArchiveRestore,
  Download,
  FolderOpen,
  GitFork,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Play,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { formatRelativeTime, getPathBasename } from "../../lib/format.js";
import {
  ContextMenu,
  ProgressRing,
  resolveSpring,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  TactileCheckbox,
  type ContextMenuItem,
  type ContextMenuPosition,
} from "../primitives/index.js";
import { clampMenuPosition, getSessionDisplayTitle } from "./session-utils.js";

export interface SessionRowProps {
  readonly session: SessionSummary;
  readonly liveDescriptor?: LiveSessionDescriptor;
  readonly isActive: boolean;
  readonly selectionMode: boolean;
  readonly isChecked: boolean;
  readonly showProjectMeta?: boolean;
  readonly onOpen: (session: SessionSummary) => void;
  readonly onToggleCheck: (sessionPath: string) => void;
  readonly onRename: (sessionPath: string, name: string) => Promise<void> | void;
  readonly onTogglePin: (session: SessionSummary) => Promise<void> | void;
  readonly onToggleArchive: (session: SessionSummary) => Promise<void> | void;
  readonly onFork: (session: SessionSummary) => Promise<void> | void;
  readonly onExportMarkdown: (session: SessionSummary) => Promise<void> | void;
  readonly onRevealInFinder: (session: SessionSummary) => void;
  readonly onDelete: (sessionPath: string) => Promise<void> | void;
}

export function SessionRow({
  session,
  liveDescriptor,
  isActive,
  selectionMode,
  isChecked,
  showProjectMeta = false,
  onOpen,
  onToggleCheck,
  onRename,
  onTogglePin,
  onToggleArchive,
  onFork,
  onExportMarkdown,
  onRevealInFinder,
  onDelete,
}: SessionRowProps) {
  const reducedMotion = useReducedMotion();
  const layoutTransition = resolveSpring(SPRING_SMOOTH, reducedMotion);
  const snappyTransition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<ContextMenuPosition | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const displayTitle = getSessionDisplayTitle(session);
  const effectiveStatus = liveDescriptor?.status ?? session.liveStatus;
  const isStreaming =
    effectiveStatus === "streaming" ||
    effectiveStatus === "compacting" ||
    effectiveStatus === "starting";
  const isWaiting = effectiveStatus === "waiting_ui" || effectiveStatus === "retrying";
  const isError = effectiveStatus === "error";
  const isLiveIdle = effectiveStatus === "idle";

  useEffect(() => {
    if (!isEditing) return;
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }, [isEditing]);

  const startRename = () => {
    setDraftName(displayTitle);
    setIsEditing(true);
  };

  const cancelRename = () => {
    setIsEditing(false);
    setDraftName("");
  };

  const commitRename = () => {
    const trimmed = draftName.trim();
    setIsEditing(false);
    if (trimmed && trimmed !== displayTitle) {
      void onRename(session.sessionPath, trimmed);
    }
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commitRename();
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancelRename();
    }
  };

  const handleContextMenu = (event: MouseEvent<HTMLLIElement>) => {
    if (isEditing) return;
    event.preventDefault();
    event.stopPropagation();
    const pos = clampMenuPosition(
      event.clientX,
      event.clientY,
      window.innerWidth,
      window.innerHeight,
    );
    setMenuPosition(pos);
    setMenuOpen(true);
  };

  const handleOpenAnchoredMenu = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    setMenuPosition(null);
    setMenuOpen((prev) => !prev);
  };

  const menuItems = useMemo<ContextMenuItem[]>(
    () => [
      {
        id: "open",
        label: "Open / Resume",
        icon: <Play size={13} strokeWidth={1.6} />,
        onSelect: () => onOpen(session),
      },
      {
        id: "rename",
        label: "Rename",
        icon: <Pencil size={13} strokeWidth={1.6} />,
        onSelect: startRename,
      },
      {
        id: "pin",
        label: session.pinned ? "Unpin" : "Pin to top",
        icon: session.pinned ? (
          <PinOff size={13} strokeWidth={1.6} />
        ) : (
          <Pin size={13} strokeWidth={1.6} />
        ),
        onSelect: () => void onTogglePin(session),
      },
      {
        id: "fork",
        label: "Fork session",
        icon: <GitFork size={13} strokeWidth={1.6} />,
        onSelect: () => void onFork(session),
      },
      {
        id: "export",
        label: "Export Markdown",
        icon: <Download size={13} strokeWidth={1.6} />,
        onSelect: () => void onExportMarkdown(session),
      },
      {
        id: "reveal",
        label: "Reveal in Finder",
        icon: <FolderOpen size={13} strokeWidth={1.6} />,
        onSelect: () => onRevealInFinder(session),
      },
      { type: "separator", id: "sep-1" },
      {
        id: "archive",
        label: session.archived ? "Unarchive" : "Archive",
        icon: session.archived ? (
          <ArchiveRestore size={13} strokeWidth={1.6} />
        ) : (
          <Archive size={13} strokeWidth={1.6} />
        ),
        onSelect: () => void onToggleArchive(session),
      },
      {
        id: "delete",
        label: "Delete",
        icon: <Trash2 size={13} strokeWidth={1.6} />,
        destructive: true,
        onSelect: () => void onDelete(session.sessionPath),
      },
    ],
    [
      onDelete,
      onExportMarkdown,
      onFork,
      onOpen,
      onRevealInFinder,
      onToggleArchive,
      onTogglePin,
      session,
    ],
  );

  const rowClick = () => {
    if (isEditing) return;
    if (selectionMode) {
      onToggleCheck(session.sessionPath);
    } else {
      onOpen(session);
    }
  };

  return (
    <motion.li
      layout={reducedMotion ? false : "position"}
      transition={layoutTransition}
      className="pi-session-row"
      data-active={isActive ? "true" : "false"}
      data-checked={selectionMode && isChecked ? "true" : "false"}
      data-archived={session.archived ? "true" : "false"}
      data-menu-open={menuOpen ? "true" : "false"}
      onContextMenu={handleContextMenu}
    >
      <div
        role="button"
        tabIndex={0}
        className="pi-session-row__main"
        onClick={rowClick}
        onDoubleClick={(event) => {
          if (selectionMode) return;
          event.stopPropagation();
          startRename();
        }}
        onKeyDown={(event) => {
          if (isEditing) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            rowClick();
          }
        }}
        title={`${displayTitle}\n${session.cwd}`}
      >
        {/* Left Indicator or Tactile Batch Checkbox */}
        <span className="pi-session-row__lead">
          <AnimatePresence mode="wait" initial={false}>
            {selectionMode ? (
              <motion.span
                key="checkbox"
                className="pi-session-row__checkbox-slot"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -6, scale: 0.9 }}
                animate={reducedMotion ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }}
                exit={
                  reducedMotion
                    ? { opacity: 0, transition: { duration: 0.04 } }
                    : { opacity: 0, x: -6, scale: 0.9, transition: { duration: 0.06 } }
                }
                transition={snappyTransition}
                onClick={(event) => event.stopPropagation()}
              >
                <TactileCheckbox
                  checked={isChecked}
                  onChange={() => onToggleCheck(session.sessionPath)}
                  ariaLabel={`Select ${displayTitle}`}
                />
              </motion.span>
            ) : (
              <motion.span
                key="status"
                className="pi-session-row__status-slot"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                exit={
                  reducedMotion
                    ? { opacity: 0, transition: { duration: 0.04 } }
                    : { opacity: 0, scale: 0.85, transition: { duration: 0.06 } }
                }
                transition={snappyTransition}
              >
                {isStreaming ? (
                  <ProgressRing
                    progress={0.35}
                    size={12}
                    strokeWidth={1.75}
                    indeterminate
                    tone="neutral"
                    ariaLabel="Session running"
                  />
                ) : (
                  <span
                    className="pi-session-row__dot"
                    data-status={
                      isError
                        ? "error"
                        : isWaiting
                          ? "waiting"
                          : isLiveIdle
                            ? "live"
                            : "stored"
                    }
                  />
                )}
              </motion.span>
            )}
          </AnimatePresence>
        </span>

        {/* Title & Metadata */}
        <span className="pi-session-row__body">
          {isEditing ? (
            <input
              ref={inputRef}
              type="text"
              className="pi-session-rename-input"
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              onKeyDown={handleInputKeyDown}
              onBlur={commitRename}
              onClick={(event) => event.stopPropagation()}
              aria-label="Rename session"
            />
          ) : (
            <span className="pi-session-row__title-line">
              <span className="pi-session-row__title">{displayTitle}</span>
              {session.pinned ? (
                <Pin
                  size={10}
                  strokeWidth={1.7}
                  className="pi-session-row__pin-glyph"
                  aria-label="Pinned"
                />
              ) : null}
            </span>
          )}

          <span className="pi-session-row__meta pi-tabular">
            {showProjectMeta ? (
              <>
                <span className="pi-session-row__project-chip">
                  {getPathBasename(session.cwd)}
                </span>
                <span>·</span>
              </>
            ) : null}
            <span>{formatRelativeTime(session.modifiedAt)}</span>
            <span>·</span>
            <span>{session.messageCount} msg</span>
            {session.archived ? (
              <>
                <span>·</span>
                <span className="pi-session-row__archived-tag">Archived</span>
              </>
            ) : null}
          </span>
        </span>
      </div>

      {/* Hover Action Strip */}
      {!selectionMode && !isEditing ? (
        <div className="pi-session-row__actions">
          <button
            type="button"
            className="pi-row-action-btn pi-interactive"
            onClick={(event) => {
              event.stopPropagation();
              void onTogglePin(session);
            }}
            title={session.pinned ? "Unpin session" : "Pin session"}
            aria-label={session.pinned ? `Unpin ${displayTitle}` : `Pin ${displayTitle}`}
          >
            {session.pinned ? (
              <PinOff size={12} strokeWidth={1.6} />
            ) : (
              <Pin size={12} strokeWidth={1.6} />
            )}
          </button>

          <button
            type="button"
            className="pi-row-action-btn pi-interactive"
            onClick={(event) => {
              event.stopPropagation();
              startRename();
            }}
            title="Rename session"
            aria-label={`Rename ${displayTitle}`}
          >
            <Pencil size={12} strokeWidth={1.6} />
          </button>

          <button
            type="button"
            className="pi-row-action-btn pi-row-action-btn--destructive pi-interactive"
            onClick={(event) => {
              event.stopPropagation();
              void onDelete(session.sessionPath);
            }}
            title="Delete session"
            aria-label={`Delete ${displayTitle}`}
          >
            <Trash2 size={12} strokeWidth={1.6} />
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
            ariaLabel={`Actions for ${displayTitle}`}
            trigger={
              <button
                type="button"
                className="pi-row-action-btn pi-interactive"
                onClick={handleOpenAnchoredMenu}
                title="More actions"
                aria-label={`More actions for ${displayTitle}`}
                aria-expanded={menuOpen && menuPosition === null}
              >
                <MoreHorizontal size={12} strokeWidth={1.6} />
              </button>
            }
          />
        </div>
      ) : null}

      {/* Floating Right-Click Context Menu */}
      {menuPosition !== null ? (
        <ContextMenu
          open={menuOpen}
          onOpenChange={(nextOpen) => {
            setMenuOpen(nextOpen);
            if (!nextOpen) setMenuPosition(null);
          }}
          items={menuItems}
          position={menuPosition}
          ariaLabel={`Actions for ${displayTitle}`}
        />
      ) : null}
    </motion.li>
  );
}
