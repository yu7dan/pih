import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PI_TRANSCRIPT_IMPORT } from './pi-transcript-import'

const SESSION_ID = '019f0000-1111-7222-8333-444444444444'
let root: string
let accountHome: string
let workspace: string
let previousEnv: string | undefined

beforeEach(async () => {
  previousEnv = process.env.PI_CODING_AGENT_DIR
  root = await mkdtemp(join(tmpdir(), 'pi-transcript-import-'))
  accountHome = join(root, 'selected-account')
  workspace = join(root, 'workspace')
  await mkdir(workspace, { recursive: true })
})

afterEach(async () => {
  if (previousEnv === undefined) {
    delete process.env.PI_CODING_AGENT_DIR
  } else {
    process.env.PI_CODING_AGENT_DIR = previousEnv
  }
  await rm(root, { recursive: true, force: true })
})

async function writeSession(accountDir: string, cwd: string): Promise<string> {
  const file = join(accountDir, 'sessions', '--workspace--', `2026-01-01_${SESSION_ID}.jsonl`)
  await mkdir(join(accountDir, 'sessions', '--workspace--'), { recursive: true })
  await writeFile(
    file,
    `${JSON.stringify({ type: 'session', version: 3, id: SESSION_ID, cwd, timestamp: '2026-01-01T00:00:00.000Z' })}\n`
  )
  return file
}

describe('Pi transcript import', () => {
  it('resolves stores and transcripts from the selected account home, ignoring process env', async () => {
    const selected = await writeSession(accountHome, workspace)
    const processHome = join(root, 'process-account')
    const other = await writeSession(processHome, workspace)
    expect(other).not.toBe(selected)
    process.env.PI_CODING_AGENT_DIR = processHome

    const account = { variable: 'PI_CODING_AGENT_DIR' as const, path: accountHome }
    const store = PI_TRANSCRIPT_IMPORT.conversationStore({ accountHome: account, launchEnv: {} })
    expect(store).toBe(join(accountHome, 'sessions'))
    expect(
      await PI_TRANSCRIPT_IMPORT.accountHomeCandidates({
        settings: {},
        selectedAccountHome: account
      })
    ).toEqual([account])
    expect(
      await PI_TRANSCRIPT_IMPORT.findTranscript({
        providerSessionId: SESSION_ID,
        store: store!,
        launchEnv: {},
        workspaceCwd: workspace,
        strictErrors: true
      })
    ).toBe(selected)
  })

  it('honors PI_CODING_AGENT_SESSION_DIR from the importer launch env', async () => {
    const explicit = join(root, 'explicit-sessions')
    const file = join(explicit, 'bucket', `2026-01-01_${SESSION_ID}.jsonl`)
    await mkdir(join(explicit, 'bucket'), { recursive: true })
    await writeFile(
      file,
      `${JSON.stringify({ type: 'session', version: 3, id: SESSION_ID, cwd: workspace, timestamp: '2026-01-01T00:00:00.000Z' })}\n`
    )
    const account = { variable: 'PI_CODING_AGENT_DIR' as const, path: accountHome }
    const launchEnv = { PI_CODING_AGENT_SESSION_DIR: explicit }
    const store = PI_TRANSCRIPT_IMPORT.conversationStore({ accountHome: account, launchEnv })
    expect(store).toBe(explicit)
    expect(
      await PI_TRANSCRIPT_IMPORT.findTranscript({
        providerSessionId: SESSION_ID,
        store: store!,
        launchEnv,
        workspaceCwd: workspace,
        strictErrors: true
      })
    ).toBe(file)
  })

  it('requires the header id and cwd to match the requested transcript', async () => {
    const file = await writeSession(accountHome, workspace)
    const store = join(accountHome, 'sessions')
    expect(
      await PI_TRANSCRIPT_IMPORT.findTranscript({
        providerSessionId: '019f0000-aaaa-7222-8333-444444444444',
        store,
        launchEnv: {},
        workspaceCwd: workspace,
        strictErrors: true
      })
    ).toBeNull()
    expect(
      await PI_TRANSCRIPT_IMPORT.findTranscript({
        providerSessionId: SESSION_ID,
        store,
        launchEnv: {},
        workspaceCwd: join(root, 'other-workspace'),
        strictErrors: true
      })
    ).toBeNull()
    expect(
      await PI_TRANSCRIPT_IMPORT.findTranscript({
        providerSessionId: SESSION_ID,
        store,
        launchEnv: {},
        workspaceCwd: workspace,
        strictErrors: true
      })
    ).toBe(file)
  })
})
