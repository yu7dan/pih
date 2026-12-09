import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon, CopyIcon, ExternalLinkIcon } from "./icons.js";
import {
  parseMarkdown,
  type MarkdownBlock,
  type MarkdownInline,
  type MarkdownListItem,
} from "./markdown-parser.js";
import { splitTokensByLine, tokenizeCode, type SyntaxToken } from "./syntax-highlight.js";
import type { MarkdownProseProps } from "./types.js";

function tokenClassName(type: SyntaxToken["type"]): string | undefined {
  switch (type) {
    case "keyword":
      return "pi-tok-kw";
    case "string":
      return "pi-tok-str";
    case "number":
      return "pi-tok-num";
    case "func":
      return "pi-tok-fn";
    case "type":
      return "pi-tok-type";
    case "comment":
      return "pi-tok-cmt";
    case "operator":
      return "pi-tok-op";
    case "diff-add":
      return "pi-tok-diff-add";
    case "diff-del":
      return "pi-tok-diff-del";
    case "diff-hunk":
      return "pi-tok-diff-hunk";
    case "plain":
    default:
      return undefined;
  }
}

export function renderHighlightedTokens(tokens: SyntaxToken[]) {
  return tokens.map((tok, idx) => {
    const cls = tokenClassName(tok.type);
    return cls ? (
      <span key={idx} className={cls}>
        {tok.value}
      </span>
    ) : (
      <Fragment key={idx}>{tok.value}</Fragment>
    );
  });
}

interface CodeBlockViewProps {
  language: string;
  meta?: string;
  code: string;
  unclosed: boolean;
  isStreaming?: boolean;
  showLineNumbers?: boolean;
}

const CodeBlockView = memo(function CodeBlockView({
  language,
  meta,
  code,
  unclosed,
  isStreaming,
  showLineNumbers = false,
}: CodeBlockViewProps) {
  const [copied, setCopied] = useState(false);
  const [lineNumbersOn, setLineNumbersOn] = useState(showLineNumbers);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setLineNumbersOn(showLineNumbers);
  }, [showLineNumbers]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(() => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(code).catch(() => {
        // Ignore clipboard denial in restricted environments
      });
    }
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 1800);
  }, [code]);

  const tokenLines = useMemo(() => {
    const tokens = tokenizeCode(code, language);
    return splitTokensByLine(tokens);
  }, [code, language]);

  const langLabel = language.trim() || "text";
  const showCaretInCode = Boolean(unclosed && isStreaming);

  return (
    <div className="pi-md-codeblock" data-streaming-fence={showCaretInCode ? "true" : "false"}>
      <div className="pi-md-codeblock-header">
        <div className="pi-md-codeblock-meta">
          <span className="pi-md-lang-pill">{langLabel}</span>
          {meta ? <span className="pi-md-code-filename">{meta}</span> : null}
          {showCaretInCode ? (
            <span className="pi-md-fence-live">
              <span className="pi-beacon" data-pulse="true" />
              streaming
            </span>
          ) : null}
        </div>
        <div className="pi-md-codeblock-actions">
          {tokenLines.length > 1 ? (
            <button
              type="button"
              className="pi-md-code-btn pi-interactive"
              onClick={() => setLineNumbersOn((prev) => !prev)}
              aria-pressed={lineNumbersOn}
              title={lineNumbersOn ? "Hide line numbers" : "Show line numbers"}
            >
              <span className="pi-tabular">#</span>
            </button>
          ) : null}
          <button
            type="button"
            className="pi-md-code-btn pi-interactive"
            onClick={handleCopy}
            data-copied={copied ? "true" : "false"}
            aria-label={copied ? "Copied code" : "Copy code"}
          >
            {copied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
        </div>
      </div>

      <pre className="pi-md-code-pre" data-line-numbers={lineNumbersOn ? "true" : "false"}>
        <code className="pi-md-code-inner">
          {tokenLines.map((lineTokens, lineIdx) => {
            const isLastLine = lineIdx === tokenLines.length - 1;
            return (
              <span key={lineIdx} className="pi-md-code-line">
                {lineNumbersOn ? (
                  <span className="pi-md-code-ln pi-tabular" aria-hidden="true">
                    {lineIdx + 1}
                  </span>
                ) : null}
                <span className="pi-md-code-content">
                  {lineTokens.length > 0 ? renderHighlightedTokens(lineTokens) : "\u200B"}
                  {isLastLine && showCaretInCode ? (
                    <span className="pi-stream-caret" aria-hidden="true" />
                  ) : null}
                </span>
              </span>
            );
          })}
        </code>
      </pre>
    </div>
  );
});

