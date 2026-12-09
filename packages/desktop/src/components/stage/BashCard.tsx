import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ChevronRight, Terminal } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import {
  OdometerNumber,
  ProgressRing,
  resolveSpring,
  ShimmerText,
  SPRING_SNAPPY,
  SpringCollapse,
} from "../primitives/index.js";
import { parseAnsiLines, stripAnsi, type AnsiSpan } from "./ansi.js";
import { CopyMorphButton } from "./CopyMorphButton.js";
import { formatDurationMs } from "./format.js";
import type { BashCardProps } from "./types.js";

const COLLAPSE_LINE_THRESHOLD = 24;
const PREVIEW_HEAD_LINES = 14;
const PREVIEW_TAIL_LINES = 8;

function ansiSpanClasses(span: AnsiSpan): string | undefined {
  const classes: string[] = [];
  const { style } = span;
  if (style.fg) classes.push(`pi-ansi-fg-${style.fg}`);
  if (style.bg) classes.push(`pi-ansi-bg-${style.bg}`);
  if (style.bold) classes.push("pi-ansi-bold");
  if (style.dim) classes.push("pi-ansi-dim");
  if (style.italic) classes.push("pi-ansi-italic");
  if (style.underline) classes.push("pi-ansi-underline");
  if (style.strikethrough) classes.push("pi-ansi-strike");
  if (style.inverse) classes.push("pi-ansi-inverse");
  return classes.length > 0 ? classes.join(" ") : undefined;
}

export function renderAnsiSpans(spans: AnsiSpan[]) {
  if (spans.length === 0) return "\u200B";
  return spans.map((span, idx) => {
    const cls = ansiSpanClasses(span);
    return cls ? (
      <span key={idx} className={cls}>
        {span.text}
      </span>
    ) : (
      <Fragment key={idx}>{span.text}</Fragment>
    );
  });
}

