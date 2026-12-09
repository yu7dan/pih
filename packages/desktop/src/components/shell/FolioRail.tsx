import { useCallback, useEffect, useMemo, useState } from "react";
import type { LiveSessionDescriptor } from "@pi-desktop/shared";
import { Archive, CheckSquare, FolderPlus, Plus, Search, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { formatRelativeTime, getPathBasename } from "../../lib/format.js";
import { useDesktopSettings } from "../../state/SettingsProvider.js";
import { usePiDesktop } from "../../state/usePiDesktop.js";
import {
  ProgressRing,
  resolveSpring,
  SPRING_SMOOTH,
  TACTILE_TAP,
} from "../primitives/index.js";
import { BatchSelectBar } from "./BatchSelectBar.js";
import { ProjectGroup } from "./ProjectGroup.js";
import {
  filterAndGroupProjects,
  getBatchSelectionState,
  pruneSelection,
  selectAllVisible,
  toggleSelection,
} from "./session-utils.js";
import { SessionRow } from "./SessionRow.js";
import { SidebarFooter } from "./SidebarFooter.js";
import { useSidebarActions } from "./useSidebarActions.js";

export interface FolioRailProps {
  readonly className?: string;
}

function getLiveSessionLabel(live: LiveSessionDescriptor): string {
  if (live.sessionName && live.sessionName.trim()) {
    return live.sessionName.trim();
  }
  return `${getPathBasename(live.cwd)} · ${live.sessionId.slice(0, 8)}`;
}

export function FolioRail({ className }: FolioRailProps = {}) {
  const {
    sidebarOpen,
    projects,
    sessions,
    liveSessions,
    activeSessionId,
    activeSession,
    daemonInfo,
    connectionStatus,
    reconnectDaemon,
    startNewSession,
    selectLiveSession,
    closeSession,
  } = usePiDesktop();
  const { settings, updateSettings } = useDesktopSettings();
  const actions = useSidebarActions();

  const reducedMotion = useReducedMotion();
  const railTransition = resolveSpring(SPRING_SMOOTH, reducedMotion);

  const [query, setQuery] = useState("");
  const [collapsedProjects, setCollapsedProjects] = useState<Record<string, boolean>>({});
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(() => new Set());
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);

  const liveByPath = useMemo(() => {
    const map = new Map<string, LiveSessionDescriptor>();
    for (const live of liveSessions) {
      if (live.sessionPath) map.set(live.sessionPath, live);
    }
    return map;
  }, [liveSessions]);

  const unindexedLiveSessions = useMemo(() => {
    const indexedPaths = new Set(sessions.map((s) => s.sessionPath));
    return liveSessions.filter(
      (live) => !live.sessionPath || !indexedPaths.has(live.sessionPath),
    );
  }, [liveSessions, sessions]);

  const filtered = useMemo(
    () =>
      filterAndGroupProjects({
        projects,
        sessions,
        query,
        showArchived: settings.showArchivedSessions,
        separatePinnedGroup: true,
      }),
    [projects, query, sessions, settings.showArchivedSessions],
  );

  useEffect(() => {
    if (!selectionMode) return;
    const visibleSet = new Set(filtered.visibleSessionPaths);
    setSelectedPaths((prev) => {
      const pruned = pruneSelection(prev, visibleSet);
      return pruned.size === prev.size ? prev : pruned;
    });
  }, [filtered.visibleSessionPaths, selectionMode]);

  useEffect(() => {
    if (!selectionMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectionMode(false);
        setSelectedPaths(new Set());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectionMode]);

  const batchState = useMemo(
    () => getBatchSelectionState(selectedPaths, filtered.visibleSessionPaths),
    [filtered.visibleSessionPaths, selectedPaths],
  );

  const handleToggleSelectionMode = useCallback(() => {
    setSelectionMode((prev) => {
      if (prev) setSelectedPaths(new Set());
      return !prev;
    });
  }, []);

  const handleToggleCheck = useCallback((sessionPath: string) => {
    setSelectedPaths((prev) => toggleSelection(prev, sessionPath));
  }, []);

  const handleToggleSelectAll = useCallback(() => {
    setSelectedPaths(
      batchState.allSelected ? new Set() : selectAllVisible(filtered.visibleSessionPaths),
    );
  }, [batchState.allSelected, filtered.visibleSessionPaths]);

  const handleBatchDelete = useCallback(async () => {
    const targets = Array.from(selectedPaths);
    if (targets.length === 0) return;
    setIsBatchDeleting(true);
    const ok = await actions.deleteSessions(targets);
    setIsBatchDeleting(false);
    if (ok) {
      setSelectedPaths(new Set());
      setSelectionMode(false);
    }
  }, [actions, selectedPaths]);

  const handleDeleteSingle = useCallback(
    async (sessionPath: string) => {
      await actions.deleteSessions([sessionPath]);
    },
    [actions],
  );

  const toggleProjectExpanded = useCallback((projectId: string) => {
    setCollapsedProjects((prev) => ({ ...prev, [projectId]: !prev[projectId] }));
  }, []);

  const railWidth = settings.sidebarWidth || 264;
  const connected = connectionStatus === "connected";

  return (
    <motion.aside
      className={["pi-folio-rail", className ?? ""].filter(Boolean).join(" ")}
      data-open={sidebarOpen ? "true" : "false"}
      aria-label="Workspace & Sessions"
      aria-hidden={!sidebarOpen}
      initial={false}
      animate={{ width: sidebarOpen ? railWidth : 0, opacity: sidebarOpen ? 1 : 0 }}
      transition={railTransition}
    >
      <div className="pi-folio-inner" style={{ width: railWidth }}>
        {/* Top Action Row */}
        <div className="pi-folio-actions">
          <motion.button
            type="button"
            className="pi-sidebar-new-btn"
            whileTap={connected && !reducedMotion ? TACTILE_TAP : undefined}
            onClick={actions.startPrimarySession}
            disabled={!connected}
            title="New session (⌘N)"
          >
            <Plus size={14} strokeWidth={1.7} aria-hidden="true" />
            <span>New session</span>
          </motion.button>

          <button
            type="button"
            className="pi-sidebar-icon-btn pi-interactive"
            onClick={() => void actions.addProjectFolder()}
            disabled={!connected}
            title="Add project folder…"
            aria-label="Add project folder"
          >
            <FolderPlus size={14} strokeWidth={1.6} />
          </button>

          <button
            type="button"
            className="pi-sidebar-select-btn pi-interactive"
            data-active={selectionMode}
            onClick={handleToggleSelectionMode}
            disabled={filtered.totalVisibleSessions === 0 && !selectionMode}
            title={selectionMode ? "Exit multi-select (Esc)" : "Select sessions"}
            aria-label="Toggle multi-select mode"
            aria-pressed={selectionMode}
          >
            <CheckSquare size={13} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>

        {/* Live Fuzzy Filter */}
        <div className="pi-folio-search-wrap">
          <Search
            size={13}
            strokeWidth={1.6}
            className="pi-folio-search-icon"
            aria-hidden="true"
          />
          <input
            type="text"
            className="pi-folio-search-input"
            placeholder="Filter sessions…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Filter projects and sessions"
          />
          {query ? (
            <button
              type="button"
              className="pi-folio-search-clear pi-interactive"
              onClick={() => setQuery("")}
              aria-label="Clear filter"
            >
              <X size={12} strokeWidth={1.7} />
            </button>
          ) : null}
        </div>

        <BatchSelectBar
          open={selectionMode}
          selectedCount={batchState.count}
          allSelected={batchState.allSelected}
          hasVisibleSessions={filtered.visibleSessionPaths.length > 0}
          isDeleting={isBatchDeleting}
          onToggleSelectAll={handleToggleSelectAll}
          onDeleteSelected={() => void handleBatchDelete()}
          onCancel={() => {
            setSelectionMode(false);
            setSelectedPaths(new Set());
          }}
        />

        {/* Scrollable Session Tree */}
        <div className="pi-folio-scroll scrollbar-sleek">
          {unindexedLiveSessions.length > 0 ? (
            <section className="pi-folio-section">
              <div className="pi-folio-section-head">
                <span className="pi-label-caps">Live</span>
                <span className="pi-folio-count pi-mono pi-tabular">
                  {unindexedLiveSessions.length}
                </span>
              </div>
              <ul className="pi-folio-list">
                {unindexedLiveSessions.map((live) => {
                  const isBusy =
                    live.status === "streaming" ||
                    live.status === "compacting" ||
                    live.status === "starting";
                  return (
                    <li
                      key={live.sessionId}
                      className="pi-live-row"
                      data-active={live.sessionId === activeSessionId ? "true" : "false"}
                    >
                      <button
                        type="button"
                        className="pi-live-row__btn"
                        onClick={() => void selectLiveSession(live.sessionId)}
                      >
                        <span className="pi-session-row__lead">
                          {isBusy ? (
                            <ProgressRing progress={0.35} size={12} strokeWidth={1.75} indeterminate />
                          ) : (
                            <span
                              className="pi-session-row__dot"
                              data-status={live.status === "error" ? "error" : "live"}
                            />
                          )}
                        </span>
                        <span className="pi-session-row__body">
                          <span className="pi-session-row__title">{getLiveSessionLabel(live)}</span>
                          <span className="pi-session-row__meta pi-tabular">
                            <span>{getPathBasename(live.cwd)}</span>
                            <span>·</span>
                            <span>{formatRelativeTime(live.lastActivityAt)}</span>
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="pi-row-action-btn pi-live-row__close pi-interactive"
                        onClick={(event) => {
                          event.stopPropagation();
                          void closeSession(live.sessionId);
                        }}
                        title="Stop session process"
                        aria-label={`Close ${getLiveSessionLabel(live)}`}
                      >
                        <X size={12} strokeWidth={1.65} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {filtered.pinnedSessions.length > 0 ? (
            <section className="pi-folio-section">
              <div className="pi-folio-section-head">
                <span className="pi-label-caps">Pinned</span>
                <span className="pi-folio-count pi-mono pi-tabular">
                  {filtered.pinnedSessions.length}
                </span>
              </div>
              <ul className="pi-folio-list">
                {filtered.pinnedSessions.map((session) => {
                  const liveMatch = liveByPath.get(session.sessionPath);
                  const isSelected =
                    (liveMatch !== undefined && liveMatch.sessionId === activeSessionId) ||
                    activeSession?.sessionPath === session.sessionPath;

                  return (
                    <SessionRow
                      key={session.sessionPath}
                      session={session}
                      liveDescriptor={liveMatch}
                      isActive={isSelected}
                      selectionMode={selectionMode}
                      isChecked={selectedPaths.has(session.sessionPath)}
                      showProjectMeta
                      onOpen={actions.openSession}
                      onToggleCheck={handleToggleCheck}
                      onRename={actions.renameSession}
                      onTogglePin={actions.togglePinSession}
                      onToggleArchive={actions.toggleArchiveSession}
                      onFork={actions.forkSession}
                      onExportMarkdown={actions.exportSessionMarkdown}
                      onRevealInFinder={actions.revealSessionInFinder}
                      onDelete={handleDeleteSingle}
                    />
                  );
                })}
              </ul>
            </section>
          ) : null}

          <section className="pi-folio-section">
            <div className="pi-folio-section-head">
              <span className="pi-label-caps">Projects</span>
              <div className="pi-folio-section-head__right">
                {filtered.archivedCount > 0 || settings.showArchivedSessions ? (
                  <button
                    type="button"
                    className="pi-archive-toggle-btn pi-interactive"
                    data-active={settings.showArchivedSessions}
                    onClick={() =>
                      void updateSettings({
                        showArchivedSessions: !settings.showArchivedSessions,
                      })
                    }
                    title={
                      settings.showArchivedSessions
                        ? "Hide archived sessions"
                        : `Show ${filtered.archivedCount} archived session${filtered.archivedCount === 1 ? "" : "s"}`
                    }
                    aria-pressed={settings.showArchivedSessions}
                  >
                    <Archive size={11} strokeWidth={1.6} aria-hidden="true" />
                    <span className="pi-tabular">{filtered.archivedCount}</span>
                  </button>
                ) : null}
                <span className="pi-folio-count pi-mono pi-tabular">
                  {filtered.groups.length}
                </span>
              </div>
            </div>

            {filtered.groups.length === 0 ? (
              <div className="pi-folio-empty">
                {query
                  ? "No matching projects or sessions."
                  : connected
                    ? "Open any folder to start your first Pi session."
                    : "Connecting to local Pi daemon…"}
              </div>
            ) : (
              <div className="pi-folio-projects">
                {filtered.groups.map(({ project, sessions: projSessions, totalSessionCount }) => (
                  <ProjectGroup
                    key={project.id}
                    project={project}
                    sessions={projSessions}
                    totalSessionCount={totalSessionCount}
                    isExpanded={!collapsedProjects[project.id]}
                    defaultEditor={settings.defaultEditor}
                    activeSessionId={activeSessionId}
                    activeSessionPath={activeSession?.sessionPath}
                    liveByPath={liveByPath}
                    selectionMode={selectionMode}
                    selectedPaths={selectedPaths}
                    onToggleExpand={toggleProjectExpanded}
                    onNewSession={(cwd) => void startNewSession(cwd)}
                    onOpenInEditor={actions.openProjectInEditor}
                    onRevealInFinder={actions.revealProjectInFinder}
                    onTogglePinProject={actions.togglePinProject}
                    onRemoveProject={actions.removeProject}
                    onOpenSession={actions.openSession}
                    onToggleCheckSession={handleToggleCheck}
                    onRenameSession={actions.renameSession}
                    onTogglePinSession={actions.togglePinSession}
                    onToggleArchiveSession={actions.toggleArchiveSession}
                    onForkSession={actions.forkSession}
                    onExportSessionMarkdown={actions.exportSessionMarkdown}
                    onRevealSessionInFinder={actions.revealSessionInFinder}
                    onDeleteSession={handleDeleteSingle}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        <SidebarFooter
          connectionStatus={connectionStatus}
          piVersion={daemonInfo?.piVersion}
          onReconnect={() => void reconnectDaemon()}
        />
      </div>
    </motion.aside>
  );
}
