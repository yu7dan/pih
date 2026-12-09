import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ChevronRight,
  ExternalLink,
  FilePenLine,
  FileText,
  FolderSearch,
  Search,
  Wrench,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import {
  OdometerNumber,
  ProgressRing,
  resolveSpring,
  ShimmerText,
  SPRING_SNAPPY,
  SpringCollapse,
} from "../primitives/index.js";
import { parseAnsiLines } from "./ansi.js";
import { BashCard, renderAnsiSpans } from "./BashCard.js";
import { CopyMorphButton } from "./CopyMorphButton.js";
import { DiffTableView } from "./DiffTableView.js";
import { formatDurationMs, guessLanguageFromPath, splitFilePath } from "./format.js";
import { renderHighlightedTokens } from "./MarkdownProse.js";
import { splitTokensByLine, tokenizeCode } from "./syntax-highlight.js";
import {
  extractCompactArgSummary,
  extractEditDiffData,
  extractLineRangePill,
  extractToolFilePath,
  formatToolVerbLabel,
  getBashDetails,
  getNumberArg,
  getStringArg,
  normalizeToolName,
} from "./tool-helpers.js";
import type { ToolCallCardProps } from "./types.js";

function ToolKindIcon({ name }: { readonly name: string }) {
  switch (name) {
    case "read":
      return <FileText size={13} strokeWidth={1.6} />;
    case "edit":
    case "write":
      return <FilePenLine size={13} strokeWidth={1.6} />;
    case "grep":
      return <Search size={13} strokeWidth={1.6} />;
    case "find":
    case "ls":
      return <FolderSearch size={13} strokeWidth={1.6} />;
    default:
      return <Wrench size={13} strokeWidth={1.6} />;
  }
}

