import { defineFixture } from '../../../../../component-fixtures/component-fixture'
import {
  OpticalFixtureFrame,
  applyOpticalFixtureTheme,
  type OpticalFixtureTheme
} from '../../../composer/optical/native-chat-optical-fixture-frame'
import { NativeChatEffortSlider, type NativeChatEffortStop } from './NativeChatEffortSlider'

const PI_STOPS: NativeChatEffortStop[] = [
  { value: 'off', label: 'Off', name: 'Off' },
  { value: 'minimal', label: 'Min', name: 'Minimal' },
  { value: 'low', label: 'Low', name: 'Low' },
  { value: 'medium', label: 'Med', name: 'Medium' },
  { value: 'high', label: 'High', name: 'High' },
  { value: 'xhigh', label: 'XHigh', name: 'Extra high' },
  { value: 'max', label: 'Max', name: 'Max' }
]

const LABEL_SIZERS = ['Off', 'Min', 'Low', 'Med', 'High', 'XHigh', 'Max', '—']

function effortThemeFixture(theme: OpticalFixtureTheme) {
  return defineFixture({
    width: 390,
    setup: () => applyOpticalFixtureTheme(theme),
    render: () => (
      <OpticalFixtureFrame theme={theme}>
        <div className="flex w-[340px] flex-col gap-4 rounded-xl border border-border bg-card p-4">
          <NativeChatEffortSlider
            stops={PI_STOPS}
            value="high"
            onValueChange={() => {}}
            ariaLabel="Thinking"
            labelSizers={LABEL_SIZERS}
          />
          <NativeChatEffortSlider
            stops={PI_STOPS}
            value="max"
            onValueChange={() => {}}
            ariaLabel="Thinking at max"
            labelSizers={LABEL_SIZERS}
          />
          <NativeChatEffortSlider
            stops={PI_STOPS}
            value="medium"
            onValueChange={() => {}}
            ariaLabel="Thinking busy"
            labelSizers={LABEL_SIZERS}
            dimmed
          />
        </div>
      </OpticalFixtureFrame>
    )
  })
}

export const monochromeDark = effortThemeFixture('monochrome-dark')
export const monochromeLight = effortThemeFixture('monochrome-light')
export const obsidianDark = effortThemeFixture('obsidian-dark')
export const warmCharcoal = effortThemeFixture('warm-charcoal')
export const daylightCrystal = effortThemeFixture('daylight-crystal')
export const warmAlabaster = effortThemeFixture('warm-alabaster')
