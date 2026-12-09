export interface FileMentionTrigger {
  readonly query: string;
  readonly startIndex: number;
  readonly endIndex: number;
}

export interface FileMentionReplacement {
  readonly nextText: string;
  readonly nextCursor: number;
}

const VALID_TRIGGER_BOUNDARY = /[\s(\["'`{,:;]/;

/**
 * Extracts an active `@file` mention token ending at `cursorIndex`.
 *
 * Rules:
 * - `@` must sit at index 0 or immediately after whitespace / opening punctuation
 *   so email addresses like `alice@example.com` are never misdetected.
 * - No whitespace or newline may appear between `@` and `cursorIndex`.
 */
export function extractFileMentionTrigger(
  text: string,
  cursorIndex: number,
): FileMentionTrigger | null {
  if (cursorIndex <= 0 || cursorIndex > text.length) return null;

  const beforeCursor = text.slice(0, cursorIndex);
  let scan = beforeCursor.length - 1;

  while (scan >= 0) {
    const ch = beforeCursor[scan];
    if (ch === undefined) break;
    if (ch === "@") {
      const prevChar = scan > 0 ? beforeCursor[scan - 1] : undefined;
      if (prevChar !== undefined && !VALID_TRIGGER_BOUNDARY.test(prevChar)) {
        return null;
      }
      const query = beforeCursor.slice(scan + 1);
      return {
        query,
        startIndex: scan,
        endIndex: cursorIndex,
      };
    }
    if (/\s/.test(ch)) {
      return null;
    }
    scan -= 1;
  }

  return null;
}

/**
 * Replaces the active `@query` span with `@relativePath ` and positions the
 * caret cleanly right after the trailing space without duplicating spaces.
 */
export function applyFileMentionReplacement(
  text: string,
  trigger: FileMentionTrigger,
  relativePath: string,
): FileMentionReplacement {
  const before = text.slice(0, trigger.startIndex);
  const after = text.slice(trigger.endIndex);
  const formattedPath = /\s/.test(relativePath)
    ? `@"${relativePath}"`
    : `@${relativePath}`;
  const needsTrailingSpace = !after.startsWith(" ");
  const inserted = needsTrailingSpace ? `${formattedPath} ` : formattedPath;
  const nextText = `${before}${inserted}${after}`;
  const nextCursor = before.length + formattedPath.length + 1;

  return {
    nextText,
    nextCursor: Math.min(nextText.length, nextCursor),
  };
}

/**
 * Extracts a leading `/slash` command query when the cursor is on the first word
 * of a single-line draft.
 */
export function extractSlashTrigger(text: string): string | null {
  if (!text.startsWith("/") || text.includes("\n")) return null;
  if (text.includes(" ")) return null;
  return text.slice(1).toLowerCase();
}

/**
 * Inserts a `@relativePath` mention cleanly into an existing draft (used when
 * external panels such as the Inspector insert a file reference).
 */
export function insertFilePathIntoDraft(
  text: string,
  relativePath: string,
): string {
  const token = /\s/.test(relativePath)
    ? `@"${relativePath}"`
    : `@${relativePath}`;
  if (!text) return `${token} `;
  const separator = /\s$/.test(text) ? "" : " ";
  return `${text}${separator}${token} `;
}
