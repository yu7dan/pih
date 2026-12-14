import { sessionIdFromFileName } from '../../ai-vault/parsing/session-scanner-accumulator'
import { walkSessionFiles } from '../../ai-vault/discovery/session-scanner-discovery'
import { piSessionsDir } from '../../ai-vault/discovery/agent-session-directories'
import { directoryTranscriptImport } from '../../native-chat/conversation-adoption/structured-agent-cli-conversations'
import { readPiSessionHeader, samePiDirectory } from '../rpc/launch/pi-session-header'

export const PI_TRANSCRIPT_IMPORT = directoryTranscriptImport({
  conversationStore: ({ accountHomePath, launchEnv }) =>
    piSessionsDir({ env: launchEnv, accountHomePath }),
  // The selected account home is authoritative; process env belongs to whatever launched Orca.
  accountHomeCandidates: ({ selectedAccountHomePath }) => [selectedAccountHomePath],
  findTranscript: async ({ providerSessionId, store, workspaceCwd, strictErrors }) => {
    const files = await walkSessionFiles(store, 'pi', [], {
      extensions: new Set(['.jsonl']),
      strictErrors,
      filePredicate: (path) => sessionIdFromFileName(path) === providerSessionId
    })
    if (files.length !== 1) {
      return null
    }
    const file = files[0]
    if (!file) {
      return null
    }
    const header = await readPiSessionHeader(file)
    if (
      header?.id !== providerSessionId ||
      (workspaceCwd && !(await samePiDirectory(header.cwd, workspaceCwd)))
    ) {
      return null
    }
    return file
  },
  handleNamesTranscript: true
})
