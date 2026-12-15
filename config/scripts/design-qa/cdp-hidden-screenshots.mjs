#!/usr/bin/env node
// Hidden Electron CDP screenshot matrix driver for Wave 4 visual QA.
// Never shows, focuses or activates a window: ORCA_BACKGROUND_LAUNCH=1 is passed to Electron
// and every screenshot is captured from the hidden renderer over CDP.
//
// Usage:
//   node config/scripts/design-qa/cdp-hidden-screenshots.mjs [--out dir] [--theme both|light|dark|matrix|<name,...>]
//        [--only id,id] [--cdp-url url] [--reuse] [--timeout sec] [--strict] [--json]
//        [--keep-profile]
//
// Default self-boot launches the E2E-mode Electron build hidden on a fixed CDP port with an isolated
// profile (build first with `VITE_EXPOSE_STORE=true pnpm exec electron-vite build --mode e2e`, or
// pass --build). --reuse reads out/dev-instance.json cdpUrl (e.g. from an already-running
// `ORCA_BACKGROUND_LAUNCH=1 pnpm dev`); --cdp-url connects to an explicit endpoint.
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { killGroup, killListenersOnPort, killProcessesMatching } from './cdp-process.mjs'
import { createSurfaceRunner } from './cdp-surfaces.mjs'
import { runStreamProbes } from './cdp-stream-probe.mjs'
import { designQaDir, parseFlags, repoRoot, defaultOutDir, resolveCdpThemes } from './lib.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')

const OUTPUT_VIEWPORT = { width: 1440, height: 900 }
const DEFAULT_TIMEOUT_SEC = 240
const PI_STUB = path.join(designQaDir, 'pi-screenshot-stub.mjs')
const DEV_INSTANCE_PATH = path.join(repoRoot, 'out', 'dev-instance.json')

const { values } = parseFlags(process.argv.slice(2), {
  out: 'string',
  theme: 'string',
  only: 'string',
  'cdp-url': 'string',
  reuse: 'boolean',
  timeout: 'string',
  strict: 'boolean',
  json: 'boolean',
  build: 'boolean',
  'keep-profile': 'boolean'
})

const themes = resolveCdpThemes(values.theme)
const onlyIds = values.only
  ? new Set(
      values.only
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
    )
  : null
const timeoutMs = Number(values.timeout ?? DEFAULT_TIMEOUT_SEC) * 1000
const runStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+$/, '')
const outDir = path.resolve(values.out ?? path.join(defaultOutDir, `cdp-${runStamp}`))
mkdirSync(outDir, { recursive: true })
const devLogPath = path.join(outDir, 'dev.log')

const state = {
  isolatedHome: null,
  ownedProcess: null,
  browser: null,
  page: null,
  profileDir: null,
  stubRoot: null,
  repoPath: null,
  cdpPort: null,
  cdpUrl: null,
  devLog: null,
  devLogStream: null,
  cleaned: false
}

function log(message) {
  console.log(`[design-qa] ${message}`)
}

function appendDevLog(chunk) {
  if (state.devLogStream) {
    state.devLogStream.write(chunk)
  }
}

function reserveFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      if (!address || typeof address === 'string') {
        server.close(() => reject(new Error('Could not reserve a loopback port')))
        return
      }
      const port = address.port
      server.close((error) => (error ? reject(error) : resolve(port)))
    })
  })
}

async function isPortOpen(port) {
  if (!port) {
    return false
  }
  const probe = net.createServer()
  try {
    await new Promise((resolve, reject) => {
      probe.once('error', reject)
      probe.listen({ port, host: '127.0.0.1', exclusive: true }, resolve)
    })
    return false
  } catch {
    return true
  } finally {
    probe.close()
  }
}

