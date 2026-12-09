import { DAEMON_PROTOCOL_VERSION, PI_COMPATIBLE_VERSION } from "@pi-desktop/shared";
import { formatRelativeTime } from "../../lib/format.js";
import { usePiDesktop } from "../../state/usePiDesktop.js";
import {
  FolderIcon,
  GitBranchIcon,
  PlusIcon,
  VernierMarkIcon,
} from "./Icons.js";

const SHORTCUTS: Array<{ keys: string[]; label: string }> = [
  { keys: ["⌘", "N"], label: "Start new Pi session" },
  { keys: ["⌘", "K"], label: "Open command palette" },
  { keys: ["⌘", "B"], label: "Toggle Folio navigation rail" },
  { keys: ["⌘", "."], label: "Clear queue & abort active run" },
  { keys: ["⌘", "⇧", "L"], label: "Toggle Obsidian / Atelier theme" },
  { keys: ["⌥", "⏎"], label: "Queue follow-up while streaming" },
];

export function WelcomeFolio() {
  const {
    connectionStatus,
    connectionError,
    daemonInfo,
    projects,
    sessions,
    liveSessions,
    startNewSession,
    openFolderAndStartSession,
    reconnectDaemon,
  } = usePiDesktop();

  const recentProjects = projects.slice(0, 6);

  const handleStartPrimary = () => {
    const first = recentProjects[0];
    if (first) {
      void startNewSession(first.cwd);
    } else {
      void openFolderAndStartSession();
    }
  };

  return (
    <section className="pi-welcome-stage">
      <div className="pi-welcome-column pi-anim-reveal">
        {/* Emblem & Editorial Greeting */}
        <header className="pi-welcome-header">
          <div className="pi-welcome-emblem">
            <VernierMarkIcon size={24} />
          </div>
          <div className="pi-welcome-heading">
            <span className="pi-label-caps">Vernier &amp; Folio · Local Pi Workspace</span>
            <h1>Start a session or resume from disk</h1>
            <p>
              Native desktop studio for Pi coding sessions. Every prompt, branch, and tool
              execution remains 100% compatible with terminal <code>pi --resume</code>.
            </p>
          </div>
        </header>

        {/* Primary CTA Strip */}
        <div className="pi-welcome-actions">
          <button
            type="button"
            className="pi-btn-primary pi-interactive"
            onClick={handleStartPrimary}
            disabled={connectionStatus !== "connected"}
          >
            <PlusIcon size={14} />
            <span>Start New Pi Session</span>
          </button>

          <button
            type="button"
            className="pi-btn-subtle pi-interactive"
            onClick={() => void openFolderAndStartSession()}
            disabled={connectionStatus !== "connected"}
          >
            <FolderIcon size={14} />
            <span>Open Folder…</span>
          </button>

          {connectionStatus !== "connected" ? (
            <button
              type="button"
              className="pi-btn-subtle pi-interactive"
              onClick={() => void reconnectDaemon()}
            >
              <span>Reconnect Daemon</span>
            </button>
          ) : null}
        </div>

        {connectionError && connectionStatus !== "connected" ? (
          <div className="pi-welcome-notice" role="status">
            <span className="pi-welcome-notice-dot" />
            <span>
              Local Daemon ({connectionStatus}): {connectionError}
            </span>
          </div>
        ) : null}

        {/* Recent Projects Grid */}
        {recentProjects.length > 0 ? (
          <div className="pi-welcome-block">
            <div className="pi-welcome-block-head">
              <span className="pi-label-caps">Recent Projects</span>
              <span className="pi-mono pi-tabular pi-welcome-meta">
                {projects.length} indexed
              </span>
            </div>

            <div className="pi-welcome-projects-grid">
              {recentProjects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  className="pi-welcome-project-card pi-surface-2 pi-interactive"
                  onClick={() => void startNewSession(project.cwd)}
                >
                  <div className="pi-welcome-project-top">
                    <span className="pi-welcome-project-name">{project.name}</span>
                    {project.gitBranch ? (
                      <span className="pi-folio-branch-tag pi-mono">
                        <GitBranchIcon size={10} />
                        <span>{project.gitBranch}</span>
                      </span>
                    ) : null}
                  </div>
                  <div className="pi-welcome-project-path pi-mono">{project.cwd}</div>
                  <div className="pi-welcome-project-foot pi-mono pi-tabular">
                    <span>
                      {project.sessionCount} {project.sessionCount === 1 ? "session" : "sessions"}
                    </span>
                    <span>·</span>
                    <span>{formatRelativeTime(project.lastActivityAt)}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* Keyboard Shortcut Ledger */}
        <div className="pi-welcome-block">
          <div className="pi-welcome-block-head">
            <span className="pi-label-caps">Instrument Shortcuts</span>
          </div>
          <div className="pi-welcome-shortcuts">
            {SHORTCUTS.map((sc) => (
              <div key={sc.label} className="pi-welcome-shortcut-row">
                <span className="pi-welcome-shortcut-label">{sc.label}</span>
                <span className="pi-welcome-shortcut-keys">
                  {sc.keys.map((k) => (
                    <kbd key={k} className="pi-kbd">
                      {k}
                    </kbd>
                  ))}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Real Daemon Telemetry Strip */}
        <footer className="pi-welcome-telemetry pi-mono pi-tabular">
          <div className="pi-welcome-stat">
            <span className="pi-welcome-stat-label">Daemon</span>
            <span className="pi-welcome-stat-val" data-status={connectionStatus}>
              {connectionStatus}
              {daemonInfo ? ` · PID ${daemonInfo.pid}` : ""}
            </span>
          </div>
          <div className="pi-welcome-stat">
            <span className="pi-welcome-stat-label">Pi Engine</span>
            <span className="pi-welcome-stat-val">
              v{daemonInfo?.piVersion ?? PI_COMPATIBLE_VERSION}
            </span>
          </div>
          <div className="pi-welcome-stat">
            <span className="pi-welcome-stat-label">Protocol</span>
            <span className="pi-welcome-stat-val">
              v{daemonInfo?.protocolVersion ?? DAEMON_PROTOCOL_VERSION}
            </span>
          </div>
          <div className="pi-welcome-stat">
            <span className="pi-welcome-stat-label">Sessions</span>
            <span className="pi-welcome-stat-val">
              {sessions.length} stored · {liveSessions.length} live
            </span>
          </div>
        </footer>
      </div>
    </section>
  );
}
