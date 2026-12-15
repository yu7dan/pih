#!/usr/bin/env node
// Counts renderer transition utilities that move layout/transform without a motion-reduce guard,
// plus CSS files that declare motion without any prefers-reduced-motion block.
// Usage: node config/scripts/design-qa/motion-reduce-scan.mjs [--json] [--top N] [--update-baseline]
import path from 'node:path'
import {
  parseFlags,
  readBaseline,
  readText,
  relativePath,
  repoRoot,
  walkFiles,
  writeBaseline
} from './lib.mjs'
import { lexSource } from './source-lex.mjs'

const TRANSITION_PATTERN =
  /\btransition-(?:all|transform)\b|\btransition-\[[^\]]*transform[^\]]*\]/g
const MOTION_REDUCE_PATTERN = /motion-reduce:/
const CSS_MOTION_PATTERN = /\b(?:transition|animation)\s*:/
const CSS_REDUCED_MOTION_PATTERN = /@media\s*\(\s*prefers-reduced-motion\s*:/

const { values } = parseFlags(process.argv.slice(2), {
  json: 'boolean',
  top: 'string',
  'update-baseline': 'boolean',
  'no-ratchet': 'boolean'
})
const topCount = Number(values.top ?? 20)

function isExcludedPath(rel, isDirectory) {
  const subject = isDirectory ? rel.replace(/\/$/, '') : rel
  if (/(^|\/)(__tests__|__fixtures__|test-fixtures|testing)(\/|$)/.test(subject)) {
    return true
  }
  return /\.(test|spec|fixture|performance\.test)\.[cm]?[jt]sx?$/.test(subject)
}

function findEnclosingExpression(masked, offset) {
  let depth = 0
  let open = -1
  for (let index = offset - 1; index >= 0 && offset - index < 4000; index -= 1) {
    const char = masked[index]
    if (char === ')' || char === ']' || char === '}') {
      depth += 1
      continue
    }
    if (char === '(' || char === '[' || char === '{') {
      if (depth === 0) {
        open = index
        break
      }
      depth -= 1
    }
  }
  if (open < 0) {
    return [offset, offset]
  }
  const opener = masked[open]
  const closer = opener === '(' ? ')' : opener === '[' ? ']' : '}'
  let localDepth = 0
  for (let index = open; index < masked.length; index += 1) {
    const char = masked[index]
    if (char === opener) {
      localDepth += 1
    } else if (char === closer) {
      localDepth -= 1
      if (localDepth === 0) {
        return [open, index]
      }
    }
  }
  return [open, masked.length - 1]
}

function scanTsx() {
  const files = walkFiles(path.join(repoRoot, 'src/renderer/src'), {
    extensions: ['.ts', '.tsx'],
    exclude: isExcludedPath
  })
  const perFile = new Map()
  let guarded = 0
  let unguarded = 0
  const samples = []

  for (const file of files) {
    const rel = relativePath(file)
    const text = readText(file)
    if (!TRANSITION_PATTERN.test(text)) {
      TRANSITION_PATTERN.lastIndex = 0
      continue
    }
    TRANSITION_PATTERN.lastIndex = 0
    const lex = lexSource(text)
    const { masked, tokens } = lex
    let fileGuarded = 0
    let fileUnguarded = 0
    for (const token of tokens) {
      for (const match of token.value.matchAll(TRANSITION_PATTERN)) {
        let isGuarded = MOTION_REDUCE_PATTERN.test(token.value)
        if (!isGuarded) {
          const [scopeStart, scopeEnd] = findEnclosingExpression(
            masked,
            token.start + Math.max(0, match.index ?? 0)
          )
          isGuarded = tokens.some(
            (candidate) =>
              candidate.start >= scopeStart &&
              candidate.end <= scopeEnd &&
              MOTION_REDUCE_PATTERN.test(candidate.value)
          )
        }
        if (isGuarded) {
          fileGuarded += 1
          guarded += 1
        } else {
          fileUnguarded += 1
          unguarded += 1
          if (samples.length < 200) {
            samples.push({ file: rel, token: match[0], text: token.value.slice(0, 140) })
          }
        }
      }
    }
    if (fileGuarded > 0 || fileUnguarded > 0) {
      perFile.set(rel, { guarded: fileGuarded, unguarded: fileUnguarded })
    }
  }

  const offenders = [...perFile.entries()]
    .filter(([, counts]) => counts.unguarded > 0)
    .map(([file, counts]) => ({ file, ...counts }))
    .sort((a, b) => b.unguarded - a.unguarded || a.file.localeCompare(b.file))
  return { guarded, unguarded, files: perFile.size, offenders, samples }
}

function scanCss() {
  const files = walkFiles(path.join(repoRoot, 'src/renderer/src/assets'), {
    extensions: ['.css'],
    exclude: isExcludedPath
  })
  const declared = []
  const unguarded = []
  for (const file of files) {
    const rel = relativePath(file)
    const text = readText(file)
    const declarations = [...text.matchAll(new RegExp(CSS_MOTION_PATTERN.source, 'g'))].length
    const hasReducedMotion = CSS_REDUCED_MOTION_PATTERN.test(text)
    if (declarations > 0) {
      declared.push({ file: rel, declarations, hasReducedMotion })
      if (!hasReducedMotion) {
        unguarded.push(rel)
      }
    }
  }
  return { files: declared, unguarded }
}

function main() {
  const tsx = scanTsx()
  const css = scanCss()
  const totals = {
    unguarded: tsx.unguarded,
    guarded: tsx.guarded,
    transitionFiles: tsx.files,
    cssFilesWithMotion: css.files.length,
    cssFilesWithoutReducedMotion: css.unguarded.length
  }

  const baseline = readBaseline()
  if (values['update-baseline']) {
    writeBaseline({
      ...baseline,
      updatedAt: new Date().toISOString(),
      motionReduce: { totals, offenders: tsx.offenders.slice(0, 40) }
    })
  }

  const ratchetFailures = []
  const baselineUnguarded = baseline?.motionReduce?.totals?.unguarded
  if (
    baselineUnguarded !== undefined &&
    !values['update-baseline'] &&
    !values['no-ratchet'] &&
    tsx.unguarded > baselineUnguarded
  ) {
    ratchetFailures.push(
      `unguarded transitions: ${tsx.unguarded} > baseline ${baselineUnguarded} (+${
        tsx.unguarded - baselineUnguarded
      })`
    )
  }

  if (values.json) {
    console.log(
      JSON.stringify(
        {
          totals,
          ratchetFailures,
          offenders: tsx.offenders.slice(0, topCount),
          css: css.files,
          cssUnguarded: css.unguarded,
          samples: tsx.samples.slice(0, 50)
        },
        null,
        2
      )
    )
  } else {
    console.log('Motion / reduced-motion scan (renderer ts/tsx + assets css)')
    console.log(
      `  Transition-all/transform usages: ${tsx.guarded + tsx.unguarded} (guarded=${tsx.guarded}, unguarded=${tsx.unguarded}) in ${tsx.files} files`
    )
    console.log(
      `  CSS files with transition/animation: ${css.files.length}; without prefers-reduced-motion block: ${css.unguarded.length}`
    )
    if (css.unguarded.length > 0) {
      for (const file of css.unguarded) {
        console.log(`    css unguarded: ${file}`)
      }
    }
    console.log(`\nUnguarded transition files (top ${Math.min(topCount, tsx.offenders.length)}):`)
    for (const offender of tsx.offenders.slice(0, topCount)) {
      console.log(
        `  ${String(offender.unguarded).padStart(3)} unguarded (${offender.guarded} guarded)  ${offender.file}`
      )
    }
    if (ratchetFailures.length > 0) {
      console.log('\nRatchet regression:')
      for (const failure of ratchetFailures) {
        console.log(`  ${failure}`)
      }
    } else if (baselineUnguarded !== undefined) {
      console.log('\nRatchet: within baseline')
    }
  }

  if (ratchetFailures.length > 0) {
    process.exitCode = 1
  }
}

main()
