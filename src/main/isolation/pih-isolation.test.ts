import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  INHERITED_ORCA_HOST_ENV_KEYS,
  PIH_APP_ID,
  PIH_APP_NAME,
  PIH_CLI_COMMAND,
  PIH_CONFIG_FILENAME,
  PIH_DEV_APP_ID,
  PIH_DEV_APP_NAME,
  PIH_DEV_CLI_COMMAND,
  PIH_ENV,
  PIH_HEADLESS_KEYCHAIN_SERVICE,
  PIH_KEYCHAIN_SERVICE,
  PIH_PROTOCOL_SCHEME,
  resolvePihHomeDir,
  stripInheritedOrcaHostEnv
} from '../../shared/pih-identity'
import { getDefaultWorkspaceDir } from '../../shared/orca-profiles/constants'
import {
  getRuntimeMetadataPath,
  PRIMARY_RUNTIME_METADATA_FILE
} from '../../shared/remote-runtime/bootstrap/runtime-bootstrap'
import {
  macCoordinationRoot,
  SERVE_LAUNCHD_LABEL_PREFIX
} from '../../shared/remote-runtime/serve-supervisor/serve-bundle-coordination'
import { SERVE_USER_DATA_PATH_ENV } from '../../shared/remote-runtime/serve-supervisor/serve-user-data-path'
import { LOCAL_BUILD_COMPATIBILITY_CONTRACT } from '../../shared/remote-runtime/orcad-distribution/local-build-compatibility-contract'
import { decodePairingOffer, encodePairingOffer } from '../../shared/remote-runtime/pairing/pairing'
import { getDefaultUserDataPath, getPlatformUserDataPath } from '../../cli/runtime/profile/metadata'
import { resolveLaunchUserDataPath } from '../../cli/runtime/profile/launch-user-data-path'
import { describeRemoteServerSelection } from '../../cli/hosts/remote-server-selection'
import { getDevInstanceIdentity } from '../startup/profile-startup/dev-instance-identity'
import { registerOrcaProtocolClient } from '../startup/open-routing/orca-protocol-registration'
import {
  SHORT_DAEMON_SOCKET_DIR_PREFIX,
  shortDaemonSocketDir
} from '../daemon/endpoint/publication/daemon-socket-endpoint-path'
import { macDaemonJobLabel } from '../daemon/executable-host/macos/macos-daemon-job-label'
import { hostTerminalPolicyPath } from '../daemon/admission/host-terminal-policy'
import { botsRootFolder } from '../bots/bot-home'
import { getUserKeybindingsPath } from '../keybindings/keybinding-file'
import { getSharedManagedScriptPath } from '../agent-hooks/installation/scripts/managed-hook-script-path'
import { resolveOrcadPath, resolveUserDataPath } from '../orcad/host-runtime/orcad-app-paths'
import { orcadCredentialRoot } from '../orcad/credentials/orcad-plaintext-credential-migration'
import { resolveOrcadLegacyKeyringReader } from '../orcad/credentials/orcad-legacy-keyring-key'
import { getMacosNotificationBundleId } from '../notifications/macos-notification-bundle-id'
import { isOrcaPreferencesDomain } from '../window/desktop-integration/macos-press-and-hold-default'
import {
  DEFAULT_MAC_COMMAND_PATH,
  DEV_COMMAND_NAME
} from '../cli/installation/cli-install-constants'
import { orcaYamlPath } from '../workspace-hooks/hooks'
import { NATIVE_CHAT_SCRATCH_DIR_ENV } from '../native-chat/conversation-files/native-chat-visuals-delivery'
import { dropInheritedOrcaIdentityEnv } from '../ipc/pty/host-env/inherited-orca-identity-env'
import { exposePiManagedExtensionEnv } from '../ipc/pty/host-env/pi-agent'
import { PIH_DAEMON_PROCESS_NAME } from '../daemon/daemon-process-name'
import {
  LEGACY_ORCA_AGENT_SESSION_ID_ENV,
  PIH_AGENT_SESSION_ID_ENV,
  readInjectedAgentSessionId
} from '../../shared/agent-session/lifecycle/launch/agent-session-caller-env'
import {
  ORCA_ORCHESTRATION_WAIT_COMMAND,
  ORCA_ORCHESTRATION_WORKER_START_COMMAND,
  orcaCliInvocations,
  runsOrcaOrchestrationWait
} from '../../shared/cli/orca-cli-invocations'

function expectIsolatedFromOrca(value: string, label: string): void {
  expect(value.toLowerCase(), `${label} must not reference "orca"`).not.toContain('orca')
}

