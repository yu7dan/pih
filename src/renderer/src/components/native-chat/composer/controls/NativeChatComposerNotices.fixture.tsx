import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { NativeChatComposerNotices } from './NativeChatComposerNotices'
import { structuredSessionNotices } from '../../messages/notices/native-chat-structured-session-notices'
import { structuredAgentSessionReadFailureNotice } from '../../messages/notices/structured-agent-session-read-failure-notice'

// Captured retained-opening read refusal: history is absent while creation still owns Retry.
const refusal = {
  code: 'agent_session_identity_required',
  details: { reason: 'recordMissing' }
} as const

export const openingRetry = defineFixture({
  width: 720,
  render: () => (
    <div className="native-chat-appearance p-4">
      <NativeChatComposerNotices
        notices={structuredSessionNotices({
          launch: { lifecycle: 'visibility-unknown', failure: null, retry: () => {} },
          agentLabel: 'Pi',
          sessionError: structuredAgentSessionReadFailureNotice(refusal).text,
          readRefusal: refusal,
          composerError: null
        })}
      />
    </div>
  )
})

export const piSignIn = defineFixture({
  width: 720,
  render: () => (
    <div className="native-chat-appearance p-4">
      <NativeChatComposerNotices
        notices={structuredSessionNotices({
          launch: {
            lifecycle: 'failed',
            failure: {
              kind: 'refused',
              code: 'agent_session_operation_invalid',
              details: { reason: 'notSignedIn' }
            },
            retry: () => {}
          },
          agentLabel: 'Pi',
          sessionError: null,
          composerError: null,
          setup: { signIn: { signingIn: false, signIn: () => {} }, install: null }
        })}
      />
    </div>
  )
})

function cliInstall(agentLabel: string, phase: 'install' | 'recheck' = 'install') {
  return defineFixture({
    width: 720,
    render: () => (
      <div className="native-chat-appearance p-4">
        <NativeChatComposerNotices
          notices={structuredSessionNotices({
            launch: {
              lifecycle: 'failed',
              failure: {
                kind: 'refused',
                code: 'agent_session_operation_invalid',
                details: { reason: 'cliMissing' }
              },
              retry: () => {}
            },
            agentLabel,
            sessionError: null,
            composerError: null,
            setup: { signIn: null, install: { phase, busy: false, run: () => {} } }
          })}
        />
      </div>
    )
  })
}

export const piInstall = cliInstall('Pi')
export const piInstallRecheck = cliInstall('Pi', 'recheck')

export const piSignInAgain = defineFixture({
  width: 720,
  render: () => (
    <div className="native-chat-appearance p-4">
      <NativeChatComposerNotices
        notices={structuredSessionNotices({
          launch: {
            lifecycle: 'failed',
            failure: {
              kind: 'refused',
              code: 'agent_session_operation_invalid',
              details: { reason: 'notSignedIn' }
            },
            retry: () => {}
          },
          agentLabel: 'Pi',
          sessionError: null,
          composerError: null
        })}
      />
    </div>
  )
})

export const conversationInOtherFolder = defineFixture({
  width: 720,
  render: () => (
    <div className="native-chat-appearance p-4">
      <NativeChatComposerNotices
        notices={structuredSessionNotices({
          launch: {
            lifecycle: 'failed',
            failure: {
              kind: 'refused',
              code: 'agent_session_identity_required',
              details: { reason: 'transcriptUnreadable', otherFolder: true }
            },
            retry: () => {}
          },
          agentLabel: 'Pi',
          sessionError: null,
          composerError: null
        })}
      />
    </div>
  )
})

const TOO_OLD = {
  pi: { label: 'Pi', installedVersion: '1.4.0', minimumVersion: '1.7.0' }
} as const

function cliTooOld(
  phase: 'idle' | 'running' | 'failed',
  hostName = 'this computer',
  agent: keyof typeof TOO_OLD = 'pi'
) {
  const { label, installedVersion, minimumVersion } = TOO_OLD[agent]
  return defineFixture({
    width: 720,
    render: () => (
      <div className="native-chat-appearance p-4">
        <NativeChatComposerNotices
          notices={structuredSessionNotices({
            launch: {
              lifecycle: 'failed',
              failure: {
                kind: 'refused',
                code: 'agent_session_operation_invalid',
                details: { agentInstallation: { agent, installedVersion, minimumVersion } }
              },
              retry: () => {}
            },
            agentLabel: label,
            hostName,
            sessionError: null,
            composerError: null,
            setup: {
              signIn: null,
              install: null,
              update: {
                update: null,
                run:
                  phase === 'running'
                    ? { phase }
                    : phase === 'failed'
                      ? { phase, output: 'npm error code EACCES', finishedAt: 0 }
                      : null,
                start: async () => false,
                openFailure: () => {}
              }
            }
          })}
        />
      </div>
    )
  })
}

export const piTooOldUpdate = cliTooOld('idle')
export const piTooOldUpdating = cliTooOld('running')
export const piTooOldUpdateFailed = cliTooOld('failed')
export const piTooOldOnServer = cliTooOld('idle', 'Build server')
