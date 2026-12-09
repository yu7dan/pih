import { memo, useState } from "react";
import { ChevronRight, GitBranch, Layers } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import {
  resolveSpring,
  SPRING_SNAPPY,
  SpringCollapse,
} from "../primitives/index.js";
import { formatLedgerTime, formatTokenCount } from "./format.js";
import { MarkdownProse } from "./MarkdownProse.js";
import type {
  StageBranchSummaryMessage,
  StageCompactionMessage,
  StageCustomMessage,
} from "./types.js";

export const CompactionDivider = memo(function CompactionDivider({
  message,
}: {
  readonly message: StageCompactionMessage;
}) {
  const reducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);

  const tokenSummary =
    message.estimatedTokensAfter !== undefined
      ? `${formatTokenCount(message.tokensBefore)} → ${formatTokenCount(message.estimatedTokensAfter)} tokens`
      : `${formatTokenCount(message.tokensBefore)} tokens`;

  return (
    <div className="pi-divider-block" data-kind="compaction">
      <button
        type="button"
        className="pi-divider-trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
      >
        <span className="pi-divider-rule" aria-hidden="true" />
        <span className="pi-divider-label pi-tabular">
          <Layers size={11} strokeWidth={1.6} />
          <span>Context compacted · {tokenSummary}</span>
          <motion.span
            className="pi-divider-chevron"
            animate={{ rotate: open ? 90 : 0 }}
            transition={resolveSpring(SPRING_SNAPPY, reducedMotion)}
            aria-hidden="true"
          >
            <ChevronRight size={11} strokeWidth={1.6} />
          </motion.span>
        </span>
        <span className="pi-divider-rule" aria-hidden="true" />
      </button>

      <SpringCollapse open={open}>
        <div className="pi-divider-summary">
          <div className="pi-divider-summary-head">
            <span className="pi-label-caps">Compaction Summary</span>
            <span className="pi-tabular pi-mono">{formatLedgerTime(message.timestamp)}</span>
          </div>
          <MarkdownProse content={message.summary} />
          {message.modifiedFiles?.length || message.readFiles?.length ? (
            <div className="pi-divider-files pi-mono">
              {message.modifiedFiles && message.modifiedFiles.length > 0 ? (
                <span>Modified: {message.modifiedFiles.join(", ")}</span>
              ) : null}
              {message.readFiles && message.readFiles.length > 0 ? (
                <span>Read: {message.readFiles.join(", ")}</span>
              ) : null}
            </div>
          ) : null}
        </div>
      </SpringCollapse>
    </div>
  );
});

export const BranchSummaryDivider = memo(function BranchSummaryDivider({
  message,
}: {
  readonly message: StageBranchSummaryMessage;
}) {
  const reducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);

  return (
    <div className="pi-divider-block" data-kind="branch">
      <button
        type="button"
        className="pi-divider-trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
      >
        <span className="pi-divider-rule" aria-hidden="true" />
        <span className="pi-divider-label pi-tabular">
          <GitBranch size={11} strokeWidth={1.6} />
          <span>
            Branch summary
            {message.fromId ? ` · from ${message.fromId.slice(0, 8)}` : ""}
          </span>
          <motion.span
            className="pi-divider-chevron"
            animate={{ rotate: open ? 90 : 0 }}
            transition={resolveSpring(SPRING_SNAPPY, reducedMotion)}
            aria-hidden="true"
          >
            <ChevronRight size={11} strokeWidth={1.6} />
          </motion.span>
        </span>
        <span className="pi-divider-rule" aria-hidden="true" />
      </button>

      <SpringCollapse open={open}>
        <div className="pi-divider-summary">
          <div className="pi-divider-summary-head">
            <span className="pi-label-caps">Branch Context</span>
            <span className="pi-tabular pi-mono">{formatLedgerTime(message.timestamp)}</span>
          </div>
          <MarkdownProse content={message.summary} />
        </div>
      </SpringCollapse>
    </div>
  );
});

export const CustomMessageView = memo(function CustomMessageView({
  message,
  onOpenExternal,
}: {
  readonly message: StageCustomMessage;
  readonly onOpenExternal?: (url: string) => void;
}) {
  if (message.display === false) return null;

  return (
    <div className="pi-custom-message">
      <div className="pi-custom-message-header">
        <span className="pi-label-caps">{message.customType}</span>
        <span className="pi-tabular pi-mono">{formatLedgerTime(message.timestamp)}</span>
      </div>
      {message.text ? (
        <MarkdownProse content={message.text} onOpenExternal={onOpenExternal} />
      ) : null}
    </div>
  );
});
