import { expect, it } from 'vitest'
import {
  formatNativeChatShellDuration,
  resolveNativeChatShellCardState,
  shellCardCopyText,
  shellCardDurationMs
} from './native-chat-shell-card-state'

it('maps running, exit and cancel outcomes to one truthful card state', () => {
  expect(resolveNativeChatShellCardState({ running: true, exitCode: null })).toEqual({
    status: 'running',
    running: true,
    cancelled: false,
    failed: false
  })
  expect(resolveNativeChatShellCardState({ running: false, ok: true, exitCode: 0 })).toEqual({
    status: 'success',
    running: false,
    cancelled: false,
    failed: false
  })
  expect(resolveNativeChatShellCardState({ running: false, ok: false, exitCode: 1 })).toEqual({
    status: 'failed',
    running: false,
    cancelled: false,
    failed: true
  })
  // Missing exit status still reads failed when the host says the command did not succeed.
  expect(resolveNativeChatShellCardState({ running: false, ok: false, exitCode: null })).toEqual({
    status: 'failed',
    running: false,
    cancelled: false,
    failed: true
  })
  expect(
    resolveNativeChatShellCardState({ running: false, ok: false, exitCode: 130, cancelled: true })
  ).toEqual({ status: 'cancelled', running: false, cancelled: true, failed: false })
})

it('computes and formats durations from timestamps or explicit ms', () => {
  expect(shellCardDurationMs({ startedAt: 1000, finishedAt: 2350 })).toBe(1350)
  expect(shellCardDurationMs({ startedAt: 1000, running: true, now: 1500 })).toBe(500)
  expect(shellCardDurationMs({ durationMs: 42 })).toBe(42)
  expect(shellCardDurationMs({})).toBeNull()
  expect(formatNativeChatShellDuration(860)).toBe('860ms')
  expect(formatNativeChatShellDuration(1200)).toBe('1.2s')
  expect(formatNativeChatShellDuration(2000)).toBe('2s')
  expect(formatNativeChatShellDuration(65_000)).toBe('1m 5s')
  expect(formatNativeChatShellDuration(120_000)).toBe('2m')
  expect(formatNativeChatShellDuration(null)).toBeNull()
  expect(formatNativeChatShellDuration(-1)).toBeNull()
})

it('copies the command or the combined log without inventing output', () => {
  expect(shellCardCopyText('command', { command: 'ls -la' })).toBe('ls -la')
  expect(shellCardCopyText('log', { command: 'ls', output: 'a\nb' })).toBe('a\nb')
  expect(shellCardCopyText('log', { command: 'ls', output: 'a', error: 'boom' })).toBe('a\nboom')
  expect(shellCardCopyText('log', { command: 'ls', error: 'boom' })).toBe('boom')
})
