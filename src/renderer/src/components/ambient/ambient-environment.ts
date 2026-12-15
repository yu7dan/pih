// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: home-ripple-host.js (visibility/blur/IntersectionObserver/ResizeObserver lifecycle)

export function ambientNow(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now()
}

export type AmbientEnvironmentHandlers = {
  onVisibility: (hidden: boolean) => void
  onBlur: () => void
  onFocus: () => void
  onOffscreen: (offscreen: boolean) => void
  onResize: (width: number, height: number) => void
  onPointerMove: (x: number, y: number) => void
  onPointerDown: (x: number, y: number) => void
  onPreferencesChange: () => void
}

export type AmbientEnvironmentOptions = {
  document: Document | null
  window: Window | null
  canvas: HTMLCanvasElement
  host?: HTMLElement | null
  interactive: boolean
  observeIntersection: boolean
  pauseOnBlur: boolean
  handlers: AmbientEnvironmentHandlers
}

export function bindAmbientEnvironment(options: AmbientEnvironmentOptions): () => void {
  const { document: doc, window: win, canvas, host, interactive, handlers } = options
  const target: Element | null = host ?? canvas
  const onVisibility = (): void => handlers.onVisibility(Boolean(doc?.hidden))
  const onBlur = (): void => handlers.onBlur()
  const onFocus = (): void => handlers.onFocus()
  const surface = host ?? canvas
  const pointInside = (event: PointerEvent): { x: number; y: number } | null => {
    const rect = surface.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    return x >= 0 && y >= 0 && x <= rect.width && y <= rect.height ? { x, y } : null
  }
  const onPointerMove = (event: PointerEvent): void => {
    const point = pointInside(event)
    if (point) {
      handlers.onPointerMove(point.x, point.y)
    }
  }
  const onPointerDown = (event: PointerEvent): void => {
    const point = pointInside(event)
    if (point) {
      handlers.onPointerDown(point.x, point.y)
    }
  }
  let intersectionObserver: IntersectionObserver | null = null
  let resizeObserver: ResizeObserver | null = null
  const onPreferencesChange = (): void => handlers.onPreferencesChange()
  const media = win?.matchMedia?.('(prefers-reduced-motion: reduce)')
  media?.addEventListener?.('change', onPreferencesChange)
  const mutationObserver =
    typeof MutationObserver === 'function' && doc?.documentElement
      ? new MutationObserver(onPreferencesChange)
      : null
  mutationObserver?.observe(doc!.documentElement, {
    attributes: true,
    attributeFilter: ['data-motion-tier', 'data-ambient-tier', 'data-reduce-effects']
  })

  doc?.addEventListener('visibilitychange', onVisibility)
  if (options.pauseOnBlur) {
    win?.addEventListener('blur', onBlur)
    win?.addEventListener('focus', onFocus)
  }
  // The ambient layer is click-through, so pointer ripple listens on the window and filters to its bounds.
  if (interactive) {
    win?.addEventListener('pointermove', onPointerMove, { passive: true })
    win?.addEventListener('pointerdown', onPointerDown, { passive: true })
  }
  if (options.observeIntersection && typeof IntersectionObserver === 'function' && target) {
    intersectionObserver = new IntersectionObserver((entries) => {
      const entry = entries.at(-1)
      if (entry) {
        handlers.onOffscreen(!entry.isIntersecting)
      }
    })
    intersectionObserver.observe(target)
  }
  if (typeof ResizeObserver === 'function' && target) {
    resizeObserver = new ResizeObserver((entries) => {
      const entry = entries.at(-1)
      if (entry) {
        handlers.onResize(entry.contentRect.width, entry.contentRect.height)
      }
    })
    resizeObserver.observe(target)
  }

  return () => {
    doc?.removeEventListener('visibilitychange', onVisibility)
    if (options.pauseOnBlur) {
      win?.removeEventListener('blur', onBlur)
      win?.removeEventListener('focus', onFocus)
    }
    if (interactive) {
      win?.removeEventListener('pointermove', onPointerMove)
      win?.removeEventListener('pointerdown', onPointerDown)
    }
    media?.removeEventListener?.('change', onPreferencesChange)
    mutationObserver?.disconnect()
    intersectionObserver?.disconnect()
    intersectionObserver = null
    resizeObserver?.disconnect()
    resizeObserver = null
  }
}
