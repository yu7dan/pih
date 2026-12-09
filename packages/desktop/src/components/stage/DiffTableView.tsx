import { memo } from "react";
import type { DiffHunk } from "@pi-desktop/shared";
import { renderHighlightedTokens } from "./MarkdownProse.js";
import { tokenizeCode } from "./syntax-highlight.js";

export interface DiffTableViewProps {
  readonly hunks: readonly DiffHunk[];
  readonly language: string;
  readonly filePath?: string;
  readonly onSteerDiffLine?: (filePath: string, lineNumber: number, lineText: string) => void;
}

interface HunkRowsProps {
  readonly hunk: DiffHunk;
  readonly language: string;
  readonly filePath?: string;
  readonly onSteerDiffLine?: (filePath: string, lineNumber: number, lineText: string) => void;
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

export const DiffTableView = memo(function DiffTableView({
  hunks,
  language,
  filePath,
  onSteerDiffLine,
}: DiffTableViewProps) {
  return (
    <div className="pi-diff-scroll scrollbar-sleek">
      <table className="pi-diff-table">
        <tbody>
          {hunks.map((hunk, hunkIdx) => (
            <HunkRows
              key={hunkIdx}
              hunk={hunk}
              language={language}
              filePath={filePath}
              onSteerDiffLine={onSteerDiffLine}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
});
