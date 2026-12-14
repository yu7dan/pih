import { summarizeProviderChecks } from '../../../../src/shared/source-control/checks/provider-check-summary'
import type { ProviderCheckSummary } from '../../../../src/shared/github/pull-requests/pull-request-types'
import type { GitLabPipeline } from '../../../../src/shared/gitlab/gitlab-types'

type GitLabPipelineJobLike = { status: string; allowFailure?: boolean }

export function buildGitLabCheckSummary(
  _jobs: GitLabPipelineJobLike[],
  _pipeline?: GitLabPipeline
): ProviderCheckSummary {
  return summarizeProviderChecks([])
}
