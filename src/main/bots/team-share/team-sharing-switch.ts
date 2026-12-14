import { unshippedTestSwitchOn } from '../../../shared/app-lifecycle/unshipped-test-switch'

const TEAM_SHARING_TEST_SWITCH = 'ORCA_TEST_TEAM_SHARING'

export function teamSharingOn(): boolean {
  return teamSharingForcedForRigs()
}

export function teamSharingForcedForRigs(): boolean {
  return unshippedTestSwitchOn(TEAM_SHARING_TEST_SWITCH)
}

export function onTeamSharingSwitched(_listener: (on: boolean) => void): () => void {
  return () => {}
}