export const BashCard = memo(function BashCard({
  command,
  output,
  exitCode,
  cancelled = false,
  truncated = false,
  isRunning = false,
  startedAt,
  endedAt,
  durationMs,
  fullOutputPath,
  excludeFromContext = false,
  embedded = false,
  defaultOpen,
}: BashCardProps) {
  const reducedMotion = useReducedMotion();
  const chevronTransition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const isFailed = !isRunning && ((exitCode !== undefined && exitCode !== 0) || cancelled);
  const isOk = !isRunning && !cancelled && exitCode === 0;

  const [isOpen, setIsOpen] = useState<boolean>(
    () => defaultOpen ?? (isRunning || isFailed || !embedded),
  );
  const [showAllLines, setShowAllLines] = useState(false);

  const [liveNow, setLiveNow] = useState<number>(() => Date.now());
  const startFallbackRef = useRef<number>(startedAt ?? Date.now());

  useEffect(() => {
    if (startedAt !== undefined) startFallbackRef.current = startedAt;
  }, [startedAt]);

  useEffect(() => {
    if (!isRunning) return;
    setLiveNow(Date.now());
    const id = window.setInterval(() => setLiveNow(Date.now()), 120);
    return () => window.clearInterval(id);
  }, [isRunning]);

  const effectiveDuration = useMemo(() => {
    if (isRunning) {
      return Math.max(0, liveNow - (startedAt ?? startFallbackRef.current));
    }
    if (durationMs !== undefined) return durationMs;
    if (startedAt !== undefined && endedAt !== undefined) {
      return Math.max(0, endedAt - startedAt);
    }
    return undefined;
  }, [durationMs, endedAt, isRunning, liveNow, startedAt]);

  const normalizedOutput = useMemo(
    () => (output.endsWith("\n") ? output.replace(/\r?\n$/, "") : output),
    [output],
  );
  const parsedLines = useMemo(() => parseAnsiLines(normalizedOutput), [normalizedOutput]);
  const totalLines = normalizedOutput.length === 0 ? 0 : parsedLines.length;
  const shouldFoldLongOutput = !isRunning && !showAllLines && totalLines > COLLAPSE_LINE_THRESHOLD;

  const visibleSegments = useMemo(() => {
    if (!shouldFoldLongOutput) {
      return { head: parsedLines, omittedCount: 0, tail: [] as AnsiSpan[][] };
    }
    const head = parsedLines.slice(0, PREVIEW_HEAD_LINES);
    const tail = parsedLines.slice(totalLines - PREVIEW_TAIL_LINES);
    return {
      head,
      omittedCount: totalLines - PREVIEW_HEAD_LINES - PREVIEW_TAIL_LINES,
      tail,
    };
  }, [parsedLines, shouldFoldLongOutput, totalLines]);

  const getCommandText = useCallback(() => command, [command]);
  const getOutputText = useCallback(() => stripAnsi(output), [output]);

  return (
    <div
      className="pi-bash-card"
      data-embedded={embedded ? "true" : "false"}
      data-running={isRunning ? "true" : "false"}
      data-status={isRunning ? "running" : isFailed ? "error" : isOk ? "ok" : "neutral"}
    >
      <div className="pi-bash-header">
        <button
          type="button"
          className="pi-bash-header-main"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
        >
          <span className="pi-bash-status-slot" aria-hidden="true">
            {isRunning ? (
              <ProgressRing progress={0} indeterminate size={13} strokeWidth={1.75} />
            ) : isFailed ? (
              <AlertCircle size={13} strokeWidth={1.75} className="pi-tool-icon-error" />
            ) : (
              <Terminal size={13} strokeWidth={1.6} />
            )}
          </span>

          <span className="pi-bash-prompt-glyph" aria-hidden="true">
            $
          </span>
          <ShimmerText active={isRunning} className="pi-bash-command">
            <span title={command}>{command || "(empty command)"}</span>
          </ShimmerText>

          <span className="pi-bash-right pi-tabular">
            {excludeFromContext ? (
              <span className="pi-bash-meta" title="Excluded from model context">
                local
              </span>
            ) : null}

            {cancelled ? (
              <span className="pi-bash-exit" data-error="true">
                cancelled
              </span>
            ) : !isRunning && exitCode !== undefined ? (
              <span className="pi-bash-exit" data-error={exitCode !== 0 ? "true" : "false"}>
                exit {exitCode}
              </span>
            ) : null}

            {effectiveDuration !== undefined ? (
              <OdometerNumber
                value={formatDurationMs(effectiveDuration)}
                className="pi-bash-duration"
              />
            ) : null}

            <motion.span
              className="pi-tool-chevron"
              animate={{ rotate: isOpen ? 90 : 0 }}
              transition={chevronTransition}
              aria-hidden="true"
            >
              <ChevronRight size={13} strokeWidth={1.6} />
            </motion.span>
          </span>
        </button>

        <div className="pi-bash-header-actions">
          <CopyMorphButton
            getText={getCommandText}
            iconOnly
            title="Copy command"
            ariaLabel="Copy command"
          />
        </div>
      </div>

      <SpringCollapse open={isOpen}>
        <div className="pi-bash-body">
          {totalLines === 0 ? (
            <div className="pi-bash-empty">
              {isRunning ? "Waiting for output…" : "No output."}
            </div>
          ) : (
            <>
              <div className="pi-bash-output-toolbar">
                <span className="pi-bash-line-count pi-tabular">
                  <OdometerNumber
                    value={totalLines}
                    suffix={totalLines === 1 ? " line" : " lines"}
                  />
                  {truncated ? " · truncated" : ""}
                </span>
                <div className="pi-bash-output-actions">
                  {totalLines > COLLAPSE_LINE_THRESHOLD && !isRunning ? (
                    <button
                      type="button"
                      className="pi-bash-text-btn pi-interactive"
                      onClick={() => setShowAllLines((prev) => !prev)}
                    >
                      {showAllLines ? "Collapse" : `Show all ${totalLines}`}
                    </button>
                  ) : null}
                  <CopyMorphButton
                    getText={getOutputText}
                    idleLabel="Copy"
                    copiedLabel="Copied"
                    ariaLabel="Copy command output"
                  />
                </div>
              </div>

              <pre className="pi-bash-well scrollbar-sleek">
                <code>
                  {visibleSegments.head.map((lineSpans, idx) => (
                    <span key={`h-${idx}`} className="pi-bash-line">
                      {renderAnsiSpans(lineSpans)}
                    </span>
                  ))}

                  {visibleSegments.omittedCount > 0 ? (
                    <button
                      type="button"
                      className="pi-bash-omitted-btn pi-interactive pi-tabular"
                      onClick={() => setShowAllLines(true)}
                    >
                      ··· {visibleSegments.omittedCount} hidden lines — expand all {totalLines} ···
                    </button>
                  ) : null}

                  {visibleSegments.tail.map((lineSpans, idx) => (
                    <span key={`t-${idx}`} className="pi-bash-line">
                      {renderAnsiSpans(lineSpans)}
                    </span>
                  ))}
                </code>
              </pre>
            </>
          )}

          {truncated && fullOutputPath ? (
            <div className="pi-bash-truncated-note">
              Output truncated — full log saved at <code className="pi-mono">{fullOutputPath}</code>
            </div>
          ) : null}
        </div>
      </SpringCollapse>
    </div>
  );
});
