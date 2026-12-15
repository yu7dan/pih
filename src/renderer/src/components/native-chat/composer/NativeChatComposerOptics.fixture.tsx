import { defineFixture } from '../../../component-fixtures/component-fixture'
import { summarizeContextUsage } from '../../../../../shared/native-chat/native-chat-context-usage-summary'
import type {
  SessionOptionDescriptor,
  SessionOptionsSurface
} from '../../../../../shared/native-chat/input/native-chat-session-options'
import { NativeChatComposerField } from './editor/NativeChatComposerField'
import {
  OpticalFixtureFrame,
  applyOpticalFixtureTheme,
  type OpticalFixtureTheme
} from './optical/native-chat-optical-fixture-frame'

const noop = () => {}
const ime = { isComposing: () => false, ownsKeyDown: () => false, reset: noop, setComposing: noop }
const PI_EFFORTS = [
  { value: 'off', label: 'Off' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'xhigh', label: 'Extra high' },
  { value: 'max', label: 'Max' }
]

const SESSION_OPTIONS: SessionOptionDescriptor[] = [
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

const SESSION_OPTIONS_SURFACE: SessionOptionsSurface = {
  getSnapshot: () => SESSION_OPTIONS,
  subscribe: () => () => {},
  setOption: async () => ({ snapshot: SESSION_OPTIONS }),
  invokeAction: async () => ({ snapshot: SESSION_OPTIONS })
}

const contextUsage = summarizeContextUsage({
  usedTokens: 607_700,
  windowTokens: 1_000_000,
  percentage: 61,
  estimated: false,
  categories: [
    { name: 'System prompt', tokens: 4_100 },
    { name: 'Messages', tokens: 589_000 },
    { name: 'Free space', tokens: 359_300 }
  ]
})

function ComposerOpticsScene({ theme }: { theme: OpticalFixtureTheme }): React.JSX.Element {
  return (
    <OpticalFixtureFrame theme={theme}>
      <div className="flex h-64 flex-col justify-end">
        <NativeChatComposerField
          draftScopeKey="fixture:composer-optics"
          textareaRef={{ current: null }}
          draft="!pnpm test composer"
          disabled={false}
          hasPty
          canSend
          autocomplete={{ mode: 'none' }}
          mentionFiles={{ files: [], loading: false, failed: false }}
          activeSuggestion={0}
          notices={[]}
          imageAttachments={[]}
          sendButtonDisabled={false}
          isWorking={false}
          hasDraft
          attachDisabled={false}
          dictationDisabled={false}
          isDictating={false}
          isDictationHoldMode={false}
          imeEnterGesture={ime}
          onDraftChange={noop}
          onTextareaSelect={noop}
          onKeyDown={noop}
          onImeSettled={noop}
          onPaste={noop}
          pickerListboxId="fixture-composer-optics-picker"
          onChoosePickerItem={noop}
          onRetrySkills={noop}
          onChooseMentionFile={noop}
          onRemoveImageAttachment={noop}
          onAttach={noop}
          onDictationToggle={noop}
          onDictationHoldStart={noop}
          onDictationHoldEnd={noop}
          onSend={noop}
          sessionOptionsSurface={SESSION_OPTIONS_SURFACE}
          sessionOptionsSnapshot={SESSION_OPTIONS}
          contextUsage={contextUsage}
        />
      </div>
    </OpticalFixtureFrame>
  )
}

function composerThemeFixture(theme: OpticalFixtureTheme) {
  return defineFixture({
    width: 720,
    setup: () => applyOpticalFixtureTheme(theme),
    render: () => <ComposerOpticsScene theme={theme} />
  })
}

export const monochromeDark = composerThemeFixture('monochrome-dark')
export const monochromeLight = composerThemeFixture('monochrome-light')
export const obsidianDark = composerThemeFixture('obsidian-dark')
export const warmCharcoal = composerThemeFixture('warm-charcoal')
export const daylightCrystal = composerThemeFixture('daylight-crystal')
export const warmAlabaster = composerThemeFixture('warm-alabaster')
