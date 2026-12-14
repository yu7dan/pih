import { win32 } from 'node:path'

export type SessionIdLookupAgent = 'pi'

export type SessionFileIdLayout = {
  fileMatchesId: (path: string, sessionId: string) => boolean
  /** depth 0 is a direct root child; false prunes this directory. */
  directoryPredicate?: (name: string, depth: number, wanted: (id: string) => boolean) => boolean
}

function stem(path: string): string {
  return win32.basename(path, win32.extname(path))
}

export const SESSION_FILE_ID_LAYOUTS: Record<SessionIdLookupAgent, SessionFileIdLayout> = {
  pi: {
    fileMatchesId: (path, id) => {
      const name = stem(path)
      return name === id || name.endsWith(`_${id}`)
    }
  }
}