describe('Pih runtime isolation guard', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('scopes app identity, package metadata, bundle IDs, CLI names, and protocol scheme to Pih', () => {
    expect(PIH_APP_NAME).toBe('Pih')
    expect(PIH_DEV_APP_NAME).toBe('Pih Dev')
    expect(PIH_APP_ID).toBe('dev.pih.app')
    expect(PIH_DEV_APP_ID).toBe('dev.pih.app.dev')
    expect(PIH_PROTOCOL_SCHEME).toBe('pih')
    expect(PIH_CLI_COMMAND).toBe('pih')
    expect(PIH_DEV_CLI_COMMAND).toBe('pih-dev')
    expect(PIH_CONFIG_FILENAME).toBe('pih.yaml')

    const prodIdentity = getDevInstanceIdentity(false, {})
    expect(prodIdentity.appName).toBe('Pih')
    expect(prodIdentity.name).toBe('Pih')
    expect(prodIdentity.appUserModelId).toBe('dev.pih.app')

    const devIdentity = getDevInstanceIdentity(true, {
      PIH_DEV_REPO_ROOT: '/tmp/pih-repo',
      PIH_DEV_BRANCH: 'main'
    })
    expect(devIdentity.appName).toBe('Pih Dev')
    expect(devIdentity.appUserModelId).toMatch(/^dev\.pih\.app\.dev\.[a-f0-9]{10}$/)
    expectIsolatedFromOrca(devIdentity.name, 'devIdentity.name')
    expectIsolatedFromOrca(devIdentity.appUserModelId, 'devIdentity.appUserModelId')

    expect(getMacosNotificationBundleId()).toBe('dev.pih.app')
    expect(LOCAL_BUILD_COMPATIBILITY_CONTRACT.appId).toBe('dev.pih.app')
    expect(isOrcaPreferencesDomain('dev.pih.app')).toBe(true)
    expect(isOrcaPreferencesDomain('dev.pih.app.dev')).toBe(true)
    expect(isOrcaPreferencesDomain('com.stablyai.orca')).toBe(false)
    expect(DEFAULT_MAC_COMMAND_PATH).toBe('/usr/local/bin/pih')
    expect(DEV_COMMAND_NAME).toBe('pih-dev')
    expect(orcaYamlPath('/tmp/my-repo')).toBe('/tmp/my-repo/pih.yaml')

    const registeredSchemes: string[] = []
    const ok = registerOrcaProtocolClient(
      {
        isPackaged: true,
        isDefaultProtocolClient: () => false,
        setAsDefaultProtocolClient: (scheme) => {
          registeredSchemes.push(scheme)
          return true
        }
      },
      { platform: 'win32', desktopLaunch: true }
    )
    expect(ok).toBe(true)
    expect(registeredSchemes).toEqual(['pih'])

    const repoRoot = resolve(import.meta.dirname, '../../..')
    const pkg = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')) as {
      name: string
      bin: Record<string, string>
    }
    expect(pkg.name).toBe('pih')
    expect(pkg.bin).toEqual({
      pih: './out/cli/index.js',
      'pih-dev': './config/scripts/development/launch/pih-dev.mjs'
    })
  })

  it('resolves userData, data home, bots, keybindings, credentials, and hooks under Pih/.pih', () => {
    const macUserData = getPlatformUserDataPath('darwin', '/Users/alice')
    expect(macUserData).toBe('/Users/alice/Library/Application Support/Pih')
    expectIsolatedFromOrca(macUserData, 'macUserData')

    vi.stubEnv('APPDATA', 'C:\\Users\\alice\\AppData\\Roaming')
    const winUserData = getPlatformUserDataPath('win32', 'C:\\Users\\alice')
    expect(winUserData).toContain('Pih')
    expectIsolatedFromOrca(winUserData, 'winUserData')

    vi.stubEnv('XDG_CONFIG_HOME', '/home/alice/.config')
    const linuxUserData = getPlatformUserDataPath('linux', '/home/alice')
    expect(linuxUserData).toBe('/home/alice/.config/pih')
    expectIsolatedFromOrca(linuxUserData, 'linuxUserData')

    const pihHome = resolvePihHomeDir({}, '/Users/alice')
    expect(pihHome).toBe('/Users/alice/.pih')
    expectIsolatedFromOrca(pihHome, 'pihHome')

    const orcadUserData = resolveUserDataPath()
    expectIsolatedFromOrca(orcadUserData, 'resolveUserDataPath()')
    expect(orcadUserData.toLowerCase()).toMatch(/(\.pih|pih)$/)
    expectIsolatedFromOrca(resolveOrcadPath('userData'), 'resolveOrcadPath(userData)')

    const botsRoot = botsRootFolder({
      userData: '/Users/alice/Library/Application Support/Pih',
      appData: '/Users/alice/Library/Application Support',
      home: '/Users/alice'
    })
    expect(botsRoot).toBe('/Users/alice/.pih/bots')
    expectIsolatedFromOrca(botsRoot, 'botsRoot')

    const keybindings = getUserKeybindingsPath('/Users/alice')
    expect(keybindings).toBe('/Users/alice/.pih/keybindings.json')
    expectIsolatedFromOrca(keybindings, 'keybindings')

    const terminalPolicy = hostTerminalPolicyPath('/Users/alice', 'machine-abc')
    expect(terminalPolicy).not.toBeNull()
    expect(terminalPolicy!).toContain('/.pih/host-settings/')
    expectIsolatedFromOrca(terminalPolicy!, 'terminalPolicy')

    const hookScript = getSharedManagedScriptPath('pi-hook.sh')
    expect(hookScript).toContain('/.pih/agent-hooks/pi-hook.sh')
    expectIsolatedFromOrca(hookScript, 'hookScript')

    const credRoot = orcadCredentialRoot()
    expect(credRoot).toMatch(/[/\\]\.pih$/)
    expectIsolatedFromOrca(credRoot, 'orcadCredentialRoot')

    const coordRoot = macCoordinationRoot('/Users/alice')
    expect(coordRoot).toBe('/Users/alice/Library/Application Support/Pih')
    expectIsolatedFromOrca(coordRoot, 'macCoordinationRoot')
  })

  it('scopes daemon sockets, runtime metadata, launchd labels, and pairing URLs to pih', () => {
    expect(SHORT_DAEMON_SOCKET_DIR_PREFIX).toBe('/tmp/.pih-daemon-')
    expectIsolatedFromOrca(SHORT_DAEMON_SOCKET_DIR_PREFIX, 'SHORT_DAEMON_SOCKET_DIR_PREFIX')

    const shortDir = shortDaemonSocketDir(
      '/Users/alice/Library/Application Support/Pih/daemon',
      501
    )
    expect(shortDir).toMatch(/^\/tmp\/\.pih-daemon-501\/[a-f0-9]{12}$/)
    expectIsolatedFromOrca(shortDir, 'shortDaemonSocketDir')

    const launchdLabel = macDaemonJobLabel('/Users/alice/Library/Application Support/Pih')
    expect(launchdLabel).toMatch(/^dev\.pih\.app\.terminal\.[a-f0-9]{16}\.v\d+$/)
    expectIsolatedFromOrca(launchdLabel, 'macDaemonJobLabel')

    expect(SERVE_LAUNCHD_LABEL_PREFIX).toBe('dev.pih.app.serve')
    expectIsolatedFromOrca(SERVE_LAUNCHD_LABEL_PREFIX, 'SERVE_LAUNCHD_LABEL_PREFIX')

    expect(PRIMARY_RUNTIME_METADATA_FILE).toBe('pih-runtime.json')
    const metadataPath = getRuntimeMetadataPath('/Users/alice/Library/Application Support/Pih')
    expect(metadataPath).toBe('/Users/alice/Library/Application Support/Pih/pih-runtime.json')
    expectIsolatedFromOrca(metadataPath, 'metadataPath')

    expect(SERVE_USER_DATA_PATH_ENV).toBe('PIH_SERVE_USER_DATA_PATH')
    expect(NATIVE_CHAT_SCRATCH_DIR_ENV).toBe('PIH_CHAT_SCRATCH_DIR')

    const encoded = encodePairingOffer({
      v: 2,
      endpoint: 'ws://127.0.0.1:6768',
      deviceToken: 'secret-token',
      publicKeyB64: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
    })
    expect(encoded.startsWith('pih://pair?code=')).toBe(true)
    expect(decodePairingOffer(encoded).endpoint).toBe('ws://127.0.0.1:6768')
    expect(() => decodePairingOffer(encoded.replace(/^pih:/, 'orca:'))).toThrow()
  })

  it('scopes default workspaces directory to ~/pih/workspaces', () => {
    const posixWorkspaces = getDefaultWorkspaceDir('/Users/alice')
    expect(posixWorkspaces).toBe('/Users/alice/pih/workspaces')
    expectIsolatedFromOrca(posixWorkspaces, 'posixWorkspaces')

    const winWorkspaces = getDefaultWorkspaceDir('C:\\Users\\alice')
    expect(winWorkspaces).toBe('C:\\Users\\alice\\pih\\workspaces')
    expectIsolatedFromOrca(winWorkspaces, 'winWorkspaces')
  })

  it('scopes Keychain service names to pih and never queries Orca keychain entries', async () => {
    expect(PIH_KEYCHAIN_SERVICE).toBe('dev.pih.app')
    expect(PIH_HEADLESS_KEYCHAIN_SERVICE).toBe('pih-headless-secret-store')
    expectIsolatedFromOrca(PIH_KEYCHAIN_SERVICE, 'PIH_KEYCHAIN_SERVICE')
    expectIsolatedFromOrca(PIH_HEADLESS_KEYCHAIN_SERVICE, 'PIH_HEADLESS_KEYCHAIN_SERVICE')

    const capturedArgs: string[][] = []
    const reader = resolveOrcadLegacyKeyringReader('darwin', {}, async (spec) => {
      capturedArgs.push([spec.program, ...(spec.args ?? [])])
      return { code: 0, stdout: 'test-key\n', stderr: '', timedOut: false, signal: null }
    })
    expect(reader).not.toBeNull()
    await reader!('pih-account')
    expect(capturedArgs).toHaveLength(1)
    const firstArgs = capturedArgs[0]!
    expect(firstArgs).toContain('pih-headless-secret-store')
    for (const token of firstArgs) {
      expectIsolatedFromOrca(token, 'keychain lookup arg')
    }
  })

  it('names the Linux daemon comm pih-agents instead of orca-agents', () => {
    expect(PIH_DAEMON_PROCESS_NAME).toBe('pih-agents')
    expectIsolatedFromOrca(PIH_DAEMON_PROCESS_NAME, 'PIH_DAEMON_PROCESS_NAME')
  })

  it('recognizes pih and pih-dev CLI invocations, with legacy orca binaries as fallback', () => {
    expect(orcaCliInvocations('pih orchestration check --wait')).toEqual([
      ['orchestration', 'check', '--wait']
    ])
    expect(orcaCliInvocations('FOO=1 pih-dev orchestration worker-start --json')).toEqual([
      ['orchestration', 'worker-start', '--json']
    ])
    expect(
      orcaCliInvocations('"/Applications/Pih.app/Contents/Resources/bin/pih" bot list')
    ).toEqual([['bot', 'list']])
    expect(orcaCliInvocations('C:\\Pih\\pih.cmd terminal list')).toEqual([['terminal', 'list']])
    expect(orcaCliInvocations('orca orchestration check --wait')).toEqual([
      ['orchestration', 'check', '--wait']
    ])
    expect(orcaCliInvocations('pih-harness orchestration check --wait')).toEqual([])
    expect(runsOrcaOrchestrationWait('pih orchestration check --wait')).toBe(true)
    expect(runsOrcaOrchestrationWait('pih-dev orchestration check --wait')).toBe(true)
    expect(ORCA_ORCHESTRATION_WAIT_COMMAND).toBe('pih orchestration check --wait')
    expect(ORCA_ORCHESTRATION_WORKER_START_COMMAND).toBe('pih orchestration worker-start')
  })

  it('reads Pih agent-session identity first and tolerates the legacy Orca key', () => {
    expect(PIH_AGENT_SESSION_ID_ENV).toBe('PIH_AGENT_SESSION_ID')
    expect(readInjectedAgentSessionId({ PIH_AGENT_SESSION_ID: 'pih-session' })).toBe('pih-session')
    expect(readInjectedAgentSessionId({ ORCA_AGENT_SESSION_ID: 'legacy-session' })).toBe(
      'legacy-session'
    )
    expect(
      readInjectedAgentSessionId({
        PIH_AGENT_SESSION_ID: 'pih-session',
        [LEGACY_ORCA_AGENT_SESSION_ID_ENV]: 'legacy-session'
      })
    ).toBe('pih-session')
  })

  it('mirrors the Pi source agent dir under Pih and legacy Orca env keys', () => {
    const env: Record<string, string> = {}
    exposePiManagedExtensionEnv(env, 'pi', { PIH_PI_SOURCE_AGENT_DIR: '/tmp/pih-agent' })
    expect(env.PIH_PI_SOURCE_AGENT_DIR).toBe('/tmp/pih-agent')
    expect(env.ORCA_PI_SOURCE_AGENT_DIR).toBe('/tmp/pih-agent')
  })

  it('ignores and strips inherited ORCA_* env vars so host Orca cannot hijack Pih', () => {
    vi.stubEnv('ORCA_HOME', '/Users/alice/.orca')
    vi.stubEnv('ORCA_USER_DATA', '/Users/alice/.orca')
    vi.stubEnv('ORCA_USER_DATA_PATH', '/Users/alice/Library/Application Support/Orca')
    vi.stubEnv('ORCA_DEV_USER_DATA_PATH', '/Users/alice/Library/Application Support/orca-dev')
    vi.stubEnv('ORCA_CLI_COMMAND', '/Applications/Orca.app/Contents/Resources/bin/orca')
    vi.stubEnv('ORCA_ENVIRONMENT', 'host-orca-env')
    vi.stubEnv('ORCA_PAIRING_CODE', 'orca://pair?code=host')
    vi.stubEnv('ORCA_DEV_REPO_ROOT', '/Users/alice/orca/workspaces/other')
    vi.stubEnv('PIH_USER_DATA_PATH', '')
    vi.stubEnv('PIH_USER_DATA', '')
    vi.stubEnv('PIH_HOME', '')
    vi.stubEnv('PIH_ENVIRONMENT', '')
    vi.stubEnv('PIH_PAIRING_CODE', '')

    expectIsolatedFromOrca(resolvePihHomeDir(process.env, '/Users/alice'), 'resolvePihHomeDir')
    expectIsolatedFromOrca(
      getDefaultUserDataPath('darwin', '/Users/alice'),
      'getDefaultUserDataPath'
    )
    expectIsolatedFromOrca(resolveUserDataPath(), 'resolveUserDataPath')
    expectIsolatedFromOrca(
      resolveLaunchUserDataPath({
        ...process.env,
        [PIH_ENV.APP_EXECUTABLE_NEEDS_APP_ROOT]: '1'
      }),
      'resolveLaunchUserDataPath(dev)'
    )
    expect(describeRemoteServerSelection(new Map(), process.env)).toBeUndefined()

    const devIdentity = getDevInstanceIdentity(true, process.env)
    expect(devIdentity.devRepoRoot).toBeNull()
    expectIsolatedFromOrca(devIdentity.appName, 'devIdentity under ORCA_* env')

    const strippedKeys = [
      'ORCA_HOME',
      'ORCA_USER_DATA_PATH',
      'ORCA_CLI_COMMAND',
      'ORCA_ENVIRONMENT',
      'ORCA_PAIRING_CODE',
      'ORCA_TERMINAL_HANDLE',
      'ORCA_PI_CODING_AGENT_DIR',
      'ORCA_PI_SOURCE_AGENT_DIR',
      'ORCA_PI_FUTURE_HOST_KEY',
      'ORCA_AGENT_SESSION_ID',
      'ORCA_AGENT_SESSION_SPAWN_TOKEN',
      'ORCA_AGENT_SESSION_TOOL_TOKEN',
      'ORCA_AGENT_SESSION_FUTURE_HOST_KEY',
      'ORCA_ORCHESTRATION_COMPATIBILITY_HOST_ID',
      'ORCA_ORCHESTRATION_FUTURE_HOST_KEY',
      'ORCA_PANE_KEY',
      'ORCA_TAB_ID',
      'ORCA_WORKTREE_ID'
    ] as const
    const pollutedEnv: NodeJS.ProcessEnv = {
      PATH: '/usr/bin',
      PIH_HOME: '/Users/alice/.pih',
      ...Object.fromEntries(strippedKeys.map((key) => [key, 'host-orca']))
    }
    stripInheritedOrcaHostEnv(pollutedEnv)
    for (const key of INHERITED_ORCA_HOST_ENV_KEYS) {
      expect(pollutedEnv[key]).toBeUndefined()
    }
    for (const key of strippedKeys) {
      expect(pollutedEnv[key]).toBeUndefined()
    }
    expect(pollutedEnv.PIH_HOME).toBe('/Users/alice/.pih')

    const inheritedIdentityEnv: NodeJS.ProcessEnv = {
      PATH: '/usr/bin',
      PIH_HOME: '/Users/alice/.pih',
      ...Object.fromEntries(strippedKeys.map((key) => [key, 'host-orca']))
    }
    dropInheritedOrcaIdentityEnv(inheritedIdentityEnv)
    for (const key of strippedKeys) {
      expect(inheritedIdentityEnv[key]).toBeUndefined()
    }
    expect(inheritedIdentityEnv.ORCA_TERMINAL_HANDLE).toBeUndefined()
    expect(inheritedIdentityEnv.PIH_HOME).toBe('/Users/alice/.pih')
  })
})
