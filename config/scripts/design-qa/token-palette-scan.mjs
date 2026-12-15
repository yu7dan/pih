#!/usr/bin/env node
// Scans renderer TS/TSX string literals for off-token styling:
// raw Tailwind palette utilities, hex color literals and arbitrary shadow utilities.
// Usage: node config/scripts/design-qa/token-palette-scan.mjs [--json] [--top N] [--update-baseline]
import path from 'node:path'
import {
  designQaDir,
  parseFlags,
  readBaseline,
  readJson,
  readText,
  relativePath,
  repoRoot,
  walkFiles,
  writeBaseline
} from './lib.mjs'
import { lexSource } from './source-lex.mjs'

const PALETTE_COLORS =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'
const PALETTE_PREFIXES =
  'bg|bg-gradient-to-[trbl]|text|border|border-[trblxyse]|ring|ring-offset|from|via|to|fill|stroke|divide|outline|decoration|accent|caret|placeholder|shadow'
const PALETTE_PATTERN = new RegExp(
  String.raw`\b(?:${PALETTE_PREFIXES})-(?:${PALETTE_COLORS})-(?:50|[1-9]00|950)\b`,
  'g'
)
const HEX_PATTERN = /(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g
const SHADOW_PATTERN = /\b(?:drop-)?shadow-\[/g

const { values } = parseFlags(process.argv.slice(2), {
  json: 'boolean',
  top: 'string',
  'update-baseline': 'boolean',
  'no-ratchet': 'boolean'
})
const topCount = Number(values.top ?? 20)

const allowlist = readJson(path.join(designQaDir, 'token-palette-allowlist.json'))
const compile = (entries) =>
  entries.map((entry) => ({ ...entry, regex: new RegExp(entry.pattern) }))
const pathExcludes = compile(allowlist.pathExcludes ?? [])
const hexAllowlist = compile(allowlist.hexPathAllowlist ?? [])
const paletteAllowlist = compile(allowlist.palettePathAllowlist ?? [])
const shadowAllowlist = compile(allowlist.shadowPathAllowlist ?? [])
const isExcludedPath = (rel, isDirectory) => {
  const subject = isDirectory ? rel.replace(/\/$/, '') : rel
  return pathExcludes.some(({ regex }) => regex.test(subject))
}
const matchesPath = (entries, rel) => entries.some(({ regex }) => regex.test(rel))

function countMatches(value, pattern) {
  pattern.lastIndex = 0
  return [...value.matchAll(pattern)]
}

const LOOSE_PREFILTER = new RegExp(
  String.raw`#[0-9a-fA-F]{3}|shadow-\[|-(?:${PALETTE_COLORS})-[0-9]{2,3}\b`
)

function scan() {
  const files = walkFiles(path.join(repoRoot, 'src/renderer/src'), {
    extensions: ['.ts', '.tsx'],
    exclude: isExcludedPath
  })
  const totals = { palette: 0, hex: 0, shadow: 0, paletteFiles: 0, hexFiles: 0, shadowFiles: 0 }
  const perFile = new Map()
  const samples = { palette: [], hex: [], shadow: [] }

  for (const file of files) {
    const rel = relativePath(file)
    const text = readText(file)
    if (!LOOSE_PREFILTER.test(text)) {
      continue
    }
    const { tokens } = lexSource(text)
    const entry = perFile.get(rel) ?? { palette: 0, hex: 0, shadow: 0 }
    for (const token of tokens) {
      if (!matchesPath(paletteAllowlist, rel)) {
        for (const match of countMatches(token.value, PALETTE_PATTERN)) {
          entry.palette += 1
          totals.palette += 1
          if (samples.palette.length < 200) {
            samples.palette.push({ file: rel, text: match[0] })
          }
        }
      }
      if (!matchesPath(hexAllowlist, rel)) {
        for (const match of countMatches(token.value, HEX_PATTERN)) {
          entry.hex += 1
          totals.hex += 1
          if (samples.hex.length < 200) {
            samples.hex.push({ file: rel, text: match[0] })
          }
        }
      }
      if (!matchesPath(shadowAllowlist, rel)) {
        for (const match of countMatches(token.value, SHADOW_PATTERN)) {
          entry.shadow += 1
          totals.shadow += 1
          if (samples.shadow.length < 200) {
            samples.shadow.push({ file: rel, text: match[0] })
          }
        }
      }
    }
    if (entry.palette || entry.hex || entry.shadow) {
      perFile.set(rel, entry)
    }
  }

  totals.paletteFiles = [...perFile.values()].filter((entry) => entry.palette > 0).length
  totals.hexFiles = [...perFile.values()].filter((entry) => entry.hex > 0).length
  totals.shadowFiles = [...perFile.values()].filter((entry) => entry.shadow > 0).length
  const offenders = [...perFile.entries()]
    .map(([file, entry]) => ({ file, ...entry, total: entry.palette + entry.hex + entry.shadow }))
    .sort((a, b) => b.total - a.total || a.file.localeCompare(b.file))
  return { totals, offenders, samples }
}

function main() {
  const result = scan()
  const baseline = readBaseline()
  const baselineTotals = baseline?.tokenPalette?.totals
  if (values['update-baseline']) {
    writeBaseline({
      ...baseline,
      updatedAt: new Date().toISOString(),
      tokenPalette: { totals: result.totals, offenders: result.offenders.slice(0, 40) }
    })
  }

  const ratchetFailures = []
  if (baselineTotals && !values['update-baseline'] && !values['no-ratchet']) {
    for (const key of ['palette', 'hex', 'shadow']) {
      if (result.totals[key] > baselineTotals[key]) {
        ratchetFailures.push(
          `${key}: ${result.totals[key]} > baseline ${baselineTotals[key]} (+${
            result.totals[key] - baselineTotals[key]
          })`
        )
      }
    }
  }

  if (values.json) {
    console.log(
      JSON.stringify(
        { totals: result.totals, ratchetFailures, top: result.offenders.slice(0, topCount) },
        null,
        2
      )
    )
  } else {
    console.log('Token palette scan (renderer ts/tsx string literals, allowlist-applied)')
    console.log(
      `  Raw Tailwind palette utilities: ${result.totals.palette} in ${result.totals.paletteFiles} files`
    )
    console.log(`  Hex color literals: ${result.totals.hex} in ${result.totals.hexFiles} files`)
    console.log(
      `  Arbitrary shadows: ${result.totals.shadow} in ${result.totals.shadowFiles} files`
    )
    console.log(`\nTop offenders (by total, top ${Math.min(topCount, result.offenders.length)}):`)
    console.log('  total  palette  hex  shadow  file')
    for (const offender of result.offenders.slice(0, topCount)) {
      console.log(
        `  ${String(offender.total).padStart(5)}  ${String(offender.palette).padStart(7)}  ${String(
          offender.hex
        ).padStart(3)}  ${String(offender.shadow).padStart(6)}  ${offender.file}`
      )
    }
    if (ratchetFailures.length > 0) {
      console.log('\nRatchet regression:')
      for (const failure of ratchetFailures) {
        console.log(`  ${failure}`)
      }
    } else if (baselineTotals) {
      console.log('\nRatchet: within baseline')
    }
  }

  if (ratchetFailures.length > 0) {
    process.exitCode = 1
  }
}

main()
