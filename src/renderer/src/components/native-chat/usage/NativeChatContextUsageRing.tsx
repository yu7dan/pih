// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-12-15: the context ring now hosts the Prism-style glass vial,
// with the ring kept as the reduced-transparency fallback and an aria progress readout.

import { useCallback, useEffect, useRef, useState } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeChatContextVial } from './NativeChatContextVial'
import { useNativeChatCompactControl } from '../composer/controls/native-chat-compact-context'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { RollingCount } from '@/components/ui/motion'
import {
  contextUsageRingReadout,
  formatContextTokenCount,
  keyContextUsageRows,
  type NativeChatContextUsageSummary
} from '../../../../../shared/native-chat/native-chat-context-usage-summary'
import { contextVialReadout } from './native-chat-context-vial-model'
/** Long enough that a pointer crossing the ring toward dictation doesn't flash the card. */
const HOVER_OPEN_DELAY_MS = 150
/** Long enough for the pointer to cross the gap between the ring and the card. */
const HOVER_CLOSE_DELAY_MS = 100

/** Card open state where only mouse hover waits, to open and to close; any explicit change drops a pending hover. */
function useContextCardOpen(): {
  open: boolean
  setOpen: (next: boolean) => void
  setOpenAfterHover: (next: boolean) => void
} {
  const [open, setOpenState] = useState(false)
  const cancelPendingHover = useRef<(() => void) | null>(null)
  const dropPendingHover = useCallback((): void => {
    cancelPendingHover.current?.()
    cancelPendingHover.current = null
  }, [])
  useEffect(() => dropPendingHover, [dropPendingHover])
  const setOpen = useCallback(
    (next: boolean): void => {
      dropPendingHover()
      setOpenState(next)
    },
    [dropPendingHover]
  )
  const setOpenAfterHover = useCallback(
    (next: boolean): void => {
      dropPendingHover()
      // The card isn't mounted yet, so its own Escape handling can't cancel a pending open.
      const onKeyDown = (event: KeyboardEvent): void => {
        if (event.key === 'Escape') {
          dropPendingHover()
        }
      }
      const timer = setTimeout(
        () => setOpen(next),
        next ? HOVER_OPEN_DELAY_MS : HOVER_CLOSE_DELAY_MS
      )
      document.addEventListener('keydown', onKeyDown, true)
      cancelPendingHover.current = () => {
        clearTimeout(timer)
        document.removeEventListener('keydown', onKeyDown, true)
      }
    },
    [dropPendingHover, setOpen]
  )
  return { open, setOpen, setOpenAfterHover }
}

