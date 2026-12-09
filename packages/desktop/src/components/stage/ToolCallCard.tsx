import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DiffHunk } from "@pi-desktop/shared";
import { parseAnsiLines } from "./ansi.js";
import { BashCard, renderAnsiSpans } from "./BashCard.js";
import {
  computeLineDiff,
  formatDurationMs,
  guessLanguageFromPath,
  splitFilePath,
} from "./format.js";
import { CheckIcon, ChevronRightIcon, CopyIcon } from "./icons.js";
import { renderHighlightedTokens } from "./MarkdownProse.js";
import { splitTokensByLine, tokenizeCode } from "./syntax-highlight.js";
import type { StageToolCall, ToolCallCardProps } from "./types.js";

function getStringArg(args: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const val = args[key];
    if (typeof val === "string" && val.length > 0) return val;
  }
  return undefined;
}

function getNumberArg(args: Record<string, unknown>, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const val = args[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
  }
  return undefined;
}

function extractLineRangePill(args: Record<string, unknown>): string | undefined {
  const offset = getNumberArg(args, "offset", "startLine", "start_line");
  const limit = getNumberArg(args, "limit");
  const endLine = getNumberArg(args, "endLine", "end_line");

  if (offset !== undefined && endLine !== undefined) {
    return `L${offset}–L${endLine}`;
  }
  if (offset !== undefined && limit !== undefined) {
    return `L${offset}–L${offset + Math.max(0, limit - 1)}`;
  }
  if (offset !== undefined) {
    return `L${offset}+`;
  }
  if (limit !== undefined) {
    return `L1–L${limit}`;
  }
  return undefined;
}

function extractCompactArgSummary(args: Record<string, unknown>): string {
  const keys = Object.keys(args);
  if (keys.length === 0) return "";
  const parts: string[] = [];
  for (const key of keys.slice(0, 3)) {
    const val = args[key];
    if (val === undefined || val === null) continue;
    let formatted: string;
    if (typeof val === "string") {
      const compact = val.replace(/\s+/g, " ").trim();
      formatted = compact.length > 42 ? `"${compact.slice(0, 39)}…"` : `"${compact}"`;
    } else if (typeof val === "number" || typeof val === "boolean") {
      formatted = String(val);
    } else if (Array.isArray(val)) {
      formatted = `[${val.length}]`;
    } else {
      formatted = "{…}";
    }
    parts.push(`${key}=${formatted}`);
  }
  if (keys.length > 3) parts.push(`+${keys.length - 3}`);
  return parts.join(" · ");
}

function extractEditDiffData(toolCall: StageToolCall): {
  hunks: DiffHunk[];
  additions: number;
  deletions: number;
} | null {
  if (toolCall.diff && toolCall.diff.hunks.length > 0) {
    return {
      hunks: toolCall.diff.hunks,
      additions: toolCall.diff.additions,
      deletions: toolCall.diff.deletions,
    };
  }

  const args = toolCall.arguments as Record<string, unknown>;
  const nameLower = toolCall.name.toLowerCase();

  // Single edit: oldText / newText (or old_text / new_text / Target / Replacement)
  const oldText = getStringArg(args, "oldText", "old_text", "oldString", "Target");
  const newText =
    typeof args.newText === "string"
      ? args.newText
      : typeof args.new_text === "string"
        ? args.new_text
        : typeof args.newString === "string"
          ? args.newString
          : typeof args.Replacement === "string"
            ? args.Replacement
            : undefined;

  if (oldText !== undefined && newText !== undefined) {
    return computeLineDiff(oldText, newText);
  }

  // Batched Pi `edit` arguments: `edits: Array<{ oldText, newText }>`
  if (Array.isArray(args.edits) && args.edits.length > 0) {
    const hunks: DiffHunk[] = [];
    let additions = 0;
    let deletions = 0;
    for (const rawEdit of args.edits) {
      if (!rawEdit || typeof rawEdit !== "object") continue;
      const rec = rawEdit as Record<string, unknown>;
      const o = typeof rec.oldText === "string" ? rec.oldText : typeof rec.Target === "string" ? rec.Target : "";
      const n =
        typeof rec.newText === "string"
          ? rec.newText
          : typeof rec.Replacement === "string"
            ? rec.Replacement
            : "";
      if (o.length === 0 && n.length === 0) continue;
      const diff = computeLineDiff(o, n);
      hunks.push(...diff.hunks);
      additions += diff.additions;
      deletions += diff.deletions;
    }
    if (hunks.length > 0) {
      return { hunks, additions, deletions };
    }
  }

  // `write` tool: full file creation/overwrite preview
  if (nameLower === "write" || nameLower.endsWith("_write")) {
    const content = typeof args.content === "string" ? args.content : typeof args.Content === "string" ? args.Content : undefined;
    if (content !== undefined) {
      return computeLineDiff("", content);
    }
  }

  return null;
}