function makeProfile() {
  const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'pih-design-qa-'))
  const profileDir = path.join(tempRoot, 'profile')
  const repoPath = path.join(tempRoot, 'fixture-repo')
  const stubRoot = path.join(tempRoot, 'pi-stub')
  mkdirSync(profileDir, { recursive: true })
  const requestedHome = path.join(profileDir, 'home')
  mkdirSync(requestedHome, { recursive: true, mode: 0o700 })
  const isolatedHome = realpathSync.native(requestedHome)
  if (process.platform === 'win32') {
    mkdirSync(path.join(isolatedHome, 'AppData', 'Roaming'), { recursive: true })
    mkdirSync(path.join(isolatedHome, 'AppData', 'Local'), { recursive: true })
  }
  state.isolatedHome = isolatedHome
  mkdirSync(path.join(isolatedHome, '.pi', 'agent', 'skills'), { recursive: true })
  // Deterministic shell prompt without host username/machine name in screenshots.
  writeFileSync(
    path.join(isolatedHome, '.zshrc'),
    "PROMPT='pih@design-qa %~ %# '\nRPROMPT=''\nunsetopt PROMPT_SP 2>/dev/null || true\n"
  )
  writeFileSync(path.join(isolatedHome, '.bashrc'), "PS1='pih@design-qa \\w \\$ '\n")
  mkdirSync(path.join(stubRoot, 'sessions'), { recursive: true })
  mkdirSync(repoPath, { recursive: true })
  state.stubRoot = stubRoot
  state.profileDir = profileDir
  state.repoPath = repoPath

  const profile = {
    settings: {
      uiLanguage: 'en',
      telemetry: {
        optedIn: false,
        installId: '00000000-0000-4000-8000-000000000000',
        existedBeforeTelemetryRelease: true
      }
    },
    onboarding: {
      flowVersion: 4,
      closedAt: 1,
      outcome: 'completed',
      lastCompletedStep: 5
    },
    ui: {
      featureTipsSeenIds: [
        'chat-ui-here',
        'bots-teammate',
        'voice-dictation',
        'orca-cli',
        'cmd-j-palette',
        'agent-session-search',
        'chat-ui-here-rollout-v1',
        'chat-ui-here-v2'
      ],
      featureInteractions: {
        'workspace-board': { firstInteractedAt: Date.parse('2026-01-01T00:00:00.000Z') }
      },
      contextualToursSeenIds: [
        'workspace-board',
        'browser',
        'browser-extensions',
        'tasks',
        'automations',
        'workspace-creation'
      ],
      contextualToursAutoEligible: false,
      projectOrderManualDefaultNoticeDismissed: true,
      worktreeCardsIntroNoticeSeen: true,
      browserImportHintHidden: true,
      usagePercentageDisplayChangeNoticeDismissed: true,
      statusBarCompactChangeNoticeDismissed: true,
      codexTerminalServerIsolationNoticeSeen: true
    }
  }
  writeFileSync(path.join(profileDir, 'orca-data.json'), `${JSON.stringify(profile, null, 2)}\n`)

  execFileSync('git', ['init', '-q'], { cwd: repoPath, stdio: 'pipe' })
  execFileSync('git', ['symbolic-ref', 'HEAD', 'refs/heads/main'], { cwd: repoPath, stdio: 'pipe' })
  writeFileSync(
    path.join(repoPath, 'README.md'),
    '# Pih Design QA Fixture\n\nDisposable repo for hidden CDP screenshots.\n'
  )
  mkdirSync(path.join(repoPath, 'src'), { recursive: true })
  writeFileSync(
    path.join(repoPath, 'src', 'app.ts'),
    'export const shell = "Pih design QA fixture"\n'
  )
  const gitEnv = {
    ...process.env,
    GIT_AUTHOR_NAME: 'Pih Design QA',
    GIT_AUTHOR_EMAIL: 'design-qa@pih.invalid',
    GIT_COMMITTER_NAME: 'Pih Design QA',
    GIT_COMMITTER_EMAIL: 'design-qa@pih.invalid'
  }
  execFileSync('git', ['add', '.'], { cwd: repoPath, env: gitEnv, stdio: 'pipe' })
  execFileSync('git', ['commit', '-q', '-m', 'Initial design QA fixture'], {
    cwd: repoPath,
    env: gitEnv,
    stdio: 'pipe'
  })
  return { tempRoot, profileDir, repoPath, stubRoot }
}

