import { defineFixture } from '../../component-fixtures/component-fixture'
import { applyPihTheme } from '@/app-shell/appearance/pih-theme'
import { WelcomeStep } from './WelcomeStep'

function Frame(): React.JSX.Element {
  return (
    <div className="p-6">
      <WelcomeStep hasSelectedWorkspace workspaceName="pih-desktop" onAddProject={() => {}} />
    </div>
  )
}

export const piWelcomeMonochrome = defineFixture({ width: 780, render: () => <Frame /> })

export const piWelcomeNoProject = defineFixture({
  width: 780,
  render: () => (
    <div className="p-6">
      <WelcomeStep hasSelectedWorkspace={false} onAddProject={() => {}} />
    </div>
  )
})

export const piWelcomePrismObsidian = defineFixture({
  width: 780,
  setup: () => applyPihTheme('obsidian-dark', { dark: true }),
  render: () => <Frame />
})

export const piWelcomePrismDaylight = defineFixture({
  width: 780,
  setup: () => applyPihTheme('daylight-crystal', { dark: false }),
  render: () => <Frame />
})
