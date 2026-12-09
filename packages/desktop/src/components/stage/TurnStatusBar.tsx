import { memo, useEffect, useState } from "react";
import { AlertCircle, Square, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  OdometerNumber,
  ProgressRing,
  resolveSpring,
  ShimmerText,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  TACTILE_TAP,
} from "../primitives/index.js";
import { formatDurationMs } from "./format.js";
import type { StageLiveStatus, StagePhase, TurnStatusBarProps } from "./types.js";

/**
 * TurnStatusBar renders ONLY when something is actually active:
 * - active streaming, thinking, tool execution, compaction, retry, awaiting_ui, or error
 * - non-empty steer or follow-up queue
 * - extension above-editor widgets
 *
 * When idle with empty queues and no widgets, returns false so zero vertical
 * chrome is wasted on a redundant "Ready" bar.
 */
export function shouldRenderTurnStatusBar(liveStatus: StageLiveStatus): boolean {
  if (liveStatus.phase !== "idle") return true;
  if (liveStatus.queuedSteers.length > 0) return true;
  if (liveStatus.queuedFollowUps.length > 0) return true;
  if (liveStatus.widgets.length > 0) return true;
  return false;
}

function isRunningPhase(phase: StagePhase): boolean {
  return (
    phase === "thinking" ||
    phase === "streaming" ||
    phase === "tool" ||
    phase === "compacting" ||
    phase === "retrying"
  );
}

function describeActivePhase(liveStatus: StageLiveStatus): string {
  switch (liveStatus.phase) {
    case "thinking":
      return "Thinking";
    case "streaming":
      return "Writing response";
    case "tool": {
      const toolLabel = liveStatus.activeToolName
        ? `Running ${liveStatus.activeToolName}`
        : "Running tool";
      return liveStatus.activeToolTarget
        ? `${toolLabel} · ${liveStatus.activeToolTarget}`
        : toolLabel;
    }
    case "compacting":
      return "Compacting context";
    case "retrying": {
      const { retryAttempt, retryMax } = liveStatus;
      if (retryAttempt !== undefined && retryMax !== undefined) {
        return `Retrying (${retryAttempt}/${retryMax})`;
      }
      return retryAttempt !== undefined ? `Retrying (#${retryAttempt})` : "Retrying";
    }
    case "awaiting_ui":
      return "Awaiting input";
    case "error":
      return liveStatus.errorMessage || "Run error";
    case "idle":
    default:
      return "";
  }
}

export const TurnStatusBar = memo(function TurnStatusBar({
  liveStatus,
  onClearQueue,
  onAbort,
  className,
}: TurnStatusBarProps) {
  const reducedMotion = useReducedMotion();
  const smoothSpring = resolveSpring(SPRING_SMOOTH, reducedMotion);
  const snappySpring = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const isActive = isRunningPhase(liveStatus.phase);
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!isActive || liveStatus.startedAt === undefined) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [isActive, liveStatus.startedAt]);

  if (!shouldRenderTurnStatusBar(liveStatus)) {
    return null;
  }

  const { queuedSteers, queuedFollowUps, widgets, phase, startedAt, retryReason } = liveStatus;
  const hasQueue = queuedSteers.length > 0 || queuedFollowUps.length > 0;
  const elapsedMs =
    isActive && startedAt !== undefined ? Math.max(0, now - startedAt) : undefined;
  const phaseLabel = phase !== "idle" ? describeActivePhase(liveStatus) : "";

  return (
    <motion.div
      className={`pi-status-bar-shell${className ? ` ${className}` : ""}`}
      initial={reducedMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reducedMotion ? undefined : { opacity: 0, y: 4 }}
      transition={smoothSpring}
    >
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

      {/* Queued Steer / Follow-Up Pills */}
      {hasQueue ? (
        <div className="pi-queue-strip" aria-label="Queued messages">
          <div className="pi-queue-chips">
            <AnimatePresence mode="popLayout" initial={false}>
              {queuedSteers.map((msg, idx) => (
                <motion.div
                  key={`steer-${idx}-${msg.slice(0, 24)}`}
                  layout={!reducedMotion}
                  initial={reducedMotion ? false : { opacity: 0, scale: 0.96, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, scale: 0.95, y: -4 }}
                  transition={snappySpring}
                  className="pi-queue-chip"
                  data-kind="steer"
                >
                  <span className="pi-queue-tag">Steer</span>
                  <span className="pi-queue-chip-text" title={msg}>
                    {msg}
                  </span>
                </motion.div>
              ))}
              {queuedFollowUps.map((msg, idx) => (
                <motion.div
                  key={`follow-${idx}-${msg.slice(0, 24)}`}
                  layout={!reducedMotion}
                  initial={reducedMotion ? false : { opacity: 0, scale: 0.96, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, scale: 0.95, y: -4 }}
                  transition={snappySpring}
                  className="pi-queue-chip"
                  data-kind="follow_up"
                >
                  <span className="pi-queue-tag">Queued</span>
                  <span className="pi-queue-chip-text" title={msg}>
                    {msg}
                  </span>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          {onClearQueue ? (
            <motion.button
              type="button"
              className="pi-status-clear-btn"
              whileTap={reducedMotion ? undefined : TACTILE_TAP}
              onClick={onClearQueue}
              title="Clear queued messages"
              aria-label="Clear queued messages"
            >
              <X size={12} strokeWidth={1.7} />
            </motion.button>
          ) : null}
        </div>
      ) : null}

      {/* Whisper-quiet Active Status Row */}
      {phase !== "idle" ? (
        <div
          className="pi-status-bar"
          data-phase={phase}
          role="status"
          aria-live="polite"
        >
          <div className="pi-status-bar-left">
            {isActive ? (
              <ProgressRing
                progress={0}
                indeterminate
                size={13}
                strokeWidth={1.75}
                tone={phase === "retrying" ? "warning" : "neutral"}
                ariaLabel={phaseLabel}
              />
            ) : phase === "error" ? (
              <AlertCircle size={13} strokeWidth={1.75} className="pi-status-icon-error" />
            ) : (
              <span className="pi-status-dot" aria-hidden="true" />
            )}

            <ShimmerText active={isActive} className="pi-status-phase-label">
              {phaseLabel}
            </ShimmerText>

            {phase === "retrying" && retryReason ? (
              <span className="pi-status-reason" title={retryReason}>
                {retryReason}
              </span>
            ) : null}
          </div>

          <div className="pi-status-bar-right pi-tabular">
            {elapsedMs !== undefined ? (
              <OdometerNumber
                value={formatDurationMs(elapsedMs)}
                className="pi-status-metric"
              />
            ) : null}

            {isActive && onAbort ? (
              <motion.button
                type="button"
                className="pi-status-abort-btn"
                whileTap={reducedMotion ? undefined : TACTILE_TAP}
                onClick={onAbort}
                title="Stop active run"
              >
                <Square size={9} strokeWidth={1.8} fill="currentColor" />
                <span>Stop</span>
              </motion.button>
            ) : null}
          </div>
        </div>
      ) : null}
    </motion.div>
  );
});
