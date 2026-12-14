// TEMP(wave2-integration): bridge shim for Track 2A non-Pi files — delete during Wave 2 merge
export type EventProps<E extends string> = E extends 'codex_server_launched'
  ? {
      mode: 'shared' | 'dedicated' | 'fallback'
      reason?:
        | 'custom_command'
        | 'windows'
        | 'tool_front'
        | 'app_bound'
        | 'own_run_kept'
        | 'uncontained'
    }
  : E extends 'codex_shared_server_problem'
    ? {
        reason:
          | 'join_failed'
          | 'crashed'
          | 'hang_retired'
          | 'stop_unproven'
          | 'system_home_refused'
      }
    : Record<string, unknown>
