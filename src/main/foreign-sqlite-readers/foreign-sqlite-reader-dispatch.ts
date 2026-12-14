import type {
  ForeignSqliteReaderRequest,
  ForeignSqliteReaderResponse
} from './foreign-sqlite-reader-protocol'
import { readBrowserHistorySqlite } from './readers/browser-history'

export function handleForeignSqliteReaderRequest(
  request: ForeignSqliteReaderRequest
): ForeignSqliteReaderResponse {
  const { id, kind } = request
  try {
    switch (kind) {
      case 'browserHistory':
        return {
          id,
          ok: true,
          value: readBrowserHistorySqlite(request.dbPath, request.format)
        }
    }
    return unknownKind(id, kind)
  } catch (err) {
    return {
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err)
    }
  }
}

function unknownKind(id: number, kind: never): ForeignSqliteReaderResponse {
  return {
    id,
    ok: false,
    error: `Unknown foreign SQLite reader kind: ${String(kind)}`
  }
}
