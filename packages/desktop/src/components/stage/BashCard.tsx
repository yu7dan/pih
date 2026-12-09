import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { parseAnsiLines, stripAnsi, type AnsiSpan } from "./ansi.js";
import { formatDurationMs } from "./format.js";
import { CheckIcon, ChevronRightIcon, CopyIcon, TerminalIcon } from "./icons.js";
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
  const [isOpen, setIsOpen] = useState<boolean>(
    () => defaultOpen ?? (isRunning || exitCode !== 0 || !embedded),
  );
  const [showAllLines, setShowAllLines] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedOut, setCopiedOut] = useState(false);

  const cmdTimerRef = useRef<number | null>(null);
  const outTimerRef = useRef<number | null>(null);
  const [liveNow, setLiveNow] = useState<number>(() => Date.now());
  const startFallbackRef = useRef<number>(startedAt ?? Date.now());

  useEffect(() => {
    if (startedAt !== undefined) startFallbackRef.current = startedAt;
  }, [startedAt]);

  useEffect(() => {
    if (!isRunning) return;
    setLiveNow(Date.now());
    const id = window.setInterval(() => setLiveNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [isRunning]);

  useEffect(() => {
    return () => {
      if (cmdTimerRef.current !== null) window.clearTimeout(cmdTimerRef.current);
      if (outTimerRef.current !== null) window.clearTimeout(outTimerRef.current);
    };
  }, []);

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
  const totalLines = parsedLines.length;
  const shouldFoldLongOutput = !isRunning && !showAllLines && totalLines > COLLAPSE_LINE_THRESHOLD;

  const visibleSegments = useMemo(() => {
    if (!shouldFoldLongOutput) {
      return {
        head: parsedLines,
        omittedCount: 0,
        tail: [] as AnsiSpan[][],
      };
    }
    const head = parsedLines.slice(0, PREVIEW_HEAD_LINES);
    const tail = parsedLines.slice(totalLines - PREVIEW_TAIL_LINES);
    return {
      head,
      omittedCount: totalLines - PREVIEW_HEAD_LINES - PREVIEW_TAIL_LINES,
      tail,
    };
  }, [parsedLines, shouldFoldLongOutput, totalLines]);

  const copyCommand = useCallback(
    (event: React.MouseEvent) => {
      event.stopPropagation();
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        void navigator.clipboard.writeText(command).catch(() => {});
      }
      setCopiedCmd(true);
      if (cmdTimerRef.current !== null) window.clearTimeout(cmdTimerRef.current);
      cmdTimerRef.current = window.setTimeout(() => {
        setCopiedCmd(false);
        cmdTimerRef.current = null;
      }, 1600);
    },
    [command],
  );

  const copyOutput = useCallback(
    (event: React.MouseEvent) => {
      event.stopPropagation();
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        void navigator.clipboard.writeText(stripAnsi(output)).catch(() => {});
      }
      setCopiedOut(true);
      if (outTimerRef.current !== null) window.clearTimeout(outTimerRef.current);
      outTimerRef.current = window.setTimeout(() => {
        setCopiedOut(false);
        outTimerRef.current = null;
      }, 1600);
    },
    [output],
  );

  const isFailed = !isRunning && ((exitCode !== undefined && exitCode !== 0) || cancelled);
  const isOk = !isRunning && !cancelled && exitCode === 0;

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
          className="pi-bash-header-main pi-interactive"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
        >
          <span className="pi-bash-status-slot" aria-hidden="true">
            {isRunning ? (
              <span className="pi-beacon pi-bash-beacon" data-pulse="true" />
            ) : isFailed ? (
              <span className="pi-status-glyph" data-tone="del">✕</span>
            ) : isOk ? (
              <span className="pi-status-glyph" data-tone="add">✓</span>
            ) : (
              <TerminalIcon size={12} />
            )}
          </span>

          <span className="pi-micro-badge" data-tone="live">
            {embedded ? "BASH" : "SHELL"}
          </span>

          <span className="pi-bash-prompt-glyph" aria-hidden="true">❯</span>
          <span className="pi-bash-command" title={command}>
            {command || "(empty command)"}
          </span>

          <span className="pi-bash-right pi-tabular">
            {excludeFromContext ? (
              <span className="pi-bash-flag" title="Excluded from model context">
                local
              </span>
            ) : null}
            {cancelled ? (
              <span className="pi-bash-exit" data-tone="queue">
                cancelled
              </span>
            ) : isRunning ? (
              <span className="pi-bash-exit" data-tone="live">
                running
              </span>
            ) : exitCode !== undefined ? (
              <span className="pi-bash-exit" data-tone={exitCode === 0 ? "add" : "del"}>
                exit {exitCode}
              </span>
            ) : null}

            {effectiveDuration !== undefined ? (
              <span className="pi-bash-duration">{formatDurationMs(effectiveDuration)}</span>
            ) : null}

            <ChevronRightIcon size={12} className="pi-chevron" />
          </span>
        </button>

        <div className="pi-bash-header-actions">
          <button
            type="button"
            className="pi-bash-icon-btn pi-interactive"
            onClick={copyCommand}
            title={copiedCmd ? "Copied command" : "Copy command"}
            aria-label={copiedCmd ? "Copied command" : "Copy command"}
          >
            {copiedCmd ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
          </button>
        </div>
      </div>

      {isRunning ? <div className="pi-tool-track" aria-hidden="true" /> : null}

      <div className="pi-collapsible" data-open={isOpen ? "true" : "false"}>
        <div className="pi-collapsible-inner">
          <div className="pi-bash-body">
            {totalLines === 0 ? (
              <div className="pi-bash-empty">
                {isRunning ? "Waiting for stdout / stderr…" : "No output."}
              </div>
            ) : (
              <>
                <div className="pi-bash-output-toolbar">
                  <span className="pi-bash-line-count pi-tabular">
                    {totalLines} {totalLines === 1 ? "line" : "lines"}
                    {truncated ? " · truncated" : ""}
                  </span>
                  <div className="pi-bash-output-actions">
                    {totalLines > COLLAPSE_LINE_THRESHOLD && !isRunning ? (
                      <button
                        type="button"
                        className="pi-bash-text-btn pi-interactive"
                        onClick={() => setShowAllLines((prev) => !prev)}
                      >
                        {showAllLines ? "Collapse output" : `Show all ${totalLines} lines`}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="pi-bash-text-btn pi-interactive"
                      onClick={copyOutput}
                    >
                      {copiedOut ? <CheckIcon size={11} /> : <CopyIcon size={11} />}
                      <span>{copiedOut ? "Copied" : "Copy output"}</span>
                    </button>
                  </div>
                </div>

                <pre className="pi-bash-well">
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
                        ··· {visibleSegments.omittedCount} hidden lines — click to expand all {totalLines} lines ···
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
        </div>
      </div>
    </div>
  );
});
