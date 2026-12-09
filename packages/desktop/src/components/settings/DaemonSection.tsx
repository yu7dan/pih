import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Copy, RefreshCw, RotateCw } from "lucide-react";
import type { DaemonLogEntry } from "@pi-desktop/shared";
import {
  useDaemonConnection,
  useDesktopToasts,
  useWorkspaceOps,
} from "../../state/index.js";
import {
  MorphButton,
  OdometerNumber,
  ProgressRing,
  SegmentedControl,
  type MorphButtonState,
  type SegmentedOption,
} from "../primitives/index.js";
import { SettingsGroup, SettingsRow } from "./SettingsGroup.js";
import {
  filterDaemonLogs,
  formatDaemonLogsForCopy,
  formatLogTimestamp,
  formatUptime,
  type DaemonLogFilter,
} from "./settings-helpers.js";

const LOG_FILTER_OPTIONS: readonly SegmentedOption<DaemonLogFilter>[] = [
  { value: "all", label: "All" },
  { value: "warn_error", label: "Warn / Error" },
];

export function DaemonSection() {
  const { connectionStatus, daemonInfo, connectionError, wsUrl, reconnectDaemon } =
    useDaemonConnection();
  const { getDaemonLogs } = useWorkspaceOps();
  const { pushToast } = useDesktopToasts();

  const [logs, setLogs] = useState<DaemonLogEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [logFilter, setLogFilter] = useState<DaemonLogFilter>("all");
  const [copyState, setCopyState] = useState<MorphButtonState>("idle");
  const [restartState, setRestartState] = useState<MorphButtonState>("idle");
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const entries = await getDaemonLogs(150);
      setLogs(entries);
    } catch {
      // Keep previous logs if daemon is momentarily disconnected
    } finally {
      setLoadingLogs(false);
    }
  }, [getDaemonLogs]);

  useEffect(() => {
    if (connectionStatus === "connected") {
      void loadLogs();
    } else {
      setLoadingLogs(false);
    }
  }, [connectionStatus, loadLogs]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
      if (restartTimerRef.current !== null) clearTimeout(restartTimerRef.current);
    };
  }, []);

  const filteredLogs = useMemo(
    () => filterDaemonLogs(logs, logFilter),
    [logFilter, logs],
  );

  const handleRestartDaemon = useCallback(async () => {
    setRestartState("loading");
    try {
      if (window.piDesktop?.restartDaemon) {
        const res = await window.piDesktop.restartDaemon();
        if (!res.healthy) {
          throw new Error(res.error ?? "Daemon restart reported unhealthy state");
        }
      }
      await reconnectDaemon();
      setRestartState("success");
      pushToast({ message: "Local Pi Daemon restarted", notifyType: "info" });
      void loadLogs();
    } catch (err) {
      setRestartState("error");
      pushToast({
        message: err instanceof Error ? err.message : "Failed to restart daemon",
        notifyType: "error",
      });
    } finally {
      if (restartTimerRef.current !== null) clearTimeout(restartTimerRef.current);
      restartTimerRef.current = setTimeout(() => {
        setRestartState("idle");
        restartTimerRef.current = null;
      }, 2200);
    }
  }, [loadLogs, pushToast, reconnectDaemon]);

  const handleCopyLogs = useCallback(async () => {
    const text = formatDaemonLogsForCopy(filteredLogs);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopyState("success");
    } catch {
      setCopyState("error");
    } finally {
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopyState("idle");
        copyTimerRef.current = null;
      }, 1800);
    }
  }, [filteredLogs]);

  const statusTone =
    connectionStatus === "connected"
      ? "success"
      : connectionStatus === "connecting" || connectionStatus === "reconnecting"
        ? "warning"
        : "error";

  return (
    <div className="pi-settings-stack">
      <SettingsGroup
        title="Daemon Health"
        description={wsUrl}
        action={
          <MorphButton
            size="sm"
            variant="destructive"
            requireConfirm
            state={restartState}
            idleLabel="Restart Daemon"
            confirmLabel="Confirm restart?"
            loadingLabel="Restarting…"
            successLabel="Restarted"
            errorLabel="Restart failed"
            idleIcon={<RotateCw size={13} strokeWidth={1.75} />}
            onClick={() => void handleRestartDaemon()}
          />
        }
      >
        <SettingsRow
          label="Connection status"
          description={connectionError ?? "Local WebSocket RPC bridge"}
        >
          <span className="pi-settings-status-pill" data-tone={statusTone}>
            <span className="pi-settings-status-dot" data-tone={statusTone} />
            <span>{connectionStatus}</span>
          </span>
        </SettingsRow>

        <div className="pi-settings-telemetry-grid">
          <div className="pi-settings-metric">
            <span className="pi-settings-metric__label">PID</span>
            <span className="pi-settings-metric__value pi-mono pi-tabular">
              {daemonInfo ? <OdometerNumber value={daemonInfo.pid} /> : "—"}
            </span>
          </div>
          <div className="pi-settings-metric">
            <span className="pi-settings-metric__label">Endpoint</span>
            <span className="pi-settings-metric__value pi-mono pi-tabular">
              {daemonInfo ? `${daemonInfo.host}:${daemonInfo.port}` : "—"}
            </span>
          </div>
          <div className="pi-settings-metric">
            <span className="pi-settings-metric__label">Pi Version</span>
            <span className="pi-settings-metric__value pi-mono">
              {daemonInfo?.piVersion ?? "—"}
            </span>
          </div>
          <div className="pi-settings-metric">
            <span className="pi-settings-metric__label">Protocol</span>
            <span className="pi-settings-metric__value pi-mono">
              {daemonInfo ? `v${daemonInfo.protocolVersion}` : "—"}
            </span>
          </div>
          <div className="pi-settings-metric">
            <span className="pi-settings-metric__label">Active RPC Processes</span>
            <span className="pi-settings-metric__value pi-mono pi-tabular">
              {daemonInfo ? <OdometerNumber value={daemonInfo.activeSessions} /> : "—"}
            </span>
          </div>
          <div className="pi-settings-metric">
            <span className="pi-settings-metric__label">Uptime</span>
            <span className="pi-settings-metric__value pi-mono pi-tabular">
              {formatUptime(daemonInfo?.uptimeMs)}
            </span>
          </div>
        </div>
      </SettingsGroup>

      <SettingsGroup
        title="Diagnostic Logs"
        description="Recent ring-buffer entries from the Local Pi Daemon."
        action={
          <div className="pi-settings-inline-actions">
            <SegmentedControl<DaemonLogFilter>
              options={LOG_FILTER_OPTIONS}
              value={logFilter}
              onChange={setLogFilter}
              layoutId="settings-daemon-log-filter"
              size="sm"
              ariaLabel="Daemon log level filter"
            />
            <MorphButton
              size="sm"
              variant="ghost"
              state={loadingLogs ? "loading" : "idle"}
              idleLabel="Refresh"
              loadingLabel="Loading…"
              idleIcon={<RefreshCw size={13} strokeWidth={1.75} />}
              onClick={() => void loadLogs()}
            />
            <MorphButton
              size="sm"
              variant="secondary"
              state={copyState}
              disabled={filteredLogs.length === 0}
              idleLabel="Copy logs"
              successLabel="Copied"
              errorLabel="Copy failed"
              idleIcon={<Copy size={13} strokeWidth={1.75} />}
              onClick={() => void handleCopyLogs()}
            />
          </div>
        }
      >
        {loadingLogs && logs.length === 0 ? (
          <div className="pi-settings-loading-row">
            <ProgressRing progress={0} indeterminate size={15} strokeWidth={2} />
            <span>Loading daemon diagnostics…</span>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="pi-settings-empty-card">
            {logFilter === "warn_error"
              ? "No warnings or errors recorded."
              : "No daemon log entries recorded yet."}
          </div>
        ) : (
          <div className="pi-settings-log-viewer scrollbar-sleek" role="log" aria-label="Daemon logs">
            {filteredLogs.map((entry) => (
              <div key={entry.id} className="pi-settings-log-line" data-level={entry.level}>
                <span className="pi-settings-log-line__time pi-mono pi-tabular">
                  {formatLogTimestamp(entry.timestamp)}
                </span>
                <span className="pi-settings-log-line__level pi-mono" data-level={entry.level}>
                  {entry.level}
                </span>
                <span className="pi-settings-log-line__source pi-mono">{entry.source}</span>
                <span className="pi-settings-log-line__msg">{entry.message}</span>
              </div>
            ))}
          </div>
        )}
      </SettingsGroup>
    </div>
  );
}
