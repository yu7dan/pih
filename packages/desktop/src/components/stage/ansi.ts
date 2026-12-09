/**
 * Zero-dependency SGR ANSI escape sequence parser mapped to Vernier & Folio
 * mineral semantic color slots (so terminal output feels cohesive in both
 * Obsidian Studio Dark and Atelier Paper Light, with zero `dangerouslySetInnerHTML`).
 */

export type AnsiColorToken =
  | "black"
  | "red"
  | "green"
  | "yellow"
  | "blue"
  | "magenta"
  | "cyan"
  | "white"
  | "bright-black"
  | "bright-red"
  | "bright-green"
  | "bright-yellow"
  | "bright-blue"
  | "bright-magenta"
  | "bright-cyan"
  | "bright-white";

export interface AnsiStyle {
  fg?: AnsiColorToken;
  bg?: AnsiColorToken;
  bold?: boolean;
  dim?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  inverse?: boolean;
}

export interface AnsiSpan {
  text: string;
  style: AnsiStyle;
}

const STANDARD_COLORS: readonly AnsiColorToken[] = [
  "black",
  "red",
  "green",
  "yellow",
  "blue",
  "magenta",
  "cyan",
  "white",
];

const BRIGHT_COLORS: readonly AnsiColorToken[] = [
  "bright-black",
  "bright-red",
  "bright-green",
  "bright-yellow",
  "bright-blue",
  "bright-magenta",
  "bright-cyan",
  "bright-white",
];

/**
 * Map a 256-color index (0..255) to the closest Vernier & Folio mineral ANSI slot
 * so colors stay harmonious across both Dark and Light themes.
 */
function map256ColorToToken(code: number): AnsiColorToken | undefined {
  if (code < 0 || code > 255) return undefined;
  if (code < 8) return STANDARD_COLORS[code];
  if (code < 16) return BRIGHT_COLORS[code - 8];

  // Grayscale ramp (232..255)
  if (code >= 232) {
    const level = code - 232; // 0..23
    if (level < 6) return "black";
    if (level < 14) return "bright-black";
    if (level < 20) return "white";
    return "bright-white";
  }

  // 6x6x6 RGB cube (16..231)
  const idx = code - 16;
  const r = Math.floor(idx / 36); // 0..5
  const g = Math.floor((idx % 36) / 6); // 0..5
  const b = idx % 6; // 0..5
  return mapRgbToToken(r * 51, g * 51, b * 51);
}

/**
 * Map an RGB triplet to the nearest harmonious mineral ANSI color token.
 */
function mapRgbToToken(r: number, g: number, b: number): AnsiColorToken {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const bright = max > 175;

  // Near-neutral grayscale
  if (delta < 28) {
    if (max < 64) return "black";
    if (max < 140) return "bright-black";
    if (max < 215) return "white";
    return "bright-white";
  }

  // Hue classification (0..360)
  let hue = 0;
  if (max === r) {
    hue = 60 * (((g - b) / delta) % 6);
  } else if (max === g) {
    hue = 60 * ((b - r) / delta + 2);
  } else {
    hue = 60 * ((r - g) / delta + 4);
  }
  if (hue < 0) hue += 360;

  if (hue < 25 || hue >= 335) return bright ? "bright-red" : "red";
  if (hue < 68) return bright ? "bright-yellow" : "yellow";
  if (hue < 155) return bright ? "bright-green" : "green";
  if (hue < 205) return bright ? "bright-cyan" : "cyan";
  if (hue < 268) return bright ? "bright-blue" : "blue";
  return bright ? "bright-magenta" : "magenta";
}

function cloneStyle(style: AnsiStyle): AnsiStyle {
  const copy: AnsiStyle = {};
  if (style.fg !== undefined) copy.fg = style.fg;
  if (style.bg !== undefined) copy.bg = style.bg;
  if (style.bold) copy.bold = true;
  if (style.dim) copy.dim = true;
  if (style.italic) copy.italic = true;
  if (style.underline) copy.underline = true;
  if (style.strikethrough) copy.strikethrough = true;
  if (style.inverse) copy.inverse = true;
  return copy;
}

function stylesEqual(a: AnsiStyle, b: AnsiStyle): boolean {
  return (
    a.fg === b.fg &&
    a.bg === b.bg &&
    Boolean(a.bold) === Boolean(b.bold) &&
    Boolean(a.dim) === Boolean(b.dim) &&
    Boolean(a.italic) === Boolean(b.italic) &&
    Boolean(a.underline) === Boolean(b.underline) &&
    Boolean(a.strikethrough) === Boolean(b.strikethrough) &&
    Boolean(a.inverse) === Boolean(b.inverse)
  );
}

