#!/usr/bin/env node
// Wave 4 QA acceptance runner: static scans + optional tests + hidden CDP screenshot matrix,
// emits a single deadline-friendly summary.
//
// Usage:
//   node config/scripts/design-qa/run-acceptance.mjs [--out dir] [--with-tests]
//     [--test-command "pnpm check:changed"] [--skip-cdp] [--skip-scans] [--theme both]
//     [--cdp-timeout sec] [--json]
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { designQaDir, defaultOutDir, parseFlags, repoRoot } from './lib.mjs'

const { values } = parseFlags(process.argv.slice(2), {
  out: 'string',
  'with-tests': 'boolean',
  'test-command': 'string',
  'skip-cdp': 'boolean',
  'skip-scans': 'boolean',
  theme: 'string',
  'cdp-timeout': 'string',
  json: 'boolean',
  help: 'boolean'
})

if (values.help) {
  console.log(
    'Usage: node config/scripts/design-qa/run-acceptance.mjs [--out dir] [--with-tests] [--test-command cmd] [--skip-cdp] [--skip-scans] [--theme both] [--cdp-timeout sec] [--json]'
  )
  process.exit(0)
}

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+$/, '')
const outDir = path.resolve(values.out ?? path.join(defaultOutDir, `acceptance-${stamp}`))
mkdirSync(outDir, { recursive: true })

const summary = {
  startedAt: new Date().toISOString(),
  outDir,
  stages: [],
  ok: true
}

function tail(text, lines = 25) {
  return text.trimEnd().split('\n').slice(-lines).join('\n')
}

function runStage({ name, command, args, cwd = repoRoot, timeoutMs = 600_000, parser }) {
  const started = Date.now()
  const result = spawnSync(command, args, {
    cwd,
    env: { ...process.env, ORCA_BACKGROUND_LAUNCH: '1' },
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 32 * 1024 * 1024
  })
  const stdout = result.stdout ?? ''
  const stderr = result.stderr ?? ''
  const durationMs = Date.now() - started
  const parsed = parser ? parser({ stdout, stderr, status: result.status, outDir }) : null
  const ok = result.status === 0 && (parsed?.ok ?? true)
  const stage = {
    name,
    command: [command, ...args].join(' '),
    status: result.status,
    signal: result.signal ?? null,
    durationMs,
    ok,
    ...(parsed ? { details: parsed } : {})
  }
  summary.stages.push(stage)
  if (!ok) {
    summary.ok = false
    stage.errorTail = tail([stdout, stderr].filter(Boolean).join('\n'))
  }
  console.log(
    `${ok ? 'PASS' : 'FAIL'} ${name} (${(durationMs / 1000).toFixed(1)}s)${
      parsed?.headline ? ` — ${parsed.headline}` : ''
    }`
  )
  if (!ok && stage.errorTail) {
    console.log(stage.errorTail)
  }
  writeFileSync(
    path.join(outDir, 'acceptance-summary.json'),
    `${JSON.stringify(summary, null, 2)}\n`
  )
  return stage
}

function runScan(script, extraArgs = []) {
  return runStage({
    name: path.basename(script, '.mjs'),
    command: process.execPath,
    args: [path.join(designQaDir, script), ...extraArgs],
    parser: ({ stdout, stderr, status }) => {
      const lines = stdout.trim().split('\n').filter(Boolean)
      const headline = lines.find(Boolean) ?? ''
      return { ok: status === 0, headline, stderrTail: tail(stderr, 8) }
    }
  })
}

if (!values['skip-scans']) {
  runScan('brand-leak-scan.mjs', ['--samples', '10'])
  runScan('token-palette-scan.mjs', ['--top', '10'])
  runScan('motion-reduce-scan.mjs', ['--top', '10'])
}

if (values['with-tests']) {
  const testCommand = values['test-command'] ?? 'pnpm check:changed'
  const started = Date.now()
  const result = spawnSync(testCommand, {
    cwd: repoRoot,
    env: { ...process.env, ORCA_BACKGROUND_LAUNCH: '1' },
    encoding: 'utf8',
    shell: true,
    timeout: 30 * 60 * 1000,
    maxBuffer: 64 * 1024 * 1024
  })
  const ok = result.status === 0
  const stage = {
    name: 'tests',
    command: testCommand,
    status: result.status,
    durationMs: Date.now() - started,
    ok
  }
  summary.stages.push(stage)
  if (!ok) {
    summary.ok = false
    stage.errorTail = tail(`${result.stdout ?? ''}\n${result.stderr ?? ''}`)
  }
  console.log(`${ok ? 'PASS' : 'FAIL'} tests (${(stage.durationMs / 1000).toFixed(1)}s)`)
  if (!ok) {
    console.log(stage.errorTail)
  }
  writeFileSync(
    path.join(outDir, 'acceptance-summary.json'),
    `${JSON.stringify(summary, null, 2)}\n`
  )
}

if (!values['skip-cdp']) {
  const cdpOut = path.join(outDir, 'cdp')
  const args = [
    path.join(designQaDir, 'cdp-hidden-screenshots.mjs'),
    '--out',
    cdpOut,
    '--theme',
    values.theme ?? 'both',
    '--timeout',
    values['cdp-timeout'] ?? '300',
    '--strict'
  ]
  runStage({
    name: 'cdp-screenshot-matrix',
    command: process.execPath,
    args,
    timeoutMs: (Number(values['cdp-timeout'] ?? 300) + 90) * 1000,
    parser: ({ status, stdout, stderr }) => {
      const manifestPath = path.join(cdpOut, 'manifest.json')
      const manifest = existsSync(manifestPath)
        ? JSON.parse(readFileSync(manifestPath, 'utf8'))
        : null
      const shots = manifest?.shots?.length ?? 0
      const failures = manifest?.failures?.length ?? 0
      const fatal = manifest?.fatal ?? null
      const lines = stdout.split('\n').filter((line) => line.startsWith('[design-qa]'))
      return {
        ok: status === 0 && !fatal && failures === 0,
        headline: fatal
          ? `fatal: ${fatal}`
          : `${shots} screenshot(s), ${failures} surface failure(s)`,
        manifestPath: existsSync(manifestPath) ? manifestPath : null,
        shots,
        failures: manifest?.failures ?? [],
        pageErrors: manifest?.pageErrors ?? [],
        stderrTail: tail(stderr, 8),
        logTail: lines.slice(-8)
      }
    }
  })
}

summary.finishedAt = new Date().toISOString()
writeFileSync(path.join(outDir, 'acceptance-summary.json'), `${JSON.stringify(summary, null, 2)}\n`)

if (values.json) {
  console.log(JSON.stringify(summary, null, 2))
} else {
  console.log(`\nAcceptance summary: ${summary.ok ? 'PASS' : 'FAIL'}`)
  for (const stage of summary.stages) {
    console.log(`  ${stage.ok ? 'PASS' : 'FAIL'}  ${stage.name}`)
  }
  console.log(`Summary JSON: ${path.join(outDir, 'acceptance-summary.json')}`)
}
process.exitCode = summary.ok ? 0 : 1