export const ToolCallCard = memo(function ToolCallCard({
  toolCall,
  depth = 0,
  defaultOpen,
  onOpenFile,
  onSteerDiffLine,
}: ToolCallCardProps) {
  const reducedMotion = useReducedMotion();
  const chevronTransition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const baseName = normalizeToolName(toolCall.name);
  const isBash = baseName === "bash";
  const isEditOrWrite = baseName === "edit" || baseName === "write";
  const isRead = baseName === "read";

  const isRunning = toolCall.status === "running";
  const isError = toolCall.status === "error" || Boolean(toolCall.isError);

  const [isOpen, setIsOpen] = useState<boolean>(
    () => defaultOpen ?? (isError || isEditOrWrite),
  );
  const [liveNow, setLiveNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!isRunning) return;
    setLiveNow(Date.now());
    const id = window.setInterval(() => setLiveNow(Date.now()), 120);
    return () => window.clearInterval(id);
  }, [isRunning]);

  const effectiveDurationMs = useMemo(() => {
    if (isRunning) return Math.max(0, liveNow - toolCall.startedAt);
    if (toolCall.durationMs !== undefined) return toolCall.durationMs;
    if (toolCall.endedAt !== undefined) {
      return Math.max(0, toolCall.endedAt - toolCall.startedAt);
    }
    return undefined;
  }, [isRunning, liveNow, toolCall.durationMs, toolCall.endedAt, toolCall.startedAt]);

  const args = toolCall.arguments as Record<string, unknown>;
  const filePath = extractToolFilePath(toolCall);
  const pathParts = useMemo(() => (filePath ? splitFilePath(filePath) : null), [filePath]);
  const lineRangePill = useMemo(
    () => (isRead ? extractLineRangePill(args) : undefined),
    [args, isRead],
  );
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
    return splitTokensByLine(tokenizeCode(bodyText, fileLang));
  }, [bodyText, fileLang, isRead]);

  const genericAnsiLines = useMemo(() => {
    if (isRead || isBash || bodyText.length === 0) return null;
    return parseAnsiLines(bodyText);
  }, [bodyText, isBash, isRead]);

  const getCopyText = useCallback(
    () => bodyText || JSON.stringify(toolCall.arguments, null, 2),
    [bodyText, toolCall.arguments],
  );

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

  const compactSummary = !filePath
    ? getStringArg(args, "pattern", "query", "glob", "url") ?? extractCompactArgSummary(args)
    : undefined;
  const readStartLine = getNumberArg(args, "offset", "startLine", "start_line") ?? 1;

  return (
    <div className="pi-tool-wrapper" data-depth={depth}>
      <div
        className="pi-tool-card"
        data-status={isRunning ? "running" : isError ? "error" : "done"}
        data-tool={baseName}
      >
        <div className="pi-tool-header-row">
          <button
            type="button"
            className="pi-tool-header"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
          >
            <span className="pi-tool-status-slot" aria-hidden="true">
              {isRunning ? (
                <ProgressRing progress={0} indeterminate size={13} strokeWidth={1.75} />
              ) : isError ? (
                <AlertCircle size={13} strokeWidth={1.75} className="pi-tool-icon-error" />
              ) : (
                <ToolKindIcon name={baseName} />
              )}
            </span>

            <ShimmerText active={isRunning} className="pi-tool-verb">
              {formatToolVerbLabel(toolCall.name)}
            </ShimmerText>

            <span className="pi-tool-target" title={filePath ?? compactSummary ?? toolCall.name}>
              {pathParts ? (
                <>
                  {pathParts.dir ? <span className="pi-tool-path-dir">{pathParts.dir}</span> : null}
                  <span className="pi-tool-path-base">{pathParts.base}</span>
                </>
              ) : compactSummary ? (
                <span className="pi-tool-arg-text">{compactSummary}</span>
              ) : (
                <span className="pi-tool-path-dir">no arguments</span>
              )}
            </span>

            <span className="pi-tool-right pi-tabular">
              {lineRangePill ? <span className="pi-tool-meta">{lineRangePill}</span> : null}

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

              {isError ? <span className="pi-tool-error-tag">error</span> : null}

              {effectiveDurationMs !== undefined ? (
                <OdometerNumber
                  value={formatDurationMs(effectiveDurationMs)}
                  className="pi-tool-duration"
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

          {filePath && onOpenFile ? (
            <button
              type="button"
              className="pi-tool-open-btn pi-interactive"
              onClick={() => onOpenFile(filePath, diffData?.hunks[0]?.newStart ?? readStartLine)}
              title={`Open ${filePath}`}
              aria-label={`Open ${filePath}`}
            >
              <ExternalLink size={12} strokeWidth={1.6} />
            </button>
          ) : null}
        </div>

        <SpringCollapse open={isOpen}>
          <div className="pi-tool-body">
            {toolCall.argumentsError ? (
              <div className="pi-tool-error-banner">
                Malformed tool arguments: {toolCall.argumentsError}
              </div>
            ) : null}

            {isEditOrWrite && diffData && diffData.hunks.length > 0 ? (
              <div className="pi-diff-wrap">
                <div className="pi-tool-subbar">
                  <button
                    type="button"
                    className="pi-tool-subbar-file pi-mono"
                    onClick={() =>
                      filePath && onOpenFile?.(filePath, diffData.hunks[0]?.newStart)
                    }
                    disabled={!filePath || !onOpenFile}
                  >
                    {filePath ?? "diff"}
                  </button>
                  <div className="pi-tool-subbar-actions">
                    <CopyMorphButton getText={getCopyText} ariaLabel="Copy diff output" />
                  </div>
                </div>
                <DiffTableView
                  hunks={diffData.hunks}
                  language={fileLang}
                  filePath={filePath}
                  onSteerDiffLine={onSteerDiffLine}
                />
                {isError && bodyText ? (
                  <pre className="pi-tool-error-detail">{bodyText}</pre>
                ) : null}
              </div>
            ) : isRead && readTokenLines ? (
              <div className="pi-read-wrap">
                <div className="pi-tool-subbar">
                  <span className="pi-tool-subbar-label pi-mono pi-tabular">
                    {fileLang !== "text" ? fileLang : "text"}
                    {lineRangePill ? ` · ${lineRangePill}` : ` · ${readTokenLines.length} lines`}
                  </span>
                  <div className="pi-tool-subbar-actions">
                    <CopyMorphButton getText={getCopyText} ariaLabel="Copy file content" />
                  </div>
                </div>
                <pre className="pi-read-pre scrollbar-sleek">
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
                        ··· {readTokenLines.length - 180} more lines omitted ···
                      </span>
                    ) : null}
                  </code>
                </pre>
              </div>
            ) : (
              <div className="pi-generic-tool-body">
                {Object.keys(args).length > 0 ? (
                  <div className="pi-generic-args">
                    <span className="pi-label-caps">Arguments</span>
                    <pre className="pi-generic-args-pre scrollbar-sleek">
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
                      <CopyMorphButton getText={getCopyText} ariaLabel="Copy tool result" />
                    </div>
                    <pre
                      className="pi-generic-result-pre scrollbar-sleek"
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

            {toolCall.resultImages && toolCall.resultImages.length > 0 ? (
              <div className="pi-tool-images">
                {toolCall.resultImages.map((img, idx) => (
                  <figure key={idx} className="pi-tool-image-figure">
                    <img
                      src={`data:${img.mimeType};base64,${img.data}`}
                      alt={img.name ?? `Tool output image ${idx + 1}`}
                      className="pi-tool-image"
                    />
                    {img.name ? (
                      <figcaption className="pi-tool-image-cap">{img.name}</figcaption>
                    ) : null}
                  </figure>
                ))}
              </div>
            ) : null}
          </div>
        </SpringCollapse>
      </div>

      {toolCall.nestedCalls && toolCall.nestedCalls.length > 0 ? (
        <div
          className="pi-nested-tools"
          aria-label={`Nested tool calls inside ${toolCall.name}`}
        >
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