/** Deferred rows sit outside the window, so they show tokens rather than a share of it. */
function ContextUsageRowList({
  rows,
  className
}: {
  rows: ReturnType<typeof keyContextUsageRows>
  className: string
}): React.JSX.Element {
  return (
    <ul className={cn('space-y-1 text-xs', className)}>
      {rows.map(({ key, row }) => (
        <li key={key} className="flex items-baseline justify-between gap-3">
          <span
            className={cn(
              'min-w-0 truncate',
              row.deferred ? 'text-muted-foreground' : 'text-foreground'
            )}
          >
            {row.name}
          </span>
          <span className="shrink-0 tabular-nums text-muted-foreground">
            {row.deferred ? formatContextTokenCount(row.tokens) : `${row.percentage}%`}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Composer ring for context-window usage; hover, click, tap, or Enter shows the provider's breakdown. */
export function NativeChatContextUsageRing({
  usage
}: {
  usage: NativeChatContextUsageSummary
}): React.JSX.Element {
  const t = useTranslate()
  const { filled, critical, tokens } = contextUsageRingReadout(usage)
  const vial = contextVialReadout(usage)
  const percent = String(usage.percentage)
  const label = tokens
    ? t(
        'components.native-chat.contextUsage.label',
        'Context {{used}} of {{window}} tokens, {{percent}}% used',
        { ...tokens, percent }
      )
    : t('components.native-chat.contextUsage.percentLabel', 'Context {{percent}}% used', {
        percent
      })
  const compactControl = useNativeChatCompactControl()
  const [instructions, setInstructions] = useState('')
  const [compacting, setCompacting] = useState(false)
  const [compactFailed, setCompactFailed] = useState(false)
  const runCompact = (): void => {
    if (!compactControl.compact || compacting) {
      return
    }
    setCompacting(true)
    setCompactFailed(false)
    void compactControl
      .compact(instructions.trim() || undefined)
      .then((accepted) => {
        if (accepted) {
          setInstructions('')
          setOpen(false)
        } else {
          setCompactFailed(true)
        }
      })
      .catch(() => setCompactFailed(true))
      .finally(() => setCompacting(false))
  }
  const { open, setOpen, setOpenAfterHover } = useContextCardOpen()
  const rows = keyContextUsageRows(usage.rows)
  const counted = rows.filter(({ row }) => !row.deferred)
  const deferred = rows.filter(({ row }) => row.deferred)
  return (
    <div
      className="flex"
      data-native-chat-context-surface={vial.critical ? 'critical' : 'normal'}
      // Only mouse hover drives delays; touch leaves before click, and portal entry must cancel pending close.
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') {
          setOpenAfterHover(true)
        }
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') {
          setOpenAfterHover(false)
        }
      }}
      onContextMenu={() => setOpen(false)}
    >
      <span
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(vial.filledPercent)}
        aria-valuetext={label}
        data-native-chat-context-progress=""
        className="sr-only"
      />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={label}
            aria-expanded={open}
            data-native-chat-context-usage={usage.percentage}
            data-native-chat-context-usage-estimated={usage.estimated ? 'true' : undefined}
            className={cn(
              'flex size-7 items-center justify-center rounded-md text-muted-foreground outline-none transition-[color,background-color,transform] duration-[var(--motion-duration-base)] ease-[var(--motion-ease-spring-soft)] hover:bg-accent hover:text-accent-foreground motion-safe:active:scale-90 motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11',
              critical && 'text-destructive'
            )}
            // A read-only readout: clicking it must not pull focus out of the composer.
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => {
              // Open, never toggle: a hover already opened it, and a click must not close it.
              event.preventDefault()
              setOpen(true)
            }}
          >
            <NativeChatContextVial usage={usage} readout={vial} label={label} />
          </button>
        </PopoverTrigger>
        <PopoverContent
          aria-label={label}
          side="top"
          align="end"
          sideOffset={8}
          className="w-72"
          onOpenAutoFocus={(event) => event.preventDefault()}
          // Closing on pointer leave or Escape would otherwise focus the ring and strand typing.
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <div className="p-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40">
                <NativeChatContextVial usage={usage} readout={vial} label={label} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-medium text-foreground">
                    {t('components.native-chat.contextUsage.title', 'Context')}
                  </span>
                  <span className="text-muted-foreground">
                    {tokens && usage.usedTokens !== null ? (
                      <>
                        <RollingCount value={usage.usedTokens} format={formatContextTokenCount} />/
                        {tokens.window}
                      </>
                    ) : (
                      <RollingCount value={usage.percentage} format={(value) => `${value}%`} />
                    )}
                  </span>
                </div>
                <Progress value={filled} aria-label={label} className="mt-2 h-1.5" />
              </div>
            </div>
            {counted.length > 0 ? <ContextUsageRowList rows={counted} className="mt-3" /> : null}
            {deferred.length > 0 ? (
              <div className="mt-3 border-t border-border pt-3">
                <p className="text-2xs text-muted-foreground">
                  {t(
                    'components.native-chat.contextUsage.deferredNote',
                    'Loaded on demand. Not counted in the used total.'
                  )}
                </p>
                <ContextUsageRowList rows={deferred} className="mt-2" />
              </div>
            ) : null}
            {usage.estimated ? (
              <p className="mt-3 text-2xs text-muted-foreground">
                {t(
                  'components.native-chat.contextUsage.estimated',
                  'Estimated from the last response.'
                )}
              </p>
            ) : null}
            {compactControl.compact ? (
              <div className="mt-3 border-t border-border pt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">
                    {t('components.native-chat.contextUsage.compactTitle', 'Compact context')}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={compacting}
                    onClick={runCompact}
                  >
                    {compacting
                      ? t('components.native-chat.contextUsage.compacting', 'Compacting…')
                      : t('components.native-chat.contextUsage.compact', 'Compact')}
                  </Button>
                </div>
                <Input
                  value={instructions}
                  disabled={compacting}
                  onChange={(event) => setInstructions(event.target.value)}
                  placeholder={t(
                    'components.native-chat.contextUsage.compactInstructions',
                    'Optional focus for the summary'
                  )}
                  aria-label={t(
                    'components.native-chat.contextUsage.compactInstructions',
                    'Optional focus for the summary'
                  )}
                  className="mt-2 h-7 text-xs"
                />
                {compactFailed ? (
                  <p role="alert" className="mt-1.5 text-2xs text-destructive">
                    {t(
                      'components.native-chat.contextUsage.compactFailed',
                      'Compaction was not accepted. Try again.'
                    )}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