function applySgrParams(rawParams: string, state: AnsiStyle): void {
  const parts = rawParams.length === 0 ? [0] : rawParams.split(";").map((p) => (p === "" ? 0 : Number(p)));

  for (let i = 0; i < parts.length; i++) {
    const code = parts[i];
    if (code === undefined || Number.isNaN(code)) continue;

    if (code === 0) {
      delete state.fg;
      delete state.bg;
      delete state.bold;
      delete state.dim;
      delete state.italic;
      delete state.underline;
      delete state.strikethrough;
      delete state.inverse;
    } else if (code === 1) {
      state.bold = true;
    } else if (code === 2) {
      state.dim = true;
    } else if (code === 3) {
      state.italic = true;
    } else if (code === 4) {
      state.underline = true;
    } else if (code === 7) {
      state.inverse = true;
    } else if (code === 9) {
      state.strikethrough = true;
    } else if (code === 21 || code === 22) {
      delete state.bold;
      delete state.dim;
    } else if (code === 23) {
      delete state.italic;
    } else if (code === 24) {
      delete state.underline;
    } else if (code === 27) {
      delete state.inverse;
    } else if (code === 29) {
      delete state.strikethrough;
    } else if (code >= 30 && code <= 37) {
      state.fg = STANDARD_COLORS[code - 30];
    } else if (code === 39) {
      delete state.fg;
    } else if (code >= 40 && code <= 47) {
      state.bg = STANDARD_COLORS[code - 40];
    } else if (code === 49) {
      delete state.bg;
    } else if (code >= 90 && code <= 97) {
      state.fg = BRIGHT_COLORS[code - 90];
    } else if (code >= 100 && code <= 107) {
      state.bg = BRIGHT_COLORS[code - 100];
    } else if (code === 38 || code === 48) {
      const isFg = code === 38;
      const mode = parts[i + 1];
      if (mode === 5 && parts[i + 2] !== undefined) {
        const mapped = map256ColorToToken(parts[i + 2]!);
        if (mapped) {
          if (isFg) state.fg = mapped;
          else state.bg = mapped;
        }
        i += 2;
      } else if (
        mode === 2 &&
        parts[i + 2] !== undefined &&
        parts[i + 3] !== undefined &&
        parts[i + 4] !== undefined
      ) {
        const mapped = mapRgbToToken(parts[i + 2]!, parts[i + 3]!, parts[i + 4]!);
        if (isFg) state.fg = mapped;
        else state.bg = mapped;
        i += 4;
      }
    }
  }
}

/**
 * Matches:
 * 1. CSI sequences: `\x1b[ <params> <finalByte>` (SGR ends with `m`, others stripped safely)
 * 2. OSC sequences: `\x1b] ... (\x07 | \x1b\\)` (window titles, hyperlinks)
 * 3. 2-byte ESC sequences: `\x1b[@-Z\\-_]` or `\x1b[()#][0-9A-Za-z]`
 */
const ANSI_TOKEN_RE =
  // eslint-disable-next-line no-control-regex
  /\x1b\[([0-9;?]*)([A-Za-z])|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()#][0-9A-Za-z]|\x1b[@-Z\\-_]/g;

/**
 * Parse a string containing ANSI escape sequences into styled text spans.
 * Unknown CSI/OSC escape sequences are stripped safely; plain text passes through intact.
 */
export function parseAnsi(input: string, initialStyle?: AnsiStyle): AnsiSpan[] {
  if (input.length === 0) return [];

  const spans: AnsiSpan[] = [];
  const state: AnsiStyle = initialStyle ? cloneStyle(initialStyle) : {};

  let lastIndex = 0;
  ANSI_TOKEN_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = ANSI_TOKEN_RE.exec(input)) !== null) {
    if (match.index > lastIndex) {
      pushSpan(spans, input.slice(lastIndex, match.index), state);
    }

    const csiParams = match[1];
    const csiFinal = match[2];
    if (csiFinal === "m" && csiParams !== undefined) {
      applySgrParams(csiParams, state);
    }
    // Non-SGR CSI, OSC, and stray ESC sequences are intentionally consumed & stripped.
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < input.length) {
    pushSpan(spans, input.slice(lastIndex), state);
  }

  return spans;
}

function pushSpan(spans: AnsiSpan[], text: string, style: AnsiStyle): void {
  if (text.length === 0) return;
  const prev = spans[spans.length - 1];
  if (prev && stylesEqual(prev.style, style)) {
    prev.text += text;
  } else {
    spans.push({ text, style: cloneStyle(style) });
  }
}

/**
 * Parse multi-line ANSI output into per-line `AnsiSpan[]` arrays while preserving
 * SGR style state across line breaks (just like a real terminal emulator).
 */
export function parseAnsiLines(input: string): AnsiSpan[][] {
  if (input.length === 0) return [];
  const normalized = input.replace(/\r\n/g, "\n");
  const rawLines = normalized.split("\n");
  const result: AnsiSpan[][] = [];
  let carryStyle: AnsiStyle = {};

  for (const rawLine of rawLines) {
    // Handle carriage return overwrite (`foo\rbar` -> `bar`) for progress bars
    const crIdx = rawLine.lastIndexOf("\r");
    const effectiveLine = crIdx !== -1 ? rawLine.slice(crIdx + 1) : rawLine;

    const lineSpans: AnsiSpan[] = [];
    let lastIndex = 0;
    ANSI_TOKEN_RE.lastIndex = 0;

    let match: RegExpExecArray | null;
    while ((match = ANSI_TOKEN_RE.exec(effectiveLine)) !== null) {
      if (match.index > lastIndex) {
        pushSpan(lineSpans, effectiveLine.slice(lastIndex, match.index), carryStyle);
      }
      const csiParams = match[1];
      const csiFinal = match[2];
      if (csiFinal === "m" && csiParams !== undefined) {
        applySgrParams(csiParams, carryStyle);
      }
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < effectiveLine.length) {
      pushSpan(lineSpans, effectiveLine.slice(lastIndex), carryStyle);
    }

    result.push(lineSpans);
    carryStyle = cloneStyle(carryStyle);
  }

  return result;
}

/**
 * Strip all ANSI escape sequences from text cleanly.
 */
export function stripAnsi(input: string): string {
  return input.replace(ANSI_TOKEN_RE, "");
}
