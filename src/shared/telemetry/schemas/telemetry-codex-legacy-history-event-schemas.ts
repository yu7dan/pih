// TEMP(wave2-integration): bridge shim for Track 2A non-Pi files — delete during Wave 2 merge
export const CODEX_LEGACY_HISTORY_IMPORT_OUTCOMES = [
  'imported',
  'skipped_existing',
  'nothing_to_import',
  'skipped_no_hard_links',
  'failed'
] as const