function getBashDetails(toolCall: StageToolCall): {
  command: string;
  exitCode?: number;
  cancelled?: boolean;
  truncated?: boolean;
  fullOutputPath?: string;
} {
  const args = toolCall.arguments as Record<string, unknown>;
  const command = getStringArg(args, "command", "cmd", "CommandLine") ?? "";
  const details =
    toolCall.details && typeof toolCall.details === "object"
      ? (toolCall.details as Record<string, unknown>)
      : undefined;

  let exitCode =
    details && typeof details.exitCode === "number" ? details.exitCode : undefined;
  if (exitCode === undefined && toolCall.status === "done") {
    exitCode = toolCall.isError ? 1 : 0;
  } else if (exitCode === undefined && toolCall.status === "error") {
    exitCode = 1;
  }

  return {
    command,
    exitCode,
    cancelled: details && typeof details.cancelled === "boolean" ? details.cancelled : undefined,
    truncated: details && typeof details.truncated === "boolean" ? details.truncated : undefined,
    fullOutputPath:
      details && typeof details.fullOutputPath === "string"
        ? details.fullOutputPath
        : undefined,
  };
}

function toolVerbTone(
  normalizedName: string,
): "neutral" | "accent" | "live" | "thinking" | "queue" {
  switch (normalizedName) {
    case "read":
      return "neutral";
    case "edit":
    case "write":
      return "accent";
    case "bash":
      return "live";
    case "grep":
    case "find":
    case "ls":
      return "thinking";
    default:
      return "queue";
  }
}

function formatVerbLabel(name: string): string {
  const clean = name.replace(/^pi_/, "");
  return clean.toUpperCase();
}

