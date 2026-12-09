/**
 * Zero-dependency, streaming-safe Markdown AST parser crafted for Pi Desktop.
 *
 * Key properties:
 * - Gracefully handles unclosed fenced code blocks during live token streaming
 *   (`unclosed: true`) so syntax-highlighted code blocks render immediately with
 *   zero layout flicker as tokens arrive.
 * - Supports H1–H4, paragraphs, bold/italic/bold-italic/strikethrough, inline code,
 *   links (with safe protocol validation), images, nested bullet/ordered/task lists,
 *   blockquotes, horizontal rules, and GFM tables with column alignments.
 * - Pure deterministic AST with zero HTML injection (`dangerouslySetInnerHTML` never used).
 */

export type MarkdownInline =
  | { type: "text"; text: string }
  | { type: "code"; code: string }
  | { type: "bold"; children: MarkdownInline[] }
  | { type: "italic"; children: MarkdownInline[] }
  | { type: "boldItalic"; children: MarkdownInline[] }
  | { type: "strike"; children: MarkdownInline[] }
  | { type: "link"; href: string; children: MarkdownInline[] }
  | { type: "image"; src: string; alt: string }
  | { type: "break" };

export type TableAlignment = "left" | "center" | "right" | null;

export interface MarkdownListItem {
  /** `true` = checked task, `false` = unchecked task, `null` = standard list item. */
  checked: boolean | null;
  blocks: MarkdownBlock[];
}

export type MarkdownBlock =
  | { type: "heading"; level: 1 | 2 | 3 | 4; children: MarkdownInline[] }
  | { type: "paragraph"; children: MarkdownInline[] }
  | {
      type: "code";
      language: string;
      meta?: string;
      code: string;
      /** True when the closing fence has not arrived yet during streaming. */
      unclosed: boolean;
    }
  | { type: "blockquote"; blocks: MarkdownBlock[] }
  | { type: "list"; ordered: boolean; start: number; items: MarkdownListItem[] }
  | {
      type: "table";
      headers: MarkdownInline[][];
      alignments: TableAlignment[];
      rows: MarkdownInline[][][];
    }
  | { type: "hr" };

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

