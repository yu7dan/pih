/**
 * Demo animations resolve from NEXT_PUBLIC_DOCS_MEDIA_BASE when configured so heavy video
 * binaries stay out of git; otherwise the clip path is used as-is.
 */
const DEFAULT_DEMO_MEDIA_BASE = ''

function getMediaBase() {
  const configured = process.env.NEXT_PUBLIC_DOCS_MEDIA_BASE?.trim()
  return (configured || DEFAULT_DEMO_MEDIA_BASE).replace(/\/+$/, '')
}

function getClipBasename(src) {
  return src
    .split('/')
    .pop()
    .replace(/\.(gif|mp4|webm)$/i, '')
}

export function posterFor(src) {
  const base = getMediaBase()
  return base ? `${base}/posters/${getClipBasename(src)}.jpg` : src
}

export function videoFor(src) {
  const base = getMediaBase()
  return base ? `${base}/videos/${getClipBasename(src)}.mp4` : src
}
