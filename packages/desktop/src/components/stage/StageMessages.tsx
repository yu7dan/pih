import { memo, useCallback, useMemo } from "react";
import { FileDiff, GitBranch, GitFork } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import {
  resolveSpring,
  SPRING_SMOOTH,
  TACTILE_TAP,
} from "../primitives/index.js";
import {
  didTurnTouchFiles,
  groupAssistantBlocks,
  shouldCollapseAsActivityGroup,
} from "./activity-trace.js";
import { ActivityTraceGroup } from "./ActivityTraceGroup.js";
import { CopyMorphButton } from "./CopyMorphButton.js";
import {
  formatBytes,
  formatCostUsd,
  formatDurationMs,
  formatLedgerTime,
  formatTokenCount,
} from "./format.js";
import { MarkdownProse } from "./MarkdownProse.js";
import { ThinkingBlock } from "./ThinkingBlock.js";
import { ToolCallCard } from "./ToolCallCard.js";
import type {
  StageAssistantBlock,
  StageAssistantMessage,
  StageImageAttachment,
  StageUserMessage,
} from "./types.js";

export {
  BranchSummaryDivider,
  CompactionDivider,
  CustomMessageView,
} from "./StageDividers.js";

function collectAssistantPlainText(message: StageAssistantMessage): string {
  return message.blocks
    .filter((b): b is Extract<StageAssistantBlock, { type: "text" }> => b.type === "text")
    .map((b) => b.text)
    .join("\n\n")
    .trim();
}

export interface UserMessageViewProps {
  readonly message: StageUserMessage;
  readonly onInspectImage: (img: StageImageAttachment) => void;
}

export const UserMessageView = memo(function UserMessageView({
  message,
  onInspectImage,
}: UserMessageViewProps) {
  const reducedMotion = useReducedMotion();
  const mode = message.deliveryMode ?? "prompt";

  return (
    <motion.div
      className="pi-user-turn"
      initial={reducedMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={resolveSpring(SPRING_SMOOTH, reducedMotion)}
    >
      <div className="pi-user-bubble" data-delivery={mode}>
        {mode !== "prompt" || message.branchLabel ? (
          <div className="pi-user-meta-row">
            {mode === "steer" ? <span className="pi-user-tag">Steered</span> : null}
            {mode === "follow_up" ? <span className="pi-user-tag">Follow-up</span> : null}
            {message.branchLabel ? (
              <span className="pi-user-branch-tag">
                <GitBranch size={10} strokeWidth={1.6} />
                {message.branchLabel}
              </span>
            ) : null}
          </div>
        ) : null}

        {message.text ? <p className="pi-user-text">{message.text}</p> : null}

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

      <span className="pi-user-timestamp pi-tabular" aria-label="Message time">
        {formatLedgerTime(message.timestamp)}
      </span>
    </motion.div>
  );
});

export interface AssistantMessageViewProps {
  readonly message: StageAssistantMessage;
  readonly onOpenExternal?: (url: string) => void;
  readonly onOpenFile?: (filePath: string, line?: number) => void;
  readonly onSteerDiffLine?: (filePath: string, lineNumber: number, lineText: string) => void;
  readonly onForkFromEntry?: (entryId: string) => void;
  readonly onInspectTurnDiff?: (turnNumber: number) => void;
}

export const AssistantMessageView = memo(function AssistantMessageView({
  message,
  onOpenExternal,
  onOpenFile,
  onSteerDiffLine,
  onForkFromEntry,
  onInspectTurnDiff,
}: AssistantMessageViewProps) {
  const reducedMotion = useReducedMotion();
  const segments = useMemo(() => groupAssistantBlocks(message.blocks), [message.blocks]);
  const touchedFiles = useMemo(() => didTurnTouchFiles(message.blocks), [message.blocks]);
  const plainText = useMemo(() => collectAssistantPlainText(message), [message]);
  const getPlainText = useCallback(() => plainText, [plainText]);

  const isSettled = !message.isStreaming;
  const canInspectDiff =
    Boolean(onInspectTurnDiff) && message.turnNumber !== undefined && touchedFiles;
  const canFork = Boolean(onForkFromEntry) && Boolean(message.entryId);
  const canCopy = plainText.length > 0;
  const hasFooter =
    isSettled &&
    (canInspectDiff ||
      canFork ||
      canCopy ||
      message.elapsedMs !== undefined ||
      message.usage !== undefined ||
      message.model !== undefined);

  return (
    <motion.div
      className="pi-assistant-turn"
      data-streaming={message.isStreaming ? "true" : "false"}
      initial={reducedMotion ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={resolveSpring(SPRING_SMOOTH, reducedMotion)}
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
          if (shouldCollapseAsActivityGroup(seg.tools)) {
            return (
              <ActivityTraceGroup
                key={seg.key}
                tools={seg.tools}
                onOpenFile={onOpenFile}
                onSteerDiffLine={onSteerDiffLine}
              />
            );
          }

          return (
            <div key={seg.key} className="pi-tool-standalone">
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

      {message.stopReason === "error" || message.errorMessage ? (
        <div className="pi-stage-notice" data-tone="error" role="alert">
          <span className="pi-stage-notice-label">Error</span>
          <span>{message.errorMessage ?? "Assistant run failed."}</span>
        </div>
      ) : message.stopReason === "aborted" ? (
        <div className="pi-stage-notice" data-tone="muted">
          <span className="pi-stage-notice-label">Stopped</span>
          <span>Generation stopped before completion.</span>
        </div>
      ) : null}

      {hasFooter ? (
        <footer className="pi-turn-footer">
          <div className="pi-turn-footer-stats pi-tabular">
            {message.model ? <span className="pi-turn-footer-model">{message.model}</span> : null}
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
            {canCopy ? (
              <CopyMorphButton
                getText={getPlainText}
                idleLabel="Copy"
                copiedLabel="Copied"
                ariaLabel="Copy assistant response"
              />
            ) : null}
            {canFork ? (
              <motion.button
                type="button"
                className="pi-turn-action-btn"
                whileTap={reducedMotion ? undefined : TACTILE_TAP}
                onClick={() => onForkFromEntry?.(message.entryId!)}
                title="Fork conversation from here"
              >
                <GitFork size={12} strokeWidth={1.6} />
                <span>Fork</span>
              </motion.button>
            ) : null}
            {canInspectDiff ? (
              <motion.button
                type="button"
                className="pi-turn-action-btn"
                whileTap={reducedMotion ? undefined : TACTILE_TAP}
                onClick={() => onInspectTurnDiff?.(message.turnNumber!)}
                title="Inspect changes from this turn"
              >
                <FileDiff size={12} strokeWidth={1.6} />
                <span>Inspect changes</span>
              </motion.button>
            ) : null}
          </div>
        </footer>
      ) : null}
    </motion.div>
  );
});
