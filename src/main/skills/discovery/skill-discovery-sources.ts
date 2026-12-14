import { homedir } from 'node:os'
import { basename, join, type posix } from 'node:path'
import type {
  SkillDiscoverySource,
  SkillProvider,
  SkillSourceKind
} from '../../../shared/skills/discovery/skills'
import type { AgentType } from '../../../shared/agent-status/contracts/agent-status-types'
import type { Repo } from '../../../shared/repository/repo-types'
import {
  getRepoExecutionHostId,
  LOCAL_EXECUTION_HOST_ID
} from '../../../shared/execution-host/execution-host'
import {
  SKILL_INSTALL_PROVIDERS,
  type SkillInstallProviderId
} from '../../../shared/skills/installation/skill-install-providers'
import type { SkillProviderRootOverrides } from '../providers/skill-provider-destinations'
import { isSkillFolderOwnerOthersRead } from '../../../shared/native-chat/input/commands/native-chat-agent-profiles'
import { stablePathId } from './skill-discovery-classification'
import { resolveEnvironmentSkillProviderRoots } from '../providers/skill-provider-runtime-roots'

export type SkillScanRoot = Omit<SkillDiscoverySource, 'exists' | 'skippedReason'>
type SkillDiscoveryPathApi = Pick<typeof posix, 'basename' | 'join'>

function source(
  id: string,
  label: string,
  path: string,
  sourceKind: SkillSourceKind,
  providers: SkillProvider[],
  owner: AgentType | null
): SkillScanRoot {
  return { id, label, path, sourceKind, providers, owner }
}

function skillProvidersFor(_id: SkillInstallProviderId): SkillProvider[] {
  return ['agent-skills']
}

function providerHomeSources(
  home: string,
  pathApi: SkillDiscoveryPathApi,
  overrides: SkillProviderRootOverrides,
  keepsDefaultHomes: boolean
): SkillScanRoot[] {
  return SKILL_INSTALL_PROVIDERS.flatMap((provider) => {
    if (!provider.globalSegments) {
      return []
    }
    const id = `home-${provider.id}`
    const label = `${provider.displayName} home`
    const providers = skillProvidersFor(provider.id)
    const defaultPath = pathApi.join(home, ...provider.globalSegments)
    const relocated = overrides[provider.id]
    if (!relocated || relocated === defaultPath) {
      return [source(id, label, defaultPath, 'home', providers, provider.id)]
    }
    if (!keepsDefaultHomes || !isSkillFolderOwnerOthersRead(provider.id)) {
      return [source(id, label, relocated, 'home', providers, provider.id)]
    }
    return [
      { ...source(id, label, relocated, 'home', providers, provider.id), readers: 'owner' },
      {
        ...source(
          `${id}-default`,
          `${label} (default)`,
          defaultPath,
          'home',
          providers,
          provider.id
        ),
        readers: 'borrowers'
      }
    ]
  })
}

function providerRepoSources(
  repoPath: string,
  repoLabel: string,
  pathApi: SkillDiscoveryPathApi
): SkillScanRoot[] {
  return SKILL_INSTALL_PROVIDERS.flatMap((provider) => {
    const segments = provider.workspaceSegments
    if (!segments) {
      return []
    }
    return [
      source(
        `repo-${provider.id}-${stablePathId(repoPath)}`,
        `${repoLabel} ${segments[0]}`,
        pathApi.join(repoPath, ...segments),
        'repo',
        skillProvidersFor(provider.id),
        provider.id
      )
    ]
  })
}

const HOME_SKILL_FOLDERS: readonly (readonly [AgentType, string, readonly string[]])[] = [
  ['pi', 'Pi home', ['.pi', 'agent', 'skills']]
]

export function buildSkillDiscoverySources(
  args: {
    homeDir?: string
    cwd?: string
    repos?: Repo[]
    includeCwd?: boolean
    pathApi?: SkillDiscoveryPathApi
    providerRootOverrides?: SkillProviderRootOverrides
    linkedSkillsFolder?: string
  } = {}
): SkillScanRoot[] {
  const pathApi = args.pathApi ?? { basename, join }
  const home = args.homeDir ?? homedir()
  const cwd = args.cwd ?? process.cwd()
  const providerRootOverrides =
    args.providerRootOverrides ?? (args.pathApi ? {} : resolveEnvironmentSkillProviderRoots())
  const roots: SkillScanRoot[] = [
    source(
      'home-agents',
      'Agent skills home',
      pathApi.join(home, '.agents', 'skills'),
      'home',
      ['agent-skills'],
      null
    ),
    ...providerHomeSources(home, pathApi, providerRootOverrides, !args.pathApi),
    ...HOME_SKILL_FOLDERS.map(([owner, label, segments]) =>
      source(
        `home-${owner}`,
        label,
        pathApi.join(home, ...segments),
        'home',
        ['agent-skills'],
        owner
      )
    )
  ]

  const projectPaths = new Set<string>()
  for (const repo of args.repos ?? []) {
    if (getRepoExecutionHostId(repo) !== LOCAL_EXECUTION_HOST_ID) {
      continue
    }
    projectPaths.add(repo.path)
  }
  if (args.includeCwd !== false) {
    projectPaths.add(cwd)
  }

  for (const repoPath of projectPaths) {
    const label = `Repo ${pathApi.basename(repoPath)}`
    roots.push(
      source(
        `repo-agents-${stablePathId(repoPath)}`,
        `${label} .agents`,
        pathApi.join(repoPath, '.agents', 'skills'),
        'repo',
        ['agent-skills'],
        null
      ),
      ...providerRepoSources(repoPath, label, pathApi)
    )
  }
  if (args.linkedSkillsFolder) {
    roots.push(...linkedSkillsFolderSources(args.linkedSkillsFolder, pathApi))
  }

  return roots
}

function linkedSkillsFolderSources(
  folder: string,
  pathApi: SkillDiscoveryPathApi
): SkillScanRoot[] {
  const id = stablePathId(folder)
  return [
    source(
      `linked-agents-${id}`,
      'Linked projects',
      pathApi.join(folder, 'skills'),
      'repo',
      ['agent-skills'],
      null
    )
  ]
}
