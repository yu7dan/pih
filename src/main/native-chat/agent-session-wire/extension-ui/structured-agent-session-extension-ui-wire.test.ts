import { afterEach, expect, it, vi } from 'vitest'
import type { AgentSessionSubscribeEvent } from '../../../../shared/agent-session/agent-session-wire'
import type { NativeChatExtensionUiPublication } from '../../../../shared/native-chat/extension-ui'
import {
  createRestTestRig,
  REST_TEST_CALLER,
  restTestSend,
  type RestTestRig
} from '../host/testing/structured-agent-session-rest-test-rig.test-fixture'
import {
  HOST_TEST_SESSION as SESSION,
  HOST_TEST_THREAD,
  hostTestAttachParams
} from '../host/testing/structured-agent-session-host-test-data.test-fixture'

let rig: RestTestRig | undefined

afterEach(async () => {
  await rig?.dispose()
  rig = undefined
})

type ExtensionFrame = AgentSessionSubscribeEvent & {
  extensionUi?: NativeChatExtensionUiPublication | null
}

function extensionFrames(events: readonly AgentSessionSubscribeEvent[]): ExtensionFrame[] {
  return events.filter((event): event is ExtensionFrame => 'extensionUi' in event)
}

it('publishes extension UI events through the event sink to structured subscribers', async () => {
  rig = await createRestTestRig({ idleSweep: { intervalMs: 60_000 } })
  rig.adapter.acquire.mockImplementation(async ({ fence, spawnToken }) => ({
    acquisitionGeneration: `generation-pi-${fence}`,
    process: { hostId: 'local', pid: 4242, processStartTimeMs: 1_700_000_000_000, spawnToken },
    link: {
      linkId: `link-${fence}`,
      handle: { transport: 'jsonl-rpc', agent: 'pi', nativeId: HOST_TEST_THREAD },
      origin: 'created' as const,
      mintedAtFence: fence,
      observedAt: rig!.clock.now
    }
  }))
  const attached = await rig.host.attach(
    REST_TEST_CALLER,
    hostTestAttachParams(null, {
      provider: 'pi',
      agent: 'pi',
      accountHome: { variable: 'PI_CODING_AGENT_DIR', path: '/home/dev/.pi' },
      providerHandle: undefined
    })
  )
  expect(attached.ok).toBe(true)
  if (!attached.ok) {
    throw new Error(JSON.stringify(attached.refusal))
  }
  await rig.store.setSessionTabVisibility(SESSION, true)
  const sent = await rig.host.send(REST_TEST_CALLER, restTestSend('hello', attached.value.fence))
  expect(sent.ok).toBe(true)
  await vi.waitFor(() =>
    expect(rig?.host.collaboratorsForTests().runtimeState.currentEventSink(SESSION)).toBeDefined()
  )
  const events: AgentSessionSubscribeEvent[] = []
  const stop = await rig.host.subscribe({
    id: 'extension-ui-reader',
    sessionId: SESSION,
    emit: (event) => events.push(event)
  })
  await vi.waitFor(() => expect(events.some((event) => event.type === 'snapshot')).toBe(true))

  const eventSink = rig.host.collaboratorsForTests().runtimeState.currentEventSink(SESSION)?.sink
  expect(eventSink?.publishExtensionUi).toBeTypeOf('function')
  eventSink?.publishExtensionUi?.({
    type: 'status',
    key: 'build',
    text: 'running',
    severity: 'warning'
  })
  eventSink?.publishExtensionUi?.({
    type: 'widget',
    key: 'plan',
    lines: ['line one', '**line two**'],
    placement: 'aboveEditor'
  })
  eventSink?.publishExtensionUi?.({ type: 'title', title: 'Build chat' })
  eventSink?.publishExtensionUi?.({ type: 'notify', message: 'Build finished', notifyType: 'info' })
  eventSink?.publishExtensionUi?.({ type: 'prefill', text: 'next prompt' })
  await rig.host.flushStreamedEvents(SESSION)

  await vi.waitFor(() => {
    const withExtensionUi = extensionFrames(events).filter(
      (event) => event.extensionUi !== null && event.extensionUi !== undefined
    )
    expect(withExtensionUi.length).toBeGreaterThan(0)
    expect(withExtensionUi.at(-1)?.extensionUi).toMatchObject({
      state: {
        tabTitle: 'Build chat',
        statusSlots: [{ key: 'build', text: 'running', severity: 'warning' }],
        widgets: [{ key: 'plan', lines: ['line one', '**line two**'], placement: 'aboveEditor' }]
      },
      notifications: [{ message: 'Build finished', notifyType: 'info' }],
      prefill: { text: 'next prompt' }
    })
  })
  const lateEvents: AgentSessionSubscribeEvent[] = []
  const stopLate = await rig.host.subscribe({
    id: 'extension-ui-late-reader',
    sessionId: SESSION,
    emit: (event) => lateEvents.push(event)
  })
  await vi.waitFor(() => {
    const snapshot = lateEvents.find((event) => event.type === 'snapshot')
    expect(snapshot).toBeDefined()
    expect(extensionFrames([snapshot!]).at(-1)?.extensionUi).toMatchObject({
      state: { tabTitle: 'Build chat' },
      prefill: { text: 'next prompt' }
    })
  })
  stopLate()
  stop()
})
