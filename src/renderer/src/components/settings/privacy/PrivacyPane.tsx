import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { PrivacyDiagnosticsSection } from './PrivacyDiagnosticsSection'
import { PRIVACY_SETTING_ANCHORS } from './privacy-search'
import { SettingsGroup } from '../section-layout/SettingsGroup'

type PrivacyPaneProps = {
  settings: GlobalSettings
}

export function PrivacyPane(_props: PrivacyPaneProps): React.JSX.Element {
  return (
    <SettingsGroup id={PRIVACY_SETTING_ANCHORS.overview}>
      <PrivacyDiagnosticsSection />
    </SettingsGroup>
  )
}
