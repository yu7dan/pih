/**
 * Zero-dependency, lossless, streaming-safe syntax tokenizer for Vernier & Folio.
 *
 * Supported languages:
 *   ts / tsx / js / jsx, python, rust, go, bash / sh / zsh, json,
 *   css / scss, html / xml / svg, diff / patch, sql, yaml.
 *
 * Invariant: `tokenizeCode(code, lang).map(t => t.value).join("") === code` ALWAYS.
 */

export type SyntaxTokenType =
  | "plain"
  | "keyword"
  | "string"
  | "number"
  | "func"
  | "type"
  | "comment"
  | "operator"
  | "diff-add"
  | "diff-del"
  | "diff-hunk";

export interface SyntaxToken {
  type: SyntaxTokenType;
  value: string;
}

export type NormalizedLanguage =
  | "ts"
  | "python"
  | "rust"
  | "go"
  | "bash"
  | "json"
  | "css"
  | "html"
  | "diff"
  | "sql"
  | "yaml"
  | "plain";

export function normalizeLanguage(lang?: string): NormalizedLanguage {
  if (!lang) return "plain";
  const key = lang.trim().toLowerCase();
  switch (key) {
    case "ts":
    case "tsx":
    case "typescript":
    case "js":
    case "jsx":
    case "javascript":
    case "mjs":
    case "cjs":
      return "ts";
    case "py":
    case "python":
      return "python";
    case "rs":
    case "rust":
      return "rust";
    case "go":
    case "golang":
      return "go";
    case "sh":
    case "bash":
    case "zsh":
    case "shell":
    case "shellsession":
      return "bash";
    case "json":
    case "jsonc":
    case "jsonl":
      return "json";
    case "css":
    case "scss":
    case "less":
      return "css";
    case "html":
    case "htm":
    case "xml":
    case "svg":
      return "html";
    case "diff":
    case "patch":
      return "diff";
    case "sql":
    case "postgres":
    case "sqlite":
      return "sql";
    case "yaml":
    case "yml":
      return "yaml";
    default:
      return "plain";
  }
}

const TS_KEYWORDS = new Set([
  "as", "async", "await", "break", "case", "catch", "class", "const", "continue",
  "debugger", "declare", "default", "delete", "do", "else", "enum", "export",
  "extends", "false", "finally", "for", "from", "function", "get", "if",
  "implements", "import", "in", "infer", "instanceof", "interface", "is",
  "keyof", "let", "module", "namespace", "new", "null", "of", "override",
  "private", "protected", "public", "readonly", "return", "satisfies", "set",
  "static", "super", "switch", "this", "throw", "true", "try", "type", "typeof",
  "undefined", "var", "void", "while", "with", "yield",
]);

const TS_TYPES = new Set([
  "any", "bigint", "boolean", "never", "number", "object", "string", "symbol",
  "unknown", "Array", "Map", "Set", "Promise", "Record", "Partial", "Required",
  "Readonly", "Pick", "Omit", "Exclude", "Extract", "ReturnType", "Date", "Error",
  "RegExp", "Uint8Array", "Int32Array",
]);

const PYTHON_KEYWORDS = new Set([
  "False", "None", "True", "and", "as", "assert", "async", "await", "break",
  "class", "continue", "def", "del", "elif", "else", "except", "finally", "for",
  "from", "global", "if", "import", "in", "is", "lambda", "match", "case",
  "nonlocal", "not", "or", "pass", "raise", "return", "try", "while", "with",
  "yield",
]);

const PYTHON_TYPES = new Set([
  "int", "float", "str", "bool", "list", "dict", "set", "tuple", "bytes",
  "Any", "Optional", "Union", "Callable", "Iterable", "Sequence", "Mapping",
]);

const RUST_KEYWORDS = new Set([
  "as", "async", "await", "break", "const", "continue", "crate", "dyn", "else",
  "enum", "extern", "false", "fn", "for", "if", "impl", "in", "let", "loop",
  "match", "mod", "move", "mut", "pub", "ref", "return", "self", "Self",
  "static", "struct", "super", "trait", "true", "type", "unsafe", "use",
  "where", "while",
]);

const RUST_TYPES = new Set([
  "bool", "char", "str", "i8", "i16", "i32", "i64", "i128", "isize", "u8",
  "u16", "u32", "u64", "u128", "usize", "f32", "f64", "String", "Vec", "Option",
  "Result", "Box", "Rc", "Arc", "HashMap", "HashSet",
]);

