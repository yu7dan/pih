import { defineFixture } from '../../../component-fixtures/component-fixture'
import { summarizeContextUsage } from '../../../../../shared/native-chat/native-chat-context-usage-summary'
import { NativeChatContextUsageRing } from './NativeChatContextUsageRing'
import {
  OpticalFixtureFrame,
  applyOpticalFixtureTheme,
  type OpticalFixtureTheme
} from '../composer/optical/native-chat-optical-fixture-frame'

const usage = summarizeContextUsage({
  usedTokens: 607_700,
  windowTokens: 1_000_000,
  percentage: 61,
  estimated: false,
  categories: [
    { name: 'System prompt', tokens: 4_100 },
    { name: 'System tools', tokens: 8_900 },
    { name: 'MCP tools (deferred)', tokens: 542_000, deferred: true },
    { name: 'System tools (deferred)', tokens: 17_000, deferred: true },
    { name: 'Memory files', tokens: 5_700 },
    { name: 'Messages', tokens: 589_000 },
    { name: 'Free space', tokens: 359_300 },
    { name: 'Autocompact buffer', tokens: 33_000 }
  ]
})

export const deferredTools = defineFixture({
  width: 360,
  render: () => (
    <div className="flex h-96 items-end justify-end bg-background p-4">
      <NativeChatContextUsageRing usage={usage} />
    </div>
  ),
  interact: (frame) => {
    frame.querySelector<HTMLButtonElement>('button[data-native-chat-context-usage]')?.click()
  }
})

export const percentOnly = defineFixture({
  width: 360,
  render: () => (
    <div className="flex h-40 items-end justify-end bg-background p-4">
      <NativeChatContextUsageRing
        usage={summarizeContextUsage({
          usedTokens: null,
          windowTokens: null,
          percentage: 37,
          estimated: false,
          categories: []
        })}
      />
    </div>
  ),
  interact: (frame) => {
    frame.querySelector<HTMLButtonElement>('button[data-native-chat-context-usage]')?.click()
  }
})

function vialThemeFixture(theme: OpticalFixtureTheme) {
  const samples = [
    summarizeContextUsage({
      usedTokens: 18_600,
      windowTokens: 200_000,
      percentage: 9,
      estimated: false,
      categories: []
    }),
    usage,
    summarizeContextUsage({
      usedTokens: 188_000,
      windowTokens: 200_000,
      percentage: 94,
      estimated: false,
      categories: []
    })
  ]
  return defineFixture({
    width: 360,
    setup: () => applyOpticalFixtureTheme(theme),
    render: () => (
      <OpticalFixtureFrame theme={theme}>
        <div className="flex h-40 items-end justify-end gap-2">
          {samples.map((sample) => (
            <NativeChatContextUsageRing key={sample.percentage} usage={sample} />
          ))}
        </div>
      </OpticalFixtureFrame>
    )
  })
}

export const monochromeDark = vialThemeFixture('monochrome-dark')
export const monochromeLight = vialThemeFixture('monochrome-light')
export const obsidianDark = vialThemeFixture('obsidian-dark')
export const warmCharcoal = vialThemeFixture('warm-charcoal')
export const daylightCrystal = vialThemeFixture('daylight-crystal')
export const warmAlabaster = vialThemeFixture('warm-alabaster')
