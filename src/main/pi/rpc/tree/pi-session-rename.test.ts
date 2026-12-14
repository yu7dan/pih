import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readPiSessionTreeDocument } from './pi-session-tree-document'
import { sanitizePiSessionName, writePiSessionNameAtRest } from './pi-session-rename'

const SESSION_ID = '019f0000-1111-7222-8333-444444444444'
let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'pi-session-rename-'))
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

async function writeSession(closingNewline = true): Promise<string> {
  const file = join(root, `${SESSION_ID}.jsonl`)
  const lines = [
    JSON.stringify({
      type: 'session',
      version: 3,
      id: SESSION_ID,
      cwd: '/repo',
      timestamp: '2026-01-01T00:00:00.000Z'
    }),
    JSON.stringify({
      type: 'message',
      id: 'a1',
      parentId: null,
      timestamp: '2026-01-01T00:00:01.000Z',
      message: { role: 'user', content: 'hello', timestamp: 1 }
    })
  ]
  await writeFile(file, closingNewline ? `${lines.join('\n')}\n` : lines.join('\n'))
  return file
}

describe('Pi at-rest session rename', () => {
  it('appends a session_info entry parented to the current leaf without rewriting history', async () => {
    const file = await writeSession()
    const before = await readFile(file, 'utf8')
    const result = await writePiSessionNameAtRest({
      sessionFile: file,
      name: '  Refactor\nauth  ',
      expectedSessionId: SESSION_ID
    })
    expect(result).toMatchObject({ ok: true, name: 'Refactor auth', sessionFile: file })
    const text = await readFile(file, 'utf8')
    expect(text.startsWith(before)).toBe(true)
    const lines = text
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>)
    expect(lines).toHaveLength(3)
    expect(lines[2]).toMatchObject({
      type: 'session_info',
      parentId: 'a1',
      name: 'Refactor auth'
    })
    expect(lines[2]!.id).toMatch(/^[0-9a-f]{8}$/)
    const document = await readPiSessionTreeDocument(file)
    expect(document.leafId).toBe(lines[2]!.id)
    expect(document.activeBranch.map((entry) => entry.id)).toEqual(['a1', lines[2]!.id])
  })

  it('separates a new entry from a complete last line missing its newline', async () => {
    const file = await writeSession(false)
    const result = await writePiSessionNameAtRest({ sessionFile: file, name: 'Renamed' })
    expect(result.ok).toBe(true)
    const lines = (await readFile(file, 'utf8')).trim().split('\n')
    expect(lines).toHaveLength(3)
    expect(JSON.parse(lines[2]!).parentId).toBe('a1')
  })

  it('refuses mismatched session headers and missing files', async () => {
    const file = await writeSession()
    const unchanged = await readFile(file, 'utf8')
    expect(
      await writePiSessionNameAtRest({
        sessionFile: file,
        name: 'Other',
        expectedSessionId: '019f0000-aaaa-7222-8333-444444444444'
      })
    ).toEqual({ ok: false, reason: 'mismatch' })
    expect(await readFile(file, 'utf8')).toBe(unchanged)
    expect(
      await writePiSessionNameAtRest({ sessionFile: join(root, 'missing.jsonl'), name: 'Other' })
    ).toEqual({ ok: false, reason: 'missing' })
  })

  it('sanitizes newlines like Pi does', () => {
    expect(sanitizePiSessionName(' a\r\nb\t')).toBe('a b')
  })
})
