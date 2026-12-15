import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'

export function BotChatsSkeleton({ toolbar = false }: { toolbar?: boolean }): React.JSX.Element {
  const t = useTranslate()
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-[var(--motion-duration-base,180ms)] motion-reduce:animate-none',
        toolbar ? '@container px-2 pt-2.5' : undefined
      )}
    >
      <span className="sr-only">{t('bots.chats.loading', 'Loading chats…')}</span>
      <div aria-hidden="true">
        {toolbar ? (
          <div className="px-0.5 pb-2">
            <div className="h-7 w-full animate-pulse rounded-md bg-muted/60 motion-reduce:animate-none" />
          </div>
        ) : null}
        {['w-24', 'w-32', 'w-20'].map((titleWidth) => (
          <div key={titleWidth} className="flex min-w-0 gap-2 py-1.5 pr-2 pl-5">
            <div className="mt-0.5 size-3.5 shrink-0 animate-pulse rounded bg-muted/60 motion-reduce:animate-none" />
            <div className="flex min-w-0 flex-1 flex-col gap-2 py-0.5">
              <div
                className={cn(
                  'h-3 max-w-full animate-pulse rounded bg-muted motion-reduce:animate-none',
                  titleWidth
                )}
              />
              <div className="h-2.5 w-3/4 animate-pulse rounded bg-muted/60 motion-reduce:animate-none" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
