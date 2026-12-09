import { memo, useEffect, useState } from "react";
import { formatCostUsd, formatDurationMs, formatTokenCount } from "./format.js";
import { CloseIcon, StopIcon } from "./icons.js";
import type { StagePhase, TurnStatusBarProps } from "./types.js";

function phaseDescriptor(
  phase: StagePhase,
  activeToolName?: string,
  activeToolTarget?: string,
  retryAttempt?: number,
  retryMax?: number,
): { label: string; tone: string; pulsing: boolean } {
  switch (phase) {
    case "thinking":
      return { label: "Thinking", tone: "thinking", pulsing: true };
    case "streaming":
      return { label: "Writing", tone: "live", pulsing: true };
    case "tool": {
      const toolLabel = activeToolName ? `Running ${activeToolName}` : "Running tool";
      const suffix = activeToolTarget ? ` · ${activeToolTarget}` : "";
      return { label: `${toolLabel}${suffix}`, tone: "live", pulsing: true };
    }
    case "compacting":
      return { label: "Compacting context", tone: "thinking", pulsing: true };
    case "retrying": {
      const attemptPart =
        retryAttempt !== undefined && retryMax !== undefined
          ? ` ${retryAttempt}/${retryMax}`
          : retryAttempt !== undefined
            ? ` #${retryAttempt}`
            : "";
      return { label: `Retrying${attemptPart}`, tone: "queue", pulsing: true };
    }
    case "awaiting_ui":
      return { label: "Awaiting input", tone: "queue", pulsing: true };
    case "error":
      return { label: "Run error", tone: "del", pulsing: false };
    case "idle":
    default:
      return { label: "Ready", tone: "neutral", pulsing: false };
  }
}

export const TurnStatusBar = memo(function TurnStatusBar({
  liveStatus,
  onClearQueue,
  onAbort,
  className,
}: TurnStatusBarProps) {
  const {
    phase,
    activeToolName,
    activeToolTarget,
    startedAt,
    retryAttempt,
    retryMax,
    retryReason,
    queuedSteers,
    queuedFollowUps,
    statusPills,
    widgets,
    usage,
    contextPercent,
    errorMessage,
  } = liveStatus;

  const isActive =
    phase === "thinking" ||
    phase === "streaming" ||
    phase === "tool" ||
    phase === "compacting" ||
    phase === "retrying";

  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!isActive || startedAt === undefined) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [isActive, startedAt]);

  const hasQueue = queuedSteers.length > 0 || queuedFollowUps.length > 0;
  const hasTelemetry =
    phase !== "idle" ||
    hasQueue ||
    statusPills.length > 0 ||
    widgets.length > 0 ||
    usage !== undefined;

  if (!hasTelemetry) {
    return null;
  }

  const descriptor = phaseDescriptor(
    phase,
    activeToolName,
    activeToolTarget,
    retryAttempt,
    retryMax,
  );

  const elapsedMs =
    isActive && startedAt !== undefined ? Math.max(0, now - startedAt) : undefined;

  return (
    <div className={`pi-status-bar-shell${className ? ` ${className}` : ""}`}>
      {/* Pi Extension Widgets (setWidget) */}
      {widgets.length > 0 ? (
        <div className="pi-widget-stack" aria-label="Extension widgets">
          {widgets.map((widget) => (
            <div key={widget.key} className="pi-widget-card">
              <div className="pi-widget-key pi-label-caps">{widget.key}</div>
              <div className="pi-widget-lines pi-mono">
                {widget.lines.map((line, idx) => (
                  <div key={idx} className="pi-widget-line">
                    {line}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Queued Steer / Follow-Up Chips */}
      {hasQueue ? (
        <div className="pi-queue-strip" aria-label="Queued messages">
          <div className="pi-queue-chips">
            {queuedSteers.map((msg, idx) => (
              <div key={`steer-${idx}`} className="pi-queue-chip pi-anim-queue-item" data-tone="steer">
                <span className="pi-micro-badge" data-tone="steer">
                  STEER
                </span>
                <span className="pi-queue-chip-text" title={msg}>
                  {msg}
                </span>
              </div>
            ))}
            {queuedFollowUps.map((msg, idx) => (
              <div key={`follow-${idx}`} className="pi-queue-chip pi-anim-queue-item" data-tone="queue">
                <span className="pi-micro-badge" data-tone="queue">
                  FOLLOW-UP
                </span>
                <span className="pi-queue-chip-text" title={msg}>
                  {msg}
                </span>
              </div>
            ))}
          </div>
          {onClearQueue ? (
            <button
              type="button"
              className="pi-status-clear-btn pi-interactive"
              onClick={onClearQueue}
              title="Clear queued messages"
            >
              <CloseIcon size={11} />
              <span>Clear</span>
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Main Instrument Telemetry Bar */}
      <div className="pi-status-bar" data-tone={descriptor.tone} role="status" aria-live="polite">
        <div className="pi-status-bar-left">
          <span className="pi-status-phase" data-tone={descriptor.tone}>
            {phase === "compacting" ? (
              <span className="pi-compact-bar pi-status-compact-pill" aria-hidden="true" />
            ) : (
              <span
                className="pi-beacon"
                data-pulse={descriptor.pulsing ? "true" : "false"}
                aria-hidden="true"
              />
            )}
            <span className="pi-status-phase-label">{descriptor.label}</span>
          </span>

          {elapsedMs !== undefined ? (
            <span className="pi-status-metric pi-tabular">{formatDurationMs(elapsedMs)}</span>
          ) : null}

          {phase === "retrying" && retryReason ? (
            <span className="pi-status-reason" title={retryReason}>
              {retryReason}
            </span>
          ) : null}

          {phase === "error" && errorMessage ? (
            <span className="pi-status-reason" data-tone="del" title={errorMessage}>
              {errorMessage}
            </span>
          ) : null}

          {/* Pi Extension Status Pills (setStatus) */}
          {statusPills.length > 0 ? (
            <div className="pi-status-pills">
              {statusPills.map((pill) => (
                <span key={pill.key} className="pi-ext-status-pill" title={`${pill.key}: ${pill.text}`}>
                  <span className="pi-ext-status-key">{pill.key}</span>
                  <span className="pi-ext-status-val">{pill.text}</span>
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div className="pi-status-bar-right pi-tabular">
          {usage ? (
            <span
              className="pi-status-usage"
              title={`Input: ${usage.input.toLocaleString()} · Output: ${usage.output.toLocaleString()} · Cache read: ${usage.cacheRead.toLocaleString()}`}
            >
              {formatTokenCount(usage.totalTokens)} tok
              {usage.cost.total > 0 ? ` · ${formatCostUsd(usage.cost.total)}` : ""}
            </span>
          ) : null}

          {typeof contextPercent === "number" ? (
            <span
              className="pi-status-ctx"
              data-level={
                contextPercent >= 90 ? "high" : contextPercent >= 75 ? "warn" : "normal"
              }
            >
              ctx {Math.round(contextPercent)}%
            </span>
          ) : null}

          {isActive && onAbort ? (
            <button
              type="button"
              className="pi-status-abort-btn pi-interactive"
              onClick={onAbort}
              title="Abort active run"
            >
              <StopIcon size={10} />
              <span>Stop</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
});
