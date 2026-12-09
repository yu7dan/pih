import { memo, useEffect, useMemo, useRef, useState } from "react";
import { formatDurationMs } from "./format.js";
import { ChevronRightIcon } from "./icons.js";
import type { ThinkingBlockProps } from "./types.js";

function extractPreviewLine(thinking: string, redacted?: boolean): string {
  if (redacted) return "Reasoning signature retained (redacted by provider)";
  const lines = thinking
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) return "";
  const latest = lines[lines.length - 1] ?? "";
  return latest.length > 140 ? `${latest.slice(0, 137)}…` : latest;
}

function splitReasoningParagraphs(thinking: string): string[] {
  return thinking
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

export const ThinkingBlock = memo(function ThinkingBlock({
  thinking,
  redacted = false,
  isStreaming = false,
  startedAt,
  endedAt,
  durationMs,
  defaultOpen,
}: ThinkingBlockProps) {
  const [isOpen, setIsOpen] = useState<boolean>(() => defaultOpen ?? isStreaming);
  const userToggledRef = useRef(false);
  const prevStreamingRef = useRef(isStreaming);

  // Track live elapsed time cleanly only while actively thinking
  const fallbackStartRef = useRef<number>(startedAt ?? Date.now());
  const [liveNow, setLiveNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (startedAt !== undefined) {
      fallbackStartRef.current = startedAt;
    }
  }, [startedAt]);

  useEffect(() => {
    if (!isStreaming) return;
    setLiveNow(Date.now());
    const intervalId = window.setInterval(() => {
      setLiveNow(Date.now());
    }, 100);
    return () => window.clearInterval(intervalId);
  }, [isStreaming]);

  // Smoothly auto-expand while actively thinking and auto-collapse when done
  // unless the user explicitly took manual control.
  useEffect(() => {
    const wasStreaming = prevStreamingRef.current;
    prevStreamingRef.current = isStreaming;

    if (userToggledRef.current) return;

    if (!wasStreaming && isStreaming) {
      setIsOpen(true);
    } else if (wasStreaming && !isStreaming) {
      setIsOpen(false);
    }
  }, [isStreaming]);

  const effectiveDurationMs = useMemo(() => {
    if (isStreaming) {
      const origin = startedAt ?? fallbackStartRef.current;
      return Math.max(0, liveNow - origin);
    }
    if (durationMs !== undefined) return durationMs;
    if (startedAt !== undefined && endedAt !== undefined) {
      return Math.max(0, endedAt - startedAt);
    }
    return undefined;
  }, [durationMs, endedAt, isStreaming, liveNow, startedAt]);

  const previewLine = useMemo(
    () => extractPreviewLine(thinking, redacted),
    [thinking, redacted],
  );

  const paragraphs = useMemo(
    () => (redacted ? [] : splitReasoningParagraphs(thinking)),
    [thinking, redacted],
  );

  const handleToggle = () => {
    userToggledRef.current = true;
    setIsOpen((prev) => !prev);
  };

  const labelText = isStreaming
    ? effectiveDurationMs !== undefined
      ? `Thinking · ${formatDurationMs(effectiveDurationMs)}`
      : "Thinking…"
    : effectiveDurationMs !== undefined
      ? `Thought for ${formatDurationMs(effectiveDurationMs)}`
      : redacted
        ? "Reasoning redacted"
        : "Thought";

  return (
    <div className="pi-thinking" data-streaming={isStreaming ? "true" : "false"}>
      <button
        type="button"
        className="pi-thinking-toggle pi-interactive"
        onClick={handleToggle}
        aria-expanded={isOpen}
      >
        <ChevronRightIcon size={12} className="pi-chevron" />
        {isStreaming ? (
          <span className="pi-beacon pi-thinking-beacon" data-pulse="true" aria-hidden="true" />
        ) : (
          <span className="pi-thinking-dot-settled" aria-hidden="true" />
        )}
        <span className={`pi-thinking-label pi-tabular${isStreaming ? " pi-thinking-text-active" : ""}`}>
          {labelText}
        </span>
        {!isOpen && previewLine ? (
          <span className="pi-thinking-preview">— {previewLine}</span>
        ) : null}
      </button>

      <div className="pi-collapsible" data-open={isOpen ? "true" : "false"}>
        <div className="pi-collapsible-inner">
          <div className="pi-thinking-body">
            <div
              className={`pi-thinking-rail${isStreaming ? " pi-thinking-rail-active" : ""}`}
              aria-hidden="true"
            />
            <div className="pi-thinking-content">
              {redacted ? (
                <p className="pi-thinking-redacted">
                  Provider safety filters redacted the raw reasoning trace while preserving replay integrity.
                </p>
              ) : paragraphs.length === 0 ? (
                <p className="pi-thinking-empty">
                  {isStreaming ? "Formulating plan…" : "No reasoning text recorded."}
                </p>
              ) : paragraphs.length > 1 ? (
                <div className="pi-thinking-steps">
                  {paragraphs.map((para, idx) => (
                    <div key={idx} className="pi-thinking-step">
                      <span className="pi-thinking-idx pi-tabular">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <p className="pi-thinking-para">{para}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="pi-thinking-para">{paragraphs[0]}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
