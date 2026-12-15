import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const repoRoot = path.resolve(import.meta.dirname, '../../..')
export const designQaDir = path.join(repoRoot, 'config', 'scripts', 'design-qa')
export const baselinePath = path.join(designQaDir, 'baselines.json')
// Outside the repo so screenshot artifacts never appear as uncommitted files.
export const defaultOutDir = path.join(os.tmpdir(), 'pih-design-qa')

const ALWAYS_SKIPPED_DIR_NAMES = new Set(['node_modules', '.git', 'dist', 'out', '.cache'])

/** Repo-relative POSIX path, stable across platforms and cheap to match. */
export function relativePath(file) {
  return path.relative(repoRoot, file).split(path.sep).join('/')
}

export function walkFiles(dir, options = {}) {
  const { extensions, exclude = () => false, skipDirNames = ALWAYS_SKIPPED_DIR_NAMES } = options
  const files = []
  if (!existsSync(dir)) {
    return files
  }
  const visit = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const absolute = path.join(current, entry.name)
      const rel = relativePath(absolute)
      if (entry.isDirectory()) {
        if (skipDirNames.has(entry.name) || exclude(`${rel}/`, true)) {
          continue
        }
        visit(absolute)
        continue
      }
      if (!entry.isFile() || exclude(rel, false)) {
        continue
      }
      if (!extensions || extensions.some((extension) => entry.name.endsWith(extension))) {
        files.push(absolute)
      }
    }
  }
  visit(dir)
  files.sort()
  return files
}

export function readText(file) {
  return readFileSync(file, 'utf8')
}

export function readJson(file) {
  return JSON.parse(readText(file))
}

export function readBaseline() {
  return existsSync(baselinePath) ? readJson(baselinePath) : null
}

export function writeBaseline(data) {
  writeFileSync(baselinePath, `${JSON.stringify(data, null, 2)}\n`)
}

export function lineNumberAt(text, offset) {
  let line = 1
  for (let index = 0; index < offset && index < text.length; index += 1) {
    if (text.charCodeAt(index) === 10) {
      line += 1
    }
  }
  return line
}

export function lineMap(text) {
  const starts = [0]
  for (let index = 0; index < text.length; index += 1) {
    if (text.charCodeAt(index) === 10) {
      starts.push(index + 1)
    }
  }
  return (offset) => {
    let low = 0
    let high = starts.length - 1
    while (low <= high) {
      const mid = (low + high) >> 1
      if (starts[mid] <= offset) {
        low = mid + 1
      } else {
        high = mid - 1
      }
    }
    return high + 1
  }
}

export function parseFlags(argv, definitions) {
  const values = {}
  const positionals = []
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (!arg.startsWith('--')) {
      positionals.push(arg)
      continue
    }
    const [rawKey, inlineValue] = arg.slice(2).split('=', 2)
    const definition = definitions[rawKey]
    if (!definition) {
      throw new Error(`Unknown flag --${rawKey}`)
    }
    if (definition === 'boolean') {
      values[rawKey] = true
      continue
    }
    const value = inlineValue ?? argv[++index]
    if (value === undefined) {
      throw new Error(`Flag --${rawKey} needs a value`)
    }
    values[rawKey] = value
  }
  return { values, positionals }
}

export function formatBytes(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`
}

export function fileSize(file) {
  try {
    return statSync(file).size
  } catch {
    return 0
  }
}

const CDP_THEME_MATRIX = [
  'monochrome-light',
  'monochrome-dark',
  'obsidian-dark',
  'warm-charcoal',
  'daylight-crystal',
  'warm-alabaster'
]

export function resolveCdpThemes(requested = 'both') {
  if (requested === 'matrix') {
    return CDP_THEME_MATRIX
  }
  if (requested === 'both') {
    return ['light', 'dark']
  }
  return requested
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
}
