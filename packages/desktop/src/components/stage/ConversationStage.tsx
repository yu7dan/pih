import "../../styles/stage.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, Sparkles, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { resolveSpring, SPRING_SNAPPY, TACTILE_TAP } from "../primitives/index.js";
import { BashCard } from "./BashCard.js";
import {
  AssistantMessageView,
  BranchSummaryDivider,
  CompactionDivider,
  CustomMessageView,
  UserMessageView,
} from "./StageMessages.js";
import { shouldRenderTurnStatusBar, TurnStatusBar } from "./TurnStatusBar.js";
import type { ConversationStageProps, StageImageAttachment } from "./types.js";

const AUTO_FOLLOW_THRESHOLD_PX = 64;

const DEFAULT_STARTER_PROMPTS = [
  "Audit this repository's architecture and highlight the highest-leverage next improvements.",
  "Find any failing tests or type errors and propose minimal fixes.",
  "Summarize recent git changes and review edge cases before committing.",
];

export function ConversationStage({
  messages,
  liveStatus,
  workspaceName,
  gitBranch,
  activeModelName,
  bottomInsetPx = 180,
  onOpenExternal,
  onOpenFile,
  onSteerDiffLine,
  onForkFromEntry,
  onInspectTurnDiff,
  onClearQueue,
  onAbort,
  onSelectStarterPrompt,
  className,
}: ConversationStageProps) {
  const reducedMotion = useReducedMotion();
  const snappySpring = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const autoFollowRef = useRef(true);
  const lastScrollTopRef = useRef(0);
  const rafScrollRef = useRef<number | null>(null);

  const [isAutoFollowing, setIsAutoFollowing] = useState(true);
  const [hasUnreadBelow, setHasUnreadBelow] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<StageImageAttachment | null>(null);

  const isStreamingActive =
    liveStatus.phase === "thinking" ||
    liveStatus.phase === "streaming" ||
    liveStatus.phase === "tool" ||
    messages.some(
      (m) =>
        (m.kind === "assistant" && m.isStreaming) || (m.kind === "bash" && m.isRunning),
    );

  const scrollToBottom = useCallback((smooth: boolean) => {
    const el = scrollRef.current;
    if (!el) return;
    autoFollowRef.current = true;
    setIsAutoFollowing(true);
    setHasUnreadBelow(false);

    if (smooth && typeof el.scrollTo === "function") {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;

    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const scrolledUp = el.scrollTop < lastScrollTopRef.current - 2;
    lastScrollTopRef.current = el.scrollTop;

    if (scrolledUp && distanceFromBottom > AUTO_FOLLOW_THRESHOLD_PX) {
      if (autoFollowRef.current) {
        autoFollowRef.current = false;
        setIsAutoFollowing(false);
      }
      return;
    }

    if (distanceFromBottom <= AUTO_FOLLOW_THRESHOLD_PX) {
      if (!autoFollowRef.current) {
        autoFollowRef.current = true;
        setIsAutoFollowing(true);
        setHasUnreadBelow(false);
      }
    }
  }, []);

  useEffect(() => {
    const contentEl = contentRef.current;
    if (!contentEl || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      const scroller = scrollRef.current;
      if (!scroller) return;

      if (autoFollowRef.current) {
        if (rafScrollRef.current !== null) {
          window.cancelAnimationFrame(rafScrollRef.current);
        }
        rafScrollRef.current = window.requestAnimationFrame(() => {
          scroller.scrollTop = scroller.scrollHeight;
          lastScrollTopRef.current = scroller.scrollTop;
          rafScrollRef.current = null;
        });
      } else {
        const distanceFromBottom =
          scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
        if (distanceFromBottom > AUTO_FOLLOW_THRESHOLD_PX) {
          setHasUnreadBelow(true);
        }
      }
    });

    observer.observe(contentEl);
    return () => {
      observer.disconnect();
      if (rafScrollRef.current !== null) {
        window.cancelAnimationFrame(rafScrollRef.current);
      }
    };
  }, []);

  const lastMsg = messages[messages.length - 1];
  const lastMsgSignature = lastMsg
    ? `${lastMsg.id}:${lastMsg.kind === "assistant" ? lastMsg.blocks.length : 0}`
    : "empty";

  useEffect(() => {
    if (autoFollowRef.current) {
      const scroller = scrollRef.current;
      if (scroller) {
        scroller.scrollTop = scroller.scrollHeight;
        lastScrollTopRef.current = scroller.scrollTop;
      }
    } else if (messages.length > 0) {
      setHasUnreadBelow(true);
    }
  }, [messages.length, lastMsgSignature]);

  useEffect(() => {
    if (!lightboxImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxImage(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxImage]);

  const showJumpPill = !isAutoFollowing && messages.length > 0;

  return (
    <section
      className={`pi-stage${className ? ` ${className}` : ""}`}
      aria-label="Conversation stage"
    >
      <div
        ref={scrollRef}
        className="pi-stage-scroll scrollbar-sleek"
        onScroll={handleScroll}
        style={{ paddingBottom: `${Math.max(96, bottomInsetPx)}px` }}
      >
        <div ref={contentRef} className="pi-stage-column">
          {messages.length === 0 ? (
            <div className="pi-stage-empty">
              <div className="pi-stage-empty-mark" aria-hidden="true">
                <Sparkles size={16} strokeWidth={1.6} />
              </div>
              <h1 className="pi-stage-empty-title">
                {workspaceName ? workspaceName : "New conversation"}
              </h1>
              <p className="pi-stage-empty-sub">
                Ask Pi to read, edit, run commands, branch sessions, or steer mid-flight.
                {gitBranch ? (
                  <>
                    {" "}
                    Branch <code className="pi-md-inline-code">{gitBranch}</code>.
                  </>
                ) : null}
                {activeModelName ? (
                  <>
                    {" "}
                    Model <code className="pi-md-inline-code">{activeModelName}</code>.
                  </>
                ) : null}
              </p>

              {onSelectStarterPrompt ? (
                <div className="pi-stage-starters">
                  {DEFAULT_STARTER_PROMPTS.map((prompt, idx) => (
                    <motion.button
                      key={idx}
                      type="button"
                      className="pi-starter-card"
                      whileTap={reducedMotion ? undefined : TACTILE_TAP}
                      onClick={() => onSelectStarterPrompt(prompt)}
                    >
                      <span className="pi-starter-idx pi-tabular pi-mono">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="pi-starter-text">{prompt}</span>
                    </motion.button>
                  ))}
                </div>
              ) : null}

              <div className="pi-stage-empty-hints">
                <span>
                  <kbd className="pi-kbd">⌘K</kbd> Command Palette
                </span>
                <span>
                  <kbd className="pi-kbd">/</kbd> Slash Commands
                </span>
                <span>
                  <kbd className="pi-kbd">!</kbd> Direct Shell
                </span>
              </div>
            </div>
          ) : (
            messages.map((item) => {
              switch (item.kind) {
                case "user":
                  return (
                    <UserMessageView
                      key={item.id}
                      message={item}
                      onInspectImage={setLightboxImage}
                    />
                  );

                case "assistant":
                  return (
                    <AssistantMessageView
                      key={item.id}
                      message={item}
                      onOpenExternal={onOpenExternal}
                      onOpenFile={onOpenFile}
                      onSteerDiffLine={onSteerDiffLine}
                      onForkFromEntry={onForkFromEntry}
                      onInspectTurnDiff={onInspectTurnDiff}
                    />
                  );

                case "bash":
                  return (
                    <div key={item.id} className="pi-bash-turn">
                      <BashCard
                        command={item.command}
                        output={item.output}
                        exitCode={item.exitCode}
                        cancelled={item.cancelled}
                        truncated={item.truncated}
                        isRunning={item.isRunning}
                        startedAt={item.startedAt}
                        endedAt={item.endedAt}
                        fullOutputPath={item.fullOutputPath}
                        excludeFromContext={item.excludeFromContext}
                      />
                    </div>
                  );

                case "compaction":
                  return <CompactionDivider key={item.id} message={item} />;

                case "branchSummary":
                  return <BranchSummaryDivider key={item.id} message={item} />;

                case "custom":
                  return (
                    <CustomMessageView
                      key={item.id}
                      message={item}
                      onOpenExternal={onOpenExternal}
                    />
                  );
              }
            })
          )}
        </div>
      </div>

      {/* Floating Smart Scroll-to-Bottom Pill */}
      <AnimatePresence>
        {showJumpPill ? (
          <motion.div
            key="jump-live-pill"
            className="pi-jump-live-anchor"
            style={{ bottom: `${Math.max(56, bottomInsetPx - 12)}px` }}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 8 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 8 }}
            transition={snappySpring}
          >
            <motion.button
              type="button"
              className="pi-jump-live-pill"
              whileTap={reducedMotion ? undefined : TACTILE_TAP}
              onClick={() => scrollToBottom(true)}
            >
              {isStreamingActive || hasUnreadBelow ? (
                <span className="pi-jump-live-dot" aria-hidden="true" />
              ) : null}
              <ArrowDown size={12} strokeWidth={1.75} />
              <span>{isStreamingActive ? "Jump to live" : "Scroll to bottom"}</span>
            </motion.button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Active-Only Turn Status & Queued Steers Bar */}
      <div className="pi-stage-status-anchor">
        <AnimatePresence>
          {shouldRenderTurnStatusBar(liveStatus) ? (
            <TurnStatusBar
              key="turn-status-bar"
              liveStatus={liveStatus}
              onClearQueue={onClearQueue}
              onAbort={onAbort}
            />
          ) : null}
        </AnimatePresence>
      </div>

      {/* Image Attachment Lightbox */}
      <AnimatePresence>
        {lightboxImage ? (
          <motion.div
            key="stage-lightbox"
            className="pi-lightbox-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={lightboxImage.name ?? "Image preview"}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={snappySpring}
            onClick={() => setLightboxImage(null)}
          >
            <motion.div
              className="pi-lightbox-frame"
              initial={reducedMotion ? false : { opacity: 0, scale: 0.96, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, scale: 0.97, y: 4 }}
              transition={snappySpring}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="pi-lightbox-bar">
                <span className="pi-mono">{lightboxImage.name ?? lightboxImage.mimeType}</span>
                <button
                  type="button"
                  className="pi-lightbox-close pi-interactive"
                  onClick={() => setLightboxImage(null)}
                  aria-label="Close image preview"
                >
                  <X size={14} strokeWidth={1.6} />
                </button>
              </div>
              <img
                src={`data:${lightboxImage.mimeType};base64,${lightboxImage.data}`}
                alt={lightboxImage.name ?? "Attachment preview"}
                className="pi-lightbox-img"
              />
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
