// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { NativeChatComposerHandle } from '../composer/native-chat-composer-types'
import { NativeChatExtensionUiStatusRail } from './NativeChatExtensionUiStatusRail'
import { NativeChatExtensionUiWidgetStrip } from './NativeChatExtensionUiWidgetStrip'
import { applyNativeChatExtensionUiPrefill } from './use-native-chat-extension-ui'

vi.mock('sonner', () => ({
  toast: { info: vi.fn(), warning: vi.fn(), error: vi.fn() }
}))

afterEach(() => cleanup())

function composerHandle(
  overrides: Partial<NativeChatComposerHandle> = {}
): NativeChatComposerHandle {
  return {
    insertAgentReferences: () => false,
    focus: () => true,
    insertTypedText: () => false,
    acceptsText: () => true,
    appendText: () => {},
    handlePasteEvent: () => {},
    pasteFromClipboard: () => {},
    contains: () => false,
    ...overrides
  }
}

describe('extension UI widget strip', () => {
  it('renders safe markdown, drops raw HTML, and folds from the chevron trigger', () => {
    const { container } = render(
      <NativeChatExtensionUiWidgetStrip
        placement="aboveEditor"
        widgets={[
          {
            key: 'plan',
            placement: 'aboveEditor',
            lines: ['**bold** and <script>alert(1)</script>', '- one', '- two']
          },
          { key: 'bottom', placement: 'belowEditor', lines: ['bottom only'] }
        ]}
      />
    )
    expect(screen.getByText('plan')).toBeTruthy()
    expect(screen.getByText('bold')).toBeTruthy()
    expect(container.querySelector('script')).toBeNull()
    expect(screen.queryByText('bottom only')).toBeNull()
    expect(container.querySelector('[data-extension-widget-placement="aboveEditor"]')).toBeTruthy()

    fireEvent.click(screen.getByText('plan'))
    expect(screen.queryByText('bold')).toBeNull()
  })
})

describe('extension UI status rail', () => {
  it('shows keyed slots with severity and clears when slots disappear', () => {
    const { container, rerender } = render(
      <NativeChatExtensionUiStatusRail
        statusSlots={[
          { key: 'build', text: 'building', severity: 'warning' },
          { key: 'test', text: 'failing', severity: 'error' }
        ]}
      />
    )
    expect(container.querySelector('[data-extension-status-key="build"]')?.textContent).toContain(
      'building'
    )
    expect(
      container
        .querySelector('[data-extension-status-key="test"]')
        ?.getAttribute('data-extension-status-severity')
    ).toBe('error')
    rerender(<NativeChatExtensionUiStatusRail statusSlots={[]} />)
    expect(container.querySelector('[data-native-chat-extension-status-rail]')).toBeNull()
  })
})

describe('extension UI composer prefill', () => {
  it('uses setDraft append when available, then prefill, then appendText fallback', () => {
    const setDraft = vi.fn(() => true)
    const prefill = vi.fn(() => true)
    const appendText = vi.fn()
    expect(
      applyNativeChatExtensionUiPrefill(
        { ...composerHandle(), setDraft, prefill } as NativeChatComposerHandle,
        'draft'
      )
    ).toBe(true)
    expect(setDraft).toHaveBeenCalledWith('draft', { mode: 'append', glow: true })
    expect(prefill).not.toHaveBeenCalled()
    expect(appendText).not.toHaveBeenCalled()

    expect(
      applyNativeChatExtensionUiPrefill(
        { ...composerHandle(), prefill } as NativeChatComposerHandle,
        'second'
      )
    ).toBe(true)
    expect(prefill).toHaveBeenCalledWith('second', { append: true, glow: true })

    expect(applyNativeChatExtensionUiPrefill(composerHandle({ appendText }), 'third')).toBe(true)
    expect(appendText).toHaveBeenCalledWith('third', { glow: true })

    expect(
      applyNativeChatExtensionUiPrefill(
        composerHandle({ acceptsText: () => false, appendText }),
        'blocked'
      )
    ).toBe(false)
    expect(appendText).toHaveBeenCalledTimes(1)
  })
})
