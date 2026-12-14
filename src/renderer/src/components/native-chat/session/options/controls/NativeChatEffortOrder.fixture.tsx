import { useState } from 'react'
import { defineFixture } from '../../../../../component-fixtures/component-fixture'
import { NativeChatSessionOptionPickers } from './NativeChatSessionOptionPickers'
import { AgentLaunchPicker } from '../../../../agent/AgentLaunchPicker'
import { AgentChoiceControls } from '../../../../agent/launch-settings/AgentChoiceControls'
import type { SessionOptionDescriptor } from '../../../../../../../shared/native-chat/input/native-chat-session-options'
import type {
  AgentPickerDraft,
  AgentPickerEntry
} from '../../../../../../../shared/agent-launch/picker/agent-launch-picker'
import type { AgentDedicatedChoices } from '../../../../../../../shared/agent-launch/choices/agent-launch-choices'
import type { AgentSessionModelCatalogResult } from '../../../../../../../shared/agent-session/agent-session-wire'

// Pi lists its seven thinking levels weak-to-strong; fixtures feed the model-filtered choices.
const PI_EFFORTS = [
  { value: 'off', label: 'Off' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'xhigh', label: 'Extra high' },
  { value: 'max', label: 'Max' }
]

const SNAPSHOT: SessionOptionDescriptor[] = [
  {
    id: 'model',
    label: 'Model',
    category: 'model',
    transport: 'agent-session',
    settable: true,
    valueSource: 'applied',
    kind: {
      type: 'select',
      currentValue: 'openai/gpt-5.5',
      choices: [
        { value: 'openai/gpt-5.5', label: 'OpenAI · GPT-5.5' },
        { value: 'google/gemini-2.5-pro', label: 'Google · Gemini 2.5 Pro' }
      ]
    }
  },
  {
    id: 'effort',
    label: 'Thinking',
    category: 'thought_level',
    transport: 'agent-session',
    settable: true,
    valueSource: 'applied',
    kind: { type: 'select', currentValue: 'high', choices: PI_EFFORTS }
  }
]

const settle = () => new Promise((resolve) => setTimeout(resolve, 250))

export const piComposerPicker = defineFixture({
  width: 420,
  render: () => (
    <div className="flex min-h-[360px] items-end bg-background p-4">
      <NativeChatSessionOptionPickers
        surface={{
          getSnapshot: () => SNAPSHOT,
          subscribe: () => () => {},
          setOption: async () => ({ snapshot: SNAPSHOT }),
          invokeAction: async () => ({ snapshot: SNAPSHOT })
        }}
        isWorking={false}
        snapshot={SNAPSHOT}
      />
    </div>
  ),
  interact: async () => {
    document
      .querySelector<HTMLElement>('button[aria-haspopup="dialog"]')
      ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
    document.querySelector<HTMLElement>('button[aria-haspopup="dialog"]')?.click()
    await settle()
  }
})

const PI_MODELS = [
  {
    id: 'openai/gpt-5.5',
    label: 'OpenAI · GPT-5.5',
    isDefault: true,
    efforts: PI_EFFORTS,
    defaultEffort: 'high'
  }
]

const PI_ENTRY: AgentPickerEntry = {
  agent: 'pi',
  label: 'Pi',
  rows: [{ kind: 'cli', agent: 'pi', chat: true }],
  surfaces: ['chat', 'terminal'],
  defaultSurface: 'chat',
  terminal: {},
  structured: {},
  catalog: {
    origin: 'probe',
    fetchedAt: 1,
    listingNamesConfiguredModel: true,
    models: PI_MODELS
  },
  catalogRead: 'settled'
}

function PiLaunchField(): React.JSX.Element {
  const [draft, setDraft] = useState<AgentPickerDraft>({
    agent: 'pi',
    surface: 'chat',
    choices: { model: 'openai/gpt-5.5', options: { effort: 'high' } }
  })
  return (
    <div className="min-h-[420px] bg-background p-4">
      <div className="w-[420px]">
        <AgentLaunchPicker
          model={{
            state: 'settled',
            rows: PI_ENTRY.rows,
            detection: {
              detectedIds: ['pi'],
              isLoading: false,
              isRefreshing: false,
              detectionFailed: false,
              needsServerUpdate: false,
              refresh: async () => ['pi']
            }
          }}
          entries={[PI_ENTRY]}
          agent="pi"
          value={draft}
          onPick={(_agent, next) => next && setDraft(next)}
        />
      </div>
    </div>
  )
}

const openLaunchPicker = async () => {
  document
    .querySelector<HTMLElement>('[data-agent-launch-picker-trigger]')
    ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
  await settle()
}

export const piLaunchPicker = defineFixture({
  width: 460,
  render: () => <PiLaunchField />,
  interact: openLaunchPicker
})

const PI_LIVE: AgentSessionModelCatalogResult = {
  origin: 'probe',
  fetchedAt: 1,
  models: PI_MODELS
}

// A saved level the listing omits (High here) is appended to the menu.
const PI_LIVE_WITHOUT_HIGH: AgentSessionModelCatalogResult = {
  ...PI_LIVE,
  models: PI_MODELS.map((model) => ({
    ...model,
    efforts: model.efforts.filter((effort) => effort.value !== 'high')
  }))
}

function PiSettingsEffort(props: {
  initial: AgentDedicatedChoices
  live: AgentSessionModelCatalogResult
}): React.JSX.Element {
  const [value, setValue] = useState<AgentDedicatedChoices | undefined>(props.initial)
  return (
    <div className="min-h-[300px] w-[360px] bg-background p-4">
      <AgentChoiceControls
        agent="pi"
        value={value}
        liveCatalog={props.live}
        layout="rows"
        onChange={setValue}
      />
    </div>
  )
}

const openLastMenu = async () => {
  const triggers = document.querySelectorAll<HTMLElement>(
    'button[role="combobox"], button[aria-haspopup]'
  )
  const trigger = [...triggers].at(-1)
  trigger?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
  trigger?.click()
  await settle()
}

export const piSettingsEffortMenu = defineFixture({
  width: 400,
  render: () => <PiSettingsEffort initial={{ model: 'openai/gpt-5.5' }} live={PI_LIVE} />,
  interact: openLastMenu
})

export const piSettingsSavedEffortMenu = defineFixture({
  width: 400,
  render: () => (
    <PiSettingsEffort initial={{ options: { effort: 'high' } }} live={PI_LIVE_WITHOUT_HIGH} />
  ),
  interact: openLastMenu
})
