import { useEffect, useMemo, useState } from "react";
import { formatCompactTokens, formatDurationMs, getPathBasename } from "../../lib/format.js";
import { usePiDesktop } from "../../state/usePiDesktop.js";
import {
  GitBranchIcon,
  MoonIcon,
  SidebarIcon,
  SunIcon,
} from "./Icons.js";

function useElapsedMs(startTimestamp: number | null, active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active || startTimestamp === null) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [active, startTimestamp]);

  if (!active || startTimestamp === null) return 0;
  return Math.max(0, now - startTimestamp);
}

export function Titlebar() {
  const {
    connectionStatus,
    daemonInfo,
    wsUrl,
    reconnectDaemon,
    activeSession,
    projects,
    sidebarOpen,
    toggleSidebar,
    theme,
    toggleTheme,
    toggleCommandPalette,
    compactSession,
  } = usePiDesktop();

  const isMacPlatform = useMemo(() => {
    if (window.piDesktop?.platform) {
      return window.piDesktop.platform === "darwin";
    }
    return /Mac|iPhone|iPad/.test(navigator.userAgent);
  }, []);

  const activeProject = useMemo(() => {
    if (!activeSession) return null;
    return projects.find((p) => p.cwd === activeSession.cwd) ?? null;
  }, [activeSession, projects]);

  const elapsedMs = useElapsedMs(
    activeSession?.runStartedAt ?? null,
    Boolean(activeSession?.isAgentRunning),
  );

  const telemetry = useMemo(() => {
    if (!activeSession) return null;
    const { phase, thinkingLevel, activeToolCallIds, queued, retry, pendingDialogs } =
      activeSession;
    const elapsedLabel = elapsedMs > 0 ? ` · ${formatDurationMs(elapsedMs)}` : "";

    switch (phase) {
      case "awaiting_ui":
        return {
          tone: "queue",
          pulse: true,
          label:
            pendingDialogs.length > 1
              ? `Awaiting input (${pendingDialogs.length})`
              : "Awaiting confirmation",
        };
      case "compacting":
        return {
          tone: "thinking",
          pulse: true,
          label: "Compacting context…",
        };
      case "retrying":
        return {
          tone: "queue",
          pulse: true,
          label: retry
            ? `Retrying (${retry.attempt}${retry.maxAttempts ? `/${retry.maxAttempts}` : ""})`
            : "Retrying…",
        };
      case "tool_running": {
        const activeCount = activeToolCallIds.length;
        return {
          tone: "live",
          pulse: true,
          label: `${activeCount > 1 ? `Running ${activeCount} tools` : "Running tool"}${elapsedLabel}`,
        };
      }
      case "thinking":
        return {
          tone: "thinking",
          pulse: true,
          label: `Thinking · ${thinkingLevel}${elapsedLabel}`,
        };
      case "streaming":
        return {
          tone: "live",
          pulse: true,
          label: `Streaming${elapsedLabel}`,
        };
      case "error":
        return {
          tone: "del",
          pulse: false,
          label: "Session error",
        };
      case "idle":
      default: {
        const queuedCount = queued.steering.length + queued.followUp.length;
        if (queuedCount > 0) {
          return {
            tone: "queue",
            pulse: false,
            label: `${queuedCount} queued`,
          };
        }
        return {
          tone: "muted",
          pulse: false,
          label: "Ready",
        };
      }
    }
  }, [activeSession, elapsedMs]);

  const contextUsage = activeSession?.stats?.contextUsage;
  const contextPercent = contextUsage?.percent ?? null;
  const contextTone =
    contextPercent !== null && contextPercent >= 90
      ? "del"
      : contextPercent !== null && contextPercent >= 75
        ? "queue"
        : "accent";

  const projectLabel = activeSession
    ? activeProject?.name || getPathBasename(activeSession.cwd)
    : null;
  const sessionTitle =
    activeSession?.windowTitle ||
    activeSession?.sessionName ||
    (activeSession ? "Active Session" : "Pi Desktop");

  const daemonTooltip =
    connectionStatus === "connected"
      ? `Daemon connected (${wsUrl})${daemonInfo?.piVersion ? ` · Pi ${daemonInfo.piVersion}` : ""}`
      : `Daemon ${connectionStatus} (${wsUrl}) — click to reconnect`;

  return (
    <header
      className="pi-titlebar pi-drag-region"
      data-platform={isMacPlatform ? "darwin" : "other"}
    >
      {/* Left Zone: Traffic light clearance + Sidebar toggle + Breadcrumb */}
      <div className="pi-titlebar-left pi-no-drag">
        <button
          type="button"
          className="pi-icon-btn pi-interactive"
          data-active={sidebarOpen}
          onClick={toggleSidebar}
          title={sidebarOpen ? "Hide Folio Rail (⌘B)" : "Show Folio Rail (⌘B)"}
          aria-label="Toggle Folio Rail"
          aria-pressed={sidebarOpen}
        >
          <SidebarIcon size={15} />
        </button>

        <div className="pi-titlebar-breadcrumb" title={activeSession?.cwd ?? "Pi Desktop"}>
          {projectLabel ? (
            <>
              <span className="pi-titlebar-project">{projectLabel}</span>
              {activeProject?.gitBranch ? (
                <span className="pi-titlebar-branch pi-mono">
                  <GitBranchIcon size={12} />
                  <span>{activeProject.gitBranch}</span>
                </span>
              ) : null}
              <span className="pi-titlebar-sep">/</span>
              <span className="pi-titlebar-session-title">{sessionTitle}</span>
            </>
          ) : (
            <span className="pi-titlebar-brand">Pi Desktop</span>
          )}
        </div>
      </div>

      {/* Center Zone: Live Agent Telemetry Pill */}
      <div className="pi-titlebar-center">
        {telemetry ? (
          <div className="pi-telemetry-pill pi-no-drag" data-tone={telemetry.tone}>
            <span
              className="pi-beacon"
              data-pulse={telemetry.pulse ? "true" : "false"}
            />
            <span className="pi-telemetry-label pi-tabular">{telemetry.label}</span>
          </div>
        ) : null}
      </div>

      {/* Right Zone: Context Gauge + Daemon Dot + ⌘K + Theme Toggle */}
      <div className="pi-titlebar-right pi-no-drag">
        {activeSession && contextUsage ? (
          <button
            type="button"
            className="pi-context-gauge-btn pi-interactive"
            onClick={() => void compactSession()}
            title={
              contextPercent !== null
                ? `Context: ${formatCompactTokens(contextUsage.tokens)} / ${formatCompactTokens(contextUsage.contextWindow)} (${Math.round(contextPercent)}%) — Click to compact`
                : `Context window: ${formatCompactTokens(contextUsage.contextWindow)} — Click to compact`
            }
          >
            <span className="pi-context-track">
              <span
                className="pi-context-fill"
                data-tone={contextTone}
                style={{
                  width: `${Math.min(100, Math.max(2, contextPercent ?? 0))}%`,
                }}
              />
            </span>
            <span className="pi-context-pct pi-mono pi-tabular">
              {contextPercent !== null ? `${Math.round(contextPercent)}%` : "—"}
            </span>
          </button>
        ) : null}

        <button
          type="button"
          className="pi-daemon-dot-btn pi-interactive"
          data-status={connectionStatus}
          onClick={() => {
            if (connectionStatus !== "connected") {
              void reconnectDaemon();
            }
          }}
          title={daemonTooltip}
          aria-label={daemonTooltip}
        >
          <span className="pi-daemon-dot" data-status={connectionStatus} />
        </button>

        <button
          type="button"
          className="pi-cmdk-trigger pi-interactive"
          onClick={toggleCommandPalette}
          title="Command Palette (⌘K)"
          aria-label="Open Command Palette"
        >
          <span className="pi-kbd">⌘K</span>
        </button>

        <button
          type="button"
          className="pi-icon-btn pi-interactive"
          onClick={toggleTheme}
          title={
            theme === "dark"
              ? "Switch to Atelier Paper Light (⌘⇧L)"
              : "Switch to Obsidian Studio Dark (⌘⇧L)"
          }
          aria-label="Toggle color theme"
        >
          {theme === "dark" ? <SunIcon size={14} /> : <MoonIcon size={14} />}
        </button>
      </div>
    </header>
  );
}
