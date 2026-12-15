import * as React from 'react'

import { usePrefersReducedMotion } from '@/hooks/theme/usePrefersReducedMotion'
import { cn } from '@/lib/class-names'

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const

type RollingCountProps = Omit<React.ComponentProps<'span'>, 'children'> & {
  value: number
  /** Formats the visible value before splitting it into per-digit columns. */
  format?: (value: number) => string
}

function defaultFormat(value: number): string {
  return String(Math.round(value))
}

function isDigit(char: string): boolean {
  return char >= '0' && char <= '9'
}

function RollingCount({
  value,
  format = defaultFormat,
  className,
  ...props
}: RollingCountProps): React.JSX.Element {
  const reduced = usePrefersReducedMotion()
  const formatted = format(value)

  if (reduced) {
    return (
      <span
        data-slot="rolling-count"
        data-motion="rolling-count"
        className={cn('tabular-nums', className)}
        {...props}
      >
        {formatted}
      </span>
    )
  }

  const characters = Array.from(formatted)
  return (
    <span
      data-slot="rolling-count"
      data-motion="rolling-count"
      className={cn('inline-flex items-baseline whitespace-pre tabular-nums', className)}
      {...props}
    >
      <span aria-hidden="true" className="inline-flex items-baseline">
        {characters.map((char, index) => {
          // Key from the right so the ones column stays stable when the number gains digits.
          const key = characters.length - index
          if (!isDigit(char)) {
            return (
              <span key={key} className="inline-block">
                {char}
              </span>
            )
          }
          const digit = Number(char)
          return (
            <span
              key={key}
              data-digit-column={digit}
              className="inline-block h-[1em] overflow-hidden align-baseline leading-none"
            >
              <span
                className="flex flex-col transition-transform duration-[var(--motion-duration-slow)] ease-[var(--motion-ease-spring-soft)] motion-reduce:transition-none"
                style={{ transform: `translate3d(0, -${digit * 10}%, 0)` }}
              >
                {DIGITS.map((columnDigit) => (
                  <span key={columnDigit} className="block h-[1em] leading-[1em]">
                    {columnDigit}
                  </span>
                ))}
              </span>
            </span>
          )
        })}
      </span>
      <span className="sr-only">{formatted}</span>
    </span>
  )
}

export { RollingCount }
export type { RollingCountProps }
