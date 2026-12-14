import { describe, expect, it } from 'vitest'
import {
  NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_SLOTS,
  NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINES,
  emptyNativeChatExtensionUiState,
  nativeChatExtensionUiEventFromRaw,
  nativeChatExtensionUiPublication,
  parseNativeChatExtensionUiPublication,
  readNativeChatExtensionUiPublicationFromFrame,
  reduceNativeChatExtensionUiEvent
} from './index'

describe('native chat extension UI event parsing', () => {
  it('normalizes Pi method frames and typed events, including editor text aliases', () => {
    expect(
      nativeChatExtensionUiEventFromRaw({
        method: 'setStatus',
        statusKey: ' build ',
        statusText: '2/3'
      })
    ).toEqual({ type: 'status', key: ' build ', text: '2/3', severity: 'info' })
    expect(
      nativeChatExtensionUiEventFromRaw({
        type: 'widget',
        key: 'plan',
        lines: ['one', 'two'],
        placement: 'belowEditor'
      })
    ).toEqual({ type: 'widget', key: 'plan', lines: ['one', 'two'], placement: 'belowEditor' })
    expect(nativeChatExtensionUiEventFromRaw({ method: 'set_editor_text', text: 'draft' })).toEqual(
      { type: 'prefill', text: 'draft' }
    )
    expect(nativeChatExtensionUiEventFromRaw({ method: 'setEditorText', text: 'draft 2' })).toEqual(
      { type: 'prefill', text: 'draft 2' }
    )
    expect(nativeChatExtensionUiEventFromRaw({ method: 'setWidget', widgetKey: 'x' })).toEqual({
      type: 'widget',
      key: 'x',
      lines: null,
      placement: 'aboveEditor'
    })
    expect(nativeChatExtensionUiEventFromRaw({ type: 'notify', message: 'hi' })).toEqual({
      type: 'notify',
      message: 'hi',
      notifyType: 'info'
    })
    expect(nativeChatExtensionUiEventFromRaw({ method: 'unknown' })).toBeNull()
    expect(nativeChatExtensionUiEventFromRaw(null)).toBeNull()
  })
})

describe('native chat extension UI state reducer', () => {
  function apply(
    state: ReturnType<typeof emptyNativeChatExtensionUiState>,
    event: Parameters<typeof reduceNativeChatExtensionUiEvent>[1],
    now?: number
  ) {
    return reduceNativeChatExtensionUiEvent(state, event, now)
  }

  it('keys status and widget slots, supports clears, and updates in place', () => {
    let state = emptyNativeChatExtensionUiState()
    state = apply(state, { type: 'status', key: 'a', text: 'alpha', severity: 'warning' })
    state = apply(state, { type: 'status', key: 'b', text: 'beta' })
    state = apply(state, { type: 'status', key: 'a', text: 'alpha 2', severity: 'error' })
    expect(state.statusSlots).toEqual([
      { key: 'a', text: 'alpha 2', severity: 'error' },
      { key: 'b', text: 'beta', severity: 'info' }
    ])
    state = apply(state, { type: 'status', key: 'a', text: null })
    expect(state.statusSlots.map((slot) => slot.key)).toEqual(['b'])

    state = apply(state, {
      type: 'widget',
      key: 'w',
      lines: ['line one', 'line two'],
      placement: 'aboveEditor'
    })
    state = apply(state, {
      type: 'widget',
      key: 'w',
      lines: ['replaced'],
      placement: 'belowEditor'
    })
    expect(state.widgets).toEqual([{ key: 'w', lines: ['replaced'], placement: 'belowEditor' }])
    state = apply(state, { type: 'widget', key: 'w', lines: [] })
    expect(state.widgets).toEqual([])
  })

  it('bounds slots/widgets and notification dedupe/retention', () => {
    let state = emptyNativeChatExtensionUiState()
    for (let index = 0; index < NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_SLOTS + 3; index += 1) {
      state = apply(state, { type: 'status', key: `k${index}`, text: `v${index}` })
    }
    expect(state.statusSlots).toHaveLength(NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_SLOTS)
    expect(state.statusSlots[0]?.key).toBe('k3')

    state = apply(
      state,
      {
        type: 'widget',
        key: 'long',
        lines: Array.from(
          { length: NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINES + 5 },
          (_, i) => `${i}`
        )
      },
      undefined
    )
    expect(state.widgets[0]?.lines).toHaveLength(NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINES)

    let notifications = emptyNativeChatExtensionUiState()
    notifications = apply(
      notifications,
      { type: 'notify', message: 'same', notifyType: 'warning' },
      1_000
    )
    const beforeDuplicate = notifications
    notifications = apply(
      notifications,
      { type: 'notify', message: 'same', notifyType: 'warning' },
      2_000
    )
    expect(notifications).toBe(beforeDuplicate)
    notifications = apply(
      notifications,
      { type: 'notify', message: 'same', notifyType: 'warning' },
      2_600
    )
    expect(notifications.notifications).toHaveLength(2)
    for (let index = 0; index < 20; index += 1) {
      notifications = apply(
        notifications,
        { type: 'notify', message: `unique ${index}` },
        10_000 + index * 2_000
      )
    }
    expect(notifications.notifications).toHaveLength(12)
    expect(notifications.notifications.at(-1)?.message).toBe('unique 19')
  })

  it('clears title and revisions prefill', () => {
    let state = emptyNativeChatExtensionUiState()
    state = apply(state, { type: 'title', title: ' Build ' })
    expect(state.tabTitle).toBe('Build')
    state = apply(state, { type: 'title', title: '   ' })
    expect(state.tabTitle).toBeNull()
    state = apply(state, { type: 'prefill', text: 'first' })
    const firstRevision = state.prefill?.revision
    state = apply(state, { type: 'prefill', text: 'second' })
    expect(state.prefill).toEqual({ text: 'second', revision: (firstRevision ?? 0) + 1 })
  })
})

