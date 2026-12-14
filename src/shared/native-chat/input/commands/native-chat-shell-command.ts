/** Pi `!command` shell mode: a leading `!` followed by a non-empty command line. */
export function shellCommandFromDraft(draft: string): string | null {
  const trimmed = draft.trimStart()
  if (!trimmed.startsWith('!')) {
    return null
  }
  const command = trimmed.slice(1).trim()
  return command.length > 0 ? command : null
}

export function isShellCommandDraft(draft: string): boolean {
  return shellCommandFromDraft(draft) !== null
}
