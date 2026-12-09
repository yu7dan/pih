import "../../styles/stage.css";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BashCard } from "./BashCard.js";
import {
  formatBytes,
  formatCostUsd,
  formatDurationMs,
  formatLedgerTime,
  formatTokenCount,
} from "./format.js";
import {
  ArrowDownIcon,
  CheckIcon,
  ChevronRightIcon,
  CloseIcon,
  CopyIcon,
  GitBranchIcon,
  LayersIcon,
  SparkIcon,
} from "./icons.js";
import { MarkdownProse } from "./MarkdownProse.js";
import { ThinkingBlock } from "./ThinkingBlock.js";
import { ToolCallCard } from "./ToolCallCard.js";
import { TurnStatusBar } from "./TurnStatusBar.js";
import type {
  ConversationStageProps,
  StageAssistantBlock,
  StageAssistantMessage,
  StageBranchSummaryMessage,
  StageCompactionMessage,
  StageCustomMessage,
  StageImageAttachment,
  StageToolCall,
  StageUserMessage,
} from "./types.js";

const AUTO_FOLLOW_THRESHOLD_PX = 64;

const DEFAULT_STARTER_PROMPTS = [
  "Audit this repository's architecture and highlight the highest-leverage next improvements.",
  "Find any failing tests or type errors and propose minimal fixes.",
  "Summarize recent git changes and review edge cases before committing.",
];

type GroupedAssistantSegment =
  | { kind: "thinking"; block: Extract<StageAssistantBlock, { type: "thinking" }>; key: string }
  | { kind: "text"; block: Extract<StageAssistantBlock, { type: "text" }>; key: string }
  | { kind: "tools"; tools: StageToolCall[]; key: string };

function groupAssistantBlocks(blocks: StageAssistantBlock[]): GroupedAssistantSegment[] {
  const segments: GroupedAssistantSegment[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i]!;
    if (block.type === "toolCall") {
      const prev = segments[segments.length - 1];
      if (prev && prev.kind === "tools") {
        prev.tools.push(block.toolCall);
      } else {
        segments.push({
          kind: "tools",
          tools: [block.toolCall],
          key: `tools-${block.toolCall.id}`,
        });
      }
    } else if (block.type === "thinking") {
      segments.push({
        kind: "thinking",
        block,
        key: block.id ?? `thinking-${i}`,
      });
    } else {
      segments.push({
        kind: "text",
        block,
        key: block.id ?? `text-${i}`,
      });
    }
  }
  return segments;
}

function collectAssistantPlainText(message: StageAssistantMessage): string {
  return message.blocks
    .filter((b): b is Extract<StageAssistantBlock, { type: "text" }> => b.type === "text")
    .map((b) => b.text)
    .join("\n\n")
    .trim();
}

function countAssistantTools(blocks: StageAssistantBlock[]): number {
  let count = 0;
  for (const block of blocks) {
    if (block.type === "toolCall") {
      count += 1 + (block.toolCall.nestedCalls?.length ?? 0);
    }
  }
  return count;
}

// ============================================================================
// Sub-renderers for Message Kinds
// ============================================================================

interface UserFolioProps {
  message: StageUserMessage;
  onInspectImage: (img: StageImageAttachment) => void;
}

