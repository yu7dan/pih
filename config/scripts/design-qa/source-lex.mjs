// Minimal JS/TS lexer for QA scans: strips comments and string contents while keeping
// offsets/newlines intact, and returns string/template literal tokens. No parser dependency.

const REGEX_PREFIX_CHARS = new Set('=(:,[!&|?{};+-*%<>~^'.split(''))
const REGEX_PREFIX_WORDS = new Set([
  'return',
  'case',
  'throw',
  'typeof',
  'instanceof',
  'in',
  'of',
  'new',
  'delete',
  'void',
  'yield',
  'await'
])

function isIdentifierChar(char) {
  return char !== undefined && /[A-Za-z0-9_$]/.test(char)
}

function previousSignificant(text, offset) {
  let index = offset - 1
  while (index >= 0 && /\s/.test(text[index])) {
    index -= 1
  }
  return index
}

function looksLikeRegexStart(text, offset) {
  const previous = previousSignificant(text, offset)
  if (previous < 0) {
    return true
  }
  const char = text[previous]
  if (REGEX_PREFIX_CHARS.has(char)) {
    return true
  }
  if (!isIdentifierChar(char)) {
    return false
  }
  let start = previous
  while (start > 0 && isIdentifierChar(text[start - 1])) {
    start -= 1
  }
  return REGEX_PREFIX_WORDS.has(text.slice(start, previous + 1))
}

function blankRange(chars, start, end) {
  for (let index = start; index < end; index += 1) {
    if (chars[index] !== '\n' && chars[index] !== '\r') {
      chars[index] = ' '
    }
  }
}

export function lexSource(text) {
  const maskedChars = [...text]
  const tokens = []
  let index = 0

  scanCode()

  function consumeTemplate(start) {
    // Consume a template literal including nested `${...}` expressions; token value keeps raw text.
    let cursor = start + 1
    while (cursor < text.length) {
      const char = text[cursor]
      if (char === '\\') {
        cursor += 2
        continue
      }
      if (char === '`') {
        cursor += 1
        break
      }
      if (char === '$' && text[cursor + 1] === '{') {
        cursor += 2
        let depth = 1
        while (cursor < text.length && depth > 0) {
          const inner = text[cursor]
          if (inner === '\\') {
            cursor += 2
            continue
          }
          if (inner === '"' || inner === "'") {
            const quote = inner
            cursor += 1
            while (cursor < text.length) {
              if (text[cursor] === '\\') {
                cursor += 2
                continue
              }
              if (text[cursor] === quote) {
                cursor += 1
                break
              }
              cursor += 1
            }
            continue
          }
          if (inner === '`') {
            cursor = consumeNestedTemplate(cursor)
            continue
          }
          if (inner === '{') {
            depth += 1
          } else if (inner === '}') {
            depth -= 1
          }
          cursor += 1
        }
        continue
      }
      cursor += 1
    }
    return cursor
  }

  function consumeNestedTemplate(start) {
    let cursor = start + 1
    while (cursor < text.length) {
      if (text[cursor] === '\\') {
        cursor += 2
        continue
      }
      if (text[cursor] === '`') {
        return cursor + 1
      }
      if (text[cursor] === '$' && text[cursor + 1] === '{') {
        return consumeTemplate(start)
      }
      cursor += 1
    }
    return cursor
  }

  function scanCode() {
    while (index < text.length) {
      const char = text[index]
      const next = text[index + 1]
      if (char === '/' && next === '/') {
        const start = index
        while (index < text.length && text[index] !== '\n') {
          index += 1
        }
        blankRange(maskedChars, start, index)
        continue
      }
      if (char === '/' && next === '*') {
        const start = index
        index += 2
        while (index < text.length && !(text[index] === '*' && text[index + 1] === '/')) {
          index += 1
        }
        index = Math.min(text.length, index + 2)
        blankRange(maskedChars, start, index)
        continue
      }
      if (char === '"' || char === "'") {
        const start = index
        const quote = char
        index += 1
        while (index < text.length) {
          if (text[index] === '\\') {
            index += 2
            continue
          }
          if (text[index] === quote) {
            index += 1
            break
          }
          if (text[index] === '\n') {
            break
          }
          index += 1
        }
        const end = Math.min(index, text.length)
        tokens.push({
          kind: 'string',
          value: text.slice(start + 1, Math.max(start + 1, end - 1)),
          start,
          end
        })
        blankRange(maskedChars, start, end)
        continue
      }
      if (char === '`') {
        const start = index
        const end = consumeTemplate(start)
        index = end
        tokens.push({
          kind: 'template',
          value: text.slice(start + 1, Math.max(start + 1, end - 1)),
          start,
          end
        })
        blankRange(maskedChars, start, end)
        continue
      }
      if (char === '/' && looksLikeRegexStart(text, index)) {
        const start = index
        index += 1
        let inClass = false
        while (index < text.length) {
          const inner = text[index]
          if (inner === '\\') {
            index += 2
            continue
          }
          if (inner === '[') {
            inClass = true
          } else if (inner === ']') {
            inClass = false
          } else if (inner === '/' && !inClass) {
            index += 1
            break
          } else if (inner === '\n') {
            break
          }
          index += 1
        }
        // Flags are code, not part of the literal; mask only the regex literal.
        blankRange(maskedChars, start, index)
        continue
      }
      if (char === '#' || char === '@' || isIdentifierChar(char)) {
        // Keep identifiers and decorators as code; nothing to do.
      }
      index += 1
    }
  }

  return { masked: maskedChars.join(''), tokens }
}

