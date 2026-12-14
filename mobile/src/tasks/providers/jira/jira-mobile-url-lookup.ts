import type { JiraIssue, JiraSite } from '../../../../../src/shared/jira/jira-types'
import type { UnvalidatedRpcRequestPort } from '../../../transport/rpc/unvalidated-rpc-request-port'

export async function lookupJiraIssueByUrl(
  _client: UnvalidatedRpcRequestPort,
  _value: string,
  _sites: readonly JiraSite[]
): Promise<JiraIssue | null> {
  return null
}
