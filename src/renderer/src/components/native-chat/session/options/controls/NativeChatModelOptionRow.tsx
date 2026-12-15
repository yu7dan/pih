// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-12-15: provider/model two-level row material for Pi's model
// picker; Prism brand glyphs were not ported (neutral text hierarchy only).
// Source: model-glyph-crystal.js (label parsing idea) and style.css (smoked row paint).

import { Check } from 'lucide-react'
import { CommandItem } from '@/components/ui/command'
import { pressableSubtleClasses } from '@/components/ui/motion'
import { splitNativeChatModelLabel } from './native-chat-model-label'

/** One model row: provider reads as quiet meta, model name as the pickable label. */
export function NativeChatModelOptionRow({
  value,
  label,
  detail,
  current,
  disabled,
  onSelect
}: {
  value: string
  label: string
  detail?: string
  current: boolean
  disabled?: boolean
  onSelect: () => void
}): React.JSX.Element {
  const { provider, model } = splitNativeChatModelLabel(label)
  return (
    <CommandItem
      value={value}
      keywords={detail ? [label, detail] : [label]}
      selection="palette"
      disabled={disabled}
      data-current={current}
      data-model-provider={provider}
      aria-current={current || undefined}
      className={`${pressableSubtleClasses} motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-[var(--motion-duration-fast)] motion-reduce:animate-none`}
      onSelect={onSelect}
      // Keep focus in search; a pick that leaves the picker open keeps typing and Shift+Tab working.
      onMouseDown={(event) => event.preventDefault()}
    >
      <span
        className="flex min-w-0 flex-1 items-baseline gap-2"
        title={detail ? `${label} ${detail}` : label}
      >
        {provider ? (
          <span className="nc-model-provider shrink-0 truncate text-2xs font-medium text-muted-foreground">
            {provider}
          </span>
        ) : null}
        <span className="nc-model-name min-w-0 truncate">{model}</span>
        {/* The name gives way first, so long shared names keep their providers apart. */}
        {detail ? (
          <span className="min-w-0 shrink-[0.2] truncate text-xs text-muted-foreground">
            {detail}
          </span>
        ) : null}
      </span>
      {/* Reserve the check slot so selecting a model cannot rewrap its label. */}
      <span className="flex size-3.5 shrink-0 items-center justify-center">
        {current ? <Check className="size-3.5 text-muted-foreground" /> : null}
      </span>
    </CommandItem>
  )
}
