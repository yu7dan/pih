import type { PRComment } from '../../../../../../shared/github/comments/comment-types'
import type { HostedReviewInfo as ChecksPanelReview } from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import type { HostedReviewProjectRef } from '../refresh/checks-panel-async-result-key'

export function isGitLabChecksPanelReview(
  review: ChecksPanelReview | null
): review is ChecksPanelReview & { provider: 'gitlab' } {
  return review?.provider === 'gitlab'
}

export function gitLabMRCommentsToPRComments(_comments?: unknown): PRComment[] {
  return []
}

export async function fetchGitLabMRDetailsForChecks(_args: {
  repoPath: string
  repoId?: string
  iid: number
  repoOwnerExecutionHostId?: string
  background?: boolean
  projectRef?: HostedReviewProjectRef
}): Promise<null> {
  return null
}

export async function resolveGitLabMRDiscussionForChecks(_args: {
  repoPath: string
  repoId?: string
  iid: number
  discussionId: string
  resolved: boolean
  repoOwnerExecutionHostId?: string
  projectRef?: HostedReviewProjectRef
}): Promise<{ ok: boolean; error?: string }> {
  return { ok: false }
}
