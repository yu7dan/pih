import type { TaskSourceContext } from '../../../../../shared/work-items/task-source-context'

export type GitLabWorkItem = {
  type: 'issue' | 'mr'
  number: number
  title: string
  url: string
  repoId?: string
  branchName?: string | null
  baseRefName?: string | null
  isCrossRepository?: boolean
  projectRef?: { host: string; path: string }
}

export type JiraIssue = {
  key: string
  title: string
  url: string
  siteId?: string
  siteName?: string
}

export type JiraSourceContextInput = TaskSourceContext
