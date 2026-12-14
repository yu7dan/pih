import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import CommentMarkdown, {
  type CommentMarkdownExtension
} from '@/components/comment-markdown/CommentMarkdown'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/lib/class-names'
import { NativeChatComposerTabStrip } from '../composer/controls/NativeChatComposerTabStrip'
import type {
  NativeChatExtensionUiWidget,
  NativeChatExtensionUiWidgetPlacement
} from '../../../../../shared/native-chat/extension-ui'

const WIDGET_MARKDOWN: CommentMarkdownExtension = {
  remarkPlugins: [],
  sanitizeAttributes: {},
  components: {
    img: () => null
  }
}

function ExtensionWidget({ widget }: { widget: NativeChatExtensionUiWidget }): React.JSX.Element {
  const [open, setOpen] = useState(true)
  const markdown = useMemo(() => widget.lines.join('\n'), [widget.lines])
  return (
    <NativeChatComposerTabStrip
      layout="stack"
      data-native-chat-extension-widget={widget.key}
      data-extension-widget-placement={widget.placement}
    >
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger
          variant="chat"
          className="flex w-full items-center gap-1.5 px-3 py-2 text-left text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          {open ? (
            <ChevronDown aria-hidden className="mt-0.5 size-3 shrink-0" />
          ) : (
            <ChevronRight aria-hidden className="mt-0.5 size-3 shrink-0" />
          )}
          <span className="truncate">{widget.key}</span>
        </CollapsibleTrigger>
        <CollapsibleContent animation="fade">
          <div
            data-native-chat-extension-widget-body=""
            className="max-h-56 overflow-y-auto px-3 pb-2 text-xs text-muted-foreground scrollbar-sleek"
          >
            <CommentMarkdown
              content={markdown}
              variant="compact"
              renderMermaid={false}
              singleTildeStrikethrough={false}
              extension={WIDGET_MARKDOWN}
              className="text-xs [&_*]:text-inherit"
            />
          </div>
        </CollapsibleContent>
      </Collapsible>
    </NativeChatComposerTabStrip>
  )
}

export function NativeChatExtensionUiWidgetStrip({
  widgets,
  placement,
  className
}: {
  widgets: readonly NativeChatExtensionUiWidget[]
  placement: NativeChatExtensionUiWidgetPlacement
  className?: string
}): React.JSX.Element | null {
  const shown = widgets.filter((widget) => widget.placement === placement)
  if (shown.length === 0) {
    return null
  }
  return (
    <div data-extension-widget-strip={placement} className={cn('shrink-0', className)}>
      {shown.map((widget) => (
        <ExtensionWidget key={widget.key} widget={widget} />
      ))}
    </div>
  )
}
