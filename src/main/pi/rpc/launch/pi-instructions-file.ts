import { randomUUID } from 'node:crypto'
import { mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { nativeChatScratchFolderName } from '../../../native-chat/conversation-files/native-chat-scratch-folder'
import { providerRelayRunLiveness } from '../../../provider-relay/app-provider-relays'
import { providerRelayRoute } from '../../../provider-relay/provider-relay-route'
import { peekOpenedAgentSessionRecordStore } from '../../../runtime/agent-session/records/agent-session-record-store-slot'
import { agentSessionRunPlacement } from '../../../../shared/agent-session/lifecycle/agent-session-run-placement'

const REMOVE_BATCH = 16
const launched = new Map<string, Set<string>>()
const clearing = new Map<string, Promise<boolean>>()
const cleared = new Set<string>()
const removing = new Map<string, Set<Promise<void>>>()

async function liveRelayedChats(present: ReadonlySet<string>): Promise<Set<string> | null> {
  const store = peekOpenedAgentSessionRecordStore()
  if (!store) {
    return null
  }
  const relayed = store.listRecords().flatMap((record) => {
    if (agentSessionRunPlacement(record)?.kind !== 'relayed') {
      return []
    }
    const folder = nativeChatScratchFolderName(record.sessionId)
    return present.has(folder) ? [{ folder, record }] : []
  })
  const live = new Set<string>()
  const routed = providerRelayRoute() !== null
  for (let at = 0; at < relayed.length; at += REMOVE_BATCH) {
    await Promise.all(
      relayed.slice(at, at + REMOVE_BATCH).map(async ({ folder, record }) => {
        if (!routed || (await providerRelayRunLiveness(record, { observe: true })) !== 'gone') {
          live.add(folder)
        }
      })
    )
  }
  return live
}

function removeTracked(
  root: string,
  chat: string,
  name: string,
  remove: (path: string) => Promise<void>
): Promise<void> {
  const key = `${root}\0${chat}`
  const inFlight = removing.get(key) ?? new Set<Promise<void>>()
  removing.set(key, inFlight)
  const removal: Promise<void> = remove(join(root, name))
    .catch(() => undefined)
    .finally(() => {
      inFlight.delete(removal)
      if (inFlight.size === 0) {
        removing.delete(key)
      }
    })
  inFlight.add(removal)
  return removal
}

async function clearEarlierRuns(
  root: string,
  remove: (path: string) => Promise<void>
): Promise<boolean> {
  const length = nativeChatScratchFolderName('').length
  const listed = await readdir(root).then(
    (names) => names,
    (error: NodeJS.ErrnoException) => (error.code === 'ENOENT' ? [] : null)
  )
  if (!listed) {
    return false
  }
  const live = await liveRelayedChats(new Set(listed.map((name) => name.slice(0, length))))
  if (!live) {
    return false
  }
  const ownedBy = (name: string, chats: (chat: string) => boolean): boolean =>
    chats(name.slice(0, length)) && ['', '.', '-'].includes(name.charAt(length))
  const isLive = (name: string) => ownedBy(name, (chat) => live.has(chat))
  const keptBy = (name: string) =>
    isLive(name) || ownedBy(name, (chat) => launched.get(root)?.has(chat) === true)
  const gone = listed.filter((name) => !keptBy(name))
  for (let at = 0; at < gone.length; at += REMOVE_BATCH) {
    const batch = gone.slice(at, at + REMOVE_BATCH).filter((name) => !keptBy(name))
    await Promise.allSettled(
      batch.map((name) => removeTracked(root, name.slice(0, length), name, remove))
    )
  }
  return true
}

function clearEarlierRunsOnce(
  root: string,
  sessionId: string,
  remove: (path: string) => Promise<void>
): Promise<void> {
  const chat = nativeChatScratchFolderName(sessionId)
  const removalsOfChat = (): Promise<void> => {
    const inFlight: Promise<void>[] = Array.from(removing.get(`${root}\0${chat}`) ?? [])
    return Promise.all(inFlight).then(() => undefined)
  }
  if (cleared.has(root)) {
    return removalsOfChat()
  }
  const names = launched.get(root) ?? new Set<string>()
  names.add(chat)
  launched.set(root, names)
  let attempt = clearing.get(root)
  if (!attempt) {
    attempt = clearEarlierRuns(root, remove)
      .catch(() => false)
      .then((done) => {
        clearing.delete(root)
        if (done) {
          cleared.add(root)
          launched.delete(root)
        }
        return done
      })
    clearing.set(root, attempt)
  }
  return removalsOfChat()
}

async function replaceFile(path: string, content: string): Promise<void> {
  const staged = `${path}.${randomUUID()}`
  await writeFile(staged, content, { mode: 0o600 })
  await rename(staged, path)
}

/** One standing instructions file per chat, rewritten atomically at each launch. */
export async function writePiInstructionsFile(
  dataDirectory: string,
  sessionId: string,
  text: string
): Promise<string> {
  const root = join(dataDirectory, 'pi-instructions')
  await clearEarlierRunsOnce(root, sessionId, (path) => rm(path, { recursive: true, force: true }))
  await mkdir(root, { recursive: true, mode: 0o700 })
  const path = join(root, `${nativeChatScratchFolderName(sessionId)}.md`)
  await replaceFile(path, text)
  return path
}