function isModuleSpecifierContext(text, tokenStart) {
  const before = text.slice(Math.max(0, tokenStart - 200), tokenStart)
  return /(?:\bfrom|\bimport|\brequire(?:\s*\.\s*resolve)?)\s*\(?\s*$/.test(before)
}

/** String/template tokens excluding import specifiers and empty strings. */
export function userLiteralTokens(text, lex = lexSource(text)) {
  return lex.tokens.filter((token) => {
    if (token.value.trim() === '' || isModuleSpecifierContext(text, token.start)) {
      return false
    }
    return true
  })
}

function findMatchingParen(masked, openParen) {
  let depth = 0
  for (let index = openParen; index < masked.length; index += 1) {
    const char = masked[index]
    if (char === '(') {
      depth += 1
    } else if (char === ')') {
      depth -= 1
      if (depth === 0) {
        return index
      }
    }
  }
  return -1
}

function splitTopLevelArgs(masked, start, end) {
  const args = []
  let depth = 0
  let argStart = start
  for (let index = start; index < end; index += 1) {
    const char = masked[index]
    if (char === '(' || char === '[' || char === '{') {
      depth += 1
    } else if (char === ')' || char === ']' || char === '}') {
      depth -= 1
    } else if (char === ',' && depth === 0) {
      args.push([argStart, index])
      argStart = index + 1
    }
  }
  args.push([argStart, end])
  return args
}

/**
 * Extracts the second (English default) argument of `translate(`/`t(` calls.
 * Returns tokens with `call` and `argStart`/`argEnd` positions.
 */
export function translateDefaultTokens(text, lex = lexSource(text)) {
  const { masked, tokens } = lex
  const callPattern = /(?<![.\w$])(?:translate|t)\s*\(/g
  const results = []
  for (const match of masked.matchAll(callPattern)) {
    const openParen = masked.indexOf('(', match.index)
    const closeParen = findMatchingParen(masked, openParen)
    if (closeParen < 0) {
      continue
    }
    const args = splitTopLevelArgs(masked, openParen + 1, closeParen)
    if (args.length < 2) {
      continue
    }
    const [argStart, argEnd] = args[1]
    // First token inside the default argument must itself be a string/template literal.
    const token = tokens.find((candidate) => candidate.start >= argStart && candidate.end <= argEnd)
    if (!token) {
      continue
    }
    const prefix = masked.slice(argStart, token.start)
    if (prefix.trim() !== '' || !/^['"`]/.test(text.slice(token.start, token.start + 1))) {
      continue
    }
    results.push({
      ...token,
      call: match[0].replace(/\s*\($/, ''),
      argStart,
      argEnd
    })
  }
  return results
}
