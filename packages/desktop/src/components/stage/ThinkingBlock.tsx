import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import {
  OdometerNumber,
  resolveSpring,
  ShimmerText,
  SPRING_SNAPPY,
  SpringCollapse,
} from "../primitives/index.js";
import { formatDurationMs } from "./format.js";
import type { ThinkingBlockProps } from "./types.js";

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
  const reducedMotion = useReducedMotion();
  const chevronTransition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const [isOpen, setIsOpen] = useState<boolean>(() => defaultOpen ?? isStreaming);
  const userToggledRef = useRef(false);
  const prevStreamingRef = useRef(isStreaming);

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
    }, 120);
    return () => window.clearInterval(intervalId);
  }, [isStreaming]);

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

  const paragraphs = useMemo(
    () => (redacted ? [] : splitReasoningParagraphs(thinking)),
    [thinking, redacted],
  );

  const handleToggle = () => {
    userToggledRef.current = true;
    setIsOpen((prev) => !prev);
  };

  const formattedDuration =
    effectiveDurationMs !== undefined ? formatDurationMs(effectiveDurationMs) : undefined;

  return (
    <div className="pi-thinking" data-streaming={isStreaming ? "true" : "false"}>
      <button
        type="button"
        className="pi-thinking-toggle"
        onClick={handleToggle}
        aria-expanded={isOpen}
      >
        <Sparkles size={13} strokeWidth={1.6} className="pi-thinking-icon" aria-hidden="true" />
        <ShimmerText active={isStreaming} className="pi-thinking-label">
          {isStreaming ? "Thinking" : redacted ? "Reasoning redacted" : "Thought"}
        </ShimmerText>
        {formattedDuration ? (
          <span className="pi-thinking-duration">
            {isStreaming ? (
              <OdometerNumber value={formattedDuration} />
            ) : (
              <>
                for <OdometerNumber value={formattedDuration} />
              </>
            )}
          </span>
        ) : null}
        <motion.span
          className="pi-thinking-chevron"
          animate={{ rotate: isOpen ? 90 : 0 }}
          transition={chevronTransition}
          aria-hidden="true"
        >
          <ChevronRight size={13} strokeWidth={1.6} />
        </motion.span>
      </button>

      <SpringCollapse open={isOpen}>
        <div className="pi-thinking-body">
          <div className="pi-thinking-content">
            {redacted ? (
              <p className="pi-thinking-muted">
                Provider safety filters redacted the raw reasoning trace while preserving replay
                integrity.
              </p>
            ) : paragraphs.length === 0 ? (
              <p className="pi-thinking-muted">
                {isStreaming ? "Formulating plan…" : "No reasoning text recorded."}
              </p>
            ) : (
              paragraphs.map((para, idx) => (
                <p key={idx} className="pi-thinking-para">
                  {para}
                </p>
              ))
            )}
          </div>
        </div>
      </SpringCollapse>
    </div>
  );
});
