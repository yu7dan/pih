import { memo, useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, ChevronRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import {
  OdometerNumber,
  ProgressRing,
  resolveSpring,
  ShimmerText,
  SPRING_SNAPPY,
  SpringCollapse,
} from "../primitives/index.js";
import { summarizeToolActivity } from "./activity-trace.js";
import { formatDurationMs } from "./format.js";
import { ToolCallCard } from "./ToolCallCard.js";
import type { StageToolCall } from "./types.js";

export interface ActivityTraceGroupProps {
  readonly tools: readonly StageToolCall[];
  readonly defaultOpen?: boolean;
  readonly onOpenFile?: (filePath: string, line?: number) => void;
  readonly onSteerDiffLine?: (filePath: string, lineNumber: number, lineText: string) => void;
}

export const ActivityTraceGroup = memo(function ActivityTraceGroup({
  tools,
  defaultOpen = false,
  onOpenFile,
  onSteerDiffLine,
}: ActivityTraceGroupProps) {
  const reducedMotion = useReducedMotion();
  const chevronTransition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const summary = useMemo(() => summarizeToolActivity(tools), [tools]);
  const [isOpen, setIsOpen] = useState<boolean>(() => defaultOpen || summary.hasError);
  const [liveNow, setLiveNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!summary.hasRunning) return;
    setLiveNow(Date.now());
    const id = window.setInterval(() => setLiveNow(Date.now()), 120);
    return () => window.clearInterval(id);
  }, [summary.hasRunning]);

  useEffect(() => {
    if (summary.hasError) {
      setIsOpen(true);
    }
  }, [summary.hasError]);

  const effectiveDurationMs = useMemo(() => {
    if (summary.hasRunning && summary.earliestStartedAt !== undefined) {
      return Math.max(0, liveNow - summary.earliestStartedAt);
    }
    return summary.settledDurationMs;
  }, [liveNow, summary.earliestStartedAt, summary.hasRunning, summary.settledDurationMs]);

  if (tools.length === 0) return null;

  return (
    <div
      className="pi-activity-group"
      data-running={summary.hasRunning ? "true" : "false"}
      data-error={summary.hasError ? "true" : "false"}
    >
      <button
        type="button"
        className="pi-activity-trigger"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
      >
        <span className="pi-activity-status" aria-hidden="true">
          {summary.hasRunning ? (
            <ProgressRing
              progress={summary.completedRatio}
              indeterminate
              size={14}
              strokeWidth={1.75}
              tone="neutral"
              ariaLabel="Activity in progress"
            />
          ) : summary.hasError ? (
            <AlertCircle size={13} strokeWidth={1.75} className="pi-activity-icon-error" />
          ) : (
            <Check size={13} strokeWidth={1.75} className="pi-activity-icon-done" />
          )}
        </span>

        <ShimmerText active={summary.hasRunning} className="pi-activity-label">
          {summary.label}
        </ShimmerText>

        {effectiveDurationMs !== undefined ? (
          <OdometerNumber
            value={formatDurationMs(effectiveDurationMs)}
            className="pi-activity-duration"
          />
        ) : null}

        <motion.span
          className="pi-activity-chevron"
          animate={{ rotate: isOpen ? 90 : 0 }}
          transition={chevronTransition}
          aria-hidden="true"
        >
          <ChevronRight size={13} strokeWidth={1.6} />
        </motion.span>
      </button>

      <SpringCollapse open={isOpen}>
        <div className="pi-activity-body">
          <div className="pi-activity-list">
            {tools.map((toolCall) => (
              <ToolCallCard
                key={toolCall.id}
                toolCall={toolCall}
                defaultOpen={
                  toolCall.status === "error" || Boolean(toolCall.isError)
                }
                onOpenFile={onOpenFile}
                onSteerDiffLine={onSteerDiffLine}
              />
            ))}
          </div>
        </div>
      </SpringCollapse>
    </div>
  );
});