const GO_KEYWORDS = new Set([
  "break", "case", "chan", "const", "continue", "default", "defer", "else",
  "fallthrough", "false", "for", "func", "go", "goto", "if", "import",
  "interface", "iota", "map", "nil", "package", "range", "return", "select",
  "struct", "switch", "true", "type", "var",
]);

const GO_TYPES = new Set([
  "any", "bool", "byte", "comparable", "error", "float32", "float64", "int",
  "int8", "int16", "int32", "int64", "rune", "string", "uint", "uint8", "uint16",
  "uint32", "uint64", "uintptr",
]);

const BASH_KEYWORDS = new Set([
  "if", "then", "else", "elif", "fi", "for", "in", "do", "done", "while",
  "until", "case", "esac", "function", "return", "local", "export", "readonly",
  "set", "unset", "shift", "exit", "true", "false", "trap",
]);

const BASH_BUILTINS = new Set([
  "echo", "printf", "cd", "pwd", "ls", "cat", "grep", "rg", "find", "sed",
  "awk", "git", "npm", "npx", "pnpm", "yarn", "node", "tsx", "vitest", "tsc",
  "cargo", "python", "python3", "curl", "mkdir", "rm", "cp", "mv", "chmod",
  "chown", "sudo", "xargs", "sort", "uniq", "head", "tail", "wc", "jq",
]);

const SQL_KEYWORDS = new Set([
  "SELECT", "FROM", "WHERE", "INSERT", "INTO", "VALUES", "UPDATE", "SET",
  "DELETE", "CREATE", "TABLE", "INDEX", "DROP", "ALTER", "ADD", "PRIMARY",
  "KEY", "FOREIGN", "REFERENCES", "JOIN", "LEFT", "RIGHT", "INNER", "OUTER",
  "FULL", "ON", "AS", "AND", "OR", "NOT", "NULL", "IS", "IN", "LIKE", "ILIKE",
  "ORDER", "BY", "GROUP", "HAVING", "LIMIT", "OFFSET", "DISTINCT", "UNION",
  "ALL", "CASE", "WHEN", "THEN", "ELSE", "END", "EXISTS", "BEGIN", "COMMIT",
  "ROLLBACK", "TRANSACTION", "WITH", "RETURNING", "TRUE", "FALSE", "ASC", "DESC",
]);

const SQL_TYPES = new Set([
  "INT", "INTEGER", "BIGINT", "SMALLINT", "TEXT", "VARCHAR", "CHAR", "BOOLEAN",
  "BOOL", "FLOAT", "DOUBLE", "DECIMAL", "NUMERIC", "DATE", "TIMESTAMP", "JSON",
  "JSONB", "UUID", "BLOB",
]);

function pushToken(tokens: SyntaxToken[], type: SyntaxTokenType, value: string): void {
  if (value.length === 0) return;
  const prev = tokens[tokens.length - 1];
  if (prev && prev.type === type) {
    prev.value += value;
  } else {
    tokens.push({ type, value });
  }
}

function isIdentStart(ch: string): boolean {
  return /[A-Za-z_$]/.test(ch);
}

function isIdentPart(ch: string): boolean {
  return /[A-Za-z0-9_$]/.test(ch);
}

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

function readQuoted(code: string, start: number, quote: string, multiline: boolean): number {
  let i = start + 1;
  while (i < code.length) {
    const ch = code[i]!;
    if (ch === "\\" && quote !== "`" && i + 1 < code.length) {
      i += 2;
      continue;
    }
    if (ch === "\\" && quote === "`" && i + 1 < code.length) {
      i += 2;
      continue;
    }
    if (ch === quote) {
      return i + 1;
    }
    if (!multiline && ch === "\n") {
      return i;
    }
    i++;
  }
  return code.length;
}

function readNumber(code: string, start: number): number {
  let i = start;
  if (code[i] === "0" && (code[i + 1] === "x" || code[i + 1] === "X" || code[i + 1] === "b" || code[i + 1] === "o")) {
    i += 2;
    while (i < code.length && /[0-9a-fA-F_]/.test(code[i]!)) i++;
    return i;
  }
  while (i < code.length && /[0-9_]/.test(code[i]!)) i++;
  if (code[i] === "." && i + 1 < code.length && isDigit(code[i + 1]!)) {
    i++;
    while (i < code.length && /[0-9_]/.test(code[i]!)) i++;
  }
  if ((code[i] === "e" || code[i] === "E") && i + 1 < code.length) {
    let j = i + 1;
    if (code[j] === "+" || code[j] === "-") j++;
    if (j < code.length && isDigit(code[j]!)) {
      i = j + 1;
      while (i < code.length && /[0-9_]/.test(code[i]!)) i++;
    }
  }
  if (code[i] === "n") i++;
  return i;
}

