import { useMemo, useState } from "react";
import type { LiveSessionDescriptor, LiveSessionStatus, ProjectSummary, SessionSummary } from "@pi-desktop/shared";
import { formatRelativeTime, getPathBasename } from "../../lib/format.js";
import { usePiDesktop } from "../../state/usePiDesktop.js";
import {
  ChevronRightIcon,
  CloseIcon,
  FolderIcon,
  GitBranchIcon,
  PlusIcon,
  SearchIcon,
} from "./Icons.js";

function statusTone(status?: LiveSessionStatus): {
  tone: "live" | "queue" | "del" | "muted" | "accent";
  pulse: boolean;
} {
  switch (status) {
    case "streaming":
    case "compacting":
      return { tone: "accent", pulse: true };
    case "waiting_ui":
    case "retrying":
    case "starting":
      return { tone: "queue", pulse: true };
    case "error":
      return { tone: "del", pulse: false };
    case "idle":
      return { tone: "live", pulse: false };
    default:
      return { tone: "muted", pulse: false };
  }
}

function getSessionLabel(session: SessionSummary): string {
  if (session.name && session.name.trim()) return session.name.trim();
  if (session.firstUserMessage && session.firstUserMessage.trim()) {
    return session.firstUserMessage.trim();
  }
  return `Session ${session.sessionId.slice(0, 8)}`;
}

function getLiveLabel(live: LiveSessionDescriptor): string {
  if (live.sessionName && live.sessionName.trim()) return live.sessionName.trim();
  return `${getPathBasename(live.cwd)} · ${live.sessionId.slice(0, 8)}`;
}

