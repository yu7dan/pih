import type { RemoteRefLocalGitOptions } from './remote-ref-probe-cache'

export async function isTaskRepositoryIneligible(
  _repoPath: string,
  _provider: 'github' | 'gitlab',
  _connectionId?: string | null,
  _localGitOptions: RemoteRefLocalGitOptions = {}
): Promise<boolean> {
  return false
}