function renderInlineNodes(
  nodes: MarkdownInline[],
  onOpenExternal?: (url: string) => void,
) {
  return nodes.map((node, idx) => {
    switch (node.type) {
      case "text":
        return <Fragment key={idx}>{node.text}</Fragment>;
      case "code":
        return (
          <code key={idx} className="pi-md-inline-code">
            {node.code}
          </code>
        );
      case "bold":
        return <strong key={idx}>{renderInlineNodes(node.children, onOpenExternal)}</strong>;
      case "italic":
        return <em key={idx}>{renderInlineNodes(node.children, onOpenExternal)}</em>;
      case "boldItalic":
        return (
          <strong key={idx}>
            <em>{renderInlineNodes(node.children, onOpenExternal)}</em>
          </strong>
        );
      case "strike":
        return <del key={idx}>{renderInlineNodes(node.children, onOpenExternal)}</del>;
      case "break":
        return <br key={idx} />;
      case "image":
        return (
          <img
            key={idx}
            src={node.src}
            alt={node.alt}
            className="pi-md-inline-img"
            loading="lazy"
          />
        );
      case "link": {
        const isExternal = /^https?:\/\//i.test(node.href);
        return (
          <a
            key={idx}
            href={node.href}
            className="pi-md-link"
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noopener noreferrer" : undefined}
            onClick={(event) => {
              if (onOpenExternal && isExternal) {
                event.preventDefault();
                onOpenExternal(node.href);
              }
            }}
          >
            {renderInlineNodes(node.children, onOpenExternal)}
            {isExternal ? <ExternalLinkIcon size={11} className="pi-md-link-icon" /> : null}
          </a>
        );
      }
    }
  });
}

function renderListItem(
  item: MarkdownListItem,
  idx: number,
  showCaret: boolean,
  isStreaming: boolean,
  showCodeLineNumbers: boolean,
  onOpenExternal?: (url: string) => void,
) {
  const isTask = item.checked !== null;
  return (
    <li key={idx} className={isTask ? "pi-md-task-item" : undefined}>
      {isTask ? (
        <span
          className="pi-md-task-box"
          data-checked={item.checked ? "true" : "false"}
          role="img"
          aria-label={item.checked ? "Completed task" : "Incomplete task"}
        >
          {item.checked ? <CheckIcon size={10} /> : null}
        </span>
      ) : null}
      <div className="pi-md-list-item-body">
        {renderBlocks(
          item.blocks,
          showCaret,
          isStreaming,
          showCodeLineNumbers,
          onOpenExternal,
        )}
      </div>
    </li>
  );
}