export function FolioRail() {
  const {
    sidebarOpen,
    projects,
    sessions,
    liveSessions,
    activeSessionId,
    activeSession,
    daemonInfo,
    connectionStatus,
    startNewSession,
    resumeSession,
    selectLiveSession,
    closeSession,
    openFolderAndStartSession,
  } = usePiDesktop();

  const [query, setQuery] = useState("");
  const [collapsedProjects, setCollapsedProjects] = useState<Record<string, boolean>>({});

  const liveByPath = useMemo(() => {
    const map = new Map<string, LiveSessionDescriptor>();
    for (const live of liveSessions) {
      if (live.sessionPath) {
        map.set(live.sessionPath, live);
      }
    }
    return map;
  }, [liveSessions]);

  const groupedProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sessionsByCwd = new Map<string, SessionSummary[]>();

    for (const s of sessions) {
      const list = sessionsByCwd.get(s.cwd) ?? [];
      list.push(s);
      sessionsByCwd.set(s.cwd, list);
    }

    const enriched: Array<{ project: ProjectSummary; sessions: SessionSummary[] }> = [];

    for (const project of projects) {
      const projectSessions =
        project.sessions && project.sessions.length > 0
          ? project.sessions
          : (sessionsByCwd.get(project.cwd) ?? []);

      const sorted = [...projectSessions].sort(
        (a, b) => Date.parse(b.modifiedAt) - Date.parse(a.modifiedAt),
      );

      if (!q) {
        enriched.push({ project, sessions: sorted });
        continue;
      }

      const projectMatches =
        project.name.toLowerCase().includes(q) ||
        project.cwd.toLowerCase().includes(q) ||
        (project.gitBranch?.toLowerCase().includes(q) ?? false);

      const matchingSessions = projectMatches
        ? sorted
        : sorted.filter((s) => {
            const label = getSessionLabel(s).toLowerCase();
            return label.includes(q) || s.sessionId.toLowerCase().includes(q);
          });

      if (projectMatches || matchingSessions.length > 0) {
        enriched.push({ project, sessions: matchingSessions });
      }
    }

    return enriched;
  }, [projects, sessions, query]);

  const handlePrimaryNewSession = () => {
    const targetCwd = activeSession?.cwd || projects[0]?.cwd;
    if (targetCwd) {
      void startNewSession(targetCwd);
    } else {
      void openFolderAndStartSession();
    }
  };

  const toggleProject = (id: string) => {
    setCollapsedProjects((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const totalSessionCount = sessions.length;

  return (
    <aside
      className="pi-folio-rail pi-rail-transition"
      data-open={sidebarOpen ? "true" : "false"}
      aria-label="Workspace & Sessions"
    >
      <div className="pi-folio-inner">
        {/* Primary Actions */}
        <div className="pi-folio-actions">
          <button
            type="button"
            className="pi-btn-primary pi-interactive pi-folio-new-btn"
            onClick={handlePrimaryNewSession}
            disabled={connectionStatus !== "connected"}
            title="Start New Pi Session (⌘N)"
          >
            <PlusIcon size={14} />
            <span>New Session</span>
          </button>

          <button
            type="button"
            className="pi-btn-subtle pi-interactive pi-folio-folder-btn"
            onClick={() => void openFolderAndStartSession()}
            disabled={connectionStatus !== "connected"}
            title="Open Folder…"
            aria-label="Open project folder"
          >
            <FolderIcon size={14} />
          </button>
        </div>

        {/* Filter Input */}
        <div className="pi-folio-search-wrap">
          <SearchIcon size={13} className="pi-folio-search-icon" />
          <input
            type="text"
            className="pi-folio-search-input"
            placeholder="Filter projects & sessions…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Filter projects and sessions"
          />
          {query ? (
            <button
              type="button"
              className="pi-folio-search-clear"
              onClick={() => setQuery("")}
              aria-label="Clear filter"
            >
              <CloseIcon size={11} />
            </button>
          ) : null}
        </div>

        {/* Scrollable Rail Body */}
        <div className="pi-folio-scroll">
          {/* Active Live Sessions */}
          {liveSessions.length > 0 ? (
            <section className="pi-folio-section">
              <div className="pi-folio-section-head">
                <span className="pi-label-caps">Live Processes</span>
                <span className="pi-folio-count pi-mono pi-tabular">
                  {liveSessions.length}
                </span>
              </div>
              <ul className="pi-folio-list">
                {liveSessions.map((live) => {
                  const isSelected = live.sessionId === activeSessionId;
                  const sig = statusTone(live.status);
                  return (
                    <li key={live.sessionId} className="pi-folio-row-wrap">
                      <button
                        type="button"
                        className="pi-folio-session-btn pi-interactive"
                        data-active={isSelected}
                        onClick={() => void selectLiveSession(live.sessionId)}
                      >
                        <span
                          className="pi-beacon pi-folio-dot"
                          data-tone={sig.tone}
                          data-pulse={sig.pulse ? "true" : "false"}
                        />
                        <span className="pi-folio-session-body">
                          <span className="pi-folio-session-name">{getLiveLabel(live)}</span>
                          <span className="pi-folio-session-meta pi-tabular">
                            <span>{getPathBasename(live.cwd)}</span>
                            <span>·</span>
                            <span>{formatRelativeTime(live.lastActivityAt)}</span>
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="pi-folio-close-btn pi-interactive"
                        onClick={(e) => {
                          e.stopPropagation();
                          void closeSession(live.sessionId);
                        }}
                        title="Stop Pi session process"
                        aria-label={`Close ${getLiveLabel(live)}`}
                      >
                        <CloseIcon size={11} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {/* Projects & Historical Sessions (~/.pi/agent/sessions) */}
          <section className="pi-folio-section">
            <div className="pi-folio-section-head">
              <span className="pi-label-caps">Projects</span>
              <span className="pi-folio-count pi-mono pi-tabular">
                {groupedProjects.length}
              </span>
            </div>

            {groupedProjects.length === 0 ? (
              <div className="pi-folio-empty">
                {query
                  ? "No matching projects or sessions."
                  : connectionStatus === "connected"
                    ? "No indexed Pi sessions yet. Open any folder to begin."
                    : "Waiting for Local Pi Daemon…"}
              </div>
            ) : (
              <div className="pi-folio-projects">
                {groupedProjects.map(({ project, sessions: projSessions }) => {
                  const isExpanded = !collapsedProjects[project.id];
                  return (
                    <div key={project.id} className="pi-folio-project-group">
                      <div className="pi-folio-project-head">
                        <button
                          type="button"
                          className="pi-folio-project-toggle"
                          data-open={isExpanded}
                          aria-expanded={isExpanded}
                          onClick={() => toggleProject(project.id)}
                          title={project.cwd}
                        >
                          <ChevronRightIcon size={12} className="pi-chevron" />
                          <span className="pi-folio-project-name">{project.name}</span>
                          {project.gitBranch ? (
                            <span className="pi-folio-branch-tag pi-mono">
                              <GitBranchIcon size={10} />
                              <span>{project.gitBranch}</span>
                            </span>
                          ) : null}
                        </button>
                        <div className="pi-folio-project-actions">
                          <span className="pi-folio-count pi-mono pi-tabular">
                            {projSessions.length}
                          </span>
                          <button
                            type="button"
                            className="pi-folio-project-add pi-interactive"
                            onClick={() => void startNewSession(project.cwd)}
                            title={`New session in ${project.name}`}
                            aria-label={`New session in ${project.name}`}
                          >
                            <PlusIcon size={12} />
                          </button>
                        </div>
                      </div>

                      <div className="pi-collapsible" data-open={isExpanded ? "true" : "false"}>
                        <div className="pi-collapsible-inner">
                          {projSessions.length === 0 ? (
                            <div className="pi-folio-project-empty">No sessions</div>
                          ) : (
                            <ul className="pi-folio-list pi-folio-sublist">
                              {projSessions.map((session) => {
                                const liveMatch = liveByPath.get(session.sessionPath);
                                const isSelected =
                                  (liveMatch && liveMatch.sessionId === activeSessionId) ||
                                  activeSession?.sessionPath === session.sessionPath;
                                const effectiveStatus = liveMatch?.status ?? session.liveStatus;
                                const sig = statusTone(effectiveStatus);

                                return (
                                  <li key={session.sessionPath}>
                                    <button
                                      type="button"
                                      className="pi-folio-session-btn pi-interactive"
                                      data-active={isSelected}
                                      onClick={() =>
                                        void resumeSession(session.cwd, session.sessionPath)
                                      }
                                      title={`${getSessionLabel(session)}\n${session.sessionPath}`}
                                    >
                                      <span
                                        className="pi-beacon pi-folio-dot"
                                        data-tone={sig.tone}
                                        data-pulse={sig.pulse ? "true" : "false"}
                                      />
                                      <span className="pi-folio-session-body">
                                        <span className="pi-folio-session-name">
                                          {getSessionLabel(session)}
                                        </span>
                                        <span className="pi-folio-session-meta pi-tabular">
                                          <span>{formatRelativeTime(session.modifiedAt)}</span>
                                          <span>·</span>
                                          <span>{session.messageCount} msg</span>
                                          {session.branchCount > 1 ? (
                                            <>
                                              <span>·</span>
                                              <span>{session.branchCount} br</span>
                                            </>
                                          ) : null}
                                        </span>
                                      </span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Footer Telemetry */}
        <footer className="pi-folio-footer">
          <span className="pi-folio-footer-item pi-mono pi-tabular">
            {daemonInfo?.piVersion ? `Pi ${daemonInfo.piVersion}` : "Pi RPC"}
          </span>
          <span className="pi-folio-footer-sep">·</span>
          <span className="pi-folio-footer-item pi-mono pi-tabular">
            {totalSessionCount} sessions
          </span>
        </footer>
      </div>
    </aside>
  );
}