function tokenizeDiff(code: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;
  while (i < code.length) {
    const nl = code.indexOf("\n", i);
    const end = nl === -1 ? code.length : nl + 1;
    const line = code.slice(i, end);

    if (line.startsWith("@@")) {
      pushToken(tokens, "diff-hunk", line);
    } else if (line.startsWith("+++") || line.startsWith("---")) {
      pushToken(tokens, "comment", line);
    } else if (line.startsWith("+")) {
      pushToken(tokens, "diff-add", line);
    } else if (line.startsWith("-")) {
      pushToken(tokens, "diff-del", line);
    } else if (line.startsWith("diff ") || line.startsWith("index ")) {
      pushToken(tokens, "keyword", line);
    } else {
      pushToken(tokens, "plain", line);
    }
    i = end;
  }
  return tokens;
}

function tokenizeJson(code: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;
  const len = code.length;

  while (i < len) {
    const ch = code[i]!;

    // JSONC comments
    if (ch === "/" && code[i + 1] === "/") {
      const nl = code.indexOf("\n", i);
      const end = nl === -1 ? len : nl;
      pushToken(tokens, "comment", code.slice(i, end));
      i = end;
      continue;
    }

    if (ch === "/" && code[i + 1] === "*") {
      const close = code.indexOf("*/", i + 2);
      const end = close === -1 ? len : close + 2;
      pushToken(tokens, "comment", code.slice(i, end));
      i = end;
      continue;
    }

    if (ch === '"') {
      const end = readQuoted(code, i, '"', false);
      // Look ahead past whitespace to distinguish object keys from string values
      let look = end;
      while (look < len && (code[look] === " " || code[look] === "\t")) look++;
      const isKey = code[look] === ":";
      pushToken(tokens, isKey ? "func" : "string", code.slice(i, end));
      i = end;
      continue;
    }

    if (isDigit(ch) || (ch === "-" && i + 1 < len && isDigit(code[i + 1]!))) {
      const start = i;
      if (ch === "-") i++;
      const end = readNumber(code, i);
      pushToken(tokens, "number", code.slice(start, end));
      i = end;
      continue;
    }

    if (isIdentStart(ch)) {
      let end = i + 1;
      while (end < len && isIdentPart(code[end]!)) end++;
      const word = code.slice(i, end);
      if (word === "true" || word === "false" || word === "null") {
        pushToken(tokens, "keyword", word);
      } else {
        pushToken(tokens, "plain", word);
      }
      i = end;
      continue;
    }

    if ("{}[]:,".includes(ch)) {
      pushToken(tokens, "operator", ch);
      i++;
      continue;
    }

    pushToken(tokens, "plain", ch);
    i++;
  }

  return tokens;
}

function tokenizeCss(code: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;
  const len = code.length;

  while (i < len) {
    const ch = code[i]!;

    if (ch === "/" && code[i + 1] === "*") {
      const close = code.indexOf("*/", i + 2);
      const end = close === -1 ? len : close + 2;
      pushToken(tokens, "comment", code.slice(i, end));
      i = end;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const end = readQuoted(code, i, ch, false);
      pushToken(tokens, "string", code.slice(i, end));
      i = end;
      continue;
    }

    if (ch === "@") {
      let end = i + 1;
      while (end < len && /[A-Za-z0-9_-]/.test(code[end]!)) end++;
      pushToken(tokens, "keyword", code.slice(i, end));
      i = end;
      continue;
    }

    if (ch === "-" && code[i + 1] === "-") {
      let end = i + 2;
      while (end < len && /[A-Za-z0-9_-]/.test(code[end]!)) end++;
      pushToken(tokens, "type", code.slice(i, end));
      i = end;
      continue;
    }

    if (ch === "#" && i + 1 < len && /[0-9A-Fa-f]/.test(code[i + 1]!)) {
      let end = i + 1;
      while (end < len && /[0-9A-Fa-f]/.test(code[end]!)) end++;
      pushToken(tokens, "number", code.slice(i, end));
      i = end;
      continue;
    }

    if (isDigit(ch)) {
      let end = readNumber(code, i);
      while (end < len && /[A-Za-z%]/.test(code[end]!)) end++;
      pushToken(tokens, "number", code.slice(i, end));
      i = end;
      continue;
    }

    if (/[A-Za-z_-]/.test(ch)) {
      let end = i + 1;
      while (end < len && /[A-Za-z0-9_-]/.test(code[end]!)) end++;
      const word = code.slice(i, end);
      let look = end;
      while (look < len && code[look] === " ") look++;
      if (code[look] === "(") {
        pushToken(tokens, "func", word);
      } else if (code[look] === ":") {
        pushToken(tokens, "func", word);
      } else {
        pushToken(tokens, "plain", word);
      }
      i = end;
      continue;
    }

    if ("{}:;(),>+~*".includes(ch)) {
      pushToken(tokens, "operator", ch);
      i++;
      continue;
    }

    pushToken(tokens, "plain", ch);
    i++;
  }

  return tokens;
}

