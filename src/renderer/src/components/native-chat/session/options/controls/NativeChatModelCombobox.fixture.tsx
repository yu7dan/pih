import { defineFixture } from '../../../../../component-fixtures/component-fixture'
import type {
  SessionOptionsCliUpdate,
  SessionOptionSelectChoice
} from '../../../../../../../shared/native-chat/input/native-chat-session-options'
import { NativeChatModelCombobox } from './NativeChatModelCombobox'
import {
  OpticalFixtureFrame,
  applyOpticalFixtureTheme,
  type OpticalFixtureTheme
} from '../../../composer/optical/native-chat-optical-fixture-frame'

const providerChoices: SessionOptionSelectChoice[] = [
  { value: 'openai/gpt-5.5', label: 'OpenAI · GPT-5.5' },
  { value: 'openai/gpt-5.5-mini', label: 'OpenAI · GPT-5.5 Mini' },
  { value: 'openai/gpt-5.4', label: 'OpenAI · GPT-5.4', legacy: true }
]
const reasoningChoices: SessionOptionSelectChoice[] = [
  { value: 'google/gemini-2.5-pro', label: 'Google · Gemini 2.5 Pro' },
  { value: 'google/gemini-2.5-flash', label: 'Google · Gemini 2.5 Flash' },
  { value: 'google/gemini-2.5', label: 'Google · Gemini 2.5', legacy: true }
]

const noop = () => {}
const providerUpdate = (
  phase: SessionOptionsCliUpdate['phase'],
  runnable = true
): SessionOptionsCliUpdate => ({
  agent: 'pi',
  models: [{ id: 'openai/gpt-5.5-20260101', name: 'GPT-5.5 2026', minVersion: '1.7.0' }],
  runnable,
  phase,
  start: noop,
  openFailure: noop
})
const reasoningUpdate = (
  phase: SessionOptionsCliUpdate['phase'],
  runnable = true
): SessionOptionsCliUpdate => ({
  agent: 'pi',
  models: [
    { id: 'google/gemini-2.5-ultra', name: 'Gemini 2.5 Ultra', minVersion: '1.7.0' },
    { id: 'google/gemini-2.5-pro-preview', name: 'Gemini 2.5 Pro Preview', minVersion: '1.7.0' }
  ],
  runnable,
  phase,
  start: noop,
  openFailure: noop
})

function picker(
  choices: SessionOptionSelectChoice[],
  cliUpdate: SessionOptionsCliUpdate,
  interact?: (frame: HTMLElement) => Promise<void>
) {
  return defineFixture({
    width: 340,
    render: () => (
      <div className="native-chat-appearance rounded-md border bg-popover p-1 text-popover-foreground">
        <NativeChatModelCombobox
          choices={choices}
          currentValue={choices[0].value}
          readOnly={false}
          readOnlyReason={null}
          busy={false}
          onSelect={noop}
          cliUpdate={cliUpdate}
        />
      </div>
    ),
    ...(interact ? { interact } : {})
  })
}

async function hoverModelName(frame: HTMLElement): Promise<void> {
  const name = frame.querySelector('[cmdk-item][data-value^="cli-update:"] span')
  name?.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }))
  await new Promise((resolve) => setTimeout(resolve, 900))
}

export const piProviderTooOld = picker(providerChoices, providerUpdate('idle'))
export const piProviderUpdating = picker(providerChoices, providerUpdate('running'))
export const piProviderUpdateFailed = picker(providerChoices, providerUpdate('failed'))
export const piProviderTooOldTooltip = picker(
  providerChoices,
  providerUpdate('idle'),
  hoverModelName
)
export const piReasoningTooOld = picker(reasoningChoices, reasoningUpdate('idle'))
export const piReasoningUpdating = picker(reasoningChoices, reasoningUpdate('running'))
export const piReasoningUpdateFailed = picker(reasoningChoices, reasoningUpdate('failed'))
export const piReasoningManualUpdate = picker(reasoningChoices, reasoningUpdate('idle', false))
export const piReasoningTooOldTooltip = picker(
  reasoningChoices,
  reasoningUpdate('idle'),
  hoverModelName
)

function modelThemeFixture(theme: OpticalFixtureTheme) {
  return defineFixture({
    width: 360,
    setup: () => applyOpticalFixtureTheme(theme),
    render: () => (
      <OpticalFixtureFrame theme={theme}>
        <div className="w-[320px] rounded-lg border border-border bg-popover p-1 text-popover-foreground">
          <NativeChatModelCombobox
            choices={providerChoices}
            currentValue={providerChoices[0].value}
            readOnly={false}
            readOnlyReason={null}
            busy={false}
            onSelect={noop}
          />
        </div>
      </OpticalFixtureFrame>
    )
  })
}

export const monochromeDark = modelThemeFixture('monochrome-dark')
export const monochromeLight = modelThemeFixture('monochrome-light')
export const obsidianDark = modelThemeFixture('obsidian-dark')
export const warmCharcoal = modelThemeFixture('warm-charcoal')
export const daylightCrystal = modelThemeFixture('daylight-crystal')
export const warmAlabaster = modelThemeFixture('warm-alabaster')
