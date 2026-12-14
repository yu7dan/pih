import { describe, expect, it } from 'vitest'
import { classifyNativeChatSend } from './native-chat-slash-commands'
import { shellCommandFromDraft } from './native-chat-shell-command'

describe('Pi !bash shell mode', () => {
  it('recognizes only a leading bang with a non-empty command and strips it once', () => {
    expect(classifyNativeChatSend('!ls -la', [], null, '/')).toBe('shell')
    expect(shellCommandFromDraft('  ! ls -la ')).toBe('ls -la')
    expect(shellCommandFromDraft('!!echo hi')).toBe('!echo hi')
    expect(classifyNativeChatSend('!', [], null, '/')).toBe('chat')
    expect(classifyNativeChatSend('hi !there', [], null, '/')).toBe('chat')
  })
})
