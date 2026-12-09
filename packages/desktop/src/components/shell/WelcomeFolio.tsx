import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  FolderOpen,
  GitBranch,
  Plus,
  RefreshCw,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { formatRelativeTime, getPathBasename } from "../../lib/format.js";
import { usePiDesktop } from "../../state/usePiDesktop.js";
import {
  resolveSpring,
  SPRING_SMOOTH,
  TACTILE_TAP,
} from "../primitives/index.js";
import { PiMarkIcon } from "./Icons.js";
import { getSessionDisplayTitle, sortSessionsForSidebar } from "./session-utils.js";

const STARTER_PROMPTS: readonly { readonly label: string; readonly prompt: string }[] = [
  {
    label: "Map codebase architecture",
    prompt: "Give me a concise architectural overview of this repository and its key entry points.",
  },
  {
    label: "Review git diff",
    prompt: "Inspect my current uncommitted git diff and flag any bugs, edge cases, or cleanup items.",
  },
  {
    label: "Find & fix failing tests",
    prompt: "Run the test suite, diagnose any failures, and propose a minimal clean fix.",
  },
  {
    label: "Explain recent commits",
    prompt: "Summarize the last 10 git commits and highlight the main behavioral changes.",
  },
];

export function WelcomeFolio() {
  const {
    connectionStatus,
    connectionError,
    daemonInfo,
    projects,
    sessions,
    startNewSession,
    resumeSession,
    sendPrompt,
    openFolderAndStartSession,
    reconnectDaemon,
  } = usePiDesktop();

  const reducedMotion = useReducedMotion();
  const enterTransition = resolveSpring(SPRING_SMOOTH, reducedMotion);
  const [launchingPrompt, setLaunchingPrompt] = useState<string | null>(null);

  const visibleProjects = useMemo(
    () => projects.filter((p) => !p.hidden),
    [projects],
  );

  const recentSessions = useMemo(
    () =>
      sortSessionsForSidebar(sessions.filter((s) => !s.archived)).slice(0, 5),
    [sessions],
  );

  const recentProjects = useMemo(
    () => visibleProjects.slice(0, 5),
    [visibleProjects],
  );

  const isConnected = connectionStatus === "connected";

  const handleNewSession = () => {
    const firstCwd = visibleProjects[0]?.cwd;
    if (firstCwd) {
      void startNewSession(firstCwd);
    } else {
      void openFolderAndStartSession();
    }
  };

  const handleStarterPrompt = async (prompt: string) => {
    if (!isConnected || launchingPrompt) return;
    setLaunchingPrompt(prompt);
    try {
      const targetCwd = visibleProjects[0]?.cwd;
      const sessionId = targetCwd
        ? await startNewSession(targetCwd)
        : await openFolderAndStartSession();
      if (sessionId) {
        await sendPrompt(prompt);
      }
    } finally {
      setLaunchingPrompt(null);
    }
  };

  return (
    <section className="pi-welcome-stage scrollbar-sleek">
      <motion.div
        className="pi-welcome-column"
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
        animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
        transition={enterTransition}
      >
        {/* Minimalist Monochrome Hero */}
        <header className="pi-welcome-hero">
          <div className="pi-welcome-mark" aria-hidden="true">
            <PiMarkIcon size={24} />
          </div>
          <h1 className="pi-welcome-title">Pi Desktop</h1>
          <p className="pi-welcome-subtitle">
            Start a focused coding session or pick up where you left off.
          </p>

          <div className="pi-welcome-actions">
            <motion.button
              type="button"
              className="pi-btn-primary"
              whileTap={isConnected && !reducedMotion ? TACTILE_TAP : undefined}
              onClick={handleNewSession}
              disabled={!isConnected}
            >
              <Plus size={14} strokeWidth={1.7} aria-hidden="true" />
              <span>New Session</span>
            </motion.button>

            <motion.button
              type="button"
              className="pi-btn-subtle"
              whileTap={isConnected && !reducedMotion ? TACTILE_TAP : undefined}
              onClick={() => void openFolderAndStartSession()}
              disabled={!isConnected}
            >
              <FolderOpen size={14} strokeWidth={1.6} aria-hidden="true" />
              <span>Open Folder</span>
            </motion.button>

            {!isConnected ? (
              <motion.button
                type="button"
                className="pi-btn-subtle"
                whileTap={reducedMotion ? undefined : TACTILE_TAP}
                onClick={() => void reconnectDaemon()}
              >
                <RefreshCw size={13} strokeWidth={1.6} aria-hidden="true" />
                <span>Reconnect</span>
              </motion.button>
            ) : null}
          </div>
        </header>

        {connectionError && !isConnected ? (
          <div className="pi-welcome-notice" role="status">
            <span className="pi-daemon-dot" data-status={connectionStatus} />
            <span>
              Daemon {connectionStatus}: {connectionError}
            </span>
          </div>
        ) : null}

        {/* Recent Sessions or Workspaces (Max 5 Quiet Rows) */}
        {recentSessions.length > 0 ? (
          <div className="pi-welcome-section">
            <div className="pi-welcome-section-head">
              <span className="pi-label-caps">Recent Sessions</span>
              <span className="pi-welcome-meta pi-mono pi-tabular">
                {sessions.length} total
              </span>
            </div>
            <ul className="pi-welcome-list">
              {recentSessions.map((session) => (
                <li key={session.sessionPath}>
                  <button
                    type="button"
                    className="pi-welcome-row pi-interactive"
                    disabled={!isConnected}
                    onClick={() =>
                      void resumeSession(session.cwd, session.sessionPath)
                    }
                  >
                    <span className="pi-welcome-row__main">
                      <span className="pi-welcome-row__title">
                        {getSessionDisplayTitle(session)}
                      </span>
                      <span className="pi-welcome-row__sub pi-mono">
                        {getPathBasename(session.cwd)}
                      </span>
                    </span>
                    <span className="pi-welcome-row__right pi-mono pi-tabular">
                      <span>{formatRelativeTime(session.modifiedAt)}</span>
                      <ArrowUpRight
                        size={13}
                        strokeWidth={1.6}
                        className="pi-welcome-row__arrow"
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : recentProjects.length > 0 ? (
          <div className="pi-welcome-section">
            <div className="pi-welcome-section-head">
              <span className="pi-label-caps">Recent Workspaces</span>
              <span className="pi-welcome-meta pi-mono pi-tabular">
                {visibleProjects.length} indexed
              </span>
            </div>
            <ul className="pi-welcome-list">
              {recentProjects.map((project) => (
                <li key={project.id}>
                  <button
                    type="button"
                    className="pi-welcome-row pi-interactive"
                    disabled={!isConnected}
                    onClick={() => void startNewSession(project.cwd)}
                  >
                    <span className="pi-welcome-row__main">
                      <span className="pi-welcome-row__title">{project.name}</span>
                      {project.gitBranch ? (
                        <span className="pi-welcome-row__branch pi-mono">
                          <GitBranch size={10} strokeWidth={1.6} aria-hidden="true" />
                          <span>{project.gitBranch}</span>
                        </span>
                      ) : null}
                    </span>
                    <span className="pi-welcome-row__right pi-mono pi-tabular">
                      <span>{formatRelativeTime(project.lastActivityAt)}</span>
                      <ArrowUpRight
                        size={13}
                        strokeWidth={1.6}
                        className="pi-welcome-row__arrow"
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Quiet Starter Prompt Chips */}
        <div className="pi-welcome-section">
          <div className="pi-welcome-section-head">
            <span className="pi-label-caps">Quick Start</span>
          </div>
          <div className="pi-welcome-chips">
            {STARTER_PROMPTS.map((item) => (
              <motion.button
                key={item.label}
                type="button"
                className="pi-starter-chip"
                whileTap={isConnected && !reducedMotion ? TACTILE_TAP : undefined}
                disabled={!isConnected || launchingPrompt !== null}
                onClick={() => void handleStarterPrompt(item.prompt)}
              >
                <span>{item.label}</span>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Quiet Footer Line */}
        <footer className="pi-welcome-footer pi-mono pi-tabular">
          <span>
            {daemonInfo?.piVersion ? `Pi ${daemonInfo.piVersion}` : "Pi RPC"}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Press <kbd className="pi-kbd">⌘K</kbd> for commands
          </span>
        </footer>
      </motion.div>
    </section>
  );
}