function tokenizeHtml(code: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;
  const len = code.length;

  while (i < len) {
    if (code.startsWith("<!--", i)) {
      const close = code.indexOf("-->", i + 4);
      const end = close === -1 ? len : close + 3;
      pushToken(tokens, "comment", code.slice(i, end));
      i = end;
      continue;
    }

    if (code[i] === "<") {
      // Tag opening or closing
      let j = i + 1;
      pushToken(tokens, "operator", "<");
      if (code[j] === "/" || code[j] === "!") {
        pushToken(tokens, "operator", code[j]!);
        j++;
      }
      const nameStart = j;
      while (j < len && /[A-Za-z0-9:_-]/.test(code[j]!)) j++;
      if (j > nameStart) {
        pushToken(tokens, "keyword", code.slice(nameStart, j));
      }
      // Attributes inside tag
      while (j < len && code[j] !== ">") {
        const ch = code[j]!;
        if (ch === '"' || ch === "'") {
          const end = readQuoted(code, j, ch, true);
          pushToken(tokens, "string", code.slice(j, end));
          j = end;
        } else if (ch === "/" || ch === "=") {
          pushToken(tokens, "operator", ch);
          j++;
        } else if (/[A-Za-z_:@-]/.test(ch)) {
          const attrStart = j;
          while (j < len && /[A-Za-z0-9_:.-]/.test(code[j]!)) j++;
          pushToken(tokens, "type", code.slice(attrStart, j));
        } else {
          pushToken(tokens, "plain", ch);
          j++;
        }
      }
      if (j < len && code[j] === ">") {
        pushToken(tokens, "operator", ">");
        j++;
      }
      i = j;
      continue;
    }

    const nextTag = code.indexOf("<", i);
    const end = nextTag === -1 ? len : nextTag;
    pushToken(tokens, "plain", code.slice(i, end));
    i = end;
  }

  return tokens;
}

function tokenizeYaml(code: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;
  const len = code.length;

  while (i < len) {
    const nl = code.indexOf("\n", i);
    const end = nl === -1 ? len : nl + 1;
    const line = code.slice(i, end);

    const trimmed = line.trimStart();
    if (trimmed.startsWith("#")) {
      pushToken(tokens, "comment", line);
      i = end;
      continue;
    }

    const colonIdx = line.indexOf(":");
    if (colonIdx > 0 && (line[colonIdx + 1] === " " || line[colonIdx + 1] === "\n" || colonIdx === line.length - 1)) {
      const prefix = line.slice(0, colonIdx);
      const rest = line.slice(colonIdx + 1);
      pushToken(tokens, "func", prefix);
      pushToken(tokens, "operator", ":");
      // Highlight value simply
      const valTrimmed = rest.trim();
      if (valTrimmed === "true" || valTrimmed === "false" || valTrimmed === "null") {
        pushToken(tokens, "keyword", rest);
      } else if (/^-?\d+(\.\d+)?$/.test(valTrimmed)) {
        pushToken(tokens, "number", rest);
      } else if (
        (valTrimmed.startsWith('"') && valTrimmed.endsWith('"')) ||
        (valTrimmed.startsWith("'") && valTrimmed.endsWith("'"))
      ) {
        pushToken(tokens, "string", rest);
      } else {
        pushToken(tokens, "plain", rest);
      }
      i = end;
      continue;
    }

    pushToken(tokens, "plain", line);
    i = end;
  }

  return tokens;
}

