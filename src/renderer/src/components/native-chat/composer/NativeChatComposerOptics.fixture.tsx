import { defineFixture } from '../../../component-fixtures/component-fixture'
import { summarizeContextUsage } from '../../../../../shared/native-chat/native-chat-context-usage-summary'
import { NativeChatComposerField } from './editor/NativeChatComposerField'
import {
  OpticalFixtureFrame,
  applyOpticalFixtureTheme,
  type OpticalFixtureTheme
} from './optical/native-chat-optical-fixture-frame'

const noop = () => {}
const ime = { isComposing: () => false, ownsKeyDown: () => false, reset: noop, setComposing: noop }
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
          sessionOptionsSurface={null}
          sessionOptionsSnapshot={[]}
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