function renderBlocks(
  blocks: MarkdownBlock[],
  attachCaretToLast: boolean,
  isStreaming: boolean,
  showCodeLineNumbers: boolean,
  onOpenExternal?: (url: string) => void,
) {
  return blocks.map((block, idx) => {
    const isLast = idx === blocks.length - 1;
    const caretHere = attachCaretToLast && isLast;

    switch (block.type) {
      case "heading": {
        const children = (
          <>
            {renderInlineNodes(block.children, onOpenExternal)}
            {caretHere ? <span className="pi-stream-caret" aria-hidden="true" /> : null}
          </>
        );
        if (block.level === 1) return <h1 key={idx} className="pi-md-h1">{children}</h1>;
        if (block.level === 2) return <h2 key={idx} className="pi-md-h2">{children}</h2>;
        if (block.level === 3) return <h3 key={idx} className="pi-md-h3">{children}</h3>;
        return <h4 key={idx} className="pi-md-h4">{children}</h4>;
      }

      case "paragraph":
        return (
          <p key={idx} className="pi-md-p">
            {renderInlineNodes(block.children, onOpenExternal)}
            {caretHere ? <span className="pi-stream-caret" aria-hidden="true" /> : null}
          </p>
        );

      case "code":
        return (
          <CodeBlockView
            key={idx}
            language={block.language}
            meta={block.meta}
            code={block.code}
            unclosed={block.unclosed}
            isStreaming={isStreaming && isLast}
            showLineNumbers={showCodeLineNumbers}
          />
        );

      case "blockquote":
        return (
          <blockquote key={idx} className="pi-md-blockquote">
            {renderBlocks(
              block.blocks,
              caretHere,
              isStreaming,
              showCodeLineNumbers,
              onOpenExternal,
            )}
          </blockquote>
        );

      case "list": {
        const Tag = block.ordered ? "ol" : "ul";
        return (
          <Tag
            key={idx}
            className={block.ordered ? "pi-md-ol" : "pi-md-ul"}
            start={block.ordered && block.start !== 1 ? block.start : undefined}
          >
            {block.items.map((item, itemIdx) =>
              renderListItem(
                item,
                itemIdx,
                caretHere && itemIdx === block.items.length - 1,
                isStreaming,
                showCodeLineNumbers,
                onOpenExternal,
              ),
            )}
          </Tag>
        );
      }

      case "table":
        return (
          <div key={idx} className="pi-md-table-wrap">
            <table className="pi-md-table">
              <thead>
                <tr>
                  {block.headers.map((cell, colIdx) => (
                    <th
                      key={colIdx}
                      style={
                        block.alignments[colIdx]
                          ? { textAlign: block.alignments[colIdx] ?? undefined }
                          : undefined
                      }
                    >
                      {renderInlineNodes(cell, onOpenExternal)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIdx) => (
                  <tr key={rowIdx}>
                    {row.map((cell, colIdx) => (
                      <td
                        key={colIdx}
                        style={
                          block.alignments[colIdx]
                            ? { textAlign: block.alignments[colIdx] ?? undefined }
                            : undefined
                        }
                      >
                        {renderInlineNodes(cell, onOpenExternal)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

      case "hr":
        return <hr key={idx} className="pi-md-hr" />;
    }
  });
}

export const MarkdownProse = memo(function MarkdownProse({
  content,
  isStreaming = false,
  showCodeLineNumbers = false,
  onOpenExternal,
  className,
}: MarkdownProseProps) {
  const blocks = useMemo(() => parseMarkdown(content), [content]);

  if (blocks.length === 0) {
    if (!isStreaming) return null;
    return (
      <div className={`pi-prose pi-md-prose${className ? ` ${className}` : ""}`}>
        <p className="pi-md-p">
          <span className="pi-stream-caret" aria-hidden="true" />
        </p>
      </div>
    );
  }

  const lastBlock = blocks[blocks.length - 1];
  const trailingOutsideCaret =
    isStreaming && lastBlock && (lastBlock.type === "hr" || lastBlock.type === "table");

  return (
    <div className={`pi-prose pi-md-prose${className ? ` ${className}` : ""}`}>
      {renderBlocks(
        blocks,
        isStreaming && !trailingOutsideCaret,
        isStreaming,
        showCodeLineNumbers,
        onOpenExternal,
      )}
      {trailingOutsideCaret ? (
        <span className="pi-stream-caret" aria-hidden="true" />
      ) : null}
    </div>
  );
});