function tokenizeBash(code: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;
  const len = code.length;
  let atCommandStart = true;

  while (i < len) {
    const ch = code[i]!;

    if (ch === "\n") {
      pushToken(tokens, "plain", ch);
      atCommandStart = true;
      i++;
      continue;
    }

    if (ch === " " || ch === "\t") {
      pushToken(tokens, "plain", ch);
      i++;
      continue;
    }

    if (ch === "#") {
      const nl = code.indexOf("\n", i);
      const end = nl === -1 ? len : nl;
      pushToken(tokens, "comment", code.slice(i, end));
      i = end;
      continue;
    }

    if (ch === '"' || ch === "'" || ch === "`") {
      const end = readQuoted(code, i, ch, true);
      pushToken(tokens, "string", code.slice(i, end));
      atCommandStart = false;
      i = end;
      continue;
    }

    if (ch === "$") {
      let end = i + 1;
      if (code[end] === "{") {
        const close = code.indexOf("}", end + 1);
        end = close === -1 ? len : close + 1;
      } else if (code[end] === "(") {
        pushToken(tokens, "operator", "$(");
        i += 2;
        atCommandStart = true;
        continue;
      } else {
        while (end < len && /[A-Za-z0-9_?@#*$!-]/.test(code[end]!)) end++;
      }
      pushToken(tokens, "type", code.slice(i, end));
      atCommandStart = false;
      i = end;
      continue;
    }

    if ("|&;<>()".includes(ch)) {
      let end = i + 1;
      if ((ch === "&" || ch === "|" || ch === ">" || ch === "<") && code[end] === ch) {
        end++;
      }
      pushToken(tokens, "operator", code.slice(i, end));
      atCommandStart = ch === "|" || ch === "&" || ch === ";";
      i = end;
      continue;
    }

    if (ch === "-" && i + 1 < len && /[A-Za-z0-9-]/.test(code[i + 1]!)) {
      let end = i + 1;
      while (end < len && /[A-Za-z0-9_=-]/.test(code[end]!)) end++;
      pushToken(tokens, "type", code.slice(i, end));
      atCommandStart = false;
      i = end;
      continue;
    }

    if (isDigit(ch) && !atCommandStart) {
      const end = readNumber(code, i);
      pushToken(tokens, "number", code.slice(i, end));
      i = end;
      continue;
    }

    if (/[A-Za-z_./-]/.test(ch)) {
      let end = i + 1;
      while (end < len && /[A-Za-z0-9_./:-]/.test(code[end]!)) end++;
      const word = code.slice(i, end);
      if (BASH_KEYWORDS.has(word)) {
        pushToken(tokens, "keyword", word);
      } else if (atCommandStart && BASH_BUILTINS.has(word)) {
        pushToken(tokens, "func", word);
      } else if (code[end] === "=") {
        pushToken(tokens, "type", word);
      } else if (atCommandStart) {
        pushToken(tokens, "func", word);
      } else {
        pushToken(tokens, "plain", word);
      }
      atCommandStart = false;
      i = end;
      continue;
    }

    pushToken(tokens, "plain", ch);
    atCommandStart = false;
    i++;
  }

  return tokens;
}

function tokenizeGenericCode(
  code: string,
  lang: "ts" | "python" | "rust" | "go" | "sql",
): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;
  const len = code.length;

  const keywords =
    lang === "ts"
      ? TS_KEYWORDS
      : lang === "python"
        ? PYTHON_KEYWORDS
        : lang === "rust"
          ? RUST_KEYWORDS
          : lang === "go"
            ? GO_KEYWORDS
            : SQL_KEYWORDS;

  const types =
    lang === "ts"
      ? TS_TYPES
      : lang === "python"
        ? PYTHON_TYPES
        : lang === "rust"
          ? RUST_TYPES
          : lang === "go"
            ? GO_TYPES
            : SQL_TYPES;

  while (i < len) {
    const ch = code[i]!;

    // Single-line comments
    if (
      ((lang === "ts" || lang === "rust" || lang === "go") && ch === "/" && code[i + 1] === "/") ||
      (lang === "python" && ch === "#") ||
      (lang === "sql" && ch === "-" && code[i + 1] === "-")
    ) {
      const nl = code.indexOf("\n", i);
      const end = nl === -1 ? len : nl;
      pushToken(tokens, "comment", code.slice(i, end));
      i = end;
      continue;
    }

    // Block comments
    if (
      (lang === "ts" || lang === "rust" || lang === "go" || lang === "sql") &&
      ch === "/" &&
      code[i + 1] === "*"
    ) {
      const close = code.indexOf("*/", i + 2);
      const end = close === -1 ? len : close + 2;
      pushToken(tokens, "comment", code.slice(i, end));
      i = end;
      continue;
    }

    // Python triple-quoted strings
    if (
      lang === "python" &&
      ((ch === '"' && code[i + 1] === '"' && code[i + 2] === '"') ||
        (ch === "'" && code[i + 1] === "'" && code[i + 2] === "'"))
    ) {
      const delim = ch + ch + ch;
      const close = code.indexOf(delim, i + 3);
      const end = close === -1 ? len : close + 3;
      pushToken(tokens, "string", code.slice(i, end));
      i = end;
      continue;
    }

    // Quoted strings & template literals
    if (ch === '"' || ch === "'" || (ch === "`" && (lang === "ts" || lang === "go"))) {
      // Rust lifetimes like `'a` should not be treated as unterminated strings
      if (lang === "rust" && ch === "'" && i + 1 < len && /[A-Za-z_]/.test(code[i + 1]!) && code[i + 2] !== "'") {
        let end = i + 2;
        while (end < len && /[A-Za-z0-9_]/.test(code[end]!)) end++;
        pushToken(tokens, "type", code.slice(i, end));
        i = end;
        continue;
      }
      const end = readQuoted(code, i, ch, ch === "`");
      pushToken(tokens, "string", code.slice(i, end));
      i = end;
      continue;
    }

    // Decorators / attributes
    if ((lang === "ts" || lang === "python") && ch === "@" && i + 1 < len && isIdentStart(code[i + 1]!)) {
      let end = i + 2;
      while (end < len && isIdentPart(code[end]!)) end++;
      pushToken(tokens, "type", code.slice(i, end));
      i = end;
      continue;
    }

    // Numbers
    if (isDigit(ch)) {
      const end = readNumber(code, i);
      pushToken(tokens, "number", code.slice(i, end));
      i = end;
      continue;
    }

    // Identifiers, keywords, types, function calls
    if (isIdentStart(ch)) {
      let end = i + 1;
      while (end < len && isIdentPart(code[end]!)) end++;
      const word = code.slice(i, end);
      const lookup = lang === "sql" ? word.toUpperCase() : word;

      if (keywords.has(lookup)) {
        pushToken(tokens, "keyword", word);
      } else if (types.has(lookup)) {
        pushToken(tokens, "type", word);
      } else if (code[end] === "(") {
        pushToken(tokens, "func", word);
      } else if (
        lang !== "sql" &&
        word.length > 1 &&
        word[0]! >= "A" &&
        word[0]! <= "Z" &&
        /[a-z]/.test(word)
      ) {
        // PascalCase identifiers are typically types / components / classes
        pushToken(tokens, "type", word);
      } else {
        pushToken(tokens, "plain", word);
      }
      i = end;
      continue;
    }

    // Operators & punctuation
    if ("=+-*/%!<>|&^~?:".includes(ch)) {
      pushToken(tokens, "operator", ch);
      i++;
      continue;
    }

    pushToken(tokens, "plain", ch);
    i++;
  }

  return tokens;
}

/**
 * Tokenize a code snippet into lossless syntax tokens.
 */
export function tokenizeCode(code: string, language?: string): SyntaxToken[] {
  if (code.length === 0) return [];
  const norm = normalizeLanguage(language);

  switch (norm) {
    case "diff":
      return tokenizeDiff(code);
    case "json":
      return tokenizeJson(code);
    case "css":
      return tokenizeCss(code);
    case "html":
      return tokenizeHtml(code);
    case "yaml":
      return tokenizeYaml(code);
    case "bash":
      return tokenizeBash(code);
    case "ts":
    case "python":
    case "rust":
    case "go":
    case "sql":
      return tokenizeGenericCode(code, norm);
    case "plain":
    default:
      return [{ type: "plain", value: code }];
  }
}

/**
 * Split a flat token stream into per-line token arrays so line numbers can be
 * rendered cleanly without losing multi-line comment or template-string colors.
 */
export function splitTokensByLine(tokens: SyntaxToken[]): SyntaxToken[][] {
  const lines: SyntaxToken[][] = [[]];

  for (const token of tokens) {
    if (!token.value.includes("\n")) {
      lines[lines.length - 1]!.push(token);
      continue;
    }
    const parts = token.value.split("\n");
    for (let idx = 0; idx < parts.length; idx++) {
      const part = parts[idx]!;
      if (part.length > 0) {
        lines[lines.length - 1]!.push({ type: token.type, value: part });
      }
      if (idx < parts.length - 1) {
        lines.push([]);
      }
    }
  }

  return lines;
}
