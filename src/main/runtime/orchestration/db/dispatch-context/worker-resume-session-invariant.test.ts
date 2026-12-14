import { afterEach, expect, it } from 'vitest'
import { OrchestrationDb } from '../orchestration-db'
import { recordWorkerResumeSession, readWorkerResumeSession } from './worker-follow-up-lineage'

let db: OrchestrationDb | undefined

afterEach(() => {
  db?.close()
  db = undefined
})

it('records and reads a Pi terminal worker conversation for reuse', () => {
  const database = new OrchestrationDb(':memory:')
  db = database
  const run = database.createRun({
    objective: 'resume',
    coordinatorHandle: 'term_coord',
    coordinatorPaneKey: 'tab_coord:leaf_coord'
  })
  const task = database.createTask({ spec: 'work', runId: run.id })
  const dispatch = database.createDispatchContext({
    taskId: task.id,
    assigneeHandle: 'term_worker',
    assigneePaneKey: 'tab_worker:leaf_worker',
    creator: { kind: 'terminal', handle: 'term_coord', paneKey: 'tab_coord:leaf_coord' },
    maxDepth: 4
  })
  const resource = database.createWorkerTerminalResourceStatement({
    dispatchId: dispatch.id,
    paneKey: 'tab_worker:leaf_worker',
    processIncarnation: 'pty-worker:1',
    terminalHandle: 'term_worker',
    worktreeId: 'repo::worktree',
    ownership: 'owned'
  })

  recordWorkerResumeSession(database, resource.id, {
    paneKey: 'tab_worker:leaf_worker',
    processIncarnation: 'pty-worker:1',
    connectionId: null,
    agent: 'pi',
    providerSession: {
      key: 'session_id',
      id: 'pi-session-1',
      transcriptPath: '/tmp/pi-session-1.jsonl'
    },
    observedAt: 0
  })
  expect(readWorkerResumeSession(database.getWorkerTerminalResource(resource.id))).toMatchObject({
    agent: 'pi',
    providerSession: { key: 'session_id', id: 'pi-session-1' }
  })

  // A removed agent id is never recorded as reusable, so retry/reuse cannot launch it.
  recordWorkerResumeSession(database, resource.id, {
    paneKey: 'tab_worker:leaf_worker',
    processIncarnation: 'pty-worker:1',
    connectionId: null,
    agent: 'codex',
    providerSession: { key: 'session_id', id: 'codex-session', transcriptPath: '/tmp/c.jsonl' },
    observedAt: 0
  })
  expect(readWorkerResumeSession(database.getWorkerTerminalResource(resource.id))).toMatchObject({
    agent: 'pi',
    providerSession: { key: 'session_id', id: 'pi-session-1' }
  })
})
