#!/usr/bin/env node
// Scans user-facing English copy for leftover Orca branding (`\bOrca\b`) and `~/.orca` paths.
// Usage: node config/scripts/design-qa/brand-leak-scan.mjs [--json] [--samples N] [--quiet]
import { lexSource, translateDefaultTokens, userLiteralTokens } from './source-lex.mjs'
import { existsSync } from 'node:fs'
import path from 'node:path'
import {
  designQaDir,
  parseFlags,
  readJson,
  readText,
  relativePath,
  repoRoot,
  walkFiles
} from './lib.mjs'

const BRAND_PATTERN = /\bOrca\b/
const PATH_PATTERN = /~\/\.orca(?:-remote)?\b/
const LOOSE_BRAND_PREFILTER = /\bOrca\b|~\/\.orca/

const { values } = parseFlags(process.argv.slice(2), {
  json: 'boolean',
  samples: 'string',
  quiet: 'boolean'
})
const sampleLimit = Number(values.samples ?? 20)

function loadAllowlist() {
  const config = readJson(path.join(designQaDir, 'brand-leak-allowlist.json'))
  const compile = (entries) =>
    entries.map((entry) => ({ ...entry, regex: new RegExp(entry.pattern) }))
  return {
    pathExcludes: compile(config.pathExcludes ?? []),
    pathAllowlist: compile(config.pathAllowlist ?? []),
    stringPatterns: compile(config.stringPatterns ?? [])
  }
}

/** Pure identifiers, paths and long prompt/code blobs are technical literals, not UI copy. */
function isTechnicalLiteral(value) {
  const trimmed = value.trim()
  if (trimmed === 'Orca') {
    return false
  }
  if (!/\s/.test(trimmed)) {
    return true
  }
  if (/^(?:#!|CREATE TABLE|import |export |function |const |curl |printf )/.test(trimmed)) {
    return true
  }
  return trimmed.length > 400 && trimmed.includes('\n')
}

const allowlist = loadAllowlist()
const isExcludedPath = (rel, isDirectory) => {
  const subject = isDirectory ? rel.replace(/\/$/, '') : rel
  return allowlist.pathExcludes.some(({ regex }) => regex.test(subject))
}
const isAllowlistedPath = (rel) => allowlist.pathAllowlist.some(({ regex }) => regex.test(rel))
const isAllowlistedString = (value) =>
  allowlist.stringPatterns.some(({ regex }) => regex.test(value))

export function findLeaksInValue(value) {
  const findings = []
  if (BRAND_PATTERN.test(value)) {
    findings.push({ kind: 'brand' })
  }
  if (PATH_PATTERN.test(value)) {
    findings.push({ kind: 'path' })
  }
  return findings
}

function scanLocaleFile(relPath, sourceName, findings) {
  const absolute = path.join(repoRoot, relPath)
  if (!existsSync(absolute)) {
    return
  }
  const json = JSON.parse(readText(absolute))
  const visit = (value, keyPath) => {
    if (typeof value === 'string') {
      if (isAllowlistedString(value)) {
        return
      }
      for (const finding of findLeaksInValue(value)) {
        findings.push({
          source: sourceName,
          file: relPath,
          line: 1,
          key: keyPath,
          kind: finding.kind,
          text: value
        })
      }
      return
    }
    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        visit(child, keyPath ? `${keyPath}.${key}` : key)
      }
    }
  }
  visit(json, '')
}

function scanRendererInlineDefaults(files, findings) {
  for (const file of files) {
    const rel = relativePath(file)
    if (isAllowlistedPath(rel)) {
      continue
    }
    const text = readText(file)
    if (!LOOSE_BRAND_PREFILTER.test(text)) {
      continue
    }
    const lex = lexSource(text)
    for (const token of translateDefaultTokens(text, lex)) {
      if (isAllowlistedString(token.value)) {
        continue
      }
      const findingsForToken = findLeaksInValue(token.value)
      if (findingsForToken.length === 0) {
        continue
      }
      const line = lineNumber(text, token.start)
      for (const finding of findingsForToken) {
        findings.push({
          source: 'renderer-inline-defaults',
          file: rel,
          line,
          kind: finding.kind,
          call: token.call,
          text: token.value
        })
      }
    }
  }
}

