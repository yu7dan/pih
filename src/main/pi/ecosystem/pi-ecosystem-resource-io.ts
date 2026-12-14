import { readFile, stat } from 'node:fs/promises'
import { relative, sep } from 'node:path'

const MAX_TEXT_BYTES = 128 * 1024

export type Frontmatter = { name?: string; description?: string; argumentHint?: string }

function unquote(value: string): string {
  const trimmed = value.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

export function parseMarkdownFrontmatter(text: string): {
  frontmatter: Frontmatter
  body: string
} {
  const normalized = text.replace(/^\uFEFF/, '')
  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(normalized)
  if (!match) {
    return { frontmatter: {}, body: normalized }
  }
  const frontmatter: Frontmatter = {}
  for (const line of (match[1] ?? '').split(/\r?\n/)) {
    const parsed = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line)
    if (!parsed) {
      continue
    }
    const key = parsed[1]?.toLowerCase()
    const value = unquote(parsed[2] ?? '')
    if (!value) {
      continue
    }
    if (key === 'name') {
      frontmatter.name = value
    } else if (key === 'description') {
      frontmatter.description = value
    } else if (key === 'argument-hint') {
      frontmatter.argumentHint = value
    }
  }
  return { frontmatter, body: normalized.slice(match[0].length) }
}

export function firstBodyLine(body: string): string | undefined {
  for (const line of body.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (trimmed && !trimmed.startsWith('#')) {
      return trimmed.slice(0, 240)
    }
  }
  return undefined
}

export async function readTextCapped(path: string): Promise<string> {
  const info = await stat(path)
  if (info.size > MAX_TEXT_BYTES) {
    return ''
  }
  return readFile(path, 'utf8')
}

export async function fileMeta(path: string): Promise<{ sizeBytes?: number; modifiedAt?: string }> {
  try {
    const info = await stat(path)
    return { sizeBytes: info.size, modifiedAt: info.mtime.toISOString() }
  } catch {
    return {}
  }
}

export function toRelative(base: string, path: string): string {
  return relative(base, path).split(sep).join('/')
}