function createPiStubBin() {
  if (!state.stubRoot) {
    throw new Error('Profile is not prepared')
  }
  const binDir = path.join(state.stubRoot, 'bin')
  const logFile = path.join(state.stubRoot, 'pi-stub.jsonl')
  const sessions = path.join(state.stubRoot, 'sessions')
  mkdirSync(binDir, { recursive: true })
  mkdirSync(sessions, { recursive: true })
  const isWindows = process.platform === 'win32'
  const wrapperPath = path.join(binDir, isWindows ? 'pi.cmd' : 'pi')
  const command = `"${process.execPath}" "${PI_STUB}" "${logFile}" "${sessions}"`
  const body = isWindows ? `@echo off\r\n${command} %*\r\n` : `#!/bin/sh\nexec ${command} "$@"\n`
  writeFileSync(wrapperPath, body)
  if (!isWindows) {
    execFileSync('chmod', ['755', wrapperPath], { stdio: 'pipe' })
  }
  return { binDir, wrapperPath }
}

function readDevInstanceRecord() {
  try {
    return JSON.parse(readFileSync(DEV_INSTANCE_PATH, 'utf8'))
  } catch {
    return null
  }
}

async function waitForCdpEndpoint(port, child) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (child && child.exitCode !== null && child.exitCode !== undefined) {
      throw new Error(`Electron exited early with code ${child.exitCode}`)
    }
    const probe = await fetch(`http://127.0.0.1:${port}/json/version`).catch(() => null)
    if (probe?.ok) {
      return `http://127.0.0.1:${port}`
    }
    await delay(250)
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for CDP on port ${port}`)
}

function ensureE2EBuild() {
  const mainPath = path.join(repoRoot, 'out', 'main', 'index.js')
  const rendererPath = path.join(repoRoot, 'out', 'renderer', 'index.html')
  if (!values.build && existsSync(mainPath) && existsSync(rendererPath)) {
    return
  }
  if (!values.build && existsSync(mainPath) && !existsSync(rendererPath)) {
    log('out/renderer missing; building E2E-mode Electron app (this can take a few minutes)…')
  } else if (values.build) {
    log('--build: rebuilding E2E-mode Electron app (this can take a few minutes)…')
  } else {
    log('No Electron build found; building E2E-mode Electron app (this can take a few minutes)…')
  }
  const electronViteBin = path.join(
    path.dirname(require.resolve('electron-vite/package.json')),
    'bin',
    'electron-vite.js'
  )
  const result = spawnSync(process.execPath, [electronViteBin, 'build', '--mode', 'e2e'], {
    cwd: repoRoot,
    env: {
      ...process.env,
      ORCA_BACKGROUND_LAUNCH: '1',
      VITE_EXPOSE_STORE: 'true'
    },
    stdio: ['ignore', 'inherit', 'inherit'],
    timeout: 15 * 60 * 1000
  })
  if (result.status !== 0) {
    throw new Error(
      `E2E build failed (status ${result.status ?? 'null'}); run VITE_EXPOSE_STORE=true pnpm exec electron-vite build --mode e2e`
    )
  }
}

function ensureNativeRuntime() {
  const result = spawnSync(
    process.execPath,
    [
      path.join(repoRoot, 'config/scripts/native-build/node-addons/ensure-native-runtime.mjs'),
      '--runtime=electron'
    ],
    {
      cwd: repoRoot,
      env: { ...process.env, ORCA_BACKGROUND_LAUNCH: '1' },
      encoding: 'utf8',
      timeout: 180_000
    }
  )
  if (result.status !== 0) {
    throw new Error(
      `ensure-native-runtime failed (status ${result.status ?? 'null'}): ${(result.stderr ?? '').slice(-800)}`
    )
  }
}

async function launchBuiltHidden() {
  ensureE2EBuild()
  ensureNativeRuntime()
  const stub = createPiStubBin()
  const cdpPort = await reserveFreePort()
  state.cdpPort = cdpPort
  state.devLog = devLogPath
  state.devLogStream = (await import('node:fs')).createWriteStream(devLogPath, { flags: 'a' })
  const electronBinary = require('electron')
  const args = [
    ...(process.platform === 'darwin' ? ['--password-store=basic', '--use-mock-keychain'] : []),
    `--remote-debugging-port=${cdpPort}`,
    repoRoot,
    ...(process.platform === 'darwin' ? ['-ApplePersistenceIgnoreState', 'YES'] : [])
  ]
  const pathKey =
    process.platform === 'win32'
      ? (Object.keys(process.env).find((key) => key.toLowerCase() === 'path') ?? 'Path')
      : 'PATH'
  const piAgentDir = path.join(state.isolatedHome, '.pi', 'agent')
  const env = { ...process.env }
  for (const key of [
    'HOME',
    'USERPROFILE',
    'HOMEDRIVE',
    'HOMEPATH',
    'CODEX_HOME',
    'ORCA_CODEX_HOME',
    'CLAUDE_CONFIG_DIR',
    'ZDOTDIR',
    'ORCA_ORIG_ZDOTDIR',
    'BASH_ENV',
    'ENV',
    'ELECTRON_RUN_AS_NODE',
    'PI_CODING_AGENT_DIR',
    'PIH_PI_CODING_AGENT_DIR'
  ]) {
    delete env[key]
  }
  Object.assign(env, {
    ORCA_BACKGROUND_LAUNCH: '1',
    PIH_DEV_USER_DATA_PATH: state.profileDir,
    HOME: state.isolatedHome,
    USERPROFILE: state.isolatedHome,
    PI_CODING_AGENT_DIR: piAgentDir,
    PIH_PI_CODING_AGENT_DIR: piAgentDir,
    PIH_DEV_INSTANCE_KEY: repoRoot,
    PIH_DEV_REPO_ROOT: repoRoot,
    PIH_DEV_INSTANCE_LABEL: 'design-qa',
    PIH_DEV_DOCK_TITLE: 'Pih: design-qa',
    [pathKey]: [stub.binDir, process.env[pathKey] ?? ''].filter(Boolean).join(path.delimiter)
  })
  if (process.platform === 'darwin') {
    env.ORCA_DISABLE_MACOS_LOGIN_SHELL = '1'
  }
  log(`launching hidden Pih Electron (cdp port ${cdpPort})`)
  const child = spawn(electronBinary, args, {
    cwd: repoRoot,
    env,
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  })
  state.ownedProcess = child
  child.stdout.on('data', (chunk) => appendDevLog(chunk))
  child.stderr.on('data', (chunk) => appendDevLog(chunk))
  child.on('error', (error) => {
    appendDevLog(`\n[design-qa] child error: ${error.message}\n`)
  })
  state.cdpUrl = await waitForCdpEndpoint(cdpPort, child)
  return state.cdpUrl
}

async function connectToApp(cdpUrl) {
  state.cdpUrl = cdpUrl
  const browser = await chromium.connectOverCDP(cdpUrl, { timeout: 30_000 })
  state.browser = browser
  const deadline = Date.now() + timeoutMs
  let page = null
  while (Date.now() < deadline) {
    const pages = browser
      .contexts()
      .flatMap((context) => context.pages())
      .filter((candidate) => /^(?:https?|file):/i.test(candidate.url()))
    page = pages.find((candidate) => /localhost|127\.0\.0\.1/.test(candidate.url())) ?? pages[0]
    if (page) {
      break
    }
    await delay(300)
  }
  if (!page) {
    throw new Error(`No renderer page exposed over CDP at ${cdpUrl}`)
  }
  state.page = page
  page.on('pageerror', (error) => log(`page error: ${error.message.split('\n')[0]}`))
  await page.waitForFunction(() => Boolean(window.__store), undefined, { timeout: timeoutMs })
  await page.waitForFunction(
    () => window.__store.getState().workspaceSessionReady === true,
    undefined,
    { timeout: timeoutMs }
  )
  // Deterministic English copy for screenshots regardless of the host OS locale.
  await page.evaluate(async () => {
    await window.__store.getState().updateSettings({ uiLanguage: 'en' })
  })
  await page.waitForFunction(
    () => window.__store.getState().settings?.uiLanguage === 'en',
    undefined,
    { timeout: 15_000 }
  )
  await page.waitForTimeout(500)
  await page.setViewportSize(OUTPUT_VIEWPORT)
  await page.waitForFunction(
    () => Boolean(document.querySelector('[data-shell-card]')),
    undefined,
    {
      timeout: timeoutMs
    }
  )
  return page
}

async function cleanup() {
  if (state.cleaned) {
    return
  }
  state.cleaned = true
  const browser = state.browser
  state.browser = null
  if (browser) {
    await browser.close().catch(() => {})
  }
  const child = state.ownedProcess
  state.ownedProcess = null
  if (child) {
    const exited = new Promise((resolve) => child.once('exit', resolve))
    killGroup(child.pid, 'SIGTERM')
    await Promise.race([exited, delay(5_000)])
    if (child.exitCode === null && child.signalCode === null) {
      killGroup(child.pid, 'SIGKILL')
      await Promise.race([exited, delay(2_000)])
    }
    killListenersOnPort(state.cdpPort)
    if (state.profileDir) {
      killProcessesMatching(state.profileDir)
    }
    await delay(400)
    if (await isPortOpen(state.cdpPort)) {
      log(`warning: CDP port ${state.cdpPort} is still open after teardown`)
    }
  }
  if (state.devLogStream) {
    await new Promise((resolve) => state.devLogStream.end(resolve)).catch(() => {})
    state.devLogStream = null
  }
  if (!values['keep-profile'] && state.profileDir) {
    const tempRoot = path.dirname(state.profileDir)
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        rmSync(tempRoot, { recursive: true, force: true })
        break
      } catch {
        await delay(300 * (attempt + 1))
      }
    }
  } else if (values['keep-profile']) {
    log(`kept profile at ${path.dirname(state.profileDir)}`)
  }
}

async function main() {
  const manifest = {
    startedAt: new Date().toISOString(),
    viewport: OUTPUT_VIEWPORT,
    themes,
    mode: values['cdp-url'] || values.reuse ? 'reuse' : 'spawn',
    cdpUrl: null,
    profile: null,
    seeded: false,
    shots: [],
    failures: []
  }

  const onSignal = (signal) => {
    log(`received ${signal}, cleaning up`)
    cleanup()
      .finally(() => process.exit(signal === 'SIGINT' ? 130 : 143))
      .catch(() => process.exit(1))
  }
  process.once('SIGINT', () => onSignal('SIGINT'))
  process.once('SIGTERM', () => onSignal('SIGTERM'))

  try {
    let cdpUrl = values['cdp-url']
    if (!cdpUrl && values.reuse) {
      const record = readDevInstanceRecord()
      if (!record?.cdpUrl) {
        throw new Error(`--reuse needs ${DEV_INSTANCE_PATH} with cdpUrl`)
      }
      cdpUrl = record.cdpUrl
    }
    if (!cdpUrl) {
      const { profileDir } = makeProfile()
      manifest.profile = profileDir
      cdpUrl = await launchBuiltHidden()
    } else {
      manifest.mode = 'reuse'
      // Reuse mode never owns or kills the existing app/profile.
      const record = readDevInstanceRecord()
      if (record?.userData) {
        manifest.profile = record.userData
      }
    }
    manifest.cdpUrl = cdpUrl
    const page = await connectToApp(cdpUrl)
    const pageErrors = []
    page.on('pageerror', (error) => pageErrors.push(error.message))
    const surfaces = createSurfaceRunner({
      page,
      outDir,
      onlyIds,
      log,
      repoPath: state.repoPath,
      createPiStubBin
    })

    // Home/landing before any workspace seed.
    const homeOnlyIds = new Set([
      'home-shell',
      'onboarding-welcome',
      'onboarding-theme',
      'reduced-motion'
    ])
    for (const theme of themes) {
      const homeOnly = onlyIds && ![...onlyIds].some((id) => !homeOnlyIds.has(id))
      if (!onlyIds || onlyIds.has('home-shell') || homeOnly) {
        await surfaces.captureHome(theme, manifest)
      }
    }

    if (!onlyIds || [...onlyIds].some((id) => !homeOnlyIds.has(id))) {
      try {
        await surfaces.seedWorkspaceAndPiChat()
        manifest.seeded = true
        await surfaces.openPiChat()
        await runStreamProbes({ page, surfaces, themes, onlyIds, manifest, outDir, log })
        if (!onlyIds || onlyIds.has('pi-chat')) {
          await surfaces.sendPiPrompt()
        }
        if (!onlyIds || onlyIds.has('pi-chat') || onlyIds.has('pi-chat-shell')) {
          await surfaces.sendShellCommand()
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message.split('\n').slice(0, 4).join(' | ') : String(error)
        manifest.failures.push({ id: 'seed-workspace-pi-chat', error: message })
        log(`seed/open Pi chat failed: ${message}`)
      }
      if (![...(onlyIds ?? [])].every((id) => id.startsWith('stream-probe')) || !onlyIds) {
        for (const theme of themes) {
          await surfaces.captureTheme(theme, manifest)
        }
      }
    }

    if (pageErrors.length > 0) {
      manifest.pageErrors = pageErrors.slice(0, 20)
    }
    manifest.finishedAt = new Date().toISOString()
    manifest.reducedMotion = 'emulated prefers-reduced-motion: reduce pass per theme'
    manifest.notes = [
      'Hidden CDP screenshots only; no window show/focus/activate calls.',
      'Self-boot launches the E2E-mode build directly so ORCA_BACKGROUND_LAUNCH=1 survives to Electron (the dev runner scrubs ORCA_* env vars).'
    ]
    writeFileSync(path.join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)

    if (values.json) {
      console.log(JSON.stringify(manifest, null, 2))
    } else {
      console.log(`\nDesign QA screenshots: ${manifest.shots.length} written to ${outDir}`)
      for (const entry of manifest.shots) {
        console.log(`  ${path.relative(repoRoot, entry.path)}`)
      }
      if (manifest.failures.length > 0) {
        console.log(`Failures (${manifest.failures.length}):`)
        for (const failure of manifest.failures) {
          console.log(`  ${failure.id} [${failure.theme ?? '-'}]: ${failure.error}`)
        }
      }
    }
    if (manifest.failures.length > 0 && values.strict) {
      process.exitCode = 1
    }
  } catch (error) {
    manifest.finishedAt = new Date().toISOString()
    manifest.fatal = error instanceof Error ? error.message : String(error)
    writeFileSync(path.join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
    console.error(`[design-qa] fatal: ${manifest.fatal}`)
    if (existsSync(devLogPath)) {
      console.error(`[design-qa] dev log: ${devLogPath}`)
    }
    process.exitCode = 1
  } finally {
    await cleanup()
  }
}

if (values.reuse || values['cdp-url']) {
  // Keep state.profileDir/state.stubRoot null: nothing is owned or removed in reuse mode.
}

main()