function scanSourceLiterals(files, sourceName, findings) {
  for (const file of files) {
    const rel = relativePath(file)
    if (isAllowlistedPath(rel)) {
      continue
    }
    const text = readText(file)
    if (!LOOSE_BRAND_PREFILTER.test(text)) {
      continue
    }
    for (const token of userLiteralTokens(text)) {
      if (isAllowlistedString(token.value) || isTechnicalLiteral(token.value)) {
        continue
      }
      const matches = findLeaksInValue(token.value)
      if (matches.length === 0) {
        continue
      }
      const line = lineNumber(text, token.start)
      for (const finding of matches) {
        findings.push({
          source: sourceName,
          file: rel,
          line,
          kind: finding.kind,
          text: token.value
        })
      }
    }
  }
}

function lineNumber(text, offset) {
  let line = 1
  for (let index = 0; index < offset && index < text.length; index += 1) {
    if (text.charCodeAt(index) === 10) {
      line += 1
    }
  }
  return line
}

function main() {
  const findings = []
  scanLocaleFile('src/renderer/src/i18n/locales/en.json', 'en.json', findings)
  scanLocaleFile(
    'src/renderer/src/i18n/en-runtime-required.json',
    'en-runtime-required.json',
    findings
  )

  const rendererFiles = walkFiles(path.join(repoRoot, 'src/renderer/src'), {
    extensions: ['.ts', '.tsx'],
    exclude: isExcludedPath
  })
  scanRendererInlineDefaults(rendererFiles, findings)

  const cliFiles = walkFiles(path.join(repoRoot, 'src/cli'), {
    extensions: ['.ts', '.tsx'],
    exclude: isExcludedPath
  })
  scanSourceLiterals(cliFiles, 'cli', findings)

  const mainFiles = walkFiles(path.join(repoRoot, 'src/main'), {
    extensions: ['.ts', '.tsx'],
    exclude: isExcludedPath
  })
  scanSourceLiterals(mainFiles, 'main', findings)

  const bySource = {}
  for (const finding of findings) {
    bySource[finding.source] ??= { brand: 0, path: 0, total: 0 }
    bySource[finding.source][finding.kind] += 1
    bySource[finding.source].total += 1
  }
  const inlineBreaks = {}
  for (const finding of findings) {
    if (finding.source !== 'renderer-inline-defaults') {
      continue
    }
    inlineBreaks[finding.call] = (inlineBreaks[finding.call] ?? 0) + 1
  }

  if (values.json) {
    console.log(
      JSON.stringify({ total: findings.length, bySource, inlineBreaks, findings }, null, 2)
    )
  } else {
    if (!values.quiet) {
      console.log(`Brand leak scan: ${findings.length} finding(s) outside allowlist`)
      for (const [source, counts] of Object.entries(bySource)) {
        const breakdown =
          source === 'renderer-inline-defaults'
            ? ` [${Object.entries(inlineBreaks)
                .map(([call, count]) => `${call}=${count}`)
                .join(', ')}]`
            : ''
        console.log(
          `  ${source}: ${counts.total} (brand=${counts.brand}, path=${counts.path})${breakdown}`
        )
      }
      if (findings.length > 0) {
        console.log(`\nSamples (first ${Math.min(sampleLimit, findings.length)}):`)
        for (const finding of findings.slice(0, sampleLimit)) {
          const location = `${finding.file}:${finding.line}`
          const where = finding.key ? `${location} [${finding.key}]` : location
          const text = finding.text.replace(/\s+/g, ' ').slice(0, 140)
          console.log(`  [${finding.source}:${finding.kind}] ${where} — ${text}`)
        }
      }
    }
  }

  if (findings.length > 0) {
    process.exitCode = 1
  }
}

main()
