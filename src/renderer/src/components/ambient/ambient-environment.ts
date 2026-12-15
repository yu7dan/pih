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
  const onPointerMove = (event: PointerEvent): void => {
    const rect = canvas.getBoundingClientRect()
    handlers.onPointerMove(event.clientX - rect.left, event.clientY - rect.top)
  }
  const onPointerDown = (event: PointerEvent): void => {
    const rect = canvas.getBoundingClientRect()
    handlers.onPointerDown(event.clientX - rect.left, event.clientY - rect.top)
  }
  let intersectionObserver: IntersectionObserver | null = null
  let resizeObserver: ResizeObserver | null = null

  doc?.addEventListener('visibilitychange', onVisibility)
  if (options.pauseOnBlur) {
    win?.addEventListener('blur', onBlur)
    win?.addEventListener('focus', onFocus)
  }
  if (interactive) {
    canvas.addEventListener('pointermove', onPointerMove, { passive: true })
    canvas.addEventListener('pointerdown', onPointerDown, { passive: true })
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
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerdown', onPointerDown)
    }
    intersectionObserver?.disconnect()
    intersectionObserver = null
    resizeObserver?.disconnect()
    resizeObserver = null
  }
}