export const ToolCallCard = memo(function ToolCallCard({
  toolCall,
  depth = 0,
  defaultOpen,
  onOpenFile,
  onSteerDiffLine,
}: ToolCallCardProps) {
  const baseName = toolCall.name.replace(/^pi_/, "").toLowerCase();
  const isBash = baseName === "bash";
  const isEditOrWrite = baseName === "edit" || baseName === "write";
  const isRead = baseName === "read";

  const isRunning = toolCall.status === "running";
  const isError = toolCall.status === "error" || Boolean(toolCall.isError);

  const [isOpen, setIsOpen] = useState<boolean>(
    () => defaultOpen ?? (isError || isEditOrWrite || (isRunning && !isRead)),
  );
  const [copiedBody, setCopiedBody] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const [liveNow, setLiveNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!isRunning) return;
    setLiveNow(Date.now());
    const id = window.setInterval(() => setLiveNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [isRunning]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const effectiveDurationMs = useMemo(() => {
    if (isRunning) {
      return Math.max(0, liveNow - toolCall.startedAt);
    }
    if (toolCall.durationMs !== undefined) return toolCall.durationMs;
    if (toolCall.endedAt !== undefined) {
      return Math.max(0, toolCall.endedAt - toolCall.startedAt);
    }
    return undefined;
  }, [isRunning, liveNow, toolCall.durationMs, toolCall.endedAt, toolCall.startedAt]);

  const args = toolCall.arguments as Record<string, unknown>;
  const filePath = getStringArg(args, "path", "filePath", "file_path", "Path");
  const pathParts = useMemo(() => (filePath ? splitFilePath(filePath) : null), [filePath]);
  const lineRangePill = useMemo(() => (isRead ? extractLineRangePill(args) : undefined), [args, isRead]);
  const diffData = useMemo(
    () => (isEditOrWrite ? extractEditDiffData(toolCall) : null),
    [isEditOrWrite, toolCall],
  );
  const fileLang = useMemo(() => guessLanguageFromPath(filePath), [filePath]);

  const bodyText = isRunning
    ? toolCall.partialText ?? toolCall.resultText ?? ""
    : toolCall.resultText ?? toolCall.partialText ?? "";

  const readTokenLines = useMemo(() => {
    if (!isRead || bodyText.length === 0) return null;
    const tokens = tokenizeCode(bodyText, fileLang);
    return splitTokensByLine(tokens);
  }, [bodyText, fileLang, isRead]);

  const genericAnsiLines = useMemo(() => {
    if (isRead || isBash || bodyText.length === 0) return null;
    return parseAnsiLines(bodyText);
  }, [bodyText, isBash, isRead]);

  const handleCopyBody = useCallback(() => {
    const textToCopy = bodyText || JSON.stringify(toolCall.arguments, null, 2);
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(textToCopy).catch(() => {});
    }
    setCopiedBody(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedBody(false);
      copyTimerRef.current = null;
    }, 1600);
  }, [bodyText, toolCall.arguments]);

  // Delegate `bash` tool calls directly to the dedicated BashCard
  if (isBash) {
    const bashInfo = getBashDetails(toolCall);
    return (
      <div className="pi-tool-wrapper" data-depth={depth}>
        <BashCard
          command={bashInfo.command}
          output={bodyText}
          exitCode={bashInfo.exitCode}
          cancelled={bashInfo.cancelled}
          truncated={bashInfo.truncated}
          fullOutputPath={bashInfo.fullOutputPath}
          isRunning={isRunning}
          startedAt={toolCall.startedAt}
          endedAt={toolCall.endedAt}
          durationMs={toolCall.durationMs}
          embedded
          defaultOpen={defaultOpen}
        />
        {toolCall.nestedCalls && toolCall.nestedCalls.length > 0 ? (
          <div className="pi-nested-tools">
            {toolCall.nestedCalls.map((child) => (
              <ToolCallCard
                key={child.id}
                toolCall={child}
                depth={depth + 1}
                onOpenFile={onOpenFile}
                onSteerDiffLine={onSteerDiffLine}
              />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  const compactSummary =
    !filePath
      ? getStringArg(args, "pattern", "query", "glob", "url") ?? extractCompactArgSummary(args)
      : undefined;

  const readStartLine = getNumberArg(args, "offset", "startLine", "start_line") ?? 1;
  const verbTone = toolVerbTone(baseName);

  return (
    <div className="pi-tool-wrapper" data-depth={depth}>
      <div
        className="pi-tool-card"
        data-status={isRunning ? "running" : isError ? "error" : "done"}
        data-tool={baseName}
      >
        <button
          type="button"
          className="pi-tool-header pi-interactive"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
        >
          <span className="pi-tool-status-slot" aria-hidden="true">
            {isRunning ? (
              <span className="pi-beacon pi-tool-beacon-running" data-pulse="true" />
            ) : isError ? (
              <span className="pi-status-glyph" data-tone="del">✕</span>
            ) : (
              <span className="pi-status-glyph" data-tone="live">✓</span>
            )}
          </span>

          <span className="pi-micro-badge" data-tone={verbTone}>
            {formatVerbLabel(toolCall.name)}
          </span>

          <span className="pi-tool-target" title={filePath ?? compactSummary ?? toolCall.name}>
            {pathParts ? (
              <>
                {pathParts.dir ? <span className="pi-tool-path-dir">{pathParts.dir}</span> : null}
                <span className="pi-tool-path-base">{pathParts.base}</span>
              </>
            ) : compactSummary ? (
              <span className="pi-tool-arg-pill">{compactSummary}</span>
            ) : (
              <span className="pi-tool-path-dir">no arguments</span>
            )}
          </span>

          <span className="pi-tool-right pi-tabular">
            {lineRangePill ? <span className="pi-tool-meta-pill">{lineRangePill}</span> : null}

            {diffData ? (
              <span className="pi-tool-diff-stats">
                {diffData.additions > 0 ? (
                  <span className="pi-stat-add">+{diffData.additions}</span>
                ) : null}
                {diffData.deletions > 0 ? (
                  <span className="pi-stat-del">−{diffData.deletions}</span>
                ) : null}
              </span>
            ) : null}

            {isRunning ? (
              <span className="pi-tool-running-label">running</span>
            ) : isError ? (
              <span className="pi-tool-error-label">error</span>
            ) : null}

            {effectiveDurationMs !== undefined ? (
              <span className="pi-tool-duration">{formatDurationMs(effectiveDurationMs)}</span>
            ) : null}

            <ChevronRightIcon size={12} className="pi-chevron" />
          </span>
        </button>

        {isRunning ? <div className="pi-tool-track pi-tool-track-brass" aria-hidden="true" /> : null}

        <div className="pi-collapsible" data-open={isOpen ? "true" : "false"}>
          <div className="pi-collapsible-inner">
            <div className="pi-tool-body">
              {toolCall.argumentsError ? (
                <div className="pi-tool-error-banner">
                  Malformed tool arguments: {toolCall.argumentsError}
                </div>
              ) : null}

              {/* EDIT / WRITE: Crisp Unified Diff View */}
              {isEditOrWrite && diffData && diffData.hunks.length > 0 ? (
                <div className="pi-diff-wrap">
                  <div className="pi-tool-subbar">
                    <span className="pi-tool-subbar-label pi-mono">
                      {filePath ?? "diff"}
                    </span>
                    <div className="pi-tool-subbar-actions">
                      {filePath && onOpenFile ? (
                        <button
                          type="button"
                          className="pi-tool-subbar-btn pi-interactive"
                          onClick={() => onOpenFile(filePath, diffData.hunks[0]?.newStart)}
                        >
                          Open file
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="pi-tool-subbar-btn pi-interactive"
                        onClick={handleCopyBody}
                      >
                        {copiedBody ? <CheckIcon size={11} /> : <CopyIcon size={11} />}
                        <span>{copiedBody ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  </div>
                  <div className="pi-diff-scroll">
                    <table className="pi-diff-table">
                      <tbody>
                        {diffData.hunks.map((hunk, hunkIdx) => (
                          <HunkRows
                            key={hunkIdx}
                            hunk={hunk}
                            language={fileLang}
                            filePath={filePath}
                            onSteerDiffLine={onSteerDiffLine}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {isError && bodyText ? (
                    <pre className="pi-tool-error-detail">{bodyText}</pre>
                  ) : null}
                </div>
              ) : isRead && readTokenLines ? (
                /* READ: Syntax-highlighted file preview with tabular line numbers */
                <div className="pi-read-wrap">
                  <div className="pi-tool-subbar">
                    <span className="pi-tool-subbar-label pi-mono pi-tabular">
                      {fileLang !== "text" ? fileLang : "text"}
                      {lineRangePill ? ` · ${lineRangePill}` : ` · ${readTokenLines.length} lines`}
                    </span>
                    <div className="pi-tool-subbar-actions">
                      {filePath && onOpenFile ? (
                        <button
                          type="button"
                          className="pi-tool-subbar-btn pi-interactive"
                          onClick={() => onOpenFile(filePath, readStartLine)}
                        >
                          Open file
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="pi-tool-subbar-btn pi-interactive"
                        onClick={handleCopyBody}
                      >
                        {copiedBody ? <CheckIcon size={11} /> : <CopyIcon size={11} />}
                        <span>{copiedBody ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  </div>
                  <pre className="pi-read-pre">
                    <code>
                      {readTokenLines.slice(0, 180).map((tokens, idx) => (
                        <span key={idx} className="pi-read-line">
                          <span className="pi-read-ln pi-tabular" aria-hidden="true">
                            {readStartLine + idx}
                          </span>
                          <span className="pi-read-code">
                            {tokens.length > 0 ? renderHighlightedTokens(tokens) : "\u200B"}
                          </span>
                        </span>
                      ))}
                      {readTokenLines.length > 180 ? (
                        <span className="pi-read-truncated pi-tabular">
                          ··· {readTokenLines.length - 180} more lines omitted from preview ···
                        </span>
                      ) : null}
                    </code>
                  </pre>
                </div>
              ) : (
                /* GREP / FIND / CUSTOM / MCP: Structured arguments + result */
                <div className="pi-generic-tool-body">
                  {Object.keys(args).length > 0 ? (
                    <div className="pi-generic-args">
                      <span className="pi-label-caps">Arguments</span>
                      <pre className="pi-generic-args-pre">
                        <code>
                          {renderHighlightedTokens(
                            tokenizeCode(JSON.stringify(args, null, 2), "json"),
                          )}
                        </code>
                      </pre>
                    </div>
                  ) : null}

                  {genericAnsiLines && genericAnsiLines.length > 0 ? (
                    <div className="pi-generic-result">
                      <div className="pi-tool-subbar">
                        <span className="pi-label-caps">
                          {isError ? "Error Output" : "Result"}
                        </span>
                        <button
                          type="button"
                          className="pi-tool-subbar-btn pi-interactive"
                          onClick={handleCopyBody}
                        >
                          {copiedBody ? <CheckIcon size={11} /> : <CopyIcon size={11} />}
                          <span>{copiedBody ? "Copied" : "Copy"}</span>
                        </button>
                      </div>
                      <pre
                        className="pi-generic-result-pre"
                        data-error={isError ? "true" : "false"}
                      >
                        <code>
                          {genericAnsiLines.slice(0, 140).map((spans, idx) => (
                            <span key={idx} className="pi-bash-line">
                              {renderAnsiSpans(spans)}
                            </span>
                          ))}
                          {genericAnsiLines.length > 140 ? (
                            <span className="pi-read-truncated pi-tabular">
                              ··· {genericAnsiLines.length - 140} more lines ···
                            </span>
                          ) : null}
                        </code>
                      </pre>
                    </div>
                  ) : isRunning ? (
                    <div className="pi-bash-empty">Executing {toolCall.name}…</div>
                  ) : null}
                </div>
              )}

              {/* Image results (e.g. screenshot/read image tools) */}
              {toolCall.resultImages && toolCall.resultImages.length > 0 ? (
                <div className="pi-tool-images">
                  {toolCall.resultImages.map((img, idx) => (
                    <figure key={idx} className="pi-tool-image-figure">
                      <img
                        src={`data:${img.mimeType};base64,${img.data}`}
                        alt={img.name ?? `Tool output image ${idx + 1}`}
                        className="pi-tool-image"
                      />
                      {img.name ? <figcaption className="pi-tool-image-cap">{img.name}</figcaption> : null}
                    </figure>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Pi 1.7.0 Nested Sub-Tool Calls (`parentToolCallId`) */}
      {toolCall.nestedCalls && toolCall.nestedCalls.length > 0 ? (
        <div className="pi-nested-tools" aria-label={`Nested tool calls inside ${toolCall.name}`}>
          {toolCall.nestedCalls.map((child) => (
            <ToolCallCard
              key={child.id}
              toolCall={child}
              depth={depth + 1}
              onOpenFile={onOpenFile}
              onSteerDiffLine={onSteerDiffLine}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
});

interface HunkRowsProps {
  hunk: DiffHunk;
  language: string;
  filePath?: string;
  onSteerDiffLine?: (filePath: string, lineNumber: number, lineText: string) => void;
}

const HunkRows = memo(function HunkRows({
  hunk,
  language,
  filePath,
  onSteerDiffLine,
}: HunkRowsProps) {
  return (
    <>
      <tr className="pi-diff-hunk">
        <td colSpan={4} className="pi-tabular">
          {hunk.header}
          {hunk.sectionHeader ? ` ${hunk.sectionHeader}` : ""}
        </td>
      </tr>
      {hunk.lines.map((line, lineIdx) => {
        const sign = line.kind === "add" ? "+" : line.kind === "delete" ? "−" : "";
        const targetLineNo = line.newLineNumber ?? line.oldLineNumber ?? 1;
        const tokens = tokenizeCode(line.content, language);

        return (
          <tr key={lineIdx} className="pi-diff-row" data-kind={line.kind}>
            <td className="pi-diff-ln pi-tabular">{line.oldLineNumber ?? ""}</td>
            <td className="pi-diff-ln pi-tabular">{line.newLineNumber ?? ""}</td>
            <td className="pi-diff-sign">{sign}</td>
            <td className="pi-diff-code">
              <span className="pi-diff-code-text">
                {tokens.length > 0 ? renderHighlightedTokens(tokens) : "\u200B"}
              </span>
              {filePath && onSteerDiffLine && line.kind !== "no_newline" ? (
                <button
                  type="button"
                  className="pi-diff-steer-btn pi-interactive"
                  onClick={() => onSteerDiffLine(filePath, targetLineNo, line.content)}
                >
                  Steer
                </button>
              ) : null}
            </td>
          </tr>
        );
      })}
    </>
  );
});
