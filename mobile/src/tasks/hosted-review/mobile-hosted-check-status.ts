import type {
  PRReviewDecision,
  ProviderCheckSummary
} from '../../../../src/shared/github/pull-requests/pull-request-types'
import type { Translate } from '../../i18n/mobile-i18n'
import {
  getGitHubPRMergeChip,
  resolveGitHubPRMergeState,
  type GitHubPRMergeChipKind,
  type HostedReviewMergeTone
} from '../../../../src/shared/github/pull-requests/merge/pull-request-merge-state'
import type { GitHubWorkItem, GitLabWorkItem } from '../mobile-tasks-provider-detail-types'
import {
  getProviderChecksLabel,
  getProviderChecksOutcome
} from '../../../../src/shared/source-control/checks/provider-check-summary'

export type MobileHostedReviewStatus = {
  checksSummary?: ProviderCheckSummary
  reviewDecision?: string | null
  reviewRequests?: readonly unknown[]
  reviewerCount?: number
}

export function getHostedReviewLabel(item: MobileHostedReviewStatus): string {
  if (item.reviewDecision === 'approved' || item.reviewDecision === 'APPROVED') {
    return 'Approved'
  }
  if (item.reviewDecision === 'changes_requested' || item.reviewDecision === 'CHANGES_REQUESTED') {
    return 'Changes requested'
  }
  if (item.reviewDecision === 'review_required' || item.reviewDecision === 'REVIEW_REQUIRED') {
    return 'Review required'
  }
  const reviewerCount = item.reviewerCount ?? item.reviewRequests?.length
  return reviewerCount
    ? `${reviewerCount} reviewer${reviewerCount === 1 ? '' : 's'}`
    : 'No reviewers'
}

export type HostedMergeChip = { label: string; tone: HostedReviewMergeTone }

function githubReviewDecision(value: string | null | undefined): PRReviewDecision | null {
  return value === 'APPROVED' || value === 'CHANGES_REQUESTED' || value === 'REVIEW_REQUIRED'
    ? value
    : null
}

// Desktop's task page labels; draft, unknown status and passed checks stay off the row, which already shows them.
function githubMergeChipLabel(t: Translate, kind: GitHubPRMergeChipKind): string | null {
  switch (kind) {
    case 'merged':
      return t('auto.components.github.pr.merge.state.83ecdbb4a6', 'Merged')
    case 'closed':
      return t('auto.components.github.pr.merge.state.4f976d3450', 'Closed')
    case 'review_required':
      return t('auto.components.github.pr.merge.state.1f8eb81c0e', 'Approval required')
    case 'changes_requested':
      return t('auto.components.github.pr.merge.state.c606463dc2', 'Changes requested')
    case 'conflicts':
      return t('auto.components.github.pr.merge.state.7e8bbe3cd7', 'Conflicts')
    case 'merge_queue':
      return t('auto.components.github.pr.merge.state.b169f943e1', 'Merge when ready')
    case 'merge_queue_auto_merge_on':
      return t('auto.components.github.pr.merge.state.autoMergeOn', 'Auto-merge on')
    case 'behind':
      return t('auto.components.github.pr.merge.state.039c072f94', 'Behind')
    case 'blocked':
      return t('auto.components.github.pr.merge.state.bf5e4c6c92', 'Blocked')
    case 'checks_cancelled':
      return t('auto.components.editor.CheckRunDetailsPanel.91a4c7e2b0', 'Cancelled')
    case 'mergeable_checks_failed':
      return t('auto.components.github.pr.merge.state.87fa36ac83', 'Checks failed')
    case 'mergeable_checks_pending':
      return t('auto.components.github.pr.merge.state.4e2507176b', 'Checks pending')
    case 'mergeable_checks_passed':
    case 'mergeable':
      return t('auto.components.github.pr.merge.state.def355ff38', 'Able to merge')
    case 'checking':
      return t('auto.components.github.pr.merge.state.f958920f3a', 'Checking')
    case 'draft':
    case 'merge_status_unavailable':
    case 'checks_passed':
      return null
  }
}

export function getGitHubMergeChip(t: Translate, item: GitHubWorkItem): HostedMergeChip | null {
  const input = { ...item, reviewDecision: githubReviewDecision(item.reviewDecision) }
  const chip = getGitHubPRMergeChip(resolveGitHubPRMergeState(input).kind, input)
  const label = githubMergeChipLabel(t, chip.kind)
  return label === null ? null : { label, tone: chip.tone }
}

function gitlabMergeChip(_t: Translate, _kind: string): HostedMergeChip | null {
  return null
}

export function getGitLabMergeChip(t: Translate, item: GitLabWorkItem): HostedMergeChip | null {
  const checks = item.checksSummary?.state
  return gitlabMergeChip(
    t,
    resolveGitLabMRMergeState({
      state:
        item.state === 'merged' || item.state === 'closed' || item.state === 'draft'
          ? item.state
          : 'open',
      status: checks === undefined || checks === 'none' ? 'neutral' : checks,
      mergeable: item.mergeable
    }).kind
  )
}

export function getHostedChecksLabel(
  t: Translate,
  item: { checksSummary?: ProviderCheckSummary }
): string {
  return getProviderChecksOutcome(item.checksSummary) === 'cancelled'
    ? t('pullRequest.checkStatus.cancelled', 'Cancelled')
    : getProviderChecksLabel(item.checksSummary)
}

export function getHostedReviewSignalTone(
  item: MobileHostedReviewStatus,
  signal: 'review' | 'checks'
): 'neutral' | 'success' | 'warning' | 'danger' {
  if (signal === 'review') {
    if (item.reviewDecision === 'approved' || item.reviewDecision === 'APPROVED') {
      return 'success'
    }
    if (
      item.reviewDecision === 'changes_requested' ||
      item.reviewDecision === 'CHANGES_REQUESTED'
    ) {
      return 'danger'
    }
    if (
      item.reviewDecision === 'review_required' ||
      item.reviewDecision === 'REVIEW_REQUIRED' ||
      item.reviewerCount !== undefined ||
      item.reviewRequests?.length
    ) {
      return 'warning'
    }
    return 'neutral'
  }
  if (getProviderChecksOutcome(item.checksSummary) === 'success') {
    return 'success'
  }
  if (getProviderChecksOutcome(item.checksSummary) === 'failure') {
    return 'danger'
  }
  if (getProviderChecksOutcome(item.checksSummary) === 'pending') {
    return 'warning'
  }
  return 'neutral'
}
