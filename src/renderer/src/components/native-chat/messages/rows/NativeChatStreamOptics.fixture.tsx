import { defineFixture } from '../../../../component-fixtures/component-fixture'
import {
  OpticalFixtureFrame,
  applyOpticalFixtureTheme,
  type OpticalFixtureTheme
} from '../../composer/optical/native-chat-optical-fixture-frame'
import { Button } from '@/components/ui/button'
import { NativeChatMarkdown } from '../../markdown/NativeChatMarkdown'
import { NativeChatShellResultRow } from '../../composer/controls/NativeChatShellResultRow'
import { NativeChatCardFrame, NativeChatCardStatus } from '../../NativeChatCardFrame'
import { NativeChatUserBubble } from './NativeChatUserBubble'

const ASSISTANT_REPLY = [
  'The sidebar, tab strip and composer now share one optical material.',
  '',
  '```ts',
  "const easing = 'var(--motion-ease-spring-soft)'",
  '```'
].join('\n')

function StreamScene({ theme }: { theme: OpticalFixtureTheme }): React.JSX.Element {
  return (
    <OpticalFixtureFrame theme={theme}>
      <div
        data-native-chat-root=""
        className="native-chat-appearance flex max-w-[620px] flex-col gap-3 bg-chat-canvas p-4 text-chat-foreground"
      >
        <div className="flex justify-end">
          <NativeChatUserBubble>Show the Pih optical material stream</NativeChatUserBubble>
        </div>
        <div className="max-w-full text-sm leading-relaxed">
          <NativeChatMarkdown content={ASSISTANT_REPLY} />
        </div>
        <NativeChatCardFrame
          heading="Pi session"
          status={<NativeChatCardStatus tone="muted">Running</NativeChatCardStatus>}
          title="Check the shell result"
        >
          <p className="mt-1 text-xs text-muted-foreground">Optical panel over the chat canvas.</p>
        </NativeChatCardFrame>
        <NativeChatShellResultRow
          result={{
            command: 'pnpm test composer',
            output: 'Pih shell card',
            exitCode: 0,
            ok: true
          }}
          running={false}
          durationMs={86}
          onDismiss={() => {}}
          onOpenTerminal={() => {}}
        />
        <div className="flex gap-2">
          <Button size="sm">Create session</Button>
          <Button size="sm" variant="outline">
            Inspect
          </Button>
        </div>
      </div>
    </OpticalFixtureFrame>
  )
}

function streamThemeFixture(theme: OpticalFixtureTheme) {
  return defineFixture({
    width: 680,
    setup: () => applyOpticalFixtureTheme(theme),
    render: () => <StreamScene theme={theme} />
  })
}

export const monochromeLight = streamThemeFixture('monochrome-light')
export const monochromeDark = streamThemeFixture('monochrome-dark')
export const obsidianDark = streamThemeFixture('obsidian-dark')
export const daylightCrystal = streamThemeFixture('daylight-crystal')
export const warmAlabaster = streamThemeFixture('warm-alabaster')
