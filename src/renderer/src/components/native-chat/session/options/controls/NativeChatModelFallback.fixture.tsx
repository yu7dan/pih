import { NativeChatSessionOptionPickers } from './NativeChatSessionOptionPickers'
import { ProviderFrameRow } from '../../../messages/diagnostics/NativeChatProviderDetails'
import { defineFixture } from '../../../../../component-fixtures/component-fixture'
import { MessageRow } from '../../../messages/rows/NativeChatMessageRow'
import { projectStructuredItemToNativeChat } from '../../../../../../../shared/agent-session/view/structured-agent-session-projection'

const head = JSON.stringify({
  type: 'fallback',
  from: { model: 'openai/gpt-5.5' },
  to: { model: 'openai/gpt-5.4' }
})
const raw = {
  text: 'Pi sent content Orca cannot display yet',
  providerFrame: {
    provider: 'pi',
    kind: 'message:assistant:content:fallback',
    payload: { head, byteLength: head.length, digest: 'fixture', truncated: false }
  }
}
const message = projectStructuredItemToNativeChat({
  itemId: 'fallback',
  revision: 1,
  sequence: 1,
  observedAt: 1,
  body: { kind: 'status', ...raw }
})

function ModelPicker({ fallbackModel }: { fallbackModel?: string }) {
  return (
    <NativeChatSessionOptionPickers
      surface={{
        getSnapshot: () => [],
        subscribe: () => () => {},
        setOption: async () => ({ snapshot: [] }),
        invokeAction: async () => ({ snapshot: [] })
      }}
      isWorking={true}
      snapshot={[
        {
          id: 'model',
          label: 'Model',
          category: 'model',
          transport: 'agent-session',
          settable: false,
          valueSource: 'applied',
          ...(fallbackModel ? { fallbackModel } : {}),
          kind: {
            type: 'select',
            currentValue: 'openai/gpt-5.5',
            choices: [
              { value: 'openai/gpt-5.5', label: 'GPT-5.5' },
              { value: 'openai/gpt-5.4', label: 'GPT-5.4' }
            ]
          }
        }
      ]}
    />
  )
}

function FallbackNotice() {
  return message ? (
    <MessageRow
      message={message}
      agentName="Pi"
      expandSignal={false}
      onScrollMessageToTop={() => {}}
    />
  ) : null
}

export const fallback = defineFixture({
  width: 720,
  render: () => (
    <div className="native-chat-appearance p-4">
      <FallbackNotice />
    </div>
  )
})

export const narrow = defineFixture({ width: 320, render: fallback.render })

export const composer = defineFixture({
  width: 360,
  render: () => (
    <div className="native-chat-appearance p-4">
      <ModelPicker fallbackModel="openai/gpt-5.4" />
    </div>
  )
})

export const before = defineFixture({
  width: 720,
  render: () => (
    <div className="native-chat-appearance space-y-4 p-4">
      <ProviderFrameRow block={{ type: 'text', ...raw }} />
      <ModelPicker />
    </div>
  ),
  interact: (frame) => {
    frame.querySelector('summary')?.click()
  }
})

export const after = defineFixture({
  width: 720,
  render: () => (
    <div className="native-chat-appearance space-y-4 p-4">
      <FallbackNotice />
      <ModelPicker fallbackModel="openai/gpt-5.4" />
    </div>
  )
})
