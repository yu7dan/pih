/** Local fallbacks mirror Packet B's `--motion-*` tokens in main.css so owned surfaces animate before B lands. */
export const MOTION_DURATION_FAST = 'var(--motion-duration-fast, 120ms)'
export const MOTION_DURATION_BASE = 'var(--motion-duration-base, 180ms)'
export const MOTION_DURATION_SLOW = 'var(--motion-duration-slow, 280ms)'
export const MOTION_EASE_OUT = 'var(--motion-ease-out, cubic-bezier(0.22, 1, 0.36, 1))'
export const MOTION_EASE_SPRING_SOFT =
  'var(--motion-ease-spring-soft, linear(0, 0.36 12%, 0.78 28%, 1.03 44%, 1.03 52%, 0.99 70%, 1))'
export const MOTION_EASE_SPRING_POP =
  'var(--motion-ease-spring-pop, linear(0, 0.52 14%, 0.97 34%, 1.06 46%, 1.02 60%, 0.995 78%, 1))'

export const PRESSABLE_CLASS =
  'transition-[color,background-color,opacity,transform] duration-[var(--motion-duration-fast,120ms)] ease-[var(--motion-ease-out,cubic-bezier(0.22,1,0.36,1))] motion-safe:active:scale-[0.97] motion-reduce:transition-none'

export const PRESSABLE_SPRING_CLASS =
  'transition-[color,background-color,opacity,transform] duration-[var(--motion-duration-fast,120ms)] ease-[var(--motion-ease-spring-pop,cubic-bezier(0.34,1.56,0.64,1))] motion-safe:active:scale-[0.96] disabled:motion-safe:active:scale-100 motion-reduce:transition-none'

export const TOGGLE_PRESS_CLASS =
  'transition-[background-color,transform] duration-[var(--motion-duration-fast,120ms)] ease-[var(--motion-ease-spring-pop,cubic-bezier(0.34,1.56,0.64,1))] motion-safe:active:scale-95 motion-reduce:transition-none'

export const PRESSABLE_SUBTLE_CLASS =
  'transition-[color,background-color,opacity,transform] duration-[var(--motion-duration-fast,120ms)] ease-[var(--motion-ease-out,cubic-bezier(0.22,1,0.36,1))] motion-safe:active:scale-[0.99] motion-reduce:transition-none'
