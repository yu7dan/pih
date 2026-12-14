import type { HostedReviewInfo } from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'

type GitLabMRMergeStateReview = Pick<
  HostedReviewInfo,
  'state' | 'status' | 'mergeable' | 'mergeStateStatus'
>

type MergePresentation = {
  label: string
  tooltip: string
  directMergeAvailable: boolean
}

export function presentGitLabMRMergeState(
  _review: GitLabMRMergeStateReview,
  t: Translate = translate
): MergePresentation {
  return {
    label: t('auto.components.right.sidebar.gitlab.mr.merge.state.195917574e', 'Checking'),
    tooltip: t(
      'auto.components.right.sidebar.gitlab.mr.merge.state.804ecf93e8',
      'GitLab has not reported a final merge status'
    ),
    directMergeAvailable: false
  }
}