const UserFolio = memo(function UserFolio({ message, onInspectImage }: UserFolioProps) {
  const mode = message.deliveryMode ?? "prompt";
  const turnLabel =
    message.turnNumber !== undefined
      ? `T${String(message.turnNumber).padStart(2, "0")}`
      : undefined;

  return (
    <div className="pi-turn-block pi-anim-reveal">
      <div className="pi-turn-ledger">
        {turnLabel ? <span className="pi-turn-id pi-tabular">{turnLabel}</span> : null}
        {turnLabel ? <span aria-hidden="true">·</span> : null}
        <span className="pi-tabular">{formatLedgerTime(message.timestamp)}</span>
        <span className="pi-turn-ledger-line" aria-hidden="true" />
        {message.branchLabel ? (
          <span className="pi-turn-branch-pill">
            <GitBranchIcon size={10} />
            {message.branchLabel}
          </span>
        ) : null}
        {mode === "steer" ? (
          <span className="pi-micro-badge" data-tone="steer">
            STEERED MID-FLIGHT
          </span>
        ) : mode === "follow_up" ? (
          <span className="pi-micro-badge" data-tone="queue">
            FOLLOW-UP
          </span>
        ) : null}
      </div>

      <div className="pi-user-folio" data-delivery={mode}>
        {mode === "steer" ? (
          <div className="pi-user-folio-meta">
            <span className="pi-micro-badge" data-tone="steer">
              STEER
            </span>
            <span className="pi-user-folio-note">Injected at active tool boundary</span>
          </div>
        ) : null}

        {message.text ? <p className="pi-user-folio-text">{message.text}</p> : null}

        {message.images && message.images.length > 0 ? (
          <div className="pi-user-attachments">
            {message.images.map((img, idx) => (
              <button
                key={idx}
                type="button"
                className="pi-user-image-thumb pi-interactive"
                onClick={() => onInspectImage(img)}
                title={img.name ? `Inspect ${img.name}` : "Inspect attached image"}
              >
                <img
                  src={`data:${img.mimeType};base64,${img.data}`}
                  alt={img.name ?? `Attachment ${idx + 1}`}
                  className="pi-user-image-preview"
                />
                <span className="pi-user-image-meta">
                  <span className="pi-user-image-name">{img.name ?? `image-${idx + 1}`}</span>
                  {img.sizeBytes !== undefined ? (
                    <span className="pi-user-image-size pi-tabular">
                      {formatBytes(img.sizeBytes)}
                    </span>
                  ) : null}
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
});

interface AssistantFolioProps {
  message: StageAssistantMessage;
  onOpenExternal?: (url: string) => void;
  onOpenFile?: (filePath: string, line?: number) => void;
  onSteerDiffLine?: (filePath: string, lineNumber: number, lineText: string) => void;
  onForkFromEntry?: (entryId: string) => void;
  onInspectTurnDiff?: (turnNumber: number) => void;
}

const AssistantFolio = memo(function AssistantFolio({
  message,
  onOpenExternal,
  onOpenFile,
  onSteerDiffLine,
  onForkFromEntry,
  onInspectTurnDiff,
}: AssistantFolioProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const segments = useMemo(() => groupAssistantBlocks(message.blocks), [message.blocks]);
  const toolCount = useMemo(() => countAssistantTools(message.blocks), [message.blocks]);

  const handleCopyResponse = useCallback(() => {
    const plain = collectAssistantPlainText(message);
    if (plain.length === 0) return;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(plain).catch(() => {});
    }
    setCopied(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 1700);
  }, [message]);

  const isSettled = !message.isStreaming;
  const hasFooterStats =
    isSettled &&
    (toolCount > 0 ||
      message.elapsedMs !== undefined ||
      message.usage !== undefined ||
      message.model !== undefined);

  return (
    <div
      className="pi-assistant-folio"
      data-streaming={message.isStreaming ? "true" : "false"}
    >
      {segments.map((seg, segIdx) => {
        const isLastSegment = segIdx === segments.length - 1;
        if (seg.kind === "thinking") {
          return (
            <ThinkingBlock
              key={seg.key}
              thinking={seg.block.thinking}
              redacted={seg.block.redacted}
              isStreaming={Boolean(seg.block.isStreaming ?? (message.isStreaming && isLastSegment))}
              startedAt={seg.block.startedAt ?? message.startedAt}
              endedAt={seg.block.endedAt}
              durationMs={seg.block.durationMs}
            />
          );
        }

        if (seg.kind === "tools") {
          return (
            <div key={seg.key} className="pi-tool-stack">
              {seg.tools.map((toolCall) => (
                <ToolCallCard
                  key={toolCall.id}
                  toolCall={toolCall}
                  onOpenFile={onOpenFile}
                  onSteerDiffLine={onSteerDiffLine}
                />
              ))}
            </div>
          );
        }

        return (
          <MarkdownProse
            key={seg.key}
            content={seg.block.text}
            isStreaming={Boolean(seg.block.isStreaming ?? (message.isStreaming && isLastSegment))}
            onOpenExternal={onOpenExternal}
          />
        );
      })}

      {/* Error / Aborted Notice */}
      {message.stopReason === "error" || message.errorMessage ? (
        <div className="pi-stage-notice" data-tone="del" role="alert">
          <span className="pi-micro-badge" data-tone="del">
            ERROR
          </span>
          <span>{message.errorMessage ?? "Assistant run failed."}</span>
        </div>
      ) : message.stopReason === "aborted" ? (
        <div className="pi-stage-notice" data-tone="queue">
          <span className="pi-micro-badge" data-tone="queue">
            ABORTED
          </span>
          <span>Generation stopped before completion.</span>
        </div>
      ) : null}

      {/* Quiet Editorial Turn Footer */}
      {hasFooterStats ? (
        <footer className="pi-turn-footer">
          <div className="pi-turn-footer-stats pi-tabular">
            {message.model ? <span className="pi-turn-footer-model">{message.model}</span> : null}
            {toolCount > 0 ? (
              <span>
                {toolCount} {toolCount === 1 ? "tool" : "tools"}
              </span>
            ) : null}
            {message.elapsedMs !== undefined ? (
              <span>{formatDurationMs(message.elapsedMs)}</span>
            ) : null}
            {message.usage ? (
              <span>
                {formatTokenCount(message.usage.totalTokens)} tok
                {message.usage.cost.total > 0 ? ` · ${formatCostUsd(message.usage.cost.total)}` : ""}
              </span>
            ) : null}
          </div>

          <div className="pi-turn-footer-actions">
            {onInspectTurnDiff && message.turnNumber !== undefined && toolCount > 0 ? (
              <button
                type="button"
                className="pi-ghost-action pi-interactive"
                onClick={() => onInspectTurnDiff(message.turnNumber!)}
              >
                Inspect Diff
              </button>
            ) : null}
            {onForkFromEntry && message.entryId ? (
              <button
                type="button"
                className="pi-ghost-action pi-interactive"
                onClick={() => onForkFromEntry(message.entryId!)}
              >
                Fork here
              </button>
            ) : null}
            {collectAssistantPlainText(message).length > 0 ? (
              <button
                type="button"
                className="pi-ghost-action pi-interactive"
                onClick={handleCopyResponse}
              >
                {copied ? <CheckIcon size={11} /> : <CopyIcon size={11} />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            ) : null}
          </div>
        </footer>
      ) : null}
    </div>
  );
});

const CompactionLedger = memo(function CompactionLedger({
  message,
}: {
  message: StageCompactionMessage;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="pi-ledger-marker" data-kind="compaction">
      <button
        type="button"
        className="pi-ledger-marker-btn pi-interactive"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
      >
        <span className="pi-ledger-rule" aria-hidden="true" />
        <span className="pi-ledger-pill">
          <LayersIcon size={11} />
          <span className="pi-micro-badge" data-tone="thinking">
            COMPACTED
          </span>
          <span className="pi-tabular">
            {formatTokenCount(message.tokensBefore)} tok
            {message.estimatedTokensAfter !== undefined
              ? ` → ${formatTokenCount(message.estimatedTokensAfter)} tok`
              : " summarized"}
          </span>
          <ChevronRightIcon size={11} className="pi-chevron" />
        </span>
        <span className="pi-ledger-rule" aria-hidden="true" />
      </button>

      <div className="pi-collapsible" data-open={open ? "true" : "false"}>
        <div className="pi-collapsible-inner">
          <div className="pi-ledger-summary-card">
            <div className="pi-ledger-summary-head">
              <span className="pi-label-caps">Compaction Summary</span>
              <span className="pi-tabular pi-mono">{formatLedgerTime(message.timestamp)}</span>
            </div>
            <MarkdownProse content={message.summary} />
            {(message.modifiedFiles?.length || message.readFiles?.length) ? (
              <div className="pi-ledger-files pi-mono">
                {message.modifiedFiles && message.modifiedFiles.length > 0 ? (
                  <span>Modified: {message.modifiedFiles.join(", ")}</span>
                ) : null}
                {message.readFiles && message.readFiles.length > 0 ? (
                  <span>Read: {message.readFiles.join(", ")}</span>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
});

const BranchSummaryLedger = memo(function BranchSummaryLedger({
  message,
}: {
  message: StageBranchSummaryMessage;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="pi-ledger-marker" data-kind="branch">
      <button
        type="button"
        className="pi-ledger-marker-btn pi-interactive"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
      >
        <span className="pi-ledger-rule" aria-hidden="true" />
        <span className="pi-ledger-pill">
          <GitBranchIcon size={11} />
          <span className="pi-micro-badge" data-tone="accent">
            BRANCH SUMMARY
          </span>
          {message.fromId ? (
            <span className="pi-mono pi-tabular">from {message.fromId.slice(0, 8)}</span>
          ) : null}
          <ChevronRightIcon size={11} className="pi-chevron" />
        </span>
        <span className="pi-ledger-rule" aria-hidden="true" />
      </button>

      <div className="pi-collapsible" data-open={open ? "true" : "false"}>
        <div className="pi-collapsible-inner">
          <div className="pi-ledger-summary-card">
            <div className="pi-ledger-summary-head">
              <span className="pi-label-caps">Branch Context</span>
              <span className="pi-tabular pi-mono">{formatLedgerTime(message.timestamp)}</span>
            </div>
            <MarkdownProse content={message.summary} />
          </div>
        </div>
      </div>
    </div>
  );
});

const CustomFolio = memo(function CustomFolio({
  message,
  onOpenExternal,
}: {
  message: StageCustomMessage;
  onOpenExternal?: (url: string) => void;
}) {
  if (message.display === false) return null;

  return (
    <div className="pi-custom-folio">
      <div className="pi-custom-folio-header">
        <span className="pi-micro-badge" data-tone="neutral">
          {message.customType}
        </span>
        <span className="pi-tabular pi-mono">{formatLedgerTime(message.timestamp)}</span>
      </div>
      {message.text ? (
        <MarkdownProse content={message.text} onOpenExternal={onOpenExternal} />
      ) : null}
    </div>
  );
});

// ============================================================================
// Main ConversationStage Component
// ============================================================================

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
        (m.kind === "assistant" && m.isStreaming) ||
        (m.kind === "bash" && m.isRunning),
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

  // Smart scroll-lock: immediately disengage auto-follow if the user scrolls upward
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

  // Observe content height growth during streaming without causing layout thrashing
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

  // Keep pinned to bottom when new messages are appended while auto-following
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

  // Close image lightbox on Escape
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
        className="pi-stage-scroll"
        onScroll={handleScroll}
        style={{ paddingBottom: `${Math.max(96, bottomInsetPx)}px` }}
      >
        <div ref={contentRef} className="pi-stage-column">
          {messages.length === 0 ? (
            <div className="pi-stage-empty">
              <div className="pi-stage-empty-mark" aria-hidden="true">
                <SparkIcon size={18} />
              </div>
              <h1 className="pi-stage-empty-title">
                {workspaceName ? `Ready in ${workspaceName}` : "Pi Drafting Desk"}
              </h1>
              <p className="pi-stage-empty-sub">
                Direct Pi to read, edit, run tests, branch sessions, or steer mid-flight.
                {gitBranch ? (
                  <>
                    {" "}
                    Active branch <code className="pi-md-inline-code">{gitBranch}</code>.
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
                    <button
                      key={idx}
                      type="button"
                      className="pi-starter-card pi-interactive"
                      onClick={() => onSelectStarterPrompt(prompt)}
                    >
                      <span className="pi-starter-idx pi-tabular pi-mono">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="pi-starter-text">{prompt}</span>
                    </button>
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
                    <UserFolio
                      key={item.id}
                      message={item}
                      onInspectImage={setLightboxImage}
                    />
                  );

                case "assistant":
                  return (
                    <AssistantFolio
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
                    <div key={item.id} className="pi-turn-block pi-anim-reveal">
                      <div className="pi-turn-ledger">
                        {item.turnNumber !== undefined ? (
                          <>
                            <span className="pi-turn-id pi-tabular">
                              T{String(item.turnNumber).padStart(2, "0")}
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        ) : null}
                        <span className="pi-tabular">{formatLedgerTime(item.timestamp)}</span>
                        <span className="pi-turn-ledger-line" aria-hidden="true" />
                        <span className="pi-micro-badge" data-tone="live">
                          DIRECT SHELL
                        </span>
                      </div>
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
                  return <CompactionLedger key={item.id} message={item} />;

                case "branchSummary":
                  return <BranchSummaryLedger key={item.id} message={item} />;

                case "custom":
                  return (
                    <CustomFolio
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

      {/* Floating Smart Scroll-Lock "Jump to live" Pill */}
      {showJumpPill ? (
        <div
          className="pi-jump-live-anchor"
          style={{ bottom: `${Math.max(68, bottomInsetPx - 16)}px` }}
        >
          <button
            type="button"
            className="pi-jump-live-pill pi-interactive pi-anim-popover"
            data-streaming={isStreamingActive || hasUnreadBelow ? "true" : "false"}
            onClick={() => scrollToBottom(true)}
          >
            {isStreamingActive || hasUnreadBelow ? (
              <span className="pi-beacon pi-jump-live-beacon" data-pulse="true" aria-hidden="true" />
            ) : null}
            <ArrowDownIcon size={12} />
            <span>{isStreamingActive ? "Jump to live" : "Scroll to latest"}</span>
          </button>
        </div>
      ) : null}

      {/* Anchored Live Turn Telemetry & Extension Widgets Bar */}
      <div className="pi-stage-status-anchor">
        <TurnStatusBar
          liveStatus={liveStatus}
          onClearQueue={onClearQueue}
          onAbort={onAbort}
        />
      </div>

      {/* Built-in Image Attachment Lightbox */}
      {lightboxImage ? (
        <div
          className="pi-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.name ?? "Image preview"}
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="pi-lightbox-frame pi-anim-popover"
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
                <CloseIcon size={14} />
              </button>
            </div>
            <img
              src={`data:${lightboxImage.mimeType};base64,${lightboxImage.data}`}
              alt={lightboxImage.name ?? "Attachment preview"}
              className="pi-lightbox-img"
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
