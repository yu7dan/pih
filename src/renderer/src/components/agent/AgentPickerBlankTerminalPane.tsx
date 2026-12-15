import { Check } from 'lucide-react'
import { Command, CommandGroup, CommandItem, CommandList } from '@/components/ui/command'

const focusOnMount = (node: HTMLElement | null) => node?.focus({ preventScroll: true })

/** The form holds Blank Terminal: its one checked row, which closes as a current model row does. */
export function AgentPickerBlankTerminalPane(props: {
  label: string
  disabled?: boolean
  onClose: () => void
}): React.JSX.Element {
  return (
    <Command
      ref={focusOnMount}
      surface="inline"
      density="model"
      data-agent-picker-blank-terminal=""
      // Why: the model rows' selection surface.
      data-agent-launch-setup=""
      onKeyDown={(event) => event.stopPropagation()}
    >
      <CommandList className="scroll-py-0">
        <CommandGroup>
          <CommandItem
            value="blank"
            selection="palette"
            disabled={props.disabled}
            data-current
            onSelect={props.onClose}
          >
            <span className="min-w-0 flex-1 truncate">{props.label}</span>
            <span className="flex size-3.5 shrink-0 items-center justify-center">
              <Check className="size-3.5 text-muted-foreground" />
            </span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  )
}
