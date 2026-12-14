import { defineFixture } from '../../../component-fixtures/component-fixture'
import { NativeChatExtensionUiStatusRail } from './NativeChatExtensionUiStatusRail'
import { NativeChatExtensionUiWidgetStrip } from './NativeChatExtensionUiWidgetStrip'

const widgets = [
  {
    key: 'Plan',
    placement: 'aboveEditor' as const,
    lines: ['**Two steps** left', '- wire store', '- add surfaces']
  },
  {
    key: 'Checks',
    placement: 'belowEditor' as const,
    lines: ['All checks passed']
  }
]

const statusSlots = [
  { key: 'build', text: 'Building extension', severity: 'info' as const },
  { key: 'lint', text: '1 warning', severity: 'warning' as const },
  { key: 'test', text: 'Failed test', severity: 'error' as const }
]

export const surfaces = defineFixture({
  width: 520,
  render: () => (
    <div className="native-chat-appearance flex flex-col bg-chat-pane">
      <NativeChatExtensionUiWidgetStrip widgets={widgets} placement="aboveEditor" />
      <div className="mx-3 my-2 rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
        Composer
      </div>
      <NativeChatExtensionUiWidgetStrip widgets={widgets} placement="belowEditor" />
      <NativeChatExtensionUiStatusRail statusSlots={statusSlots} />
    </div>
  )
})