describe('native chat extension UI publication wire', () => {
  it('sanitizes malformed publication payloads and reads nil clears explicitly', () => {
    expect(readNativeChatExtensionUiPublicationFromFrame({ type: 'batch' })).toEqual({
      present: false
    })
    expect(readNativeChatExtensionUiPublicationFromFrame({ extensionUi: null })).toEqual({
      present: true,
      publication: null
    })
    const parsed = parseNativeChatExtensionUiPublication({
      sequence: 7,
      state: {
        tabTitle: ' T ',
        statusSlots: [
          { key: ' ok ', text: ' fine ', severity: 'warning' },
          { key: '', text: 'bad' },
          { key: 'bad', text: 2 }
        ],
        widgets: [
          { key: 'w', lines: ['a', 2, 'b'], placement: 'nope' },
          { key: '', lines: ['x'] },
          { key: 'empty', lines: [] }
        ]
      },
      notifications: [{ id: 'n:1', sequence: 1, message: ' hi ', notifyType: 'bogus', at: 5 }],
      prefill: { text: 'prefill', revision: 3 }
    })
    expect(parsed).toEqual({
      sequence: 7,
      state: {
        tabTitle: 'T',
        statusSlots: [{ key: 'ok', text: 'fine', severity: 'warning' }],
        widgets: [{ key: 'w', lines: ['a', 'b'], placement: 'aboveEditor' }]
      },
      notifications: [{ id: 'n:1', sequence: 1, message: 'hi', notifyType: 'info', at: 5 }],
      prefill: { text: 'prefill', revision: 3 }
    })
    expect(parseNativeChatExtensionUiPublication(null)).toBeNull()
    expect(parseNativeChatExtensionUiPublication({ state: 'bad' })).toBeNull()
  })

  it('publishes bounded persistent state with current revision', () => {
    let state = emptyNativeChatExtensionUiState()
    state = reduceNativeChatExtensionUiEvent(state, { type: 'title', title: 'Session' })
    state = reduceNativeChatExtensionUiEvent(state, { type: 'status', key: 'k', text: 'v' }, 1)
    expect(nativeChatExtensionUiPublication(state)).toMatchObject({
      sequence: 2,
      state: { tabTitle: 'Session', statusSlots: [{ key: 'k', text: 'v', severity: 'info' }] }
    })
  })
})