export function sanitizeUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.startsWith("#") || trimmed.startsWith("/") || trimmed.startsWith("./") || trimmed.startsWith("../")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (SAFE_URL_PROTOCOLS.has(parsed.protocol)) {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

// ============================================================================
// Inline Parser
// ============================================================================

function pushText(nodes: MarkdownInline[], text: string): void {
  if (text.length === 0) return;
  const prev = nodes[nodes.length - 1];
  if (prev && prev.type === "text") {
    prev.text += text;
  } else {
    nodes.push({ type: "text", text });
  }
}

function findClosingInline(text: string, start: number, delim: string): number {
  let i = start;
  while (i < text.length) {
    if (text[i] === "\\" && i + 1 < text.length) {
      i += 2;
      continue;
    }
    if (text[i] === "`") {
      // Skip inline code spans when searching for emphasis delimiters
      let ticks = 1;
      while (text[i + ticks] === "`") ticks++;
      const close = text.indexOf("`".repeat(ticks), i + ticks);
      if (close === -1) return -1;
      i = close + ticks;
      continue;
    }
    if (text.startsWith(delim, i)) {
      // Avoid matching a 3-star close when looking for 2-star if preceded by space
      if (i > start && text[i - 1] !== " ") {
        return i;
      }
    }
    i++;
  }
  return -1;
}

export function parseInline(input: string, depth = 0): MarkdownInline[] {
  if (input.length === 0) return [];
  if (depth > 8) return [{ type: "text", text: input }];

  const nodes: MarkdownInline[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i]!;

    // Backslash escape for markdown punctuation
    if (ch === "\\" && i + 1 < len && /[\\`*_{}[\]()#+\-.!~|>]/.test(input[i + 1]!)) {
      pushText(nodes, input[i + 1]!);
      i += 2;
      continue;
    }

    // Hard line break (`  \n` or `\\\n` or `\n`)
    if (ch === "\n") {
      nodes.push({ type: "break" });
      i++;
      continue;
    }

    // Inline code span (supports multi-backtick spans)
    if (ch === "`") {
      let ticks = 1;
      while (input[i + ticks] === "`") ticks++;
      const opener = "`".repeat(ticks);
      const close = input.indexOf(opener, i + ticks);
      if (close !== -1) {
        let codeText = input.slice(i + ticks, close);
        if (codeText.length >= 2 && codeText.startsWith(" ") && codeText.endsWith(" ") && codeText.trim().length > 0) {
          codeText = codeText.slice(1, -1);
        }
        nodes.push({ type: "code", code: codeText });
        i = close + ticks;
        continue;
      }
      // Unclosed backtick during streaming — emit literally without flickering
      pushText(nodes, opener);
      i += ticks;
      continue;
    }

    // Image `![alt](src)`
    if (ch === "!" && input[i + 1] === "[") {
      const parsed = parseBracketLink(input, i + 1);
      if (parsed) {
        const safeSrc = sanitizeUrl(parsed.url);
        if (safeSrc) {
          nodes.push({ type: "image", alt: parsed.label, src: safeSrc });
        } else {
          pushText(nodes, parsed.label);
        }
        i = parsed.nextIndex;
        continue;
      }
    }

    // Link `[label](href)`
    if (ch === "[") {
      const parsed = parseBracketLink(input, i);
      if (parsed) {
        const safeHref = sanitizeUrl(parsed.url);
        const children = parseInline(parsed.label, depth + 1);
        if (safeHref) {
          nodes.push({ type: "link", href: safeHref, children });
        } else {
          nodes.push(...children);
        }
        i = parsed.nextIndex;
        continue;
      }
    }

    // Autolink `<https://...>`
    if (ch === "<") {
      const close = input.indexOf(">", i + 1);
      if (close !== -1) {
        const candidate = input.slice(i + 1, close);
        if (/^https?:\/\/\S+$/.test(candidate)) {
          const safeHref = sanitizeUrl(candidate);
          if (safeHref) {
            nodes.push({
              type: "link",
              href: safeHref,
              children: [{ type: "text", text: candidate }],
            });
            i = close + 1;
            continue;
          }
        }
      }
    }

    // Bare URL autolink (`https://...`)
    if (
      (input.startsWith("https://", i) || input.startsWith("http://", i)) &&
      (i === 0 || /[\s(]/.test(input[i - 1]!))
    ) {
      let end = i;
      while (end < len && !/[\s<>"'`]/.test(input[end]!)) end++;
      // Trim trailing sentence punctuation
      while (end > i && /[.,;:!?)]/.test(input[end - 1]!)) {
        if (input[end - 1] === ")" && input.slice(i, end).includes("(")) break;
        end--;
      }
      const rawUrl = input.slice(i, end);
      const safeHref = sanitizeUrl(rawUrl);
      if (safeHref) {
        nodes.push({
          type: "link",
          href: safeHref,
          children: [{ type: "text", text: rawUrl }],
        });
        i = end;
        continue;
      }
    }

    // Bold + Italic (`***...***` or `___...___`)
    if ((input.startsWith("***", i) || input.startsWith("___", i)) && input[i + 3] !== " ") {
      const delim = input.slice(i, i + 3);
      const close = findClosingInline(input, i + 3, delim);
      if (close !== -1) {
        nodes.push({
          type: "boldItalic",
          children: parseInline(input.slice(i + 3, close), depth + 1),
        });
        i = close + 3;
        continue;
      }
    }

    // Bold (`**...**` or `__...__`)
    if ((input.startsWith("**", i) || input.startsWith("__", i)) && input[i + 2] !== " ") {
      const delim = input.slice(i, i + 2);
      const close = findClosingInline(input, i + 2, delim);
      if (close !== -1) {
        nodes.push({
          type: "bold",
          children: parseInline(input.slice(i + 2, close), depth + 1),
        });
        i = close + 2;
        continue;
      }
    }

    // Strikethrough (`~~...~~`)
    if (input.startsWith("~~", i) && input[i + 2] !== " ") {
      const close = findClosingInline(input, i + 2, "~~");
      if (close !== -1) {
        nodes.push({
          type: "strike",
          children: parseInline(input.slice(i + 2, close), depth + 1),
        });
        i = close + 2;
        continue;
      }
    }

    // Italic (`*...*` or `_..._` at word boundary)
    if ((ch === "*" || ch === "_") && input[i + 1] !== " " && input[i + 1] !== ch) {
      const prevChar = i > 0 ? input[i - 1]! : " ";
      const validUnderscoreStart = ch !== "_" || /[\s([{-]/.test(prevChar);
      if (validUnderscoreStart) {
        const close = findClosingInline(input, i + 1, ch);
        if (close !== -1) {
          const nextAfterClose = input[close + 1] ?? " ";
          const validUnderscoreEnd = ch !== "_" || /[\s)\]}.,;:!?]/.test(nextAfterClose);
          if (validUnderscoreEnd) {
            nodes.push({
              type: "italic",
              children: parseInline(input.slice(i + 1, close), depth + 1),
            });
            i = close + 1;
            continue;
          }
        }
      }
    }

    pushText(nodes, ch);
    i++;
  }

  return nodes;
}

function parseBracketLink(
  input: string,
  openBracketIdx: number,
): { label: string; url: string; nextIndex: number } | null {
  let depth = 0;
  let closeBracket = -1;
  for (let i = openBracketIdx; i < input.length; i++) {
    if (input[i] === "\\" && i + 1 < input.length) {
      i++;
      continue;
    }
    if (input[i] === "[") depth++;
    else if (input[i] === "]") {
      depth--;
      if (depth === 0) {
        closeBracket = i;
        break;
      }
    }
  }
  if (closeBracket === -1 || input[closeBracket + 1] !== "(") return null;

  let parenDepth = 0;
  let closeParen = -1;
  for (let j = closeBracket + 1; j < input.length; j++) {
    if (input[j] === "\\" && j + 1 < input.length) {
      j++;
      continue;
    }
    if (input[j] === "(") parenDepth++;
    else if (input[j] === ")") {
      parenDepth--;
      if (parenDepth === 0) {
        closeParen = j;
        break;
      }
    }
  }
  if (closeParen === -1) return null;

  const label = input.slice(openBracketIdx + 1, closeBracket);
  const rawDest = input.slice(closeBracket + 2, closeParen).trim();
  // Strip optional link title (`url "title"`)
  const urlMatch = /^<?([^\s>]+)>?/.exec(rawDest);
  const url = urlMatch?.[1] ?? "";
  return { label, url, nextIndex: closeParen + 1 };
}

// ============================================================================
// Block Parser
// ============================================================================

const FENCE_OPEN_RE = /^[ ]{0,3}(`{3,}|~{3,})([^\n]*)$/;
const HEADING_RE = /^[ ]{0,3}(#{1,6})[ \t]+(.+?)[ \t]*#*$/;
const HR_RE = /^[ ]{0,3}(?:(\*[ \t]*){3,}|(-[ \t]*){3,}|(_[ \t]*){3,})$/;
const LIST_ITEM_RE = /^([ ]*)([-*+]|\d+[.)])[ \t]+(.*)$/;
const TASK_PREFIX_RE = /^\[( |x|X)\][ \t]+(.*)$/;
const TABLE_SEP_CELL_RE = /^:?-{2,}:?$/;

function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);

  const cells: string[] = [];
  let current = "";
  let inCode = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i]!;
    if (ch === "\\" && i + 1 < trimmed.length && trimmed[i + 1] === "|") {
      current += "|";
      i++;
      continue;
    }
    if (ch === "`") {
      inCode = !inCode;
      current += ch;
      continue;
    }
    if (ch === "|" && !inCode) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function parseTableAlignments(line: string): TableAlignment[] | null {
  if (!line.includes("|") && !line.trim().startsWith("-")) return null;
  const cells = splitTableRow(line);
  if (cells.length === 0) return null;

  const alignments: TableAlignment[] = [];
  for (const cell of cells) {
    const clean = cell.trim();
    if (!TABLE_SEP_CELL_RE.test(clean)) return null;
    const left = clean.startsWith(":");
    const right = clean.endsWith(":");
    if (left && right) alignments.push("center");
    else if (right) alignments.push("right");
    else if (left) alignments.push("left");
    else alignments.push(null);
  }
  return alignments;
}

function isBlockStarter(lines: string[], idx: number): boolean {
  const line = lines[idx];
  if (line === undefined) return false;
  const trimmed = line.trim();
  if (trimmed.length === 0) return true;
  if (FENCE_OPEN_RE.test(line)) return true;
  if (HEADING_RE.test(line)) return true;
  if (HR_RE.test(line)) return true;
  if (/^[ ]{0,3}>/.test(line)) return true;
  if (LIST_ITEM_RE.test(line)) return true;
  if (line.includes("|") && idx + 1 < lines.length && parseTableAlignments(lines[idx + 1]!) !== null) {
    return true;
  }
  return false;
}

/**
 * Parse a Markdown document (complete or actively streaming) into structured blocks.
 */
export function parseMarkdown(markdown: string): MarkdownBlock[] {
  if (markdown.length === 0) return [];
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  return parseBlocks(lines, 0, lines.length);
}

function parseBlocks(lines: string[], start: number, end: number): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let i = start;

  while (i < end) {
    const line = lines[i]!;
    if (line.trim().length === 0) {
      i++;
      continue;
    }

    // 1. Fenced code block (streaming-safe: unclosed fences still produce a code block!)
    const fenceMatch = FENCE_OPEN_RE.exec(line);
    if (fenceMatch) {
      const fenceMarker = fenceMatch[1]!;
      const fenceChar = fenceMarker[0]!;
      const fenceLen = fenceMarker.length;
      const infoRaw = (fenceMatch[2] ?? "").trim();
      const firstSpace = infoRaw.search(/\s/);
      const language = firstSpace === -1 ? infoRaw : infoRaw.slice(0, firstSpace);
      const meta = firstSpace === -1 ? undefined : infoRaw.slice(firstSpace + 1).trim() || undefined;

      const codeLines: string[] = [];
      i++;
      let closed = false;
      const closeRe = new RegExp(`^[ ]{0,3}${fenceChar}{${fenceLen},}[ \\t]*$`);

      while (i < end) {
        const candidate = lines[i]!;
        if (closeRe.test(candidate)) {
          closed = true;
          i++;
          break;
        }
        codeLines.push(candidate);
        i++;
      }

      blocks.push({
        type: "code",
        language,
        meta,
        code: codeLines.join("\n"),
        unclosed: !closed,
      });
      continue;
    }

    // 2. ATX Heading (H1–H6 mapped cleanly to H1–H4 visual levels)
    const headingMatch = HEADING_RE.exec(line);
    if (headingMatch) {
      const rawLevel = headingMatch[1]!.length;
      const level = (rawLevel > 4 ? 4 : rawLevel) as 1 | 2 | 3 | 4;
      blocks.push({
        type: "heading",
        level,
        children: parseInline(headingMatch[2]!.trim()),
      });
      i++;
      continue;
    }

    // 3. Horizontal rule
    if (HR_RE.test(line)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    // 4. Blockquote
    if (/^[ ]{0,3}>/.test(line)) {
      const quoteLines: string[] = [];
      while (i < end) {
        const cur = lines[i]!;
        const qm = /^[ ]{0,3}> ?(.*)$/.exec(cur);
        if (qm) {
          quoteLines.push(qm[1]!);
          i++;
        } else if (cur.trim().length > 0 && !isBlockStarter(lines, i)) {
          quoteLines.push(cur);
          i++;
        } else {
          break;
        }
      }
      blocks.push({
        type: "blockquote",
        blocks: parseBlocks(quoteLines, 0, quoteLines.length),
      });
      continue;
    }

    // 5. GFM Table
    if (line.includes("|") && i + 1 < end) {
      const alignments = parseTableAlignments(lines[i + 1]!);
      if (alignments) {
        const headerCells = splitTableRow(line);
        const colCount = Math.max(headerCells.length, alignments.length);
        const normalizedAligns: TableAlignment[] = Array.from(
          { length: colCount },
          (_, idx) => alignments[idx] ?? null,
        );
        const headers: MarkdownInline[][] = Array.from({ length: colCount }, (_, idx) =>
          parseInline(headerCells[idx] ?? ""),
        );

        i += 2;
        const rows: MarkdownInline[][][] = [];
        while (i < end) {
          const rowLine = lines[i]!;
          if (rowLine.trim().length === 0 || !rowLine.includes("|")) break;
          if (FENCE_OPEN_RE.test(rowLine) || HEADING_RE.test(rowLine)) break;
          const rawCells = splitTableRow(rowLine);
          rows.push(
            Array.from({ length: colCount }, (_, idx) => parseInline(rawCells[idx] ?? "")),
          );
          i++;
        }

        blocks.push({
          type: "table",
          headers,
          alignments: normalizedAligns,
          rows,
        });
        continue;
      }
    }

    // 6. Bullet, Ordered, and Task Lists (including nested sub-lists)
    const listMatch = LIST_ITEM_RE.exec(line);
    if (listMatch) {
      const baseIndent = listMatch[1]!.length;
      const firstMarker = listMatch[2]!;
      const ordered = /^\d/.test(firstMarker);
      const startNum = ordered ? Number.parseInt(firstMarker, 10) || 1 : 1;
      const items: MarkdownListItem[] = [];

      while (i < end) {
        const cur = lines[i]!;
        const m = LIST_ITEM_RE.exec(cur);
        if (!m) break;

        const indent = m[1]!.length;
        const marker = m[2]!;
        const isOrdered = /^\d/.test(marker);

        if (indent !== baseIndent || isOrdered !== ordered) {
          break;
        }

        let firstContent = m[3]!;
        let checked: boolean | null = null;
        if (!ordered) {
          const taskMatch = TASK_PREFIX_RE.exec(firstContent);
          if (taskMatch) {
            checked = taskMatch[1]!.toLowerCase() === "x";
            firstContent = taskMatch[2]!;
          }
        }

        const itemLines: string[] = [firstContent];
        const minChildIndent = baseIndent + 2;
        i++;

        while (i < end) {
          const nextLine = lines[i]!;
          if (nextLine.trim().length === 0) {
            // Look ahead: stay inside item if followed by an indented continuation
            const peek = lines[i + 1];
            if (peek !== undefined && /^ {2,}\S/.test(peek)) {
              itemLines.push("");
              i++;
              continue;
            }
            break;
          }

          const nextListMatch = LIST_ITEM_RE.exec(nextLine);
          if (nextListMatch && nextListMatch[1]!.length <= baseIndent) {
            break;
          }

          const leadingSpaces = nextLine.length - nextLine.trimStart().length;
          if (leadingSpaces >= minChildIndent) {
            itemLines.push(nextLine.slice(minChildIndent));
            i++;
            continue;
          }

          if (!isBlockStarter(lines, i)) {
            itemLines.push(nextLine.trimStart());
            i++;
            continue;
          }

          break;
        }

        items.push({
          checked,
          blocks: parseBlocks(itemLines, 0, itemLines.length),
        });
      }

      blocks.push({
        type: "list",
        ordered,
        start: startNum,
        items,
      });
      continue;
    }

    // 7. Paragraph (collect contiguous non-block lines)
    const paraLines: string[] = [line];
    i++;
    while (i < end && !isBlockStarter(lines, i)) {
      paraLines.push(lines[i]!);
      i++;
    }
    blocks.push({
      type: "paragraph",
      children: parseInline(paraLines.join("\n")),
    });
  }

  return blocks;
}
